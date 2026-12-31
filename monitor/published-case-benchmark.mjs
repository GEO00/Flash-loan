// Fixed selected published cases, not a market-wide opportunity sample.
// Receipt observation, source labels, nominal alternative quotes and local
// alternative settlements are deliberately separate denominators.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {replay as replayReceipts} from './base-published-arb-cases.mjs';
import {calibratePublishedCase,calibratePublishedFlashLoan,calibratePublishedV4Cycle} from './published-case-calibration.mjs';
import {replay as replayQuotes} from './v4-published-cycle-quotes.mjs';
import {analyzeFixedForkCosts} from './v4-fork-cost-analysis.mjs';

const evidence=new URL('../docs/evidence/',import.meta.url),defaultRead=n=>readFileSync(new URL(n,evidence));
const sha=b=>createHash('sha256').update(b).digest('hex');
const ok=(v,r)=>{if(!v)throw Error(r)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const PINS=Object.freeze({
 receipts:Object.freeze({prefix:'base-2026-12-31-published-arb-cases-',manifest:'2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5',rg:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rr:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb',jg:'70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94',jr:'21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'}),
 quotes:Object.freeze({prefix:'base-2026-12-31-v4-published-cycle-quotes-',manifest:'086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f',rg:'14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326',rr:'3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4',jg:'1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef',jr:'50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6'})
});
const FLAGS=Object.freeze({marketWideRecallVerified:false,actualAllInProfitVerified:false,originalCaseRecreated:false,currentVerified:false,candidateEligible:false,executable:false});
const ids=['aft2026-01','aft2026-02','aft2026-03','aft2026-04','aft2026-05','aft2026-06','aft2026-07','aft2026-08','aft2026-09','aft2025-01','aft2025-02'];
const expectedLogs=[7,8,12,0,8,0,7,14,3,0,10];
const expectedSwaps=[1,2,3,0,0,0,1,1,3,0,2];
function archive(read,p,replay){
 const bytes=(n,h)=>{const b=read(p.prefix+n);ok(Buffer.isBuffer(b)&&b.length<=12*1024*1024&&sha(b)===h,'archive_digest_mismatch');return b};
 const unzip=(n,g,r)=>{const z=gunzipSync(bytes(n,g),{maxOutputLength:12*1024*1024});ok(sha(z)===r,'archive_raw_digest_mismatch');return z};
 const m=JSON.parse(bytes('manifest.json',p.manifest)),a=JSON.parse(unzip('result.json.gz',p.rg,p.rr)),j=unzip('journal.jsonl.gz',p.jg,p.jr).toString().trimEnd().split('\n').map(JSON.parse);
 return replay(a,m,j);
}
function classifyCase(id,receipt){
 switch(id){
 case 'aft2026-04':case 'aft2026-06':
  ok(receipt.logs.length===0,'helper_control_mismatch');
  return {category:'source_helper_example_no_emitted_logs',disposition:'unresolved_helper',blockers:['No emitted logs in this receipt; source helper interpretation is not independently established.']};
 case 'aft2025-01':
  ok(receipt.logs.length===0,'matched_control_mismatch');
  return {category:'source_matched_no_swaps_control',disposition:'source_control_not_opportunity_denominator',blockers:['Source labels this matched control no swaps; observed receipt emits zero logs, not an independent execution trace.']};
 case 'aft2026-07':
  return {category:'source_excluded_aggregator_control',disposition:'source_excluded_not_engine_false_positive_measure',blockers:['Authors exclude this aggregator-mediated cyclic pattern; one swap-layout event does not establish arbitrage or our scanner precision.']};
 case 'aft2026-08':
  return {category:'documented_signed_quote_clipper_blocker',disposition:'original_route_not_recreated',blockers:['Documented static source review: ClipperPackedVerifiedExchange requires authorized signed/expiring quote data; no public reserve-formula quoter. The other swap-layout emitter has a Pancake V3 static match. Historical runtime identity and actual settlement not established.'],staticReference:{address:'0xb32d856cad3d2ef07c94867a800035e37241247c',verifierMatchId:1530377,source:'docs/PUBLISHED_BASE_CASES_ACTUAL.md',historicalRuntimeVerified:false}};
 case 'aft2026-09':
  return {category:'nonzero_v4_hook_blocker',disposition:'original_route_not_recreated',blockers:['Third published key has a nonzero hook excluded by the hookless scope. Parent and event-end state are not immediate transaction prestate. Alternate hookless closing key is a different route.']};
 case 'aft2025-02':
  return {category:'documented_custom_tybg_token_blocker',disposition:'original_route_not_recreated',blockers:['Documented static source review: custom TYBG may have mutable transfer fees and other conditions; ordinary two-leg quote assumptions are not admitted. Historical token behavior, ownership, settlement and all-in costs remain unknown.'],staticReference:{source:'docs/PUBLISHED_BASE_CASES_ACTUAL.md',historicalRuntimeVerified:false}};
 default:
  return {category:'unresolved_published_architecture_example',disposition:'unresolved',blockers:[]};
 }
}
function observedPattern(receipt){
 const layoutCounts={};
 for(const l of receipt.logs){const k=l.classification.kind;layoutCounts[k]=(layoutCounts[k]??0)+1}
 const ordered=Object.fromEntries(Object.entries(layoutCounts).sort(([a],[b])=>a<b?-1:a>b?1:0));
 const sum=predicate=>Object.entries(ordered).filter(([k])=>predicate(k)).reduce((n,[,v])=>n+v,0);
 const swapLayoutCount=sum(k=>k.startsWith('swap_'));
 return {logCount:receipt.logs.length,swapLayoutCount,transferLayoutCount:sum(k=>k.startsWith('transfer_')),unclassifiedLogCount:sum(k=>k==='unknown_event'||k==='recognized_topic_unclassified_layout'),layoutCounts:ordered,noEmittedLogs:receipt.logs.length===0,noRecognizedSwapLayout:swapLayoutCount===0};
}
export function buildPublishedCaseBenchmark(read=defaultRead){
 ok(typeof read==='function','invalid_read');
 const corp=archive(read,PINS.receipts,replayReceipts),q=corp.projection;
 ok(corp.status==='observed_published_case_receipts_only'&&corp.requests===45&&corp.failure===null&&q.caseCount===11&&q.uniqueBlocks===11&&q.allHeadersReconciled===true&&q.fixture===false&&eq(q.caseRows.map(r=>r.publishedCase.caseId),ids),'fixed_corpus_mismatch');
 ok(['authorLabelsIndependentlyValidated','actualProfitDetermined','allInCostDetermined','netProfitDetermined','receiptTrieInclusionIndependentlyVerified','currentVerified','candidateEligible','executable'].every(k=>corp[k]===false),'corpus_boundary_mismatch');
 const cases=q.caseRows.map((r,i)=>{
  const p=r.publishedCase,x=r.receipt,o=observedPattern(x);
  ok(x.transactionHash===p.transactionHash&&x.status==='1'&&o.logCount===expectedLogs[i]&&o.swapLayoutCount===expectedSwaps[i]&&o.logCount===o.swapLayoutCount+o.transferLayoutCount+o.unclassifiedLogCount,'receipt_pattern_mismatch');
  return {caseId:p.caseId,sourceLabel:p.sourceLabel,sourceNote:p.sourceNote,sourceCitation:p.sourceCitation,sourceSection:p.sourceSection,sourceDOI:p.publication.conferenceDOI,transactionHash:x.transactionHash,blockNumber:String(BigInt(x.blockNumber)),blockHash:x.blockHash,providerReceiptObserved:true,receiptStatus:x.status,sourceLabelIndependentlyValidated:false,observed:o,...classifyCase(p.caseId,x),allInProfitStatus:'unknown',originalReproductionStatus:'not_recreated',...FLAGS};
 });
 // Bind the specific arithmetic/identity studies, without treating them as
 // settlement or independent author-label validation.
 const matched=calibratePublishedCase(read),flash=calibratePublishedFlashLoan(read),v4=calibratePublishedV4Cycle(read);
 ok(matched.exampleHash===cases[10].transactionHash&&flash.transactionHash===cases[7].transactionHash&&v4.transactionHash===cases[8].transactionHash&&v4.thirdHookless===false&&v4.keys.length===3&&v4.keys[2].hook==='0xf8c3f4243c4d8c02831a718a7978fd869f094300','calibration_scope_mismatch');
 cases[10].observedEmissionArithmetic={asset:'WETH',rawDifferenceUnits:matched.observedEmittedTransferDifferenceUnits,settlementVerified:false};
 cases[7].observedEmissionArithmetic={asset:'native USDC',rawDifferenceUnits:flash.observedResidualTransferUnits,settlementVerified:false};
 cases[8].observedEmissionArithmetic={asset:'native ETH',rawDifferenceUnits:v4.observedSignedNativeDifferenceUnits,settlementVerified:false};
 cases[8].originalHookAddress=v4.keys[2].hook;
 const alt=archive(read,PINS.quotes,replayQuotes),aq=alt.projection;
 ok(alt.sourceType==='historical_v4_published_cycle_nominal_quotes'&&alt.requests===45&&alt.quoteAttempts===36&&alt.failure===null&&aq.fixture===false&&aq.completedRows===12&&aq.positiveGrossRows===7&&aq.positiveIllustrativeAfterCostRows===0&&aq.rows.length===12&&aq.rows.every(r=>Array.isArray(r.legs)&&r.legs.length===3),'alternate_nominal_scope_mismatch');
 ok(['actualNativeSettlementVerified','settledInputVerified','allInCostVerified','actualProfitDetermined','candidateEligible','currentVerified','executable'].every(k=>alt[k]===false),'alternate_quote_boundary_mismatch');
 const local=analyzeFixedForkCosts(read);
 ok(local.quoteRows===12&&local.localSuccessfulRows===7&&local.rows.length===7&&local.negativeNominalNotAttemptedRows===5&&local.allSevenBaseFeeOnlyReferenceNegative===true&&local.actualAllInCostDetermined===false&&local.actualLiveProfitDetermined===false&&local.externalTransactionsSent===0&&local.productionEligible===false,'alternate_local_scope_mismatch');
 // The cost reconciliation invokes validateSuccessfulCycle, which rebuilds
 // exactly three leg output deltas from each actual local receipt/event.
 // Independently cross-check each successful local row against the pinned
 // nominal grid, with head+row identity rather than amount alone.
 for(const r of local.rows){
  const quoted=aq.rows.find(x=>x.rowId===r.rowId&&x.headRole===r.headRole);
  ok(quoted&&quoted.legs.length===3&&quoted.costProjection.closingOutputUnits===r.closingOutputUnits&&BigInt(quoted.costProjection.grossDeltaUnits)>0n&&r.settlementVerifiedLocalOnly===true&&r.snapshotReverted===true,'alternate_local_nominal_mismatch');
 }
 const counts={};for(const r of cases)counts[r.category]=(counts[r.category]??0)+1;
 const sum=k=>cases.reduce((n,r)=>n+r.observed[k],0);
 return {schemaVersion:1,sourceType:'fixed_published_receipt_and_separate_alternative_benchmark',selection:'Fixed citation-order selected historical examples; not an opportunity population or a market sample.',caseRows:cases,categoryCounts:counts,receiptCoverage:{fixedCases:11,providerReceiptObserved:11,providerReceiptStatusSuccess:11,uniqueReconciledHeaders:11,totalEmittedLogs:sum('logCount'),totalRecognizedSwapLayouts:sum('swapLayoutCount'),casesWithRecognizedSwapLayouts:cases.filter(r=>r.observed.swapLayoutCount>0).length,casesWithoutRecognizedSwapLayouts:cases.filter(r=>r.observed.noRecognizedSwapLayout).length,casesWithZeroEmittedLogs:cases.filter(r=>r.observed.noEmittedLogs).length,independentReceiptTrieProofCount:null,independentReceiptTrieProofVerified:false},
  originalCaseReproduction:{scope:'Original 11 published source examples, not all eligible opportunities.',exactOriginalEconomicReproductionsRecorded:0,eligibleOpportunityDenominator:null,profitVerifiedDenominator:null,marketWideRecall:null,marketWidePrecision:null,missedProfitableOpportunityCount:null,allInProfitabilityRate:null,meaning:'No verified actual all-in profitability denominator; receipt observation coverage is not arbitrage recall.'},
  alternateV4:{sourceCaseId:'aft2026-09',scope:'Different hookless closing key; does not recreate original hooked case.',originalHookedCaseRecreated:false,nominalGrid:{plannedRows:12,completedRows:aq.completedRows,nominalLegResults:alt.quoteAttempts,nominalGrossPositiveRows:aq.positiveGrossRows,positiveIllustrativeAfterCostRows:aq.positiveIllustrativeAfterCostRows,actualAllInProfitVerified:false},localFork:{selectedNominalPositiveRows:7,successfulLocalCycles:local.localSuccessfulRows,exactLegOutputResults:local.localSuccessfulRows*3,negativeNominalRowsNotAttempted:local.negativeNominalNotAttemptedRows,allSevenHistoricalBaseFeeOnlyReferenceNegative:local.allSevenBaseFeeOnlyReferenceNegative,actualAllInBaseCostDetermined:false,actualLiveProfitDetermined:false,externalTransactionsSent:0},isSeparateFromPublishedReceiptDenominator:true},
  archivePins:structuredClone(PINS),...FLAGS,notice:'No market-wide recall, false-positive rate, missed opportunity rate or all-in profit claim. Unknown event layouts and zero emitted logs are not proof of no swaps. Static blockers do not prove historical execution semantics.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildPublishedCaseBenchmark(),null,2));
