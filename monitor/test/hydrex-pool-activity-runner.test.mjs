import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildManifest,observe,bytes,sha,journalBytes,START,END,fixedRequests,POOLS,TOPICS} from '../hydrex-pool-activity.mjs';
import {mockTransport,readVerifiedEvidence,verifyPrecedingLanes} from '../hydrex-pool-activity-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-hydrex-activity-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../hydrex-pool-activity-runner.mjs',import.meta.url));
test('activity transport fixed 105 read scope: exact 3 pool addresses, one topic and 100 disjoint ten-block ranges',()=>{
 const requests=fixedRequests(),ranges=requests.filter(r=>r.role==='range');
 assert.equal(requests.length,105);assert.equal(ranges.length,100);assert.equal(POOLS.length,3);assert.equal(TOPICS.length,1);
 assert.deepEqual(requests.map(r=>r.id),Array.from({length:105},(_,i)=>i+1));
 assert.deepEqual(requests.slice(0,3).map(r=>r.role),['chain','first_pre','last_pre']);
 assert.deepEqual(requests.slice(-2).map(r=>r.role),['last_post','first_post']);
 for(const [i,r] of ranges.entries()){
  assert.equal(r.method,'eth_getLogs');assert.equal(BigInt(r.params[0].fromBlock),77556034n+10n*BigInt(i));assert.equal(BigInt(r.params[0].toBlock),77556043n+10n*BigInt(i));
  assert.deepEqual(r.params[0].address,['0x82dbe18346a8656dbb5e76f74bf3ae279cc16b29','0x0ba69825c4c033e72309f6ac0bde0023b15cc97c','0x3f9b863ef4b295d6ba370215bcca3785fcc44f44']);assert.deepEqual(r.params[0].topics,[['0x121cb44ee54098b1a04743c487e7460d8dd429b27f88b1f4d4767396e1a59f79']]);
 }
});
let ready=false,gateError;
try{buildManifest();ready=true}catch(e){gateError=e;}
if(!ready){
 test('actual identity pin absent: manifest and transport fail closed without origin (mock transport suite blocked until proof)',()=>{
  assert.match(gateError.message,/prior.*(?:not_frozen|unavailable)/);
  assert.throws(()=>mockTransport(endpoint,{requests:fixedRequests()},{fetcher:()=>assert.fail('origin called')}),/prior.*(?:not_frozen|unavailable)/);
  const r=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:15000});
  assert.equal(r.status,1);assert.equal(r.stdout.length,0);assert.match(r.stderr.toString(),/Fixed historical Hydrex pool activity census unavailable/);
 });
}else{
 const setup=({fetcher,now}={})=>{
  const m=buildManifest(),c=clock(),calls=[];
  const f=fetcher||((_,options)=>{const q=JSON.parse(options.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
  return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.requests[0])};
 };
 test('approved immutable activity manifest and canonical dedicated endpoint only',async()=>{
  const m=buildManifest(),fetcher=()=>assert.fail('origin called');
  for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])
   assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
  const bad=structuredClone(m);bad.requests[0].method='eth_sendRawTransaction';
  assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
 });
 test('activity wire regenerated, caller toJSON cannot send alternate method, detached private journal',async()=>{
  const {m,c,calls,rpc,q}=setup();m.requests[0].method='eth_sendRawTransaction';
  Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});
  const r=await rpc(q);r.result='0x1';assert.deepEqual(calls,[wire(buildManifest().requests[0])]);
  c.advance(545);await rpc(wire(buildManifest().requests[1]));c.advance(545);
  await assert.rejects(rpc(wire(buildManifest().requests[2])),/fixed_scope_refused/);assert.equal(calls.length,2);
 });
 test('activity start/deadline/pace and pre-fetch time checks withhold new reads',async()=>{
  for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/);}
  const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
  const y=setup();await y.rpc(y.q);y.c.advance(180000);await assert.rejects(y.rpc(wire(y.m.requests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
  let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
 });
 test('activity caps responses, rejects credential echoes and errors with no retry',async()=>{
  const key='fixture-hydrex-activity-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
  for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('{bad json}'),'malformed_json'],[()=>new Response('unavailable',{status:429}),'http_429']]){
   let n=0;const {rpc,q}=setup({fetcher:async()=>{n++;return raw()}});
   await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});
   await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
  }
 });
 test('prior terminal lane gate blocks until frozen CL result, then checks exact replay and 535ms cross-lane pace',()=>{
  let terminal;try{terminal=verifyPrecedingLanes();}catch(e){assert.equal(e.message,'prior_cl_terminal_not_frozen');return;}
  const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-active-cl-state-result.json.gz',import.meta.url))));
  assert.throws(()=>verifyPrecedingLanes(Date.parse(a.finishedAt)+534),/prior_lane_overlap_or_pace/);
  assert.deepEqual(verifyPrecedingLanes(Date.parse(a.finishedAt)+535),{hydrexStateRequests:30,basicTerminalRequests:44,clTerminalRequests:a.requests,finishedAt:a.finishedAt});
  assert.equal(terminal.clTerminalRequests,a.requests);
 });
 test('full 105 origin mocked transport retains verified empty-log replay, not actual activity',async()=>{
  const m=buildManifest(),c=clock(),calls=[];
  const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-event-census-result.json.gz',import.meta.url))));
  const headers=new Map(prior.journal.filter(r=>r.method==='eth_getBlockByNumber').map(r=>[r.params[0],r.result]));
  const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,q.method==='eth_chainId'?'0x2105':q.method==='eth_getLogs'?[]:headers.get(q.params[0]));}});
  const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait});
  assert.equal(a.failure,null);assert.equal(a.requests,105);assert.deepEqual(calls,a.journal.map(wire));
  const dir=mkdtempSync(join(tmpdir(),'hydrex-activity-mock-'));
  try{
   const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');
   writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);
   assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
}
