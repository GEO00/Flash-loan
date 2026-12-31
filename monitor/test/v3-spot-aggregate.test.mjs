import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {buildFixedCalls,decodeAggregate} from '../v3-state-aggregate.mjs';
import {buildSpotAggregatePlan,decodeSpotAggregate} from '../v3-spot-aggregate-plan.mjs';
import {verifyPriorAggregateSpotSubset} from '../v3-spot-aggregate-replay.mjs';
const path=new URL('../../docs/evidence/base-2026-12-31-v3-state-aggregate-result.json.gz',import.meta.url);
const archived=JSON.parse(gunzipSync(readFileSync(path),{maxOutputLength:2*1024*1024}));
const key=(a,b)=>a.toLowerCase()+'|'+b.toLowerCase();
const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
// Synthetic subset envelope assembled from actual archived getter return bytes;
// this is NOT an observed smaller aggregate call.
function fixture(){
 const p=buildSpotAggregatePlan('stable_two_pool_spot_v1'),h=p.blocks[0],old=archived.journal.find(r=>r.method==='eth_call'&&r.params[1]===h.hash),rows=decodeAggregate(h.number,old.result),fixed=buildFixedCalls(),map=new Map(fixed.map((c,i)=>[key(c.target,c.callData),i]));
 return {p,h,selected:p.subcalls.map(c=>rows[map.get(key(c.target,c.callData))])};
}
const envelope=(h,rows)=>abi.encodeFunctionResult('multicall',[h.number,rows.map(r=>[r.success,r.gasUsed,r.returnData])]);
test('fixed plans use exact heads, selectors, bounded chunks and no network authority',()=>{
 const stable=buildSpotAggregatePlan('stable_two_pool_spot_v1'),weth=buildSpotAggregatePlan('weth_two_pool_spot_v1'),twelve=buildSpotAggregatePlan('twelve_pool_spot_v1');
 assert.equal(stable.subcalls.length,16);assert.equal(stable.schedule.length,19);assert.equal(weth.subcalls.length,16);assert.equal(weth.schedule.length,13);assert.equal(twelve.subcalls.length,87);assert.equal(twelve.schedule.length,20);
 assert.deepEqual(twelve.chunks.map(c=>c.subcallCount),[24,24,24,15]);assert.ok(twelve.chunks.every(c=>c.nominalSubcallGasLimit<=12000000));
 assert.ok([stable,weth,twelve].every(p=>p.executable===false&&p.networkAuthorized===false));assert.throws(()=>buildSpotAggregatePlan('arbitrary'),/unknown_spot_aggregate_profile/);
});
test('synthetic minimal aggregate envelope validates only pending spot fields, not independent evidence',()=>{
 const {p,h,selected}=fixture(),r=decodeSpotAggregate(p,h.number,[envelope(h,selected)]);assert.equal(r.status,'decoded_spot_fields_pending_independent_receipts');
 assert.equal(r.spot.length,2);assert.equal(r.callerAttested,false);assert.equal(r.currentVerified,false);assert.equal(r.executable,false);
});
test('synthetic malformed count, gas, revert, head, calldata and field mismatches withhold',()=>{
 const {p,h,selected}=fixture(),r=structuredClone(p);r.subcalls[0].target='0x'+'f'.repeat(40);
 assert.equal(decodeSpotAggregate(r,h.number,[envelope(h,selected)]).status,'withheld');
 for(const rows of [selected.slice(1),selected.map((x,i)=>i===0?{...x,success:false}:x),selected.map((x,i)=>i===0?{...x,gasUsed:'10000000'}:x),selected.map((x,i)=>i===0?{...x,returnData:'0x'+'0'.repeat(64)}:x)]){
  const out=decodeSpotAggregate(p,h.number,[envelope(h,rows)]);assert.equal(out.status,'withheld');assert.deepEqual(out.spot,[]);assert.equal(out.executable,false);
 }
 assert.equal(decodeSpotAggregate(p,h.number,[envelope({number:'1'},selected)]).status,'withheld');
 assert.equal(decodeSpotAggregate(p,'1',[envelope(h,selected)]).status,'withheld');
});
test('actual complete old stable 28-subcall aggregate replay, exact 48 selected spot getter bytes',async()=>{
 const r=await verifyPriorAggregateSpotSubset();assert.deepEqual(r,JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-spot-aggregate-subset.json',import.meta.url))));
 assert.equal(r.priorFullAggregateMatchedSubcalls,84);assert.equal(r.selectedSpotRawMatches,48);assert.equal(r.blocks.length,3);assert.equal(r.proposedSpotSubsetExecuted,false);assert.equal(r.independentAggregatePoolRuntimeObserved,false);assert.equal(r.executable,false);
});
