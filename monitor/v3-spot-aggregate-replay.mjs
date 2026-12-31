// Extract spot-only subset from prior immutable 28-call stable aggregate receipts.
// No new subset acquisition: old complete aggregate+direct replay first.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildFixedCalls,decodeAggregate,verifyHistoricalParity,RESULT_SHA,RESULT_GZIP_SHA,JOURNAL_SHA} from './v3-state-aggregate.mjs';
import {buildSpotAggregatePlan,decodeSpotFields} from './v3-spot-aggregate-plan.mjs';
import {v3ReceiptSHA256} from './v3-state-delta.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)};
const dir=new URL('../docs/evidence/',import.meta.url),key=(to,data)=>to.toLowerCase()+'|'+data.toLowerCase();
const oldState={rawSHA256:'a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886',gzipSHA256:'81c6c2cda5d7e8f309ded73d00cbd0d77d026bee0b673b27cd875bd0f4e182c1'};
function pinnedGzip(name,gzSHA,rawSHA){
 const z=readFileSync(new URL(name,dir));ensure(sha(z)===gzSHA,'gzip_digest_mismatch');const r=gunzipSync(z,{maxOutputLength:2*1024*1024});ensure(sha(r)===rawSHA,'raw_digest_mismatch');return JSON.parse(r);
}
export async function verifyPriorAggregateSpotSubset(){
 const proof=await verifyHistoricalParity();ensure(proof.status==='exact_state_getter_parity'&&proof.matchedSubcalls===84&&proof.blocks===3,'prior_aggregate_not_verified');
 const aggregate=pinnedGzip('base-2026-12-31-v3-state-aggregate-result.json.gz',RESULT_GZIP_SHA,RESULT_SHA);
 const direct=pinnedGzip('base-2026-12-31-v3-local-state-result.json.gz',oldState.gzipSHA256,oldState.rawSHA256);
 const plan=buildSpotAggregatePlan('stable_two_pool_spot_v1'),fixed=buildFixedCalls(),priorIndex=new Map(fixed.map((c,i)=>[key(c.target,c.callData),i]));
 ensure(priorIndex.size===28,'prior_duplicate_call');const chosen=plan.subcalls.map(s=>{const i=priorIndex.get(key(s.target,s.callData));ensure(Number.isInteger(i),'prior_slot_missing');return i;});
 ensure(new Set(chosen).size===16,'subset_scope_mismatch');
 const blocks=[];let matched=0;
 for(const h of plan.blocks){
  const a=aggregate.journal.find(r=>r.method==='eth_call'&&r.params[1]===h.hash),original=decodeAggregate(h.number,a.result);
  const matchingDirect=direct.journal.filter(r=>r.method==='eth_call'&&r.params[1]===h.hash),selected=[];
  for(const [index,i] of chosen.entries()){
   const spec=plan.subcalls[index],d=matchingDirect.filter(r=>key(r.params[0].to,r.params[0].data)===key(spec.target,spec.callData));
   ensure(d.length===1&&d[0].result===original[i].returnData,'aggregate_direct_raw_mismatch');matched++;
   selected.push({index,returnData:original[i].returnData,gasUsed:original[i].gasUsed,aggregateSubcallIndex:i,directJournalId:d[0].id,directReceiptSHA256:v3ReceiptSHA256(d[0])});
  }
  const decoded=decodeSpotFields(plan,h,selected),snapshot=direct.snapshots.find(s=>s.head.hash===h.hash);
  const spot=decoded.spot.map(s=>{
   const r=snapshot.pools.find(p=>p.pool.toLowerCase()===s.poolId),slotSpec=plan.subcalls.find(p=>p.scopeId===s.poolId&&p.fn==='slot0');
   ensure(r&&r.sqrtPriceX96===s.sqrtPriceX96&&Number(r.tick)===s.tick&&Number(r.tickSpacing)===s.tickSpacing&&Number(r.fee)===s.feePips,'selected_spot_mismatch');
   return {...s,sourceType:'historical_aggregate_spot_subset_exact_direct_bytes',metadataReceiptSHA256:oldState.rawSHA256,directSlotReceiptSHA256:selected[slotSpec.index].directReceiptSHA256,aggregateReceiptSHA256:v3ReceiptSHA256(a),observedDirectPoolRuntimeHash:snapshot.codeHashes[r.pool],observedAggregateRuntimeHash:aggregate.codeHash,independentDirectRawBytesMatched:true,callerAttested:false,currentVerified:false,executable:false};
  });
  blocks.push({head:h,rawMatchedSubcalls:selected.length,selectedSubcalls:selected.map(({index,aggregateSubcallIndex,directJournalId,directReceiptSHA256,gasUsed})=>({index,aggregateSubcallIndex,directJournalId,directReceiptSHA256,gasUsed})),spot});
 }
 ensure(matched===48&&blocks.length===3,'subset_count_mismatch');
 return {schemaVersion:1,status:'prior_full_aggregate_spot_subset_byte_matched',source:'existing_28_call_stable_two_pool_aggregate_not_new_spot_capture',aggregateRawSHA256:RESULT_SHA,aggregateJournalSHA256:JOURNAL_SHA,directRawSHA256:oldState.rawSHA256,planSHA256:plan.planSHA256,priorFullAggregateObservedRequests:aggregate.requests,priorFullAggregateMatchedSubcalls:proof.matchedSubcalls,selectedSpotSubcallsPerHead:chosen.length,selectedSpotRawMatches:matched,blocks,proposedSpotPlanOriginReads:plan.schedule.length,proposedSpotSubsetExecuted:false,providerCompletenessProven:false,sourceBytecodeEquivalence:false,independentAggregatePoolRuntimeObserved:false,currentVerified:false,executable:false};
}
