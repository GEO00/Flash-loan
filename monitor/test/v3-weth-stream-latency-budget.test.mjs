import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWethStreamLatencyBudget} from '../v3-weth-stream-latency-budget.mjs';

const r=await buildWethStreamLatencyBudget();
test('actual pinned archived subset preserves measured versus censored head/log denominators and bloom evidence',()=>{
 assert.equal(r.captureDurationMs,117080);
 assert.deepEqual([r.observedHeads,r.headIntervalsWithObservedSuccessor,r.finalHeadRightCensored,r.finalHeadScopedLogCount],[570,569,1,0]);
 assert.deepEqual([r.allScopedAddressesBloomExcluded,r.possibleBloomMembership,r.observedNonemptyHeads,r.possibleBloomWithoutReturnedLogs],[451,118,113,5]);
 assert.deepEqual([r.scopedLogCountInIntervals,r.unmatchedScopedLogs,r.observedSwapLogs,r.observedOtherPoolEventLogs],[170,0,149,21]);
 assert.deepEqual([r.observedHeadsWithSwap,r.observedHeadsWithOtherPoolEvent,r.observedSwapOnlyHeads],[106,11,102]);
});
test('actual archived arrival timings distinguish first/last retained log from a prospective deadline',()=>{
 assert.deepEqual(r.firstRetainedLogLag,{samples:113,minMs:0,medianMs:4,p95Ms:18,maxMs:32});
 assert.deepEqual(r.lastRetainedLogLag,{samples:113,minMs:0,medianMs:4,p95Ms:32,maxMs:61});
 assert.deepEqual(r.budgetAfterFirst,{samples:113,minMs:81,medianMs:192,p95Ms:242,maxMs:304});
 assert.deepEqual(r.budgetAfterLast,{samples:113,minMs:61,medianMs:190,p95Ms:240,maxMs:304});
 assert.equal(r.firstAndLastBeforeNextObservedHead,113);
 assert.deepEqual(r.counterfactualBudgets.map(x=>x.strictlyBeforeNextAfterFirst),[113,113,113,113,113,110,107,102,37,2]);
 assert.deepEqual(r.counterfactualBudgets.map(x=>x.strictlyBeforeNextAfterLast),[113,113,113,113,113,106,105,101,36,2]);
 assert.ok(r.counterfactualBudgets.every(x=>x.sampledNonemptyHeads===113));
});
test('old independent aggregate comparator is not prospective verified state or profitable/inclusion result',()=>{
 const p=r.priorDistinctLiveAggregateTrial;
 assert.deepEqual([p.attempts,p.acquisition.medianMs,p.cpuArithmetic.medianMs,p.quotedRows,p.supersededRows,p.sameHeadRows,p.medianAcquisitionFitsHypotheticalAfterLast],[3,290.234,1.437,6,6,0,2]);
 assert.equal(r.rows.length,113);
 for(const k of ['currentVerified','candidateEligible','executable','providerCompletenessProven','poolStateUnchangedProven','receiptRootVerified','actualCounterfactualProcessingMeasured'])assert.equal(r[k],false);
 assert.equal(r.opportunityCount,null);
});
