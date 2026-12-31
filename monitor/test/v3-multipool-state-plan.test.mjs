import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {buildMultipoolPreflightPlan,inspectMultipoolPreflight,buildMultipoolStatePlan,inspectMultipoolState,MULTIPOOL_TOPOLOGY_SHA256} from '../v3-multipool-state-plan.mjs';
// EXPLICITLY synthetic contract getter fixtures; historical header reused only as
// fixed schema/cohort reference, no live state assertion or runtime equivalence.
const file=new URL('../../docs/evidence/base-2026-12-31-v3-dual-exact-logs-result.json.gz',import.meta.url);
const archived=JSON.parse(gunzipSync(readFileSync(file),{maxOutputLength:4*1024*1024}));
const header=archived.journal.find(r=>r.method==='eth_getBlockByNumber'&&BigInt(r.params[0])===77474371n).result;
const abi=new Interface(['function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function feeAmountTickSpacing(uint24) view returns(int24)','function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function lmPool() view returns(address)']);
const slot={ 'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)']), 'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)'])};
function fixture(plan,{badPool=null,pace=520,changedRuntime=null}={}){
 const byId=new Map(plan.pools.map(p=>[p.poolId,p]));let t=Date.parse('2026-12-31T03:00:00Z');
 return plan.schedule.map(s=>{
  let result;const p=byId.get(s.scopeId.split(':')[0]);
  if(s.role==='chain')result='0x2105';else if(s.role==='header')result=header;
  else if(s.method==='eth_getCode')result=s.scopeId===changedRuntime?'0x6001':'0x6000';
  else if(s.role==='slot')result=slot[p.venue].encodeFunctionResult(s.fn,[sqrtPriceAtTick(-1234),-1234,0,1,1,0,true]);
  else {let v=s.expected;if(s.fn==='FLASHLOAN_PREMIUM_TOTAL')v=5;if(s.fn==='feeAmountTickSpacing')v=s.scopeId.endsWith(':100')?1:10;
   if(s.fn==='tickSpacing')v=p.feePips===100?1:10;if(s.fn==='liquidity')v=p.poolId===badPool?0:1000000000n;
   if(s.fn==='lmPool')v='0x'+'0'.repeat(40);if(s.fn==='tickBitmap')v=0n;if(s.fn==='getPopulatedTicksInWord')v=[];
   result=abi.encodeFunctionResult(s.fn,[v]);}
  const row={id:s.id,method:s.method,params:s.params,startedAt:new Date(t).toISOString(),finishedAt:new Date(t+10).toISOString(),result};t+=10+pace;return row;
 });
}
test('fixed reviewed eight additional pools and deduplicated direct schedule, network disabled',()=>{
 const d=buildMultipoolPreflightPlan();assert.equal(d.pools.length,8);assert.equal(d.assets.length,3);
 assert.equal(d.schedule.length,89);assert.equal(d.topologySHA256,MULTIPOOL_TOPOLOGY_SHA256);assert.equal(d.quoteSourceSHA256,null);assert.equal(d.networkAuthorized,false);assert.equal(d.executable,false);
 assert.equal(d.schedule.filter(r=>r.role==='factory_spacing').length,4);
 const journal=fixture(d),p=inspectMultipoolPreflight(journal);assert.equal(p.strictPacingPassed,true);assert.equal(p.observed.filter(r=>r.snapshot!==null).length,8);
 const phase=buildMultipoolStatePlan(journal);assert.equal(phase.schedule.length,137);assert.equal(phase.networkAuthorized,false);
 const state=inspectMultipoolState(journal,fixture(phase));assert.equal(state.observed.filter(r=>r.status==='state_observed').length,8);assert.equal(state.currentVerified,false);
 assert.deepEqual(Object.values(phase.words).map(w=>w.length),Array(8).fill(3));
});
test('synthetic bad pool retained as unavailable; no zero snapshot or expanded bitmap scope',()=>{
 const d=buildMultipoolPreflightPlan(),badPool=d.pools[0].poolId,j=fixture(d,{badPool});const p=inspectMultipoolPreflight(j);assert.equal(p.observed[0].status,'unavailable');assert.equal(p.observed[0].snapshot,null);
 const s=buildMultipoolStatePlan(j);assert.equal(Object.hasOwn(s.words,badPool),false);assert.equal(s.schedule.length,131);const result=inspectMultipoolState(j,fixture(s));assert.equal(result.observed[0].snapshot,null);assert.equal(result.observed[0].status,'unavailable');
});
test('scope, bad pacing, partial journal, missing header, and independently changed runtime withhold',()=>{
 const d=buildMultipoolPreflightPlan(),j=fixture(d);const bad=structuredClone(j);bad[2].params[0].to='0x'+'1'.repeat(40);assert.throws(()=>inspectMultipoolPreflight(bad),/receipt_scope_mismatch/);
 assert.throws(()=>buildMultipoolStatePlan(fixture(d,{pace:499})),/preflight_contract_failed/);
 assert.throws(()=>buildMultipoolStatePlan(j.slice(0,-1)),/preflight_contract_failed/);
 const s=buildMultipoolStatePlan(j),state=inspectMultipoolState(j,fixture(s,{changedRuntime:d.pools[0].poolId}));assert.equal(state.observed[0].status,'unavailable');assert.equal(state.observed[0].snapshot,null);
});
import {deriveMultipoolStage,collectMultipoolStage} from '../v3-multipool-state-runner.mjs';
import {buildV3MarketScope} from '../v3-market-scope.mjs';
import {keccak256} from 'ethers';
function syntheticQuote(plan){
 const topology=buildV3MarketScope(plan.scopeId),poolMeta=Object.fromEntries(topology.pools.map(p=>[p.poolId,{venue:p.venue,feePips:p.feePips,token0:p.token0,token1:p.token1,runtimeKeccak256:keccak256('0x6000'),tickSpacing:p.feePips===100?1:10}]));
 return {status:'observed',executable:false,currentVerified:false,canonicalRecheckMatched:true,head:plan.head,rows:topology.rows,poolMeta};
}
test('injected runner stops on failure and does not substitute source runtime, synthetic only',async()=>{
 const plan=buildMultipoolPreflightPlan(),quote=syntheticQuote(plan),r=fixture(plan);
 let t=Date.parse('2026-12-31T03:00:00Z'),n=0;
 const good=await collectMultipoolStage({stage:'preflight',quote,read:async req=>r[n++].result,wait:async ms=>{t+=ms},now:()=>t});
 assert.equal(good.status,'observed');assert.equal(good.requests,89);assert.equal(good.decoded.strictPacingPassed,true);
 n=0;t=Date.parse('2026-12-31T03:00:00Z');
 const failed=await collectMultipoolStage({stage:'preflight',quote,read:async req=>{n++;if(n===7)throw Object.assign(Error('test_stop'),{safeCode:'test_stop'});return r[n-1].result;},wait:async ms=>{t+=ms},now:()=>t});
 assert.equal(failed.requests,7);assert.equal(failed.status,'partial_or_unavailable');assert.equal(failed.decoded.observed.filter(x=>x.snapshot!==null).length,0);
 const wrong=structuredClone(quote);wrong.poolMeta[plan.pools[0].poolId].runtimeKeccak256=keccak256('0x6001');
 assert.throws(()=>deriveMultipoolStage({stage:'state',quote:wrong,preflightJournal:good.journal}),/quote_state_runtime_or_spacing_mismatch/);
});
