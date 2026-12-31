import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildPublishedCaseBenchmark} from '../published-case-benchmark.mjs';

const evidence=new URL('../../docs/evidence/',import.meta.url),read=n=>readFileSync(new URL(n,evidence));
const actual=buildPublishedCaseBenchmark();
test('fixed selected published cases preserve all 11 source labels and actual receipt/log denominators',()=>{
 const q=actual.receiptCoverage;
 assert.equal(q.fixedCases,11);assert.equal(q.providerReceiptObserved,11);assert.equal(q.providerReceiptStatusSuccess,11);assert.equal(q.uniqueReconciledHeaders,11);
 assert.equal(q.totalEmittedLogs,69);assert.equal(q.totalRecognizedSwapLayouts,13);assert.equal(q.casesWithRecognizedSwapLayouts,7);assert.equal(q.casesWithoutRecognizedSwapLayouts,4);assert.equal(q.casesWithZeroEmittedLogs,3);assert.equal(q.independentReceiptTrieProofVerified,false);
 assert.deepEqual(actual.caseRows.map(r=>r.observed.logCount),[7,8,12,0,8,0,7,14,3,0,10]);
 assert.deepEqual(actual.caseRows.map(r=>r.observed.swapLayoutCount),[1,2,3,0,0,0,1,1,3,0,2]);
 assert.equal(new Set(actual.caseRows.map(r=>r.transactionHash)).size,11);
 assert.ok(actual.caseRows.every(r=>r.providerReceiptObserved===true&&r.sourceLabelIndependentlyValidated===false&&r.originalReproductionStatus==='not_recreated'&&r.allInProfitStatus==='unknown'&&r.executable===false));
});
test('source-excluded aggregator and matched control are not new classifier outcomes; unknown helpers remain unresolved',()=>{
 const row=id=>actual.caseRows.find(r=>r.caseId===id),control=row('aft2025-01'),excluded=row('aft2026-07'),helper=row('aft2026-05');
 assert.equal(control.category,'source_matched_no_swaps_control');assert.equal(control.observed.noEmittedLogs,true);assert.equal(control.disposition,'source_control_not_opportunity_denominator');
 assert.equal(excluded.category,'source_excluded_aggregator_control');assert.equal(excluded.observed.swapLayoutCount,1);assert.equal(excluded.disposition,'source_excluded_not_engine_false_positive_measure');
 assert.equal(helper.category,'unresolved_published_architecture_example');assert.equal(helper.observed.noRecognizedSwapLayout,true);assert.equal(helper.observed.noEmittedLogs,false);assert.equal(helper.observed.unclassifiedLogCount,4);
 for(const id of ['aft2026-04','aft2026-06'])assert.equal(row(id).disposition,'unresolved_helper');
 for(const id of ['aft2026-01','aft2026-02','aft2026-03','aft2026-05'])assert.equal(row(id).disposition,'unresolved');
});
test('specific blockers stay separate and do not imply historical behavior, realized profit, or case recreation',()=>{
 const row=id=>actual.caseRows.find(r=>r.caseId===id);
 const clipper=row('aft2026-08'),hooked=row('aft2026-09'),tybg=row('aft2025-02');
 assert.equal(clipper.category,'documented_signed_quote_clipper_blocker');assert.equal(clipper.staticReference.verifierMatchId,1530377);assert.equal(clipper.staticReference.historicalRuntimeVerified,false);assert.match(clipper.blockers[0],/signed\/expiring quote/);
 assert.equal(hooked.category,'nonzero_v4_hook_blocker');assert.equal(hooked.originalHookAddress,'0xf8c3f4243c4d8c02831a718a7978fd869f094300');
 assert.equal(tybg.category,'documented_custom_tybg_token_blocker');assert.match(tybg.blockers[0],/mutable transfer fees/);
 assert.deepEqual([clipper,hooked,tybg].map(r=>r.observedEmissionArithmetic.rawDifferenceUnits),['63932','438457378281','33336837894024']);
 assert.ok([clipper,hooked,tybg].every(r=>r.observedEmissionArithmetic.settlementVerified===false&&r.originalCaseRecreated===false));
});
test('alternate V4 nominal and local-fork counts are different scope, no profitable opportunity denominator',()=>{
 const a=actual.alternateV4,o=actual.originalCaseReproduction;
 assert.equal(a.sourceCaseId,'aft2026-09');assert.equal(a.originalHookedCaseRecreated,false);assert.equal(a.isSeparateFromPublishedReceiptDenominator,true);
 assert.deepEqual(a.nominalGrid,{plannedRows:12,completedRows:12,nominalLegResults:36,nominalGrossPositiveRows:7,positiveIllustrativeAfterCostRows:0,actualAllInProfitVerified:false});
 assert.deepEqual(a.localFork,{selectedNominalPositiveRows:7,successfulLocalCycles:7,exactLegOutputResults:21,negativeNominalRowsNotAttempted:5,allSevenHistoricalBaseFeeOnlyReferenceNegative:true,actualAllInBaseCostDetermined:false,actualLiveProfitDetermined:false,externalTransactionsSent:0});
 assert.equal(o.exactOriginalEconomicReproductionsRecorded,0);
 for(const k of ['eligibleOpportunityDenominator','profitVerifiedDenominator','marketWideRecall','marketWidePrecision','missedProfitableOpportunityCount','allInProfitabilityRate'])assert.equal(o[k],null);
 assert.equal(actual.marketWideRecallVerified,false);assert.equal(actual.actualAllInProfitVerified,false);assert.equal(actual.executable,false);
});
test('tampering with missing or altered exact receipt/quote/fork evidence refuses benchmark instead of returning zero',()=>{
 for(const name of ['base-2026-12-31-published-arb-cases-result.json.gz','base-2026-12-31-v4-published-cycle-quotes-journal.jsonl.gz','base-2026-12-31-v4-published-cycle-local-fork-recovery-v1-parent-result.json']){
  assert.throws(()=>buildPublishedCaseBenchmark(n=>n===name?Buffer.from('altered'):read(n)),/archive_digest/);
  assert.throws(()=>buildPublishedCaseBenchmark(n=>{if(n===name)throw Error('missing fixture');return read(n)}),/missing fixture/);
 }
});
