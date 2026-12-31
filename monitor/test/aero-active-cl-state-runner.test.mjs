import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,existsSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../aero-active-cl-state.mjs';
import {mockTransport,readVerifiedEvidence,verifyPriorActivityFinished,mockExclusiveLock} from '../aero-active-cl-state-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-aero-active-cl-state-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../aero-active-cl-state-runner.mjs',import.meta.url));
const m=buildManifest();
test('Active CL fixed manifest has exactly 25 reads and known hook/factory/pool/token targets only',()=>{
 assert.equal(m.requests.length,25);assert.equal(m.limits.maxOriginReads,25);assert.equal(m.limits.minPaceMs,535);assert.equal(m.limits.paceMs,535);
 assert.deepEqual(m.requests.map(r=>r.id),Array.from({length:25},(_,i)=>i+1));
 assert.deepEqual(m.requests.slice(0,5).map(r=>r.role),['chain','pre_header','hook','library','discount']);
 assert.deepEqual(m.requests.slice(5,12).map(r=>r.role),['FACTORY','defaultScalingFactor','defaultFeeCap','secondsAgo','recordCallGasLimit','mevTaxModule','clPoolTape']);
 assert.deepEqual(m.requests.slice(12,24).map(r=>r.role),['dynamicFeeConfig','blockFee','slot0','liquidity','balanceOf','balanceOf','dynamicFeeConfig','blockFee','slot0','liquidity','balanceOf','balanceOf']);
 assert.equal(m.requests.at(-1).role,'post_header');
 assert.deepEqual(m.selectedPools.map(p=>[p.poolAddress,p.classifiedSwaps]),[['0x422df9aa896e883c9cdcbad309c0785b7364a1cf',94],['0xc85d5cb72d1aad6f152a8decad228ae4a59ac9b3',47]]);
 const targets=new Set(['0xc0ed888afe87ed1acf01d9f19bb850159e3ce434','0x9cb220581b91b0c83223012fe69688b92ad07a76',...m.selectedPools.flatMap(p=>[p.poolAddress,p.token0,p.token1])]);
 for(const r of m.requests.filter(r=>r.method==='eth_call')){assert.ok(targets.has(r.params[0].to.toLowerCase()));assert.equal(r.params[1],m.head.hash)}
 assert.ok(m.requests.every(r=>['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method)));
});
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,options)=>{const q=JSON.parse(options.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.requests[0])};
};
test('Active CL dedicated endpoint and immutable source manifest; arbitrary targets denied before origin',()=>{
 const fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 for(const mutate of [r=>{r.requests[0].method='eth_sendRawTransaction'},r=>{r.requests[5].params[0].to='0x'+'ff'.repeat(20)},r=>{r.requests[6].params[1]='latest'},r=>{r.requests.pop()}]){
  const bad=structuredClone(m);mutate(bad);assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
 }
});
test('Active CL wire regenerated and private journal detached even if returned values or caller toJSON mutate',async()=>{
 const {m,c,calls,rpc,q}=setup();m.requests[0].method='eth_sendRawTransaction';
 Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});
 const r=await rpc(q);assert.equal(r,'0x2105');assert.deepEqual(calls,[wire(buildManifest().requests[0])]);
 c.advance(545);await rpc(wire(buildManifest().requests[1]));c.advance(545);
 await assert.rejects(rpc(wire(buildManifest().requests[2])),/fixed_scope_refused/);assert.equal(calls.length,2);
});
test('Active CL read transport fails closed on deadline, insufficient pacing and preflight time consumption',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/)}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
 const y=setup();await y.rpc(y.q);y.c.advance(180000);await assert.rejects(y.rpc(wire(y.m.requests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
});
test('Active CL responses enforce size, credential echo refusal, no retries and no overlap on in-flight call',async()=>{
 const key='fixture-aero-active-cl-state-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('{bad json}'),'malformed_json'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let n=0;const {rpc,q}=setup({fetcher:async()=>{n++;return raw()}});
  await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});
  await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
 }
 let resolve;const {rpc,q}=setup({fetcher:()=>new Promise(r=>{resolve=r})});
 const first=rpc(q);await assert.rejects(rpc(q),/fixed_scope_refused/);resolve(frame(q,'0x2105'));await assert.rejects(first,/fixed_scope_refused/);
});
test('Active CL partial mock archive replays only the synthetic chain/header failure and withholds public state',async()=>{
 const c=clock(),calls=[],mock=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,'0x2105')}});
 const a=await observe(mock,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});
 assert.equal(a.requests,2);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.canonicalRecheckMatched,false);assert.equal(a.projection,null);assert.equal(a.sourceType,'synthetic_transport_fixture');assert.deepEqual(calls,a.journal.map(wire));
 const dir=mkdtempSync(join(tmpdir(),'active-cl-state-mock-'));try{
  const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');
  writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);
  assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Active CL transient exclusive lock prevents overlap and never removes another owner replacement',()=>{
 const dir=mkdtempSync(join(tmpdir(),'active-cl-lock-')),path=join(dir,'fixture-market-read-exclusive.lock');
 try{
  const a=mockExclusiveLock(path);assert.ok(existsSync(path));assert.throws(()=>mockExclusiveLock(path),e=>e.code==='EEXIST');
  a();assert.equal(existsSync(path),false);
  const b=mockExclusiveLock(path);unlinkSync(path);writeFileSync(path,'foreign lock');b();
  assert.equal(readFileSync(path,'utf8'),'foreign lock');
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Active CL preceding actual activity gate either remains explicitly closed or replays terminal evidence and enforces pace',()=>{
 const src=readFileSync(new URL('../aero-active-cl-state-runner.mjs',import.meta.url),'utf8');
 if(src.includes('const PRIOR_ACTIVITY=null;')){assert.throws(()=>verifyPriorActivityFinished(Date.parse(START)),/prior_activity_not_frozen/);return;}
 const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-token-pool-activity-result.json.gz',import.meta.url))));
 assert.throws(()=>verifyPriorActivityFinished(Date.parse(a.finishedAt)+534),/prior_activity_overlap_or_pace/);
 assert.deepEqual(verifyPriorActivityFinished(Date.parse(a.finishedAt)+535),{previousRequests:a.requests,finishedAt:a.finishedAt});
});
test('Active CL CLI prints only canonical manifest and rejects malformed archive offline',()=>{
 const manifest=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:15000});assert.equal(manifest.status,0,manifest.stderr.toString());assert.ok(manifest.stdout.equals(bytes(m)));
 const replay=spawnSync(process.execPath,[script,'--replay','invalid','invalid','invalid','invalid'],{env:{},timeout:15000});assert.equal(replay.status,1);assert.equal(replay.stdout.length,0);assert.match(replay.stderr.toString(),/Fixed historical Aero active CL raw-state observation unavailable/);
});
