import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPublishedCaseDetectorCoverage} from '../published-case-detector-coverage.mjs';
const r=buildPublishedCaseDetectorCoverage();
test('actual frozen registry publication crosswalk is not economic detection recall',()=>{
 assert.equal(r.publicationRows.length,11);
 assert.deepEqual(r.allPublicationCases,{cases:11,recognizedLayouts:13,plausibleDirectionalLayouts:13,scopedLayouts:1,broadPatternCases:4,frozenPatternCases:0,casesWithAllDirectionalLayoutsCovered:1});
 const yes=r.publicationRows.flatMap(x=>x.shapes.filter(y=>y.exactFrozenRegistryMatch).map(y=>[x.caseId,y.emitter]));
 assert.deepEqual(yes,[['aft2026-08','0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38']]);
 assert.deepEqual(r.publicationRows.filter(x=>x.broadPattern).map(x=>x.caseId),['aft2026-02','aft2026-03','aft2026-09','aft2025-02']);
 assert.equal(r.newRpcRequests,0);
});
test('source controls and emission arithmetic examples are separate explicit strata',()=>{
 assert.deepEqual(r.sourceLabeledControls,{cases:2,recognizedLayouts:1,plausibleDirectionalLayouts:1,scopedLayouts:0,broadPatternCases:0,frozenPatternCases:0,casesWithAllDirectionalLayoutsCovered:0});
 assert.deepEqual(r.calibratedEmissionExamples,{cases:3,recognizedLayouts:6,plausibleDirectionalLayouts:6,scopedLayouts:1,broadPatternCases:2,frozenPatternCases:0,casesWithAllDirectionalLayoutsCovered:1});
 assert.deepEqual(r.publicationRows.filter(x=>x.calibratedEmissionArithmetic).map(x=>x.caseId),['aft2026-08','aft2026-09','aft2025-02']);
 assert.ok(r.publicationRows.every(x=>!x.sourceLabelIndependentlyValidated&&!x.actualAllInProfitVerified&&!x.exAnteDetectionVerified));
});
test('separate root-verified cohort endpoint comparisons include positive parity and missing followups',()=>{
 const e=r.endpointComparison;assert.equal(e.separateRootVerifiedCohort.broadMultiKeyPatternReceipts,7);assert.equal(e.selectedCasesWithEndpointFollowup,2);assert.equal(e.selectedCasesWithoutEndpointFollowup,5);assert.equal(e.fixedInputLegComparisons,4);assert.equal(e.exactParentOutputMatches,1);assert.equal(e.exactEventEndOutputMatches,0);
 assert.deepEqual(e.rows.map(x=>[x.parentDeltaRaw,x.eventDeltaRaw]),[['0','-65777786318678859'],['873','-41'],['-5295','384'],['-25210','-20618']]);
 assert.ok(e.rows.every(x=>!r.publicationRows.some(y=>y.transactionHash===x.candidate)));
 assert.equal(e.fullTransactionPrestateVerified,false);assert.equal(e.fullOriginalSettlementVerified,false);
 for(const k of ['eligibleNetProfitableDenominator','economicDetectionRecall','missedEconomicOpportunityRate','economicFalsePositiveRate'])assert.equal(r[k],null);
 for(const k of ['exAnteDetectionVerified','marketWideRecallVerified','actualAllInProfitVerified','actualSettlementVerified','candidateEligible','executable'])assert.equal(r[k],false);
});
