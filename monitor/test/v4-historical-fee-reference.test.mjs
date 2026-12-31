import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildManifest,observe,replay,bytes,sha,START,ABI,PROXY,IMPL,IMPL_SLOT,feeScenarioRows,nextRequest} from '../v4-historical-fee-reference.mjs';
import {analyzeFixedForkCosts} from '../v4-fork-cost-analysis.mjs';
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-published-cost-reference-result.json.gz',import.meta.url))));
test('exact 22 source-qualified historical reads, unique paid gas and no unknown target',()=>{
 const m=buildManifest();assert.equal(m.requests.length,22);assert.equal(m.assumedUnsignedBytes,128);assert.deepEqual(m.gasUnits,{parent:['367916','367923','367900'],event:['367942','367923']});
 assert.equal(m.requests.filter(s=>s.role==='operator_fee').length,5);
 assert.equal(m.requests.filter(s=>s.role==='l1_upper_bound').length,2);
 for(const r of m.requests){if(r.method==='eth_call'){assert.equal(r.params[0].to,PROXY);const d=ABI.parseTransaction({data:r.params[0].data});if(r.role==='operator_fee')assert.equal(String(d.args[0]),r.gasUnits);if(r.role==='l1_upper_bound')assert.equal(d.args[0],128n)}}
 assert.equal(m.proxySourceRuntimeVerified,false);assert.equal(m.actualUnsignedTxByteLengthVerified,false);assert.equal(m.actualAllInCostVerified,false);
});
async function mock(m,mutate){
 let time=Date.parse(START)+1,calls=0;
 const r=await observe(async s=>{
  calls++;let x;
  if(s.method==='eth_chainId')x='0x2105';
  else if(s.method==='eth_getBlockByNumber')x=prior.journal.find(r=>r.method===s.method&&r.params[0]===s.params[0]).result;
  else if(s.method==='eth_getStorageAt')x='0x'+'0'.repeat(24)+IMPL.slice(2);
  else x='0x6000';
  return {kind:'result',result:mutate?mutate(s,structuredClone(x)):structuredClone(x)};
 },{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>time,wait:async ms=>{time+=ms}});
 return {r,calls}
}
test('exact prior historical header fixtures, wrong proxy target and implementation runtime stop before fee',async()=>{
 const m=buildManifest(),a=await mock(m);assert.equal(a.calls,6);assert.equal(a.r.gates.parentDataReadsMatched,2);assert.equal(a.r.failure.reason,'implementation_runtime_mismatch');assert.equal(a.r.projection,null);assert.deepEqual(replay(a.r,m),a.r);
 const b=await mock(m,(s,x)=>s.id===5?'0x'+'0'.repeat(64):x);assert.equal(b.calls,5);assert.equal(b.r.failure.reason,'implementation_slot_mismatch');assert.equal(b.r.projection,null);
 const c=await mock(m,(s,x)=>s.id===2?{...x,baseFeePerGas:'0x0'}:x);assert.equal(c.calls,2);assert.equal(c.r.failure.reason,'header_mismatch');assert.equal(c.r.projection,null);
 const j=structuredClone(a.r.journal.slice(0,2));j[1].startedAt=j[0].finishedAt;assert.throws(()=>nextRequest(j,a.r.startedAt,a.r.finishedAt),/journal_timing/);
});
test('fee projection arithmetic with explicitly synthetic getter amounts, zero operator legitimate, absent operator not zero',()=>{
 const p=analyzeFixedForkCosts(),heads={parent:{l1UpperBoundWei:'12000000000',operatorFeesWei:{'367916':'0','367923':'0','367900':'0'}},event:{l1UpperBoundWei:'10000000000',operatorFeesWei:{'367942':'1','367923':'1'}}};
 const rows=feeScenarioRows(p,heads);assert.equal(rows.length,7);assert.equal(rows[0].operatorGetterReferenceWei,'0');assert.equal(rows[4].operatorGetterReferenceWei,'1');assert.equal(rows.every(x=>BigInt(x.historicalBasePlusFeeScenarioDeltaUnits)<0n&&x.actualL1FeeWei===null&&x.actualOperatorFeeWei===null&&x.actualAllInCostWei===null),true);
 delete heads.parent.operatorFeesWei['367900'];assert.throws(()=>feeScenarioRows(p,heads),/invalid_fee_reference/);
});
