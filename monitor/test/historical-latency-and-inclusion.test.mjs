import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHistoricalLatencyReport,timingStats} from '../historical-latency-and-inclusion.mjs';

test('timing statistics preserve sample denominators, empty status and nearest-rank p95',()=>{
 assert.deepEqual(timingStats([]),{samples:0,minMs:null,medianMs:null,p95Ms:null,maxMs:null,sumMs:null});
 assert.deepEqual(timingStats([4,2,3,1]),{samples:4,minMs:1,medianMs:2.5,p95Ms:4,maxMs:4,sumMs:10});
 assert.throws(()=>timingStats([-1]));assert.throws(()=>timingStats([NaN]));
});
const actual=await buildHistoricalLatencyReport({benchmarkRepeats:0});
test('actual direct and aggregate trials replay all attempts as superseded, no fabricated live inclusion',()=>{
 const a=actual.directQuoteTrial,b=actual.liveAggregateStateTrial;
 assert.deepEqual(a.attempts.map(r=>r.durationMs),[535,484,484]);assert.deepEqual(a.attempts.map(r=>r.observedHeadsAdvanced),[2,2,2]);
 assert.equal(a.cadence.notifications,9);assert.equal(a.cadence.interarrival.samples,8);assert.equal(a.cadence.interarrival.medianMs,198);assert.equal(a.supersededAtCompletion,3);assert.equal(a.sameLatestObservedHeadAtCompletion,0);
 assert.deepEqual(b.attempts.map(r=>r.durationMs),[296,414,297]);assert.deepEqual(b.attempts.map(r=>r.observedHeadsAdvanced),[1,2,1]);
 assert.equal(b.acquisitionLatency.medianMs,290.234);assert.equal(b.arithmeticLatency.medianMs,1.437);assert.equal(b.quotedRows,6);assert.equal(b.supersededRows,6);assert.equal(b.sameHeadRows,0);
 assert.equal(a.actualInclusionObserved,false);assert.equal(b.actualInclusionObserved,false);
});
test('actual bounded subscription cohorts preserve separate notification denominators and no completeness claim',()=>{
 const s=actual.shockStream,c=actual.crossFamilyStream;
 assert.deepEqual([s.cadence.notifications,s.retainedLogNotifications,s.cadence.interarrival.samples,s.cadence.interarrival.medianMs,s.cadence.interarrival.p95Ms,s.provisionalTriggerCount],[570,551,569,199,253,2]);
 assert.deepEqual([c.cadence.notifications,c.retainedLogNotifications,c.cadence.interarrival.samples,c.cadence.interarrival.medianMs,c.cadence.interarrival.p95Ms,c.selectedAnchorCount],[10,6,9,208,263,2]);
 for(const x of [s,c]){assert.equal(x.cadence.gapTransitions,0);assert.equal(x.cadence.providerCompletenessProven,false);assert.equal(x.exactOpportunityPersistenceMeasured,false);}
});
test('historical V4 endpoint snapshots and nominal quote pacing are not continuous persistence or live latency',()=>{
 const v=actual.historicalV4Alternative;
 assert.equal(v.historicalTimestampSeparationSeconds,2);assert.deepEqual(v.conditionalForwardMarginalDifferencePartsPerBillion,{parent:'8181298',event:'2838847'});assert.deepEqual(v.positiveNominalQuoteRowsByHead,{parent:4,event:3});
 assert.deepEqual([v.stateStudy.retainedRequests,v.stateStudy.wallElapsedMs,v.quoteStudy.retainedRequests,v.quoteStudy.wallElapsedMs],[43,31638,45,33242]);
 assert.deepEqual([v.nominalQuoteLegElapsed.samples,v.nominalQuoteLegElapsed.medianMs,v.pacedThreeLegRowSpan.samples,v.pacedThreeLegRowSpan.medianMs],[36,123.5,12,1558.5]);
 assert.equal(v.actualPersistenceDurationMs,null);assert.equal(v.transactionImmediatePrestateVerified,false);assert.equal(v.continuousMarketPathObserved,false);
 assert.equal(actual.localV4Optimizer.parity.matchedNominalLegs,36);assert.equal(actual.localV4Optimizer.parity.matchedActualLocalLegs,21);
 assert.equal(actual.localV4Optimizer.productionLatencyVerified,false);assert.equal(actual.localV4Optimizer.cpuTiming,null);
 assert.ok(Object.values(actual.unavailableMetrics).every(x=>x===null));assert.equal(actual.currentVerified,false);assert.equal(actual.executable,false);
});
