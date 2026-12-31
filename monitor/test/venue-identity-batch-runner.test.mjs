import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {encodeBytes32String} from 'ethers';
import * as aero from '../aero-token-pool-identity.mjs';
import * as hydrex from '../hydrex-registry-identity.mjs';
import {buildBatchManifests,runMockBatch,readVerifiedEvidence,START,END,MAX_TOTAL,MIN_PACE} from '../venue-identity-batch-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-batch-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const setup=(over={})=>{
 const m=buildBatchManifests(),c=clock(),starts=[],calls=[],retained=[],finished=[];
 const raw=over.fetcher??((_q)=>new Response('fixture unavailable',{status:429}));
 const options={manifests:m,approvedSHA:{aero:aero.sha(aero.bytes(m.aero)),hydrex:hydrex.sha(hydrex.bytes(m.hydrex))},
  now:over.now??c.now,wait:over.wait??c.wait,onStart:id=>starts.push(id),onJournal:(id,row)=>retained.push({id,row}),onResult:(id,a)=>finished.push({id,a}),
  fetcher:async(_u,o)=>{assert.equal(o.method,'POST');assert.equal(o.redirect,'error');const q=JSON.parse(o.body);calls.push({q,t:c.now()});return raw(q,o,c);}};
 return {m,c,starts,calls,retained,finished,options};
};
test('two fixed immutable identity profiles, 81 total origins; no arbitrary read or signing methods',()=>{
 const {m}=setup();assert.equal(MAX_TOTAL,81);assert.equal(MIN_PACE,535);
 assert.deepEqual(Object.keys(m),['aero','hydrex']);assert.equal(m.aero.requests.length,68);assert.equal(m.hydrex.requests.length,13);
 for(const p of Object.values(m)){
  assert.equal(p.startUtc,START);assert.equal(p.endUtc,END);assert.equal(p.limits.minPaceMs,535);
  assert.deepEqual(p.requests.map(x=>x.id),Array.from({length:p.requests.length},(_,i)=>i+1));
  for(const r of p.requests){
   assert.ok(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method));
   if(r.method==='eth_getCode'||r.method==='eth_call')assert.match(r.params[1],/^0x[0-9a-f]{64}$/);
   if(r.method==='eth_getBlockByNumber')assert.equal(BigInt(r.params[0]),77557033n);
  }
 }
});
test('both manifests and endpoint must validate before first origin',async()=>{
 const x=setup();x.options.manifests.hydrex.requests[0].method='eth_sendRawTransaction';
 await assert.rejects(runMockBatch(endpoint,x.options),/batch_manifest_changed/);assert.equal(x.calls.length,0);
 const y=setup();y.options.approvedSHA.hydrex='0'.repeat(64);
 await assert.rejects(runMockBatch(endpoint,y.options),/batch_manifest_digest/);assert.equal(y.calls.length,0);
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key','https://user@base-mainnet.g.alchemy.com/v2/key']){
  const z=setup();await assert.rejects(runMockBatch(u,z.options),/dedicated_endpoint_required/);assert.equal(z.calls.length,0);
 }
});
test('first provider 429 stops whole batch, no Hydrex origin, safe retained journal',async()=>{
 const x=setup({fetcher:()=>new Response('fixture-batch-only',{status:429})});
 const result=await runMockBatch(endpoint,x.options);
 assert.equal(result.totalOriginAttempts,1);assert.equal(result.status,'partial_or_unavailable');
 assert.deepEqual(x.starts,['aero']);assert.deepEqual(Object.keys(result.results),['aero']);
 assert.equal(result.results.aero.failure.reason,'http_429');assert.equal(x.calls.length,1);
 assert.equal(x.retained[0].row.error,'http_429');assert.ok(!aero.bytes(result.results.aero).includes('fixture-batch-only'));
 assert.deepEqual(x.calls[0].q,wire(x.m.aero.requests[0]));
});
test('semantic mismatch stops before any new origin or second profile',async()=>{
 const x=setup({fetcher:q=>frame(q,'0x1')});const a=await runMockBatch(endpoint,x.options);
 assert.equal(a.totalOriginAttempts,1);assert.deepEqual(x.starts,['aero']);assert.equal(a.results.aero.failure.reason,'wrong_chain');
});
test('start window, deadline and pace withhold origins',async()=>{
 for(const t of [Date.parse(START)-1,Date.parse(END)]){
  const x=setup({now:()=>t});await assert.rejects(runMockBatch(endpoint,x.options),/start_window_closed/);assert.equal(x.calls.length,0);
 }
 const x=setup({fetcher:(q,_o,c)=>{c.advance(12001);return frame(q,'0x2105')}});const a=await runMockBatch(endpoint,x.options);
 assert.equal(a.totalOriginAttempts,1);assert.equal(a.results.aero.failure.reason,'transport_time_budget');
 const y=setup({fetcher:q=>frame(q,'0x2105'),wait:async()=>{}});const b=await runMockBatch(endpoint,y.options);
 assert.equal(b.totalOriginAttempts,1);assert.equal(b.status,'partial_or_unavailable');
});
test('escaped credential echoes and capped malformed payloads fail closed',async()=>{
 const key='fixture-batch-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 const cases=[
  [()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],
  [()=>new Response('x'.repeat(600001)),'response_too_large'],
  [()=>new Response('{bad json}'),'malformed_json'],
  [()=>new Response(new Uint8Array([0xff])),'invalid_utf8'],
  [()=>new Response('{"jsonrpc":"2.0","id":2,"result":"0x2105"}'),'provider_rpc_error']
 ];
 for(const [fetcher,reason] of cases){const x=setup({fetcher}),a=await runMockBatch(endpoint,x.options);assert.equal(a.totalOriginAttempts,1);assert.equal(a.results.aero.failure.reason,reason);assert.ok(!aero.bytes(a.results.aero).includes(key));}
});
test('offline partial evidence replay verifies compressed/raw hashes and journal equivalence',async()=>{
 const x=setup(),a=(await runMockBatch(endpoint,x.options)).results.aero,dir=mkdtempSync(join(tmpdir(),'venue-batch-mock-'));
 try{
  const rb=aero.bytes(a),jb=aero.journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');
  writeFileSync(rp,rg);writeFileSync(jp,jg);
  assert.deepEqual(readVerifiedEvidence('aero',rp,aero.sha(rg),aero.sha(rb),jp,aero.sha(jg),aero.sha(jb)),a);
  assert.throws(()=>readVerifiedEvidence('aero',rp,'0'.repeat(64),aero.sha(rb),jp,aero.sha(jg),aero.sha(jb)),/gzip_digest/);
  assert.throws(()=>readVerifiedEvidence('aero',rp,aero.sha(rg),'0'.repeat(64),jp,aero.sha(jg),aero.sha(jb)),/raw_digest/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('CLI manifest exact bytes both profiles, unknown profile and invalid offline digest refuse',()=>{
 const script=fileURLToPath(new URL('../venue-identity-batch-runner.mjs',import.meta.url));
 for(const [id,p] of [['aero',aero],['hydrex',hydrex]]){
  const r=spawnSync(process.execPath,[script,'--manifest',id],{env:{},timeout:15000});assert.equal(r.status,0,r.stderr.toString());assert.ok(r.stdout.equals(p.bytes(p.buildManifest())));
 }
 const bad=spawnSync(process.execPath,[script,'--manifest','other'],{env:{},timeout:15000});assert.equal(bad.status,1);
 const replay=spawnSync(process.execPath,[script,'--replay','hydrex','invalid','invalid','invalid','invalid'],{env:{},timeout:15000});assert.equal(replay.status,1);
});

function aeroFixtures(m){
 const read=name=>gunzipSync(readFileSync(new URL('../../docs/evidence/'+name,import.meta.url))).toString();
 const prior=JSON.parse(read('base-2026-12-31-aero-token-registry-result.json.gz'));
 const header=prior.journal.find(r=>r.role==='pre_header').result;
 const code=new Map(m.factories.map(f=>[f.factoryRole,read(f.implementationPriorJournal).trim().split('\n').map(JSON.parse).find(r=>r.id===f.implementationPriorReceiptId).result]));
 const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0'),addr=a=>'0x'+a.slice(2).toLowerCase().padStart(64,'0');
 return q=>{
  const s=m.requests[q.id-1],f=m.factories.find(x=>x.factoryRole===s.factoryRole),x=m.pools.find(x=>x.slotId===s.slotId);
  switch(s.role){
   case 'chain':return '0x2105';
   case 'pre_header':case 'post_header':return header;
   case 'implementation_code':return code.get(s.factoryRole);
   case 'pool_code':return x.expectedClone;
   case 'factory_implementation':return addr(f.implementationAddress);
   case 'is_pool':return word(1);
   case 'pool_factory':return addr(x.factoryAddress);
   case 'token0':return addr(x.token0);
   case 'token1':return addr(x.token1);
   case 'pool_type':return encodeBytes32String(x.expectedPoolType);
   case 'tick_spacing':return word(x.tickSpacing);
   case 'cl_default_hook':case 'raw_hook':case 'resolved_hook':return word(0);
   default:assert.fail('unknown fixture '+s.role);
  }
 };
}
test('global boundary: Aero full 68 mocked reads, Hydrex starts only after 535ms and fails 429 without retry',async()=>{
 const m=buildBatchManifests(),fixture=aeroFixtures(m.aero);let origins=0;
 const x=setup({fetcher:q=>++origins<=68?frame(q,fixture(q)):new Response('unavailable',{status:429})});
 const a=await runMockBatch(endpoint,x.options);
 assert.deepEqual(x.starts,['aero','hydrex']);
 assert.equal(a.totalOriginAttempts,69);assert.equal(a.results.aero.failure,null);assert.equal(a.results.aero.requests,68);
 assert.equal(a.results.hydrex.failure.reason,'http_429');assert.equal(a.results.hydrex.requests,1);
 assert.equal(x.calls[68].q.id,1);assert.ok(x.calls[68].t-x.calls[67].t>=535);
 assert.deepEqual(x.calls.slice(0,68).map(r=>r.q),m.aero.requests.map(wire));
 assert.deepEqual(x.calls[68].q,wire(m.hydrex.requests[0]));
});

// Optional already-downloaded public verifier witnesses are fixture replies,
// not actual RPC data. This exercises both complete lanes without weakening
// runtime fingerprint checks or committing third-party verifier bytes.
if(process.env.FLASH_HYDREX_VERIFIER_REFERENCE_DIR){
 test('all 81 mocked origins complete in fixed order with globally serialized pace',async()=>{
  const m=buildBatchManifests(),fixture=aeroFixtures(m.aero);
  const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-token-registry-result.json.gz',import.meta.url))));
  const header=prior.journal.find(r=>r.role==='pre_header').result;
  const source=JSON.parse(readFileSync(new URL('../../docs/evidence/HYDREX_FACTORY_SOURCE_REFERENCE.json',import.meta.url))),staticCodes={};
  for(const c of source.contracts){const b=readFileSync(join(process.env.FLASH_HYDREX_VERIFIER_REFERENCE_DIR,c.role+'.json'));assert.equal(hydrex.sha(b),c.archive.responseSha256);staticCodes[c.role]=JSON.parse(b).runtimeBytecode.onchainBytecode;}
  const word=x=>'0x'+x.slice(2).padStart(64,'0');
  const hFixture=q=>{
   const s=m.hydrex.requests[q.id-1];
   switch(s.role){
    case 'chain':return '0x2105';
    case 'pre_header':case 'post_header':return header;
    case 'factory_code':return staticCodes.factory;
    case 'deployer_code':return staticCodes.deployer;
    case 'pool_deployer':return word(m.hydrex.deployer);
    case 'init_code_hash':return m.hydrex.poolInitCodeHash;
    case 'lookup':return word('0x'+'0'.repeat(40));
    default:assert.fail('unexpected Hydrex fixture');
   }
  };
  let origins=0;const x=setup({fetcher:q=>frame(q,++origins<=68?fixture(q):hFixture(q))}),a=await runMockBatch(endpoint,x.options);
  assert.equal(a.status,'observed_both_fixed_profiles');assert.equal(a.totalOriginAttempts,81);assert.deepEqual(x.starts,['aero','hydrex']);
  assert.equal(a.results.aero.failure,null);assert.equal(a.results.hydrex.failure,null);
  assert.deepEqual(x.calls.map(r=>r.q),[...m.aero.requests,...m.hydrex.requests].map(wire));
  assert.ok(x.calls.slice(1).every((x1,i)=>x1.t-x.calls[i].t>=535));
 });
}
