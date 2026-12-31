import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../aero-token-registry-observation.mjs';
import {privateTransport,readVerifiedEvidence} from '../aero-token-registry-runner.mjs';

const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-aero-registry-only';
const clock=(start=Date.parse(START)+1000)=>{
 let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}};
};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const archive=name=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+name,import.meta.url))));
function mockFixtures(m){
 const prior=archive('base-2026-12-31-v4-event-census-result.json.gz');
 const registry=archive('base-2026-12-31-aero-new-registry-discovery-result.json.gz');
 const header=prior.journal.find(r=>r.role==='last_pre').result;
 const factoryCode=new Map(registry.journal.filter(r=>r.role==='runtime').map(r=>[r.params[0].toLowerCase(),r.result]));
 const spacing=registry.journal.find(r=>r.role==='enabled_spacings').result;
 return q=>{
  const s=m.requests[q.id-1];
  if(q.method==='eth_chainId')return '0x2105';
  if(q.method==='eth_getBlockByNumber')return header;
  if(s.role==='factory_code')return factoryCode.get(q.params[0].toLowerCase());
  if(s.role==='token_code')return '0x6001600155'; // mock bytecode only; never represented as observed runtime.
  if(s.role==='precision')return '0x'+[18,18,6,18][m.requests.filter(r=>r.role==='precision').findIndex(r=>r.id===q.id)].toString(16).padStart(64,'0');
  if(s.role==='enabled_spacings')return spacing;
  if(s.role==='lookup')return '0x'+'0'.repeat(64); // mock empty registry slots
  assert.fail('unexpected mock request: '+q.method+': '+s.role);
 };
}
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,options)=>{const q=JSON.parse(options.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 const rpc=privateTransport(endpoint,m,{fetcher:f,now:now||c.now});
 return {m,c,calls,rpc,q:wire(m.requests[0])};
};
test('frozen transport has exactly 51 read-only origins and 36 distinct fixed lookup slots',()=>{
 const {m}=setup();assert.equal(m.requests.length,51);assert.equal(m.limits.maxOriginReads,51);
 const counts=Object.fromEntries(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].map(method=>[method,m.requests.filter(s=>s.method===method).length]));
 assert.deepEqual(counts,{eth_chainId:1,eth_getBlockByNumber:2,eth_getCode:7,eth_call:41});
 assert.equal(new Set(m.requests.map(s=>s.id)).size,51);
 assert.equal(m.startUtc,'2026-12-31T09:25:00.000Z');assert.equal(m.endUtc,'2026-12-31T09:33:00.000Z');assert.equal(m.limits.minPaceMs,535);
 const lookups=m.requests.filter(s=>s.role==='lookup');assert.equal(lookups.length,36);
 assert.equal(new Set(lookups.map(s=>JSON.stringify(s.params))).size,36);
 for(const s of m.requests){
  if(s.method==='eth_getCode'||s.method==='eth_call'){assert.match(s.params[1],/^0x[0-9a-f]{64}$/);}
  if(s.method==='eth_getBlockByNumber'){assert.equal(BigInt(s.params[0]),77557033n);}
 }
});
test('dedicated endpoint rejection and caller-manifest mutation fail before fetch',async()=>{
 const m=buildManifest(),fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/a','https://mainnet.base.org/v2/a','https://base-mainnet.g.alchemy.com/v2/a?x=y','https://user@base-mainnet.g.alchemy.com/v2/a','https://base-mainnet.g.alchemy.com/v2/a/b','https://base-mainnet.g.alchemy.com:443/v2/a','https://base-mainnet.g.alchemy.com/foo/../v2/a'])assert.throws(()=>privateTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 const b=structuredClone(m);b.requests[0].method='eth_sendRawTransaction';
 assert.throws(()=>privateTransport(endpoint,b,{fetcher}),/transport_manifest_changed/);
});
test('wire reconstructed from private replay ignores caller toJSON and mutable manifest; no alternate or write method',async()=>{
 const {m,c,calls,rpc,q}=setup();
 m.requests[0].method='eth_sendRawTransaction';
 Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not-sent']})});
 const r=await rpc(q);
 assert.deepEqual(r,{kind:'result',result:'0x2105'});assert.deepEqual(calls,[{jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]}]);
 c.advance(545);await assert.rejects(rpc({jsonrpc:'2.0',id:2,method:'eth_sendRawTransaction',params:[]}),/fixed_scope_refused/);
 await assert.rejects(rpc(wire(buildManifest().requests[1])),/fixed_scope_refused/);assert.equal(calls.length,1);
});
test('success result returned object cannot modify detached private replay journal',async()=>{
 const {m,c,calls,rpc,q}=setup();
 const a=await rpc(q);a.result='0x1';
 c.advance(545);
 const second=wire(m.requests[1]);await rpc(second); // reply intentionally invalid header; no third origin.
 assert.deepEqual(calls,[wire(m.requests[0]),second]);
 c.advance(545);await assert.rejects(rpc(wire(m.requests[2])),/fixed_scope_refused/);assert.equal(calls.length,2);
});
test('start, per-call timeout, and pace are hard bounds; no retry',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){
  const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside time window origin')});
  await assert.rejects(rpc(q),/start_window_closed/);
 }
 const c=clock(),{rpc,q}=setup({now:c.now,fetcher:async()=>{c.advance(12001);return frame(q,'0x2105')}});
 await assert.rejects(rpc(q),/transport_time_budget/);await assert.rejects(rpc(q),/fixed_scope_refused/);
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
});
test('180-second aggregate budget prohibits new origins',async()=>{
 const {m,c,calls,rpc,q}=setup();await rpc(q);c.advance(180000);
 await assert.rejects(rpc(wire(m.requests[1])),/transport_time_budget/);assert.equal(calls.length,1);
});
test('pre-fetch deadline recheck withholds origin after replay consumes time',async()=>{
 let i=0;const now=()=>Date.parse(START)+1000+(++i===1?0:12000);
 const {rpc,q}=setup({now,fetcher:()=>assert.fail('expired origin')});
 await assert.rejects(rpc(q),/transport_time_budget/);
});
test('response past absolute UTC cutoff is not accepted',async()=>{
 const c=clock(Date.parse(END)-10),{rpc,q}=setup({now:c.now,fetcher:async()=>{c.advance(10);return frame(q,'0x2105')}});
 await assert.rejects(rpc(q),/transport_time_budget/);
});
test('plain and escaped credential echoes, malformed JSON/UTF8, provider error and cap all stop and redact',async()=>{
 const key='fixture-aero-registry-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 const cases=[
  [()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:key})),'credential_echo_refused'],
  [()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],
  [()=>new Response('{bad json}'),'malformed_json'],
  [()=>new Response(new Uint8Array([0xff,0xfe,0x80])),'invalid_utf8'],
  [()=>new Response(JSON.stringify({jsonrpc:'2.0',id:999,result:'0x2105'})),'provider_rpc_error'],
  [()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,error:{code:-32000,message:'mock unavailable'}})),'provider_rpc_error'],
  [()=>new Response('x'.repeat(buildManifest().limits.maxResponseBytes+1)),'response_too_large'],
  [()=>new Response('unavailable',{status:429}),'http_429']
 ];
 for(const [make,expected] of cases){
  let calls=0;const {rpc,q}=setup({fetcher:async()=>{calls++;return make()}});
  await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,expected);assert.ok(!String(e.message).includes(key));return true});
  await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(calls,1);
 }
});
test('concurrent origin fails and pending reply cannot revive private lane',async()=>{
 let unblock,called=0;
 const {rpc,q}=setup({fetcher:()=>{called++;return new Promise(r=>{unblock=r})}});
 const p=rpc(q);await assert.rejects(rpc(q),/fixed_scope_refused/);
 unblock(frame(q,'0x2105'));await assert.rejects(p,/fixed_scope_refused/);assert.equal(called,1);
});
test('full mock 51-call scope and immutable wire, exact retained archive replay with digest rejection',async()=>{
 const m=buildManifest(),c=clock(),calls=[],fixture=mockFixtures(m);
 const fetcher=async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,fixture(q));};
 const rpc=privateTransport(endpoint,m,{fetcher,now:c.now});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait});
 assert.equal(a.failure,null);assert.equal(a.requests,51);assert.deepEqual(calls,a.journal.map(wire));
 c.advance(545);await assert.rejects(rpc({...wire(m.requests.at(-1)),id:52}),/fixed_scope_refused/);assert.equal(calls.length,51);
 const dir=mkdtempSync(join(tmpdir(),'aero-token-registry-mock-'));
 try{
  const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb);
  const rp=join(dir,'result.json.gz'),jp=join(dir,'journal.jsonl.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);
  assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);
  assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);
  assert.throws(()=>readVerifiedEvidence(rp,sha(rg),'0'.repeat(64),jp,sha(jg),sha(jb)),/raw_digest/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('429 stops integrated collector exactly at failed origin and retains sanitized replayable error', async()=>{
 const m=buildManifest(),c=clock(),calls=[];
 const fetcher=async(_u,o)=>{
  const q=JSON.parse(o.body);calls.push(q);
  return q.id===1?frame(q,'0x2105'):new Response('fixture-aero-registry-only',{status:429});
 };
 const rpc=privateTransport(endpoint,m,{fetcher,now:c.now}),retained=[];
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,onJournal:r=>retained.push(r)});
 assert.equal(calls.length,2);assert.equal(a.requests,2);assert.equal(a.failure.reason,'http_429');assert.equal(a.journal[1].error,'http_429');
 assert.deepEqual(a.journal,retained);assert.ok(!bytes(a).includes('fixture-aero-registry-only'));
 await assert.rejects(rpc(wire(m.requests[2])),/fixed_scope_refused/);assert.equal(calls.length,2);
});

test('CLI manifest emits exact frozen bytes and malformed offline replay fails without origin',()=>{
 const script=fileURLToPath(new URL('../aero-token-registry-runner.mjs',import.meta.url));
 const manifest=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:15000});
 assert.equal(manifest.status,0,manifest.stderr.toString());assert.ok(manifest.stdout.equals(bytes(buildManifest())));
 const replay=spawnSync(process.execPath,[script,'--replay','invalid','invalid','invalid','invalid'],{env:{},timeout:15000});
 assert.equal(replay.status,1);assert.equal(replay.stdout.length,0);
 assert.match(replay.stderr.toString(),/^Fixed Aero historical token registry observation unavailable/);
});
