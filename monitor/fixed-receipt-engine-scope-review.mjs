// Offline cross-screen coverage comparison, not a trading recall estimator.
// Two classifications of a single root-verified receipt cohort plus a separate
// source-selected published-case corpus. Never combine their denominators.
import {pathToFileURL} from 'node:url';
import {readPinnedBroadReceiptLayoutCensus} from './base-broad-receipt-layout-census.mjs';
import {readPinnedReceiptCensusControls} from './base-receipt-census-controls.mjs';
import {buildManifest} from './base-fixed-receipt-census.mjs';
import {buildPublishedCaseBenchmark} from './published-case-benchmark.mjs';
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const FLAGS=Object.freeze({actualAllInProfitVerified:false,marketWideRecallVerified:false,actualSettlementVerified:false,currentVerified:false,candidateEligible:false,executable:false});
export function buildFixedReceiptEngineScopeReview(){
 const broad=readPinnedBroadReceiptLayoutCensus(),fixed=readPinnedReceiptCensusControls(),manifest=buildManifest(),published=buildPublishedCaseBenchmark();
 ok(broad.verifiedReceiptContentOnly===true&&fixed.verifiedReceiptContentOnly===true&&broad.verifiedBlocks===10&&fixed.verifiedBlocks===10&&fixed.scopeKeys===24&&broad.originalFrozenScopeRuleChanged===false&&eq(broad.rawReceiptArchivePin,fixed.rawReceiptArchivePin),'fixed_archive_mismatch');
 const keys=manifest.keys;
 ok(keys.length===24&&new Set(keys.map(k=>[k.address,k.key,k.swapTopic].join('|'))).size===24,'fixed_key_scope');
 const fRows=fixed.blocks.flatMap(b=>b.receipts),bRows=broad.blocks.flatMap(b=>b.receipts),map=new Map(fRows.map(r=>[r.transactionHash,r]));
 ok(fRows.length===389&&bRows.length===389&&map.size===389&&new Set(bRows.map(r=>r.transactionHash)).size===389,'receipt_population_mismatch');
 let broadDirectional=0,scopedDirectional=0,completeBroadMatches=0,scopedPatterns=0;const candidateRows=[];
 for(const r of bRows){
  const f=map.get(r.transactionHash);
  ok(f&&f.blockHash===r.blockHash&&f.blockNumber===r.blockNumber&&f.transactionIndex===r.transactionIndex&&f.receiptStatus===r.receiptStatus&&f.eligibleSuccessNondeposit===r.eligibleSuccessNondeposit&&f.emittedLogCount===r.emittedLogs,'receipt_binding_mismatch');
  const directional=r.shapes.filter(s=>s.classification==='canonical_plausible_directional');
  ok(directional.length===r.canonicalPlausibleDirectional,'broad_directional_count');
  const shapes=directional.map(s=>{
   const matches=keys.filter(k=>k.address===s.emitter&&k.swapTopic===s.topic0&&k.key===(s.managerPoolId??s.emitter));
   ok(matches.length<=1,'ambiguous_fixed_key');
   return {logIndex:s.logIndex,layout:s.layout,plausibleKey:s.plausibleKey,exactFrozenKeyAndTopic:matches.length===1,matchingFrozenKey:matches[0]?.key??null,reason:matches.length?'fixed_key_and_topic_matched':'outside_fixed_key_or_topic_scope'};
  });
  const n=shapes.filter(s=>s.exactFrozenKeyAndTopic).length;
  ok(n===f.directionalSwapShapes,'fixed_directional_count_mismatch');
  broadDirectional+=directional.length;scopedDirectional+=n;scopedPatterns+=Number(f.candidatePattern);
  if(r.candidatePattern){
   const distinctScopes=new Set(shapes.filter(s=>s.exactFrozenKeyAndTopic).map(s=>s.matchingFrozenKey));
   ok(f.eligibleSuccessNondeposit&&r.distinctDirectionalKeys.length>=2,'candidate_population_mismatch');
   if(n===directional.length)completeBroadMatches++;
   candidateRows.push({transactionHash:r.transactionHash,blockNumber:r.blockNumber,transactionIndex:r.transactionIndex,broadDirectionalLayouts:directional.length,matchedFrozenLayouts:n,unmatchedFrozenLayouts:directional.length-n,matchedDistinctFrozenKeys:distinctScopes.size,originalFrozenPattern:f.candidatePattern,selectedOriginalControl:f.selectedControl,originalScopeDisposition:f.scopeDisposition,shapes,...FLAGS});
  }
 }
 const d=broad.denominators,q=fixed.denominators;
 ok(broadDirectional===d.canonicalPlausibleDirectional&&scopedDirectional===q.directionalSwapShapes&&scopedPatterns===q.P_candidatePatternReceipts&&candidateRows.length===d.P_candidatePatternReceipts&&eq(candidateRows.map(r=>r.transactionHash),broad.candidates.map(r=>r.transactionHash)),'cohort_reconciliation');
 const publishedCases=published.caseRows.map(r=>({caseId:r.caseId,transactionHash:r.transactionHash,category:r.category,disposition:r.disposition,providerReceiptObserved:r.providerReceiptObserved,recognizedSwapLayouts:r.observed.swapLayoutCount,sourceLabelIndependentlyValidated:r.sourceLabelIndependentlyValidated,actualAllInProfitVerified:false}));
 ok(publishedCases.length===11&&publishedCases.every(x=>x.providerReceiptObserved&&x.sourceLabelIndependentlyValidated===false)&&published.originalCaseReproduction.eligibleOpportunityDenominator===null&&published.originalCaseReproduction.profitVerifiedDenominator===null,'published_cohort_scope');
 const sum=(rows,k)=>rows.reduce((n,x)=>n+x[k],0);
 return {schemaVersion:1,sourceType:'offline_actual_fixed_receipt_scope_coverage_review',mode:'historical_research_only',rawReceiptArchivePin:broad.rawReceiptArchivePin,
  sameReceiptCohort:{blocks:10,allReceipts:d.allReceipts,successfulNondeposit:d.N_successfulNondepositReceipts,frozenKeys:keys.length,broadDirectionalLayouts:broadDirectional,frozenDirectionalLayouts:scopedDirectional,broadMultiKeyPatternReceipts:candidateRows.length,originalFrozenMultiKeyPatternReceipts:scopedPatterns,
   broadPatternDirectionalLayouts:sum(candidateRows,'broadDirectionalLayouts'),broadPatternMatchedFrozenLayouts:sum(candidateRows,'matchedFrozenLayouts'),broadPatternsNoFrozenLayout:candidateRows.filter(x=>x.matchedFrozenLayouts===0).length,broadPatternsOneFrozenLayout:candidateRows.filter(x=>x.matchedFrozenLayouts===1).length,broadPatternsAllLayoutsMatched:completeBroadMatches,broadPatternsMeetingOriginalRule:candidateRows.filter(x=>x.originalFrozenPattern).length,broadPatternsSelectedAsOriginalControls:candidateRows.filter(x=>x.selectedOriginalControl!==null).length},
  candidateRows,
  separatePublishedCorpus:{caseCount:publishedCases.length,receiptsWithRecognizedSwapLayouts:publishedCases.filter(x=>x.recognizedSwapLayouts>0).length,receiptsWithoutRecognizedSwapLayouts:publishedCases.filter(x=>x.recognizedSwapLayouts===0).length,receiptsWithMultipleRecognizedSwapLayouts:publishedCases.filter(x=>x.recognizedSwapLayouts>=2).length,rows:publishedCases,exactOriginalEconomicReproductionsRecorded:published.originalCaseReproduction.exactOriginalEconomicReproductionsRecorded,eligibleOpportunityDenominator:null,profitVerifiedDenominator:null},
  detectionRecall:null,missedEconomicOpportunityRate:null,falsePositiveRate:null,actualNetPositiveEligibleDenominator:null,actualNetPositiveCount:null,newRpcRequests:0,...FLAGS,
  notice:'Exact emitter + topic + manager pool-ID intersection measures prior frozen scope coverage over one selected actual receipt population. Broad layout patterns and published examples are not verified profitable opportunities. No profitable denominator, ex-ante discovery/settlement proof, economic recall, missed trade rate, or executable opportunity.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildFixedReceiptEngineScopeReview(),null,2));
