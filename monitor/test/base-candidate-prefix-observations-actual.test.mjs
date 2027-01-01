import test from 'node:test';
import assert from 'node:assert/strict';
import {readPinnedCandidatePrefixInputs,buildCandidatePrefixObservations,projectCandidatePrefixFixture} from '../base-candidate-prefix-observations.mjs';

const falseKeys=['transactionBodyRootVerified','transactionPrestateVerified','fullStateVerified','unloggedChangesRuledOut','hookStorageAtTransactionVerified','tokenBalancesAtTransactionVerified','actualHistoricalCallModeVerified','fullInputVerified','permissionlessSettlementVerified','allInProfitVerified','profitDetermined','candidateEligible','currentVerified','executable'];
const assertWithheld=r=>{for(const k of falseKeys)assert.equal(r[k],false,k)};
test('actual verified two-block prefix observation: V4 conditional tuple and 32 ALTBC endpoint words reconcile',()=>{
 const r=buildCandidatePrefixObservations();
 assert.equal(r.sourceType,'actual_root_verified_emitted_state_prefix_observations');assert.equal(r.receiptContentsRootVerified,true);assert.equal(r.newRpcRequests,0);
 assert.equal(r.totalReceiptBlockRows,107);assert.equal(r.totalReceiptBlockLogs,251);assertWithheld(r);
 assert.deepEqual(r.blockScopes.map(b=>[b.number,b.receiptCount,b.logCount,b.index]),[['77428676',49,100,47],['77428677',58,151,39]]);
 assert.deepEqual(r.firstCandidate.v3.scopedLogCounts,{before:0,target:1,after:0});
 assert.deepEqual(r.firstCandidate.v4.scopedLogCounts,{before:1,target:1,after:0});assert.equal(r.firstCandidate.v4.hookEmittedLogCount,0);
 assert.deepEqual(r.firstCandidate.v4.lastPriorEmittedTuple,{transactionIndex:17,logIndex:34,amount0:'-415340717171533807616',amount1:'31654631',sqrtPriceX96:'21870293596210261576270',liquidity:'394797514500911613',tick:-302070,fee:100});
 assert.ok(Object.values(r.firstCandidate.v4.conditionalTupleMatches).every(x=>x===true));
 assert.equal(r.firstCandidate.v4.nominalV4FixedInputParentMinusTarget,'873');assert.equal(r.firstCandidate.v4.nominalV4FixedInputEndMinusTarget,'-41');
 const [p1,p2]=r.secondCandidate.altbcPools;
 assert.equal(r.secondCandidate.endpointWordMatches,32);
 assert.deepEqual(p1.eventEmittedSwapCounts,{before:1,target:1,after:1});assert.deepEqual(p2.eventEmittedSwapCounts,{before:2,target:1,after:0});
 assert.deepEqual([p1,p2].map(p=>[p.parentLastEmittedCheckpoint.transactionIndex,p.parentLastEmittedCheckpoint.curveLogIndex,p.lastPriorEmittedCheckpoint.transactionIndex,p.lastPriorEmittedCheckpoint.curveLogIndex,p.targetEmittedCheckpoint.curveLogIndex,p.eventLastEmittedCheckpoint.transactionIndex,p.eventLastEmittedCheckpoint.curveLogIndex,p.parentGetterWordMatches,p.eventEndGetterWordMatches]),[[7,18,35,54,73,40,85,8,8],[3,8,15,34,78,39,78,8,8]]);
 assert.equal(p1.parentLastEmittedCheckpoint.recipient,'0x'+'0'.repeat(40));
 assert.deepEqual([p1,p2].map(p=>[p.endpointQuotes.parent.receiptOutputDeltaRaw,p.endpointQuotes.event.receiptOutputDeltaRaw,p.targetQuoteRecomputed]),[['-5295','384',false],['-25210','-20618',false]]);
});
test('fixture seam rejects unknown scoped topics, manager key substitution, curve corruption, reorder and endpoint mutation',()=>{
 const input=readPinnedCandidatePrefixInputs(),f=projectCandidatePrefixFixture(input);
 assert.equal(f.sourceType,'synthetic_fixture_prefix_projection');assert.equal(f.receiptContentsRootVerified,false);assert.equal(f.completeScopedEmittedHistoryOnly,false);assert.equal(f.provenance,null);assertWithheld(f);
 const cases=[
  [x=>{x.blocks[0].receipts[17].logs.find(l=>Number(BigInt(l.logIndex))===34).topics[0]='0x'+'f'.repeat(64)},/unknown_or_malformed_scoped_event/],
  [x=>{x.blocks[0].receipts[17].logs.find(l=>Number(BigInt(l.logIndex))===34).topics[1]='0x'+'f'.repeat(64)},/scoped_swap_key_or_indexed_address/],
  [x=>{x.blocks[1].receipts[35].logs.find(l=>Number(BigInt(l.logIndex))===54).data='0x'},/unknown_or_malformed_scoped_event/],
  [x=>{x.blocks[1].receipts[35].logs.find(l=>Number(BigInt(l.logIndex))===54).topics[0]='0x'+'f'.repeat(64)},/unknown_or_malformed_scoped_event/],
  [x=>{x.blocks[1].receipts[39].logs.reverse()},/raw_log_metadata_or_order/],
  [x=>{x.second.event_pool1_x.packedFloatWord='0'},/altbc_endpoint_emitted_value_mismatch/],
  [x=>{x.second.parent_pool1_simSwap.receiptOutputDeltaRaw='0'},/altbc_endpoint_quote_scope_mismatch/],
  [x=>{x.conditional.v4.conditionalExactInputStart.minimumSqrtPriceX96='1'},/conditional_start_tuple_mismatch/],
  [x=>{x.first.parent.blockHash=x.blocks[0].head.hash},/first_endpoint_anchor/],
  [x=>{x.blocks[0].receipts[47].logs[0].address='0xb0b24b89db0dafbe43c5b40226b63a179f592880'},/unknown_hook_emitted_event/]
 ];
 for(const [mutate,expected] of cases){const x=structuredClone(input);mutate(x);assert.throws(()=>projectCandidatePrefixFixture(x),expected)}
});
