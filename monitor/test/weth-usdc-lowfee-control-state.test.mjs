import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {START,END,LIMITS,buildManifest,observe,replay,bytes,sha,journalBytes,nextRequest,classifyRpcEnvelope,normalizeJournalEntry} from '../weth-usdc-lowfee-control-state.mjs';
const evidence=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-'+n+'-result.json.gz',import.meta.url))));
const prior=evidence('v3-four-pool-quote'),spot=evidence('weth-prospective-spot'),anchor=evidence('hydrex-pool-state'),header=anchor.journal.find(r=>r.role==='pre_header').result;
const ABI=new Interface(['function decimals() view returns(uint8)','function getPool(address,address,uint24) view returns(address)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function liquidity() view returns(uint128)','function lmPool() view returns(address)']);
const slot=venue=>new Interface([`function slot0() view returns(uint160,int24,uint16,uint16,uint16,${venue==='pancakeswap-v3'?'uint32':'uint8'},bool)`]);
const zero='0x'+'0'.repeat(40),opaque='0x'+'3'.repeat(40),t0=Date.parse(START)+1000;
const oldCode=(j,address)=>j.find(r=>r.method==='eth_getCode'&&r.params[0].toLowerCase()===address).result;
function fixture(s,m){
 const p=m.pools.find(p=>p.poolId===s.poolId);
 switch(s.role){
 case 'chain':return '0x2105';
 case 'pre_header':case 'post_header':return header;
 case 'factory_code':return oldCode(spot.journal,s.params[0]);
 case 'pool_code':return oldCode(prior.journal,s.params[0]);
 case 'decimals':return ABI.encodeFunctionResult('decimals',[s.expectedDecimals]);
 case 'registration':return ABI.encodeFunctionResult('getPool',[p.poolId]);
 case 'factory':case 'token0':case 'token1':return ABI.encodeFunctionResult(s.role,[p[s.role]]);
 case 'fee':return ABI.encodeFunctionResult('fee',[100]);
 case 'tick_spacing':return ABI.encodeFunctionResult('tickSpacing',[1]);
 case 'slot0':return slot(p.venue).encodeFunctionResult('slot0',[2n**96n,0,0,1,2,p.venue==='pancakeswap-v3'?65536:1,true]);
 case 'liquidity':return ABI.encodeFunctionResult('liquidity',[p.venue==='pancakeswap-v3'?0:2n**127n]);
 case 'lm_pool':return ABI.encodeFunctionResult('lmPool',[opaque]);
 default:throw Error('unexpected_fixture');
 }
}
async function run({mutate=(s,v)=>v,start=t0,waitScale=1}={}){
 const m=buildManifest(),calls=[],durable=[];let t=start;
 const a=await observe(async q=>{
  const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(q);
  return {kind:'result',result:mutate(s,structuredClone(fixture(s,m)))};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);return {a,m,calls};
}
test('Fixed 26-read two-control manifest, prior low-fee identity and exact canonical getter selectors',()=>{
 const m=buildManifest(),roles=['factory','token0','token1','fee','tick_spacing','slot0','liquidity'];assert.equal(m.limits.maxOriginReads,26);assert.equal(LIMITS.minPaceMs,535);assert.equal(m.head.number,'77557033');
 assert.deepEqual(m.pools.map(p=>p.poolId),['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38']);
 assert.deepEqual(m.requests.map(r=>r.role),['chain','pre_header','factory_code','factory_code','pool_code','pool_code','decimals','decimals','registration','registration',...roles,...roles,'lm_pool','post_header']);
 for(const s of m.requests.filter(r=>r.method==='eth_call')){
  assert.equal(s.params[1],m.head.hash);assert.ok(m.pools.some(p=>[p.poolId,p.factory,p.token0,p.token1].includes(s.params[0].to)));
  const p=m.pools.find(p=>p.poolId===s.poolId);
  if(s.role==='registration')assert.deepEqual([...ABI.decodeFunctionData('getPool',s.params[0].data)].map(String).map(x=>x.toLowerCase()),[p.token0,p.token1,'100']);
  if(s.role==='slot0')assert.equal(s.params[0].data,slot(p.venue).encodeFunctionData('slot0',[]));
 }
 assert.ok(m.requests.every(r=>!JSON.stringify(r.params).includes(opaque)));
 const p=m.pools[0].poolId;m.pools[0].poolId=zero;assert.equal(buildManifest().pools[0].poolId,p);
});
test('Full mock transport with actual prior archived code retains raw state, distinct protocol fee width and opaque LM address',async()=>{
 const {a,m,calls}=await run();assert.equal(calls.length,26);assert.equal(a.status,'observed_historical_lowfee_control_state_only');assert.equal(a.failure,null);assert.equal(a.projection.reconciledPools,2);assert.equal(a.projection.rawRetainedGetterReads,15);assert.deepEqual(replay(a,m),a);
 const [u,p]=a.projection.rows;assert.equal(u.slot0.feeProtocol,1);assert.equal(p.slot0.feeProtocol,65536);assert.equal(u.activeLiquidity,String(2n**127n));assert.equal(p.activeLiquidity,'0');
 assert.equal(u.standardMarginalInputsPresent,true);assert.equal(p.standardMarginalInputsPresent,false);assert.equal(u.lmPoolAddress,null);assert.equal(p.lmPoolAddress,opaque);assert.equal(p.externalLmHookPointerPresent,true);
 assert.ok(calls.every(r=>!JSON.stringify(r.params).includes(opaque)));
 for(const k of ['sourceBytecodeEquivalence','tokenBehaviorVerified','externalLmHookVerified','feeContextIndependentlyVerified','tradableDepthVerified','currentVerified','quoteAttempted','candidateEligible','executable'])assert.equal(a[k],false);
});
test('Code mismatch on any factory or pool stops before first identity getter, raw partial evidence withheld',async()=>{
 const flip=v=>v.slice(0,2)+(v[2]==='0'?'1':'0')+v.slice(3);
 for(const id of [3,4,5,6]){
  const {a,calls}=await run({mutate:(s,v)=>s.id===id?flip(v):v});assert.equal(calls.length,id);assert.equal(a.failure.reason,'runtime_fingerprint_mismatch');assert.equal(a.projection.rawRetainedGetterReads,0);assert.equal(a.projection.rows,null);
 }
});
test('Canonical identity, precision, registration, fee, spacing and venue-specific slot width checked, no substitutes',async()=>{
 const invalidUni=slot('pancakeswap-v3').encodeFunctionResult('slot0',[2n**96n,0,0,1,2,65536,true]);
 for(const [id,raw,reason] of [[7,ABI.encodeFunctionResult('decimals',[6]),'precision_mismatch'],[9,ABI.encodeFunctionResult('getPool',[zero]),'registration_mismatch'],[11,ABI.encodeFunctionResult('factory',[zero]),'pool_identity_mismatch'],[12,ABI.encodeFunctionResult('token0',[zero]),'pool_identity_mismatch'],[14,ABI.encodeFunctionResult('fee',[500]),'pool_identity_mismatch'],[15,ABI.encodeFunctionResult('tickSpacing',[10]),'pool_identity_mismatch'],[16,invalidUni,'abi_invalid']]){
  const {a,calls}=await run({mutate:(s,v)=>s.id===id?raw:v});assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.rows,null);
 }
});
test('Uninitialized or zero liquidity stays explicit; terminal header invalid withholds all raw state rows',async()=>{
 const empty=await run({mutate:(s,v)=>s.role==='slot0'?slot(s.venue).encodeFunctionResult('slot0',[0,0,0,0,0,0,false]):v});
 assert.ok(empty.a.projection.rows.every(r=>r.slot0.sqrtPriceX96==='0'&&r.standardMarginalInputsPresent===false));
 const {a,calls}=await run({mutate:(s,v)=>s.role==='post_header'?{...v,gasUsed:'0x0'}:v});
 assert.equal(calls.length,26);assert.equal(a.failure.reason,'header_reconstruction_mismatch');assert.equal(a.projection.rawRetainedGetterReads,15);assert.equal(a.projection.rows,null);assert.equal(a.projection.reconciledPools,0);
});
test('Scope mutation and expired/pacing authorization stop before new read; no arbitrary error bodies',async()=>{
 let calls=0;const m=buildManifest();m.requests[3].params[0]=opaque;
 await assert.rejects(observe(async()=>{calls++;},{m,approvedSHA:sha(bytes(m)),now:()=>t0}),/manifest_scope/);
 const good=buildManifest();await assert.rejects(observe(async()=>{calls++;},{m:good,approvedSHA:sha(bytes(good)),now:()=>Date.parse(END)}),/start_window_closed/);assert.equal(calls,0);
 const bad=await run({waitScale:0});assert.equal(bad.calls.length,1);assert.equal(bad.a.failure.reason,'fixed_acquisition_incomplete');assert.equal(bad.a.projection.rows,null);
 const error=await run({mutate:()=>{throw Error('arbitrary_error_secret')}});assert.equal(error.a.failure.reason,'transport_failed');assert.doesNotMatch(JSON.stringify(error.a),/arbitrary_error_secret/);
});
test('Replay tampering and provider envelope mutations fail closed',async()=>{
 const {a,m}=await run(),s=m.requests[0];
 assert.deepEqual(classifyRpcEnvelope({jsonrpc:'2.0',id:1,result:'0x2105'},s),{kind:'result',result:'0x2105'});
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:1,error:{code:-1}},s),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(s,{kind:'result',result:'x'.repeat(LIMITS.maxResponseBytes)},new Date(t0).toISOString(),new Date(t0).toISOString()),/response_too_large/);
 const b=structuredClone(a);b.projection.rows[0].activeLiquidity='0';assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
 const c=structuredClone(a);c.journal[0].method='eth_getCode';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,m),/journal_scope/);
 assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);
});
