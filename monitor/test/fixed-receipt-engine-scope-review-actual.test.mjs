import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFixedReceiptEngineScopeReview} from '../fixed-receipt-engine-scope-review.mjs';
const a=buildFixedReceiptEngineScopeReview();
test('actual fixed census coverage independently reconciles frozen and broad classifications per receipt',()=>{
 assert.deepEqual(a.sameReceiptCohort,{blocks:10,allReceipts:389,successfulNondeposit:311,frozenKeys:24,broadDirectionalLayouts:74,frozenDirectionalLayouts:8,broadMultiKeyPatternReceipts:7,originalFrozenMultiKeyPatternReceipts:0,broadPatternDirectionalLayouts:16,broadPatternMatchedFrozenLayouts:2,broadPatternsNoFrozenLayout:5,broadPatternsOneFrozenLayout:2,broadPatternsAllLayoutsMatched:0,broadPatternsMeetingOriginalRule:0,broadPatternsSelectedAsOriginalControls:0});
 assert.deepEqual(a.candidateRows.map(x=>[x.blockNumber,x.transactionIndex,x.broadDirectionalLayouts,x.matchedFrozenLayouts]),[['77428676','47',2,0],['77428677','39',2,1],['77428678','27',3,0],['77428679','8',3,0],['77428681','18',2,1],['77428684','14',2,0],['77428684','17',2,0]]);
 assert.equal(a.candidateRows.flatMap(x=>x.shapes).filter(x=>x.exactFrozenKeyAndTopic).length,2);
});
test('published receipts remain a separate denominator and no false profitable recall or admission',()=>{
 const p=a.separatePublishedCorpus;assert.equal(p.caseCount,11);assert.equal(p.receiptsWithRecognizedSwapLayouts,7);assert.equal(p.receiptsWithoutRecognizedSwapLayouts,4);assert.equal(p.receiptsWithMultipleRecognizedSwapLayouts,4);
 assert.equal(p.exactOriginalEconomicReproductionsRecorded,0);
 for(const k of ['detectionRecall','missedEconomicOpportunityRate','falsePositiveRate','actualNetPositiveEligibleDenominator','actualNetPositiveCount'])assert.equal(a[k],null);
 for(const x of [a,...a.candidateRows])for(const k of ['actualAllInProfitVerified','marketWideRecallVerified','actualSettlementVerified','currentVerified','candidateEligible','executable'])assert.equal(x[k],false);
 assert.equal(p.eligibleOpportunityDenominator,null);assert.equal(p.profitVerifiedDenominator,null);assert.equal(a.newRpcRequests,0);
});
