import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,existsSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../weth-usdc-lowfee-control-state.mjs';
import {mockTransport,readVerifiedEvidence,verifyPrecedingControlLanes,mockExclusiveLock,requireFeeAwareArtifactProof} from '../weth-usdc-lowfee-control-state-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-weth-usdc-lowfee-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../weth-usdc-lowfee-control-state-runner.mjs',import.meta.url));
const m=buildManifest();
test('Lowfee control fixed manifest has exactly 26 historical reads and no dynamic plugin target',()=>{
 assert.equal(m.requests.length,26);assert.equal(m.limits.maxOriginReads,26);assert.equal(m.limits.minPaceMs,535);
 assert.deepEqual(m.requests.map(r=>r.id),Array.from({length:26},(_,i)=>i+1));
 assert.deepEqual(m.requests.slice(0,10).map(r=>r.role),['chain','pre_header','factory_code','factory_code','pool_code','pool_code','decimals','decimals','registration','registration']);
 assert.equal(m.requests.at(-1).role,'post_header');
 const factories=new Set(m.requests.slice(2,4).map(r=>r.params[0].toLowerCase())),pools=new Set(m.requests.slice(4,6).map(r=>r.params[0].toLowerCase())),tokens=new Set(m.requests.slice(6,8).map(r=>r.params[0].to.toLowerCase()));
 assert.equal(factories.size,2);assert.equal(pools.size,2);assert.equal(tokens.size,2);
 assert.deepEqual(m.requests.slice(10,-1).map(r=>r.role),['factory','token0','token1','fee','tick_spacing','slot0','liquidity','factory','token0','token1','fee','tick_spacing','slot0','liquidity','lm_pool']);
 for(const r of m.requests.filter(r=>r.method==='eth_call')){
  assert.ok([...factories,...pools,...tokens].includes(r.params[0].to.toLowerCase()));
  assert.equal(typeof r.params[1],'string');assert.match(r.params[1],/^0x[0-9a-f]{64}$/);
 }
 assert.ok(m.requests.every(r=>['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method)));
});
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,options)=>{const q=JSON.parse(options.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.requests[0])};
};
test('Lowfee control dedicated endpoint and immutable source manifest; arbitrary targets denied before origin',()=>{
 const fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 for(const mutate of [r=>{r.requests[0].method='eth_sendRawTransaction'},r=>{r.requests[6].params[0].to='0x'+'ff'.repeat(20)},r=>{r.requests[6].params[1]='latest'},r=>{r.requests.pop()}]){
  const bad=structuredClone(m);mutate(bad);assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
 }
});
test('Lowfee control wire regenerated and private journal detached even if returned values or caller toJSON mutate',async()=>{
 const {m,c,calls,rpc,q}=setup();m.requests[0].method='eth_sendRawTransaction';
 Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});
 const r=await rpc(q);r.result='0x1';assert.deepEqual(calls,[wire(buildManifest().requests[0])]);
 c.advance(545);await rpc(wire(buildManifest().requests[1]));c.advance(545);
 await assert.rejects(rpc(wire(buildManifest().requests[2])),/fixed_scope_refused/);assert.equal(calls.length,2);
});
test('Lowfee control read transport fails closed on deadline, insufficient pacing and preflight time consumption',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/)}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
 const y=setup();await y.rpc(y.q);y.c.advance(180000);await assert.rejects(y.rpc(wire(y.m.requests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
});
test('Lowfee control responses enforce size, credential echo refusal, no retries and no overlap on in-flight call',async()=>{
 const key='fixture-weth-usdc-lowfee-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('{bad json}'),'malformed_json'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let n=0;const {rpc,q}=setup({fetcher:async()=>{n++;return raw()}});
  await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});
  await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
 }
 let resolve;const {rpc,q}=setup({fetcher:()=>new Promise(r=>{resolve=r})});
 const first=rpc(q);await assert.rejects(rpc(q),/fixed_scope_refused/);resolve(frame(q,'0x2105'));await assert.rejects(first,/fixed_scope_refused/);
});
test('Lowfee control partial mock archive replays only the synthetic chain/header failure and withholds public state',async()=>{
 const c=clock(),calls=[],mock=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,'0x2105')}});
 const a=await observe(mock,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait});
 assert.equal(a.requests,2);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.projection.canonicalRecheckMatched,false);assert.deepEqual(calls,a.journal.map(wire));
 const dir=mkdtempSync(join(tmpdir(),'lowfee-state-mock-'));try{
  const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');
  writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);
  assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Lowfee control transient exclusive lock prevents overlap and never removes another owner replacement',()=>{
 const dir=mkdtempSync(join(tmpdir(),'lowfee-lock-')),path=join(dir,'fixture-market-read-exclusive.lock');
 try{
  const a=mockExclusiveLock(path);assert.ok(existsSync(path));assert.throws(()=>mockExclusiveLock(path),e=>e.code==='EEXIST');
  a();assert.equal(existsSync(path),false);
  const b=mockExclusiveLock(path);unlinkSync(path);writeFileSync(path,'foreign lock');b();
  assert.equal(readFileSync(path,'utf8'),'foreign lock');
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('Lowfee control requires every frozen fee-aware artifact, all absent and single missing proofs refuse',()=>{
 const required=['manifest.json','acquisition.lock','journal.jsonl.gz','result.json.gz'];
 assert.throws(()=>requireFeeAwareArtifactProof(()=>false),/fee_aware_terminal_unavailable/);
 for(const missing of required)assert.throws(()=>requireFeeAwareArtifactProof(n=>n!==missing),/fee_aware_terminal_unavailable/);
 assert.doesNotThrow(()=>requireFeeAwareArtifactProof(n=>required.includes(n)));
});
test('Lowfee control preceding terminal gate replays exact successful fee-aware119 and enforces terminal pace',()=>{
 const prior=verifyPrecedingControlLanes(Date.parse(START));
 assert.ok(Number.isFinite(Date.parse(prior.finishedAt)));assert.equal(prior.feeAwareRequests,119);
 assert.throws(()=>verifyPrecedingControlLanes(Date.parse(prior.finishedAt)+534),/overlap_or_pace/);
 assert.deepEqual(verifyPrecedingControlLanes(Date.parse(prior.finishedAt)+535),prior);
});
test('Lowfee control CLI prints only canonical manifest and rejects malformed archive offline',()=>{
 const manifest=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:15000});assert.equal(manifest.status,0,manifest.stderr.toString());assert.ok(manifest.stdout.equals(bytes(m)));
 const replay=spawnSync(process.execPath,[script,'--replay','invalid','invalid','invalid','invalid'],{env:{},timeout:15000});assert.equal(replay.status,1);assert.equal(replay.stdout.length,0);assert.match(replay.stderr.toString(),/Fixed historical low-fee WETH\/USDC control state observation unavailable/);
});
