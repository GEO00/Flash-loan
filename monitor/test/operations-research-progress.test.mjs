import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {readOperationsReview} from '../operations-review.mjs';
import {readResearchProgress,projectResearchProgress,RESEARCH_ARCHIVES} from '../operations-research-progress.mjs';

const evidence=()=>Promise.all(RESEARCH_ARCHIVES.map(s=>readFile(new URL('../../docs/evidence/'+s.name,import.meta.url))));
test('separate holdout projection derives sample counts and exact all-cost economics from the three frozen archives',async()=>{
 const bytes=await evidence(),r=await readResearchProgress(),h=r.holdout;
 assert.deepEqual(r,projectResearchProgress(bytes));
 assert.equal(r.asOfUtc,'2026-12-31T01:51:00Z');
 assert.deepEqual(r.testCounts,{total:408,monitor:323,localEvm:69,legacy:16,sourceTree:'2568a15aa1610ee358624bed538d8547a3ef2b97'});
 assert.equal(r.testCounts.total,r.testCounts.monitor+r.testCounts.localEvm+r.testCounts.legacy);
 const samples=bytes.slice(1,4).map((b,i)=>JSON.parse(i?gunzipSync(b):b));
 let quotes=0,declared=0,best=null;
 for(const [i,a] of samples.entries()){
  const s=h.samples[i],rows=a.report.routes;
  assert.equal(s.blockNumber,a.targetBlock);
  assert.equal(s.blockTimestamp,a.report.block.timestamp);
  assert.equal(s.declaredRows,rows.length);
  assert.equal(s.quotedRows,rows.filter(q=>q.status==='quoted').length);
  assert.equal(s.quotedRows,48);
  const net=rows.map(q=>BigInt(q.returnedUnits)-BigInt(q.principalUnits)-BigInt(q.estimatedLoanFeeUsdcUnits)-BigInt(q.gasReserveUsdcUnits));
  assert.ok(net.every(x=>x<0n));
  const max=net.reduce((a,b)=>a>b?a:b);
  assert.equal(s.bestEstimatedNetUsdcUnits,String(max));
  if(best===null||max>best)best=max;
  quotes+=s.quotedRows;declared+=s.declaredRows;
 }
 assert.equal(h.sampleCount,3);
 assert.equal(h.quotedRows,quotes);assert.equal(h.declaredRows,declared);assert.equal(quotes,144);
 assert.equal(h.bestEstimatedNetUsdcUnits,String(best));assert.equal(String(best),'-55665');
 assert.equal(h.positiveGross,0);assert.equal(h.positiveAfterAssumedCosts,0);assert.equal(h.positiveZeroFeeCounterfactual,0);
 assert.equal(h.gasAssumptionUsdcUnits,'50000');assert.equal(h.loanFeeBps,'5');
 assert.deepEqual(h.samples.map(s=>s.provider),['public_base_https','alchemy_base_mainnet_api_key','alchemy_base_mainnet_api_key']);
 const review=await readOperationsReview();
 assert.deepEqual(review.researchProgress,r); assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(review.sourceArchives.length,4);assert.equal(review.testCounts.total,387);
 assert.equal(review.executable,false);assert.equal(review.metrics.realizedProfit,null);
 assert.match(r.notice,/separate from the original 104/); assert.match(r.notice,/gas reserve is assumed/);
});
test('head receipt cadence and filtered event reads are historical observations, not quote eligibility',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.headStream,{received:40,contiguousTransitions:39,gaps:0,medianInterArrivalMs:200,p95InterArrivalMs:234,unsubscribed:true,
  startedAt:'2026-12-31T00:15:08.047Z',finishedAt:'2026-12-31T00:15:18.665Z'});
 assert.deepEqual(r.eventRead,{watchedPools:39,reads:9,observedLogCount:0,priorQuoteKeyAccepted:false});
 assert.deepEqual(r.eventQuote,{attempts:3,completed:3,superseded:3,sameLatestObservedHead:0,durationMs:[535,484,484],grossUsdcUnits:'-1126',estimatedNetUsdcUnits:'-56126',assumedGasReserveUsdcUnits:'50000',loanFeeBps:'5',startedAt:'2026-12-31T00:46:32.639Z',finishedAt:'2026-12-31T00:46:36.955Z'});
 assert.match(r.notice,/not network latency, finality, quote freshness or a live feed/);
 assert.match(r.notice,/not proof of completeness/);
 const output=JSON.stringify(r);
 assert.doesNotMatch(output,/https?:\/\/|wss?:\/\/|base-mainnet\.g\.alchemy\.com|"endpoint"|"requests"|"journal"|"receipts"/);
});
test('each pinned archive is mandatory; tampered, reordered, or omitted bytes fail closed',async()=>{
 const bytes=await evidence();
 for(let i=0;i<bytes.length;i++){
  const mutated=[...bytes]; mutated[i]=Buffer.from(bytes[i]);mutated[i][0]^=1;
  assert.throws(()=>projectResearchProgress(mutated),/Research progress evidence invalid or unavailable/);
 }
 assert.throws(()=>projectResearchProgress(bytes.slice(1)),/Research progress evidence invalid or unavailable/);
 assert.throws(()=>projectResearchProgress([...bytes].reverse()),/Research progress evidence invalid or unavailable/);
});
test('V3 checkpoint projects the actual four distinct lanes and never inflates older denominators',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.localV3,{parityLegs:6,parityMatched:6,stateReads:103,poolSnapshots:6,recordedPaths:90,medianUs:234,p95Us:655,localOnly:true});
 assert.deepEqual(r.sizeDirectionHoldout,{actualPaths:8,priorControl:1,newPaths:7,localMatchedNew:5,abstainedNew:2,actualLegs:16,localExactLegs:13,localAbstainedLegs:3,mismatches:0,grossPositive:0,sameBlockOnly:true});
 assert.deepEqual(r.aggregateState,{historicalBlocks:3,serialReads:103,aggregateReads:13,gettersMatched:84,gettersTotal:84,perCallMs:[227.1,165.3,228],sourceBytecodeEquivalence:false});
 assert.deepEqual(r.liveLocal,{attempts:3,completed:3,dataReads:9,originRequests:12,quotedRows:6,supersededRows:6,sameHeadRows:0,durationMs:[296,414,297],localOnly:true,observedCurrentQuoter:false,positiveCandidates:0});
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.eventQuote.attempts,3);
 assert.equal(r.testCounts.total,408);
 assert.match(r.notice,/earlier verified 408-test checkpoint/);
 assert.match(r.notice,/not additive market counts/);
 assert.match(r.notice,/one earlier control at the same block/);
 assert.match(r.notice,/no current-quoter comparison/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('WETH event, bloom, state and quote research remains separate and preserves the strict preflight exception',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.wethEventResearch,{asOfUtc:'2026-12-31T02:24:00Z',blocks:16,nonemptyBlocks:12,totalLogs:23,pancakeLogs:15,uniswapLogs:8,
  coveredStateMatched:2,coveredStateTotal:2,qualifiedState:false,strictPreflightPassed:false,preflightGapMs:499,preflightRequiredMs:500,
  headerResponsesRehashed:32,addressChecksExcluded:15,addressChecksPossible:17,addressChecksAligned:32,counterfactualLogReadsAvoided:4,actualLogReadsAvoided:0,
  actualQuotePaths:8,localMatchedPaths:8,actualQuoteLegs:16,localExactLegs:16,grossPositive:0,quoteOriginRequests:33,currentVerified:false,executable:false});
 assert.equal(r.asOfUtc,'2026-12-31T01:51:00Z');
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.eventQuote.attempts,3);
 assert.equal(r.sizeDirectionHoldout.actualPaths,8);
 assert.equal(r.liveLocal.quotedRows,6);
 assert.match(r.notice,/499 ms versus 500 ms/);
 assert.match(r.notice,/numeric agreement does not qualify acquisition/);
 assert.match(r.notice,/counterfactual only, not proof of completeness or actual savings/);
 assert.match(r.notice,/historical and gross-only/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('dual subscription, strict state and four-pool quote checkpoint preserves receipt and cost provenance',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.dualStreamResearch,{asOfUtc:'2026-12-31T02:54:00Z',heads:6,scopeLogs:12,headsUnsubscribed:true,logsUnsubscribed:true,matchedLogs:12,matchedBlocks:6,exactBlocks:6,
  localArrivalOffsetMinMs:2,localArrivalOffsetMaxMs:8,teardownLogs:4,exactReads:19,firstNonemptyOrderedLogs:3,coveredStateMatched:2,coveredStateTotal:2,
  strictPreflightPassed:true,preflightMinObservedMs:520,preflightRequiredMs:500,preflightPaceViolations:0,projectionIterations:60,projectionMedianUs:5337,projectionP95Us:15471,projectionMatchedRoutes:4,
  broaderPools:4,broaderFeePips:[100,500],broaderOriginReads:77,broaderUniqueQuoteCalls:32,broaderRows:24,grossPositive:0,feePositive:0,assumedReservePositive:0,
  loanFeeBps:5,loanCapacityUsdcUnits:'21766013520072',assumedGasReserveUsdcUnits:'50000',localComparedPaths:4,localExactPaths:4,localComparedLegs:8,localExactLegs:8,notComparedNon100Rows:20,
  currentVerified:false,executable:false});
 assert.equal(r.asOfUtc,'2026-12-31T01:51:00Z');
 assert.equal(r.wethEventResearch.asOfUtc,'2026-12-31T02:24:00Z');
 assert.equal(r.wethEventResearch.strictPreflightPassed,false);
 assert.equal(r.wethEventResearch.actualQuotePaths,8);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.sizeDirectionHoldout.actualPaths,8);
 assert.equal(r.liveLocal.quotedRows,6);
 assert.match(r.notice,/receipt offsets use one local clock, not network latency/);
 assert.match(r.notice,/Loaded projection timing is CPU-only/);
 assert.match(r.notice,/20 non-100-pip rows not locally compared/);
 assert.match(r.notice,/historical references, not available funding now/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('subsequent four-pool V2 parity matches earlier direct quotes without inflating observed or prior local100 counts',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.fourPoolV2Research,{asOfUtc:'2026-12-31T03:00:00Z',historicalBlocks:1,stateOriginReads:66,preflightOriginReads:27,stateGetterOriginReads:39,preflightMinObservedMs:521,stateMinObservedMs:520,requiredPaceMs:500,strictPacingPassed:true,
  actualRoutes:24,localMatchedRoutes:24,uniqueDirectLegs:32,localExactUniqueLegs:32,fee100Legs:16,fee500Legs:16,abstainedLegs:0,mismatchLegs:0,uniqueLocalQuotes:32,cacheHits:16,grossPositive:0,currentVerified:false,executable:false});
 assert.equal(r.asOfUtc,'2026-12-31T01:51:00Z');
 assert.equal(r.wethEventResearch.asOfUtc,'2026-12-31T02:24:00Z');
 assert.equal(r.dualStreamResearch.asOfUtc,'2026-12-31T02:54:00Z');
 assert.equal(r.dualStreamResearch.broaderRows,24);
 assert.equal(r.dualStreamResearch.localExactPaths,4);
 assert.equal(r.dualStreamResearch.notComparedNon100Rows,20);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/same single historical block, not new market observations/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('twelve-pool direct cohort preserves clipped rows as unavailable and same-hash seed provenance',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.twelvePoolResearch,{asOfUtc:'2026-12-31T03:23:00Z',historicalBlocks:1,pools:12,tokens:3,feePips:[100,500],plannedRows:304,quotedRows:288,unavailableRows:16,clippedUniqueQuoteKeys:4,unsearchedRows:0,incomplete:false,
  tenPlanned:152,tenQuoted:152,thousandPlanned:152,thousandQuoted:136,thousandTwoHopPlanned:24,thousandTwoHopQuoted:24,thousandThreeHopPlanned:128,thousandThreeHopQuoted:112,
  originReads:405,newQuoteReads:313,priorQuoteSeeds:32,cacheHits:535,minObservedPaceMs:520,grossPositive:0,feePositive:0,assumedReservePositive:0,
  bestTenGrossUsdcUnits:'-1744',bestThousandGrossUsdcUnits:'-626362',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',historicalLoanReference:true,localParityVerified:false,currentVerified:false,executable:false});
 assert.equal(r.asOfUtc,'2026-12-31T01:51:00Z');
 assert.equal(r.wethEventResearch.asOfUtc,'2026-12-31T02:24:00Z');
 assert.equal(r.dualStreamResearch.asOfUtc,'2026-12-31T02:54:00Z');
 assert.equal(r.fourPoolV2Research.asOfUtc,'2026-12-31T03:00:00Z');
 assert.equal(r.fourPoolV2Research.actualRoutes,24);
 assert.equal(r.fourPoolV2Research.localMatchedRoutes,24);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/retains clipped routes as unavailable/);
 assert.match(r.notice,/direct-quote evidence only, not local model parity or present loan capacity/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('later twelve-pool local comparison retains unknown bitmap abstentions and unavailable direct quote keys',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.twelvePoolLocalResearch,{asOfUtc:'2026-12-31T03:27:00Z',historicalBlocks:1,stateOriginReads:226,preflightOriginReads:89,stateGetterOriginReads:137,preflightMinObservedMs:520,stateMinObservedMs:520,requiredPaceMs:500,strictPacingPassed:true,newStateEntries:8,totalReviewedStateEntries:12,
  retainedRows:304,exactRows:204,localWithheldRows:84,directUnavailableRows:16,mismatchRows:0,actualUniqueQuotedLegs:341,exactLegs:303,localWithheldLegs:38,unknownBitmapWordLegs:38,mismatchLegs:0,
  directUnavailableKeys:4,directUnavailableBothWithheld:4,localQuotesWithoutDirect:0,uniqueLocalQuotes:287,cacheHits:479,localQuotedRows:204,localWithheldTotalRows:100,localUnsearchedRows:0,currentVerified:false,executable:false});
 assert.equal(r.twelvePoolResearch.asOfUtc,'2026-12-31T03:23:00Z');
 assert.equal(r.twelvePoolResearch.localParityVerified,false);
 assert.equal(r.twelvePoolResearch.plannedRows,304);
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.twelvePoolResearch.unavailableRows,16);
 assert.equal(r.fourPoolV2Research.localMatchedRoutes,24);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/unknown-bitmap abstentions rather than extrapolating/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('cross-family direct research keeps new Aero fee contexts deduplicated and combined parity withheld',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.crossFamilyResearch,{asOfUtc:'2026-12-31T03:28:00Z',historicalBlocks:1,pools:5,originReads:79,independentDirectViews:25,plannedRoutes:20,quotedRoutes:20,nonV3Routes:18,
  grossPositive:0,feePositive:0,assumedReservePositive:0,bestGrossUsdcUnits:'-2046',bestNonV3GrossUsdcUnits:'-5336',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',
  newAeroFeeObservations:5,newAeroFeeBps:30,newAeroExactDirectLegs:5,newAeroUsageRefs:8,sourceBytecodeEquivalence:false,mixedVenueLocalParityVerified:false,currentVerified:false,executable:false});
 assert.equal(r.twelvePoolLocalResearch.asOfUtc,'2026-12-31T03:27:00Z');
 assert.equal(r.twelvePoolLocalResearch.exactRows,204);
 assert.equal(r.twelvePoolResearch.asOfUtc,'2026-12-31T03:23:00Z');
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/five unique new Aero fee\/amount\/context matches are not combined route parity/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('prepared graph CPU timing and marginal ceilings remain separate from direct observations and local withholding',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.searchEfficiencyResearch,{asOfUtc:'2026-12-31T03:51:00Z',plannedRows:304,exactRows:204,withheldRows:100,timedPairs:40,
  v3MedianUs:77605,v4MedianUs:20935,v3P95Us:140217,v4P95Us:29228,equalEntireGraphs:80,boundNonpositiveRows:266,boundInconclusiveRows:38,directQuotedRows:288,
  directBoundViolations:0,distinctQuotedLegs:341,legBoundViolations:0,spotWithheldRows:0,networkTimingIncluded:false,currentVerified:false,executable:false});
 assert.equal(r.twelvePoolLocalResearch.exactRows,204);
 assert.equal(r.twelvePoolLocalResearch.localWithheldTotalRows,100);
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.twelvePoolResearch.unavailableRows,16);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.testCounts.total,408);
 assert.match(r.notice,/marginal gross ceilings are conditional and positive ceilings are inconclusive/);
 assert.match(r.notice,/not attainable returns or measured RPC savings/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('EURC partial direct cohort preserves actual capped view attempts and unavailable contract reverts',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.eurcResearch,{asOfUtc:'2026-12-31T03:51:00Z',plannedRows:60,quotedRows:24,unavailableRows:36,registeredPools:6,originReads:102,readCap:122,attemptedViews:52,viewCap:72,
  contractReverts:20,bestTenGrossUsdcUnits:'-3100',bestThousandGrossUsdcUnits:'-496257',grossPositive:0,feePositive:0,assumedReservePositive:0,
  loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',requiredPaceMs:500,minObservedPaceMs:520,currentVerified:false,executable:false});
 assert.equal(r.crossFamilyResearch.asOfUtc,'2026-12-31T03:28:00Z');
 assert.equal(r.crossFamilyResearch.quotedRoutes,20);
 assert.equal(r.twelvePoolLocalResearch.asOfUtc,'2026-12-31T03:27:00Z');
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/retains contract reverts as unavailable, not numeric zero/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('screened pipeline is a separately timed arm, not equal full graph outputs or measured RPC savings',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.screenedPipelineResearch,{asOfUtc:'2026-12-31T03:54:00Z',plannedRows:304,screenedRows:266,inconclusiveRows:38,localQuotedRows:0,localWithheldRows:38,
  fullUniqueQuoteCalls:287,screenUniqueQuoteCalls:2,fullMedianUs:24436,screenMedianUs:4133,fullP95Us:70962,screenP95Us:19048,timedPairs:40,matchedOutputs:80,
  networkTimingIncluded:false,currentVerified:false,executable:false});
 assert.equal(r.searchEfficiencyResearch.asOfUtc,'2026-12-31T03:51:00Z');
 assert.equal(r.searchEfficiencyResearch.exactRows,204);
 assert.equal(r.searchEfficiencyResearch.withheldRows,100);
 assert.equal(r.searchEfficiencyResearch.boundNonpositiveRows,266);
 assert.equal(r.searchEfficiencyResearch.boundInconclusiveRows,38);
 assert.equal(r.twelvePoolLocalResearch.retainedRows,304);
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/266 conditional declines and 38 inconclusive rows remain null/);
 assert.match(r.notice,/per arm, not equality of full and screened numeric outputs/);
 assert.match(r.notice,/unique local amount calculations are not origin RPC savings/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('temporal spot cohort preserves aggregate-only endpoints and independently raw-matched middle observations',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.temporalSpotResearch,{asOfUtc:'2026-12-31T04:23:06.958Z',historicalHeads:3,originReads:64,validatedGetters:264,poolHeadObservations:36,
  middleIndependentMatches:88,aggregateOnlyHeads:2,elapsedMs:51786,requiredPaceMs:520,minObservedPaceMs:525,conditionalRows:912,nonpositiveCeilings:821,inconclusiveCeilings:91,withheldCeilings:0,
  heads:[{blockNumber:'77457375',conditionalRows:304,nonpositiveCeilings:271,inconclusiveCeilings:33,independentMatches:0},
   {blockNumber:'77474371',conditionalRows:304,nonpositiveCeilings:266,inconclusiveCeilings:38,independentMatches:88},
   {blockNumber:'77486951',conditionalRows:304,nonpositiveCeilings:284,inconclusiveCeilings:20,independentMatches:0}],
  newDirectQuoteCallsInSpotCohort:0,sourceStatus:'observed',currentVerified:false,executable:false});
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.twelvePoolLocalResearch.exactRows,204);
 assert.equal(r.searchEfficiencyResearch.boundNonpositiveRows,266);
 assert.equal(r.screenedPipelineResearch.asOfUtc,'2026-12-31T03:54:00Z');
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.testCounts.total,408);
 assert.match(r.notice,/aggregate getters only outside the independently raw-matched middle head/);
 assert.match(r.notice,/912 ceilings are conditional bounds, not new direct quotes or live coverage/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('historical cost scenarios preserve assumed reserve and fee-only denominators',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.costCeilingResearch,{asOfUtc:'2026-12-31T04:24:00Z',historicalBlocks:1,plannedRows:304,feeOnlyNonpositiveRows:266,feeOnlyInconclusiveRows:38,
  feeAndAssumedBudgetNonpositiveRows:285,feeAndAssumedBudgetInconclusiveRows:19,directUnavailableRows:16,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',currentVerified:false,executable:false});
 assert.equal(r.temporalSpotResearch.conditionalRows,912);
 assert.equal(r.searchEfficiencyResearch.boundNonpositiveRows,266);
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/added assumed reserve cannot establish actual gas or guaranteed losses/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('temporal direct follow-up preserves two new-head quote outcomes and archived middle rows without double counting',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.temporalDirectResearch,{asOfUtc:'2026-12-31T04:32:03.583Z',historicalHeads:2,plannedFollowupRows:53,quotedRows:47,unavailableRows:6,conditionalExcludedRows:555,existingMiddleRows:304,originReads:87,quoteViews:78,cacheHits:67,
  elapsedMs:60154,requiredPaceMs:520,minObservedPaceMs:526,grossPositive:0,feePositive:0,assumedReservePositive:0,boundViolations:0,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',
  heads:[{blockNumber:'77457375',plannedRows:33,quotedRows:27,unavailableRows:6,conditionalExcludedRows:271,bestTenGrossUsdcUnits:'-109',bestTenAfterFeeUsdcUnits:'-5109',bestTenAfterReserveUsdcUnits:'-55109',
   bestThousandGrossUsdcUnits:'-8897370',bestThousandAfterFeeUsdcUnits:'-9397370',bestThousandAfterReserveUsdcUnits:'-9447370'},
  {blockNumber:'77486951',plannedRows:20,quotedRows:20,unavailableRows:0,conditionalExcludedRows:284,bestTenGrossUsdcUnits:'-2389554',bestTenAfterFeeUsdcUnits:'-2394554',bestTenAfterReserveUsdcUnits:'-2444554',
   bestThousandGrossUsdcUnits:'-905981027',bestThousandAfterFeeUsdcUnits:'-906481027',bestThousandAfterReserveUsdcUnits:'-906531027'}],
  sourceStatus:'observed',currentVerified:false,executable:false});
 assert.equal(r.temporalSpotResearch.asOfUtc,'2026-12-31T04:23:06.958Z');
 assert.equal(r.temporalSpotResearch.newDirectQuoteCallsInSpotCohort,0);
 assert.equal(r.temporalSpotResearch.conditionalRows,912);
 assert.equal(r.costCeilingResearch.asOfUtc,'2026-12-31T04:24:00Z');
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/Conditional exclusions were not quoted and are not proven losses/);
 assert.match(r.notice,/New-head loan availability and actual execution gas remain unknown/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('Aero registry discovery retains zero slots, independent spacings and unapproved runtime observation',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.aeroRegistryResearch,{asOfUtc:'2026-12-31T04:51:51.314Z',blockNumber:'77486951',originReads:59,elapsedMs:41758,requiredPaceMs:520,minObservedPaceMs:526,enabledSpacings:[1,10,50,100,150,200,250],
  lookupSlots:45,nonzeroLookups:14,basicNonzero:4,clNonzero:10,zeroLookups:31,unknownLookups:0,priorRuntimeMatches:4,unapprovedObservedRuntimes:1,
  pairs:[{pair:'USDC/EURC',nonzero:4,basic:1,cl:3},{pair:'USDC/USDbC',nonzero:1,basic:0,cl:1},{pair:'EURC/USDbC',nonzero:0,basic:0,cl:0},
   {pair:'USDC/WETH',nonzero:5,basic:2,cl:3},{pair:'USDC/cbBTC',nonzero:4,basic:1,cl:3}],
  sourceStatus:'observed_registry_only',quoteAttempted:false,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false});
 assert.equal(r.temporalDirectResearch.quotedRows,47);
 assert.equal(r.temporalSpotResearch.conditionalRows,912);
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/factory lookups only, not pool runtime approval, price, liquidity or quotes/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('six-archive ledger uses structural keys instead of source equivalence or market-wide direct quote counts',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.directEvidenceLedgerResearch,{asOfUtc:'2026-12-31T04:52:00Z',sourceArchives:6,sourceOccurrences:1400,distinctStructuralKeys:1066,
  repeatedOccurrences:334,distinctBlockHashes:4,directNumericKeys:457,directUnavailableOnlyKeys:58,conditionalOnlyKeys:551,conflictingKeys:0,directPlusConditionalKeys:4,
  carriedMiddleOccurrences:304,grossPositiveKeys:0,sourceContextEquivalence:false,currentVerified:false,executable:false});
 assert.equal(r.temporalDirectResearch.existingMiddleRows,304);
 assert.equal(r.temporalDirectResearch.conditionalExcludedRows,555);
 assert.equal(r.temporalDirectResearch.quotedRows,47);
 assert.equal(r.twelvePoolResearch.quotedRows,288);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/overlap agreement is not equivalence of observation contexts or a market-wide hit rate/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('Aero Basic identity observations retain raw reserve decimals, zero overrides and effective-fee unknown',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.aeroBasicIdentityResearch,{asOfUtc:'2026-12-31T04:56:12.741Z',blockNumber:'77486951',originReads:89,readCap:89,elapsedMs:68221,requiredPaceMs:520,minObservedPaceMs:525,
  identityOnlyPools:4,balanceReserveMatches:4,stableDefaultFeeBps:5,volatileDefaultFeeBps:30,rawZeroOverridesObserved:3,
  pools:[{pair:'USDC/EURC',factoryRole:'volatile',token0:'EURC',token1:'USDC',decimals0:6,decimals1:6,reserve0Units:'1006',reserve1Units:'996',balanceReserveMatched:true,rawFeeOverride:'0'},
   {pair:'USDC/WETH',factoryRole:'stable',token0:'WETH',token1:'USDC',decimals0:18,decimals1:6,reserve0Units:'0',reserve1Units:'0',balanceReserveMatched:true,rawFeeOverride:null},
   {pair:'USDC/WETH',factoryRole:'volatile',token0:'WETH',token1:'USDC',decimals0:18,decimals1:6,reserve0Units:'1593156355605670463243',reserve1Units:'2617146663074',balanceReserveMatched:true,rawFeeOverride:'0'},
   {pair:'USDC/cbBTC',factoryRole:'volatile',token0:'USDC',token1:'cbBTC',decimals0:6,decimals1:8,reserve0Units:'638322731327',reserve1Units:'1254489234',balanceReserveMatched:true,rawFeeOverride:'0'}],
  sourceStatus:'observed_identity_only',quoteAttempted:false,effectiveFeeVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false});
 assert.equal(r.aeroRegistryResearch.quoteAttempted,false);
 assert.equal(r.aeroRegistryResearch.nonzeroLookups,14);
 assert.equal(r.directEvidenceLedgerResearch.directNumericKeys,457);
 assert.match(r.notice,/default fees and raw overrides not effective fees/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('shock stream capture retains provisional triggers and uses only its own exact decoded size allowance',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.shockStreamResearch,{asOfUtc:'2026-12-31T04:54:34.627Z',startedAt:'2026-12-31T04:52:37.547Z',captureDurationMs:117080,heads:570,scopeLogs:551,controls:5,
  bothAcknowledged:true,bothUnsubscribed:true,integrityIssues:0,thresholdNativeUsdcUnits:'1000000000',provisionalTriggers:2,
  triggers:[{blockNumber:'77511951',pair:'WETH/USDC',venue:'pancakeswap-v3',feePips:100,signedNativeUsdcDeltaUnits:'1223692500',logIndex:'24'},
   {blockNumber:'77511964',pair:'WETH/USDC',venue:'uniswap-v3',feePips:500,signedNativeUsdcDeltaUnits:'3055040000',logIndex:'8'}],
  sourceStatus:'observed',selectionStatus:'observed_shock_anchors_requires_exact_reconciliation',providerCompletenessProven:false,currentVerified:false,executable:false});
 assert.deepEqual(RESEARCH_ARCHIVES.filter(s=>s.rawLength!==undefined).map(s=>[s.name,s.rawLength]),[['base-2026-12-31-v3-shock-stream-result.json.gz',4298230]]);
 assert.equal(r.temporalDirectResearch.quotedRows,47);
 assert.equal(r.directEvidenceLedgerResearch.sourceOccurrences,1400);
 assert.match(r.notice,/signed native-USDC flow is not a profit measure/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('shock exact reconciliation verifies original triggers without replacement, no completeness or pricing claims',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.shockExactResearch,{asOfUtc:'2026-12-31T04:57:17.257Z',originReads:11,readCap:11,elapsedMs:11679,requiredPaceMs:520,minObservedPaceMs:528,
  originalTriggers:2,reconciledTriggers:2,missingTriggers:0,scopedLogs:8,prePostHeaderPairs:4,
  anchors:[{blockNumber:'77511951',pair:'WETH/USDC',venue:'pancakeswap-v3',feePips:100,exactLogCount:3},{blockNumber:'77511964',pair:'WETH/USDC',venue:'uniswap-v3',feePips:500,exactLogCount:5}],
  sourceStatus:'all_observed_triggers_reconciled',providerCompletenessProven:false,currentVerified:false,executable:false});
 assert.equal(r.shockStreamResearch.selectionStatus,'observed_shock_anchors_requires_exact_reconciliation');
 assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/exact trigger reconciliation does not establish provider completeness, current data, price or opportunity/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('shock parent/event direct comparisons retain full paired route changes and do not imply causality',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.shockDirectResearch,{asOfUtc:'2026-12-31T05:02:31.603Z',historicalHeads:4,originReads:197,readCap:197,elapsedMs:141273,requiredPaceMs:520,minObservedPaceMs:525,
  plannedRows:48,quotedRows:48,unavailableRows:0,quotedViews:80,cacheHits:16,pairedRoutes:24,improvedPairs:11,worsenedPairs:13,unchangedPairs:0,
  grossPositive:0,feePositive:0,assumedReservePositive:0,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',
  heads:[{blockNumber:'77511950',anchorIndex:0,phase:'parent',bestTenGrossUsdcUnits:'-1157',bestThousandGrossUsdcUnits:'-577300'},
   {blockNumber:'77511951',anchorIndex:0,phase:'event',bestTenGrossUsdcUnits:'-1701',bestThousandGrossUsdcUnits:'-612633'},
   {blockNumber:'77511963',anchorIndex:1,phase:'parent',bestTenGrossUsdcUnits:'-2600',bestThousandGrossUsdcUnits:'-405810'},
   {blockNumber:'77511964',anchorIndex:1,phase:'event',bestTenGrossUsdcUnits:'-2690',bestThousandGrossUsdcUnits:'-414687'}],
  pairedImprovements:[{anchorIndex:0,maxTenGrossChangeUsdcUnits:'3048',maxThousandGrossChangeUsdcUnits:'304698'},{anchorIndex:1,maxTenGrossChangeUsdcUnits:'1399',maxThousandGrossChangeUsdcUnits:'139780'}],
  sourceStatus:'observed',providerCompletenessProven:false,currentVerified:false,executable:false});
 assert.equal(r.shockExactResearch.reconciledTriggers,2);
 assert.equal(r.shockStreamResearch.provisionalTriggers,2);
 assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);
 assert.equal(r.temporalDirectResearch.quotedRows,47);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/observed differences, not proof the trigger caused a price change/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('Aero cbBTC conditional view chains retain observed fee contexts but no consumed-input or execution claim',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.aeroCbBtcResearch,{asOfUtc:'2026-12-31T05:04:51.968Z',blockNumber:'77486951',plannedRows:16,conditionalQuotedRows:16,unavailableRows:0,
  originReads:143,readCap:143,elapsedMs:101938,requiredPaceMs:520,minObservedPaceMs:525,fixedPreQuoteReads:66,postHeaderReads:1,v3UniqueViews:16,aeroUniqueContexts:10,
  aeroFeeCalls:30,aeroOutputCalls:30,cacheHits:6,matchingAeroContexts:10,baseFeeBps:30,totalFeeBps:30,metaquoterFeeBps:30,mevFeeBps:0,toxicContexts:0,
  grossPositive:0,feePositive:0,assumedReservePositive:0,bestTenGrossUsdcUnits:'-21476',bestTenAfterFeeUsdcUnits:'-26476',bestTenAfterReserveUsdcUnits:'-76476',
  bestThousandGrossUsdcUnits:'-4276344',bestThousandAfterFeeUsdcUnits:'-4776344',bestThousandAfterReserveUsdcUnits:'-4826344',
  loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',actualConsumedInputVerified:false,sourceStatus:'observed_conditional_view_chains',currentVerified:false,executable:false});
 assert.equal(r.aeroBasicIdentityResearch.identityOnlyPools,4);
 assert.equal(r.shockDirectResearch.quotedRows,48);
 assert.equal(r.directEvidenceLedgerResearch.sourceOccurrences,1400);
 assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);
 assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/conditional non-atomic view chains, not consumed input, swaps or effective execution fees/);
 assert.match(r.notice,/not added to the earlier structural direct ledger/);
 assert.equal(review.executable,false);
 assert.equal(review.metrics.realizedProfit,null);
});
test('paper budget dashboard uses actual archived bytes and free Base ten-block limits without account or coverage claims',async()=>{
 const r=await readResearchProgress(),b=r.paperBudgetResearch;
 assert.deepEqual(b,{asOfUtc:'2026-12-31T05:20:00Z',distinctWssSessions:3,totalKnownWssBytes:1716280,estimatedTotalCentiCu:6877120,shockPayloadCuPerSecond:569.29,
  continuous30DayCu:1475600717,freeMonthlyCu:30000000,actualAccountUsageCu:null,actualRemainingQuotaCu:null,sampledWssMinutesPerDay:15,sampledWssStudyCu:20703600,sampledWssWithReserveCu:26703600,
  sharedReserveCu:6000000,maxBlocksPerRange:10,nominalBlockMs:200,retrospectiveScenarios:[30,60,300].map((i)=>({intervalSeconds:i,nominalBlocksPerInterval:i*5,plannedRangesPerInterval:i/2,
   continuousStudyCu:129900000,continuousWithReserveCu:135900000,sampledStudyCu:1650000,sampledWithReserveCu:7650000})),
  archivedShockRangeComparison:{observedHeads:570,observedContiguousBlocks:570,plannedLogCalls:57,plannedHeaderReads:4,plannedChainReads:1,plannedOriginReads:62,
   estimatedCu:3500,wssEstimatedCentiCu:6669252,actualRetrospectiveReads:0,coverageVerified:false,currentVerified:false,executable:false},coverageVerified:false,currentVerified:false,executable:false});
 assert.equal(r.testCounts.total,408);assert.equal(r.holdout.quotedRows,144);assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);
 assert.match(r.notice,/actual account quota remains unknown/);
});
test('sampled receipt identity, transfer and supplemental bloom/index evidence do not prove roots or complete position coverage',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.shockReceiptResearch,{asOfUtc:'2026-12-31T05:17:14.045Z',originReads:17,elapsedMs:14817,minObservedPaceMs:526,
  plannedReceipts:8,matchedReceipts:8,returnedLogs:24,transferEvents:16,swapEvents:8,matchingTransferClaims:8,supplementalMatches:8,reportedTransactionPositions:377,
  blocks:[{blockNumber:'77511951',reportedTransactions:210,checkedReceipts:3,matchingHeaderLists:4},{blockNumber:'77511964',reportedTransactions:167,checkedReceipts:5,matchingHeaderLists:4}],
  transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,transactionBoundaryStateVerified:false,balanceChangesIndependentlyVerified:false,currentVerified:false,executable:false});
 assert.equal(r.shockExactResearch.scopedLogs,8);assert.equal(r.shockDirectResearch.quotedRows,48);assert.equal(r.testCounts.total,408);
 assert.equal(review.counts.quotedPathSizeObservations,104);assert.equal(review.metrics.realizedProfit,null);assert.equal(review.executable,false);
 assert.match(r.notice,/not independent balance, transaction-root, receipt-root or provider completeness proof/);
 assert.doesNotMatch(JSON.stringify(r.shockReceiptResearch),/0x[a-f0-9]{40}|https?:|journal|raw/);
});
test('complete receipt contents commit against two exact historical headers, not transaction bodies or state',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.shockReceiptRootResearch,{asOfUtc:'2026-12-31T05:24:21.866Z',originReads:7,readCap:7,elapsedMs:8273,minObservedPaceMs:527,
  completeBlocks:2,verifiedReceiptCount:377,verifiedLogCount:964,depositCount:4,verifiedScopedLogCount:8,matchingSampledReceipts:8,
  blocks:[{blockNumber:'77511951',verifiedReceiptCount:210,verifiedLogCount:454,depositCount:2,verifiedScopedLogCount:3},{blockNumber:'77511964',verifiedReceiptCount:167,verifiedLogCount:510,depositCount:2,verifiedScopedLogCount:5}],
  receiptContentsCommitted:true,transactionBodyRootVerified:false,fullStateVerified:false,intermediateStateVerified:false,providerCompletenessProven:false,currentVerified:false,executable:false});
 assert.equal(r.shockReceiptResearch.receiptRootProven,false);assert.equal(r.shockReceiptResearch.matchedReceipts,8);assert.equal(r.shockDirectResearch.quotedRows,48);assert.equal(r.testCounts.total,408);
 assert.match(r.notice,/receipt-root proofs concern committed receipt contents/);assert.doesNotMatch(JSON.stringify(r.shockReceiptRootResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('actual ten-block historical range reads match archived returned WSS logs and cells without provider completeness or billing claims',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.shockRangeParityResearch,{asOfUtc:'2026-12-31T05:25:30.513Z',originReads:62,readCap:62,elapsedMs:51506,minObservedPaceMs:527,
  rangeCalls:57,maxBlocksPerRange:10,scopedPools:14,comparedBlocks:570,comparedPoolBlockCells:7980,withheldBlocks:0,archivedWssLogs:551,rangeReturnedLogs:551,
  matchingLogs:551,wssOnly:0,rangeOnly:0,conflicts:0,matchingEmptyBlocks:341,methodCuEstimate:3500,wssEstimatedCentiCu:6669252,
  canonicalEndpointsMatched:true,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,currentVerified:false,executable:false});
 assert.equal(r.paperBudgetResearch.archivedShockRangeComparison.actualRetrospectiveReads,0);
 assert.equal(r.shockReceiptRootResearch.completeBlocks,2);assert.equal(r.shockStreamResearch.heads,570);assert.equal(r.shockStreamResearch.scopeLogs,551);
 assert.equal(r.holdout.quotedRows,144);assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);assert.equal(r.testCounts.total,408);
 assert.match(r.notice,/later distinct actual range comparison/);assert.doesNotMatch(JSON.stringify(r.shockRangeParityResearch),/0x[a-f0-9]{40}|https?:|journal/);
});

test('actual serialized operations-review archive satisfies the browser contract, including bounded notice',async()=>{
 const {validateOperationsReview}=await import('../public/operations.js');
 const a=JSON.parse(JSON.stringify(await readOperationsReview()));
 assert.ok(a.researchProgress.notice.length<5000);
 assert.doesNotThrow(()=>validateOperationsReview(a));
 assert.equal(a.researchProgress.shockRangeParityResearch.matchingLogs,551);
 assert.equal(a.researchProgress.shockReceiptRootResearch.verifiedReceiptCount,377);
});

test('Curve B2 raw historical balances and nominal output caps remain separate from quotes or usable liquidity',async()=>{
 const r=await readResearchProgress(),c=r.curveNgResearch;
 assert.equal(c.asOfUtc,'2026-12-31T05:47:19.833Z');assert.equal(c.blockNumber,'77486951');assert.equal(c.originReads,74);assert.equal(c.elapsedMs,57100);assert.equal(c.minObservedPaceMs,530);
 assert.deepEqual([c.registrySlots,c.scheduledPools,c.excludedPools,c.accountingMatches,c.zeroBalancePools,c.capRows,c.conditionalCapRows,c.withheldCapRows,c.belowInputQuantityRows,c.sourceRuntimeMatches,c.sourceExactByteMatches],[8,4,4,8,1,32,16,16,16,4,0]);
 assert.deepEqual(c.pools.map(p=>[p.index,p.tokenOrder,p.poolBalanceUnits,p.adminBalanceUnits,p.tokenHoldingUnits,p.aPrecise,p.nominalOutputCapUsdcToUsdbcUnits,p.nominalOutputCapUsdbcToUsdcUnits]),[[0,['USDbC','USDC'],['1015296','985245'],['0','1'],['1015296','985246'],'10000','1015296','985246'],[1,['USDC','USDbC'],['0','0'],['0','0'],['0','0'],'10000','0','0'],[2,['USDbC','USDC'],['103032','97007'],['0','0'],['103032','97007'],'20000','103032','97007'],[3,['USDC','USDbC'],['99965','108045'],['0','0'],['99965','108045'],'20000','108045','99965']]);
 for(const k of ['sourceBytecodeEquivalent','reservesVerified','consumedInputVerified','quoteAttempted','currentVerified','executable'])assert.equal(c[k],false);for(const k of ['usableLiquidityInferred','profit'])assert.equal(c[k],null);assert.match(r.notice,/conditional nominal token quantities, not usable liquidity, valuation or profit/);assert.equal(r.holdout.quotedRows,144);
});
test('actual spot endpoints retain 16 independent historical observations and 8 comparisons, no intra-block rows',async()=>{
 const r=await readResearchProgress(),s=r.shockSpotEndpointResearch;assert.equal(s.asOfUtc,'2026-12-31T05:49:41.006Z');assert.deepEqual([s.originReads,s.readCap,s.elapsedMs,s.minObservedPaceMs,s.completeHeads,s.observedPoolHeadRows,s.plannedPoolHeadRows,s.actualGetterReads,s.activeTerminalMatches,s.silentEndpointEqual,s.activeTerminalMismatches,s.silentEndpointDiffer,s.withheldComparisons,s.sourceRuntimeMatches,s.publicExactMatches,s.actualCommonBoundaryRows],[41,41,29234,525,4,16,16,32,4,4,0,0,0,16,0,0]);
 assert.equal(s.conditionalOnly,true);for(const k of ['sourceBytecodeEquivalence','writerInvariantVerified','intermediateStateVerified','currentVerified','executable'])assert.equal(s[k],false);assert.equal(s.comparisons.length,8);assert.deepEqual(s.comparisons.map(x=>[x.anchorIndex,x.venue,x.feePips,x.parentTick,x.eventTick]),[[0,'pancakeswap-v3',100,-202266,-202263],[0,'uniswap-v3',100,-202267,-202264],[0,'pancakeswap-v3',500,-202264,-202264],[0,'uniswap-v3',500,-202265,-202265],[1,'pancakeswap-v3',100,-202261,-202260],[1,'uniswap-v3',100,-202261,-202261],[1,'pancakeswap-v3',500,-202264,-202264],[1,'uniswap-v3',500,-202265,-202263]]);
 assert.ok(s.comparisons.every(x=>['parentSqrtPriceX96','eventSqrtPriceX96','parentLiquidity','eventLiquidity'].every(k=>typeof x[k]==='string'&&/^\d+$/.test(x[k]))));assert.match(r.notice,/silent endpoints equal only, no intermediate state/);assert.ok(r.notice.length<5000);const serialized=JSON.stringify(r);assert.doesNotMatch(serialized,/https?:\/\/|wss?:\/\/|base-mainnet\.g\.alchemy\.com|"endpoint"|"requests"|"journal"|"receipts"/);assert.equal(r.holdout.quotedRows,144);
});

test('flow-stratified historical aggregate ceiling lane retains every conditional row without direct quotes',async()=>{
 const r=await readResearchProgress(),f=r.flowScreenResearch;
 assert.deepEqual(f,{asOfUtc:'2026-12-31T05:54:16.902Z',originReads:78,readCap:78,elapsedMs:61358,minObservedPaceMs:525,completeHeads:6,observedPoolHeads:28,aggregateSubcalls:243,plannedRows:168,grossNonpositiveCeilings:138,referenceFeeNonpositiveCeilings:6,assumedReserveNonpositiveCeilings:10,inconclusiveCeilings:14,withheldRows:0,sourceSwaps:504,priorQuoteExcludedSwaps:9,eligibleSwaps:495,largestObservedWethFlowUnits:'33355328565',cbBtcInconclusiveCeilings:14,selectedStrata:8,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',laterPartitionIsNotBlindHoldout:true,exactQuoteAttempted:false,independentDirectGetterParityAtNewHeads:false,providerCompletenessProven:false,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false});
 assert.ok(r.notice.length<5000); assert.match(r.notice,/Flow-stratified ceilings are not quotes or returns/);assert.equal(r.holdout.quotedRows,144);assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);
 assert.doesNotMatch(JSON.stringify(f),/0x[a-f0-9]{40}|https?:|journal/);
});

test('actual separate direct followup of every inconclusive ceiling retains all conditional declines and zero positive views',async()=>{
 const r=await readResearchProgress(),f=r.flowDirectResearch;
 assert.deepEqual(f,{asOfUtc:'2026-12-31T06:00:38.028Z',originReads:201,readCap:201,elapsedMs:143037,minObservedPaceMs:525,plannedRows:168,plannedFollowupRows:14,conditionalDeclines:154,quotedRows:14,unavailableRows:0,withheldOrNotAttemptedRows:0,quoteReads:20,cacheHits:8,positiveGrossRows:0,positiveAfterReferenceFeeRows:0,positiveAfterAssumedReserveRows:0,completeHeads:4,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',bestGrossConditionalUsdcUnits:'-2345341',bestAfterReferenceFeeConditionalUsdcUnits:'-2350341',bestAfterAssumedReserveConditionalUsdcUnits:'-2400341',actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,sourceBytecodeEquivalent:false,currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.flowScreenResearch.exactQuoteAttempted,false);assert.equal(r.flowScreenResearch.inconclusiveCeilings,f.plannedFollowupRows);assert.equal(r.holdout.quotedRows,144);assert.ok(r.notice.length<5000);
 assert.doesNotMatch(JSON.stringify(f),/0x[a-f0-9]{40}|https?:|journal/);
});

test('separate continuation token-only holdings and legacy 4pool stored/holding reconciliation never become quotes or usable depth',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.curveContinuationResearch,{asOfUtc:'2026-12-31T05:55:45.376Z',blockNumber:'77486951',registryOriginReads:18,holdingOriginReads:23,priorSlots:8,newSlots:8,observedHoldingRows:8,belowThresholdRows:8,zeroHoldingRows:6,minimumRawUnitsPerToken:'10000000',registryMembershipVerified:false,poolRuntimeVerified:false,reservesVerified:false,usableLiquidityInferred:false,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,executable:false});
 assert.deepEqual(r.curveLegacyResearch,{asOfUtc:'2026-12-31T05:57:04.749Z',blockNumber:'77486951',originReads:39,plannedCoins:4,reconciledCoins:4,coins:[{symbol:'USDC',decimals:6,storedBalanceRaw:'26538926972',holdingRaw:'26539201918',adminResidueRaw:'274946'},{symbol:'USDbC',decimals:6,storedBalanceRaw:'25983929003',holdingRaw:'25984028752',adminResidueRaw:'99749'},{symbol:'axlUSDC',decimals:6,storedBalanceRaw:'26351222125',holdingRaw:'26351288567',adminResidueRaw:'66442'},{symbol:'crvUSD',decimals:18,storedBalanceRaw:'42320410023193646525074',holdingRaw:'42320672435506817538033',adminResidueRaw:'262412313171012959'}],sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,fullDepthVerified:false,withdrawabilityVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.curveNgResearch.scheduledPools,4);assert.equal(r.holdout.quotedRows,144);assert.ok(r.notice.length<5000);assert.doesNotMatch(JSON.stringify([r.curveContinuationResearch,r.curveLegacyResearch]),/0x[a-f0-9]{40}|https?:|journal/);
});
test('legacy four-coin comparison verifies all archived nominal native-USDC chains independently of identity-only checkpoint',async()=>{
 const r=await readResearchProgress(),review=await readOperationsReview();
 assert.deepEqual(r.curveLegacyCompareResearch,{asOfUtc:'2026-12-31T06:06:22.405Z',blockNumber:'77486951',originReads:51,readCap:53,elapsedMs:37454,minObservedPaceMs:525,
  plannedRows:8,quotedRows:8,unavailableRows:0,uniqueQuoteViews:14,cacheHits:2,grossPositive:0,feePositive:0,assumedReservePositive:0,
  bestTenGrossUsdcUnits:'-525',bestTenAfterFeeUsdcUnits:'-5525',bestTenAfterReserveUsdcUnits:'-55525',
  bestThousandGrossUsdcUnits:'-202489',bestThousandAfterFeeUsdcUnits:'-702489',bestThousandAfterReserveUsdcUnits:'-752489',
  loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',curveAPrecise:'37500',curveFeeRaw:'100000',curveFeeDenominator:'10000000000',canonicalRecheckMatched:true,
  localArithmeticVerified:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.curveLegacyResearch.originReads,39);assert.equal(r.curveLegacyResearch.quoteAttempted,false);assert.equal(review.counts.quotedPathSizeObservations,104);
 assert.equal(r.holdout.quotedRows,144);assert.equal(r.directEvidenceLedgerResearch.distinctStructuralKeys,1066);assert.equal(review.metrics.realizedProfit,null);
 assert.doesNotMatch(JSON.stringify(r.curveLegacyCompareResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('first-view counterfactual retains all actual second views and recomputes source-bounded ceilings',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.firstViewResourceResearch,{asOfUtc:'2026-12-31T06:00:38.028Z',plannedRows:168,priorConditionalDeclines:154,hypotheticalGrossExcludedRows:14,actualQuotedRows:14,
  actualOriginReads:201,actualUniqueQuoteReads:20,actualUniqueFirstViewReads:6,actualUniqueSecondViewReads:14,hypotheticalAvoidableUniqueSecondReads:14,hypotheticalRequiredUniqueQuoteReads:6,hypotheticalOriginReads:187,
  actualSavedReads:0,actualSavedCU:0,maxTenReturnedUpperUsdcUnits:'7654742',maxThousandReturnedUpperUsdcUnits:'94895383',counterfactualOnly:true,actualQuoteAttemptedInThisReplay:false,
  currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.flowDirectResearch.quotedRows,14);assert.equal(r.flowScreenResearch.inconclusiveCeilings,14);assert.match(r.notice,/actual saved reads and CU zero/);
 assert.doesNotMatch(JSON.stringify(r.firstViewResourceResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('latest prior engineering checkpoint keeps exact prior tree identities and distinct checks apart from older checkpoints',async()=>{
 const r=await readResearchProgress(),c=r.verifiedCheckpointResearch,review=await readOperationsReview();
 assert.deepEqual(c,{sourceCommit:'ae00114ccecf28a24af70105008a0e7ad37ee0b6',sourceTree:'0dd34f252cd7f7bf88d4a7f7dcb061cd66698757',monitorTests:855,
  monitorFullSuiteTests:854,monitorFinalArchiveTests:1,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:940,pythonTests:4,totalVerifiedChecks:944,syntaxFiles:378,boundaries:5,
  currentCandidateVerified:false,sourceStatus:'previous_independently_verified_engineering_checkpoint'});
 assert.equal(c.monitorFullSuiteTests+c.monitorFinalArchiveTests,c.monitorTests);assert.equal(c.monitorTests+c.localEvmTests+c.legacyTests,c.javascriptAndEvmTests);
 assert.equal(c.javascriptAndEvmTests+c.pythonTests,c.totalVerifiedChecks);assert.equal(r.testCounts.total,408);assert.equal(review.testCounts.total,387);assert.ok(r.notice.length<=4096);
});
test('additional archived method budget replays fixed 16 session subset without additive WSS or quota claim',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.additionalArchiveBudgetResearch,{asOfUtc:'2026-12-31T06:06:22.404Z',completedRuns:16,observedOriginRequests:1069,estimatedMethodCu:28116,
  observedExactHashViewRecords:916,distinctExactMethodParamKeys:804,crossRunRepeatedKeys:77,crossRunRepeatedOccurrences:112,conflictingKeys:0,withinRunRepeatOccurrences:0,
  nominalRepeatMethodCu:2576,actualRequestsSaved:0,actualCuSaved:0,safeToReuseEstablished:false,actualBilledCu:null,actualRemainingQuota:null,paidPlanAuthorized:false,currentVerified:false,executable:false});
 assert.equal(r.paperBudgetResearch.totalKnownWssBytes,1716280);assert.equal(r.shockRangeParityResearch.originReads,62);assert.equal(r.shockRangeParityResearch.methodCuEstimate,3500);
 assert.equal(r.curveLegacyCompareResearch.quotedRows,8);assert.equal(r.firstViewResourceResearch.actualSavedReads,0);assert.equal(r.verifiedCheckpointResearch.totalVerifiedChecks,944);
 assert.ok(r.notice.length<=4096);assert.match(r.notice,/fixed overlapping-session subset, not summed with prior lanes/);
 assert.doesNotMatch(JSON.stringify(r.additionalArchiveBudgetResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('WETH measured historical depth and tightened conditional saturation retain original marginal rows without fee or quote claim',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.wethDepthResearch,{asOfUtc:'2026-12-31T06:22:22.909Z',originReads:93,readCap:93,elapsedMs:75069,minObservedPaceMs:527,
  plannedHeads:2,completeHeads:2,marginalRows:8,marginalExcludedRows:4,marginalInconclusiveRows:4,withheldRows:0,tightenedRows:8,tightenedExcludedRows:6,tightenedInconclusiveRows:2,fiveThousandGrossExcludedRows:4,
  aeroReserveWethRaw:'1593011130878944466313',aeroReserveUsdcRaw:'2617385252424',loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',
  heads:[{blockNumber:'77512003',uniSqrtPriceX96:'3214688251168228629454310',uniTick:-202258,uniActiveLiquidityRaw:'3017483508766168607',survivingThousandAfterReserveUpperUsdcUnits:'571114'},
   {blockNumber:'77512004',uniSqrtPriceX96:'3215030356163104004209675',uniTick:-202256,uniActiveLiquidityRaw:'3017483508766168607',survivingThousandAfterReserveUpperUsdcUnits:'784203'}],
  actualAeroFeeUnknown:true,actualQuoteAttempted:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false,sizeDomainRawUnits:['10000000','5000000000'],allSizeExcludedDirections:2});
 assert.equal(r.additionalArchiveBudgetResearch.completedRuns,16);assert.equal(r.additionalArchiveBudgetResearch.observedOriginRequests,1069);assert.equal(r.verifiedCheckpointResearch.totalVerifiedChecks,944);
 assert.equal(r.firstViewResourceResearch.actualSavedReads,0);assert.equal(r.curveLegacyCompareResearch.quotedRows,8);assert.equal(r.holdout.quotedRows,144);
 assert.match(r.notice,/WETH depth saturation is a conditional upper bound/);assert.ok(r.notice.length<=4096);assert.doesNotMatch(JSON.stringify(r.wethDepthResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('two contextual WETH fee observations close only the retained two nominal research rows, not execution or market outcomes',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.wethDepthFeeResearch,{asOfUtc:'2026-12-31T06:27:17.325Z',originReads:39,readCap:39,elapsedMs:33125,minObservedPaceMs:528,
  plannedContexts:2,observedContexts:2,observedFeeGetters:6,plannedPriorRows:8,priorConditionallyExcludedRows:6,contextConditionallyExcludedRows:2,contextConditionallyInconclusiveRows:0,
  nominalPrincipalUsdcUnits:'1000000000',observedBaseFeeBps:30,totalZeroSenderFeeBps:30,totalMetaquoterArgumentFeeBps:30,totalFeeMevBps:0,totalFeeToxic:false,loanFeeBps:5,assumedGasReserveUsdcUnits:'50000',
  heads:[{blockNumber:'77512003',priorZeroFeeAfterReserveUpperUsdcUnits:'571114',contextGrossUpperUsdcUnits:'-1881106',contextAfterReferenceFeeUpperUsdcUnits:'-2381106',contextAfterAssumedReserveUpperUsdcUnits:'-2431106'},
   {blockNumber:'77512004',priorZeroFeeAfterReserveUpperUsdcUnits:'784203',contextGrossUpperUsdcUnits:'-1668656',contextAfterReferenceFeeUpperUsdcUnits:'-2168656',contextAfterAssumedReserveUpperUsdcUnits:'-2218656'}],
  actualEffectiveExecutionFeeVerified:false,actualQuoteAttempted:false,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.wethDepthResearch.tightenedInconclusiveRows,2);assert.equal(r.wethDepthResearch.actualAeroFeeUnknown,true);assert.equal(r.additionalArchiveBudgetResearch.observedOriginRequests,1069);
 assert.equal(r.verifiedCheckpointResearch.totalVerifiedChecks,944);assert.match(r.notice,/Contextual fee observations are not execution fees/);assert.ok(r.notice.length<=4096);
 assert.doesNotMatch(JSON.stringify(r.wethDepthFeeResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('Aero CL Stage C literal holdings cover two exact selected spacing1 pools, preserve original registry scope, do not imply usable depth',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.aeroClHoldingsResearch,{asOfUtc:'2026-12-31T06:50:09.369Z',blockNumber:'77486951',originReads:14,readCap:14,elapsedMs:12191,minObservedPaceMs:526,
  registrySlots:35,selectedPools:2,excludedZeroInRange:1,plannedHoldings:4,observedHoldings:4,priorRuntimeFingerprintMatches:6,linkedLibraryRuntimeBytes:18261,linkedLibraryFingerprintObserved:true,
  pools:[{pair:'USDC/EURC',spacing:1,holdings:[{symbol:'EURC',decimals:6,holdingRaw:'135038173235'},{symbol:'USDC',decimals:6,holdingRaw:'30694718856'}]},
   {pair:'USDC/USDbC',spacing:1,holdings:[{symbol:'USDC',decimals:6,holdingRaw:'4931148997'},{symbol:'USDbC',decimals:6,holdingRaw:'2995037218'}]}],
  excludedPair:'USDC/WETH',excludedInRangeLiquidityRaw:'0',sourceBytecodeEquivalence:false,swapSpendabilityVerified:false,usableLiquidityVerified:false,quoteAttempted:false,hookInvoked:false,effectiveFeeVerified:false,
  actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.aeroRegistryResearch.lookupSlots,45);assert.equal(r.additionalArchiveBudgetResearch.observedOriginRequests,1069);assert.equal(r.holdout.quotedRows,144);
 assert.doesNotMatch(JSON.stringify(r.aeroClHoldingsResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('later archived engineering checkpoint explicitly preserves prior 944, 408 and 387 checkpoints and excludes absent optional public-reference tests',async()=>{
 const r=await readResearchProgress(),c=r.laterVerifiedCheckpointResearch,a=await readOperationsReview();
 assert.deepEqual(c,{sourceCommit:'9d5b9f3345b763efb52416d107a9893cf8f2646f',sourceTree:'3fbe099fd93ece0a797d5f73cfc7653479793254',
  monitorTests:889,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:974,pythonTests:8,totalVerifiedChecks:982,syntaxFiles:398,boundaries:5,
  optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:'later_verified_engineering_checkpoint'});
 assert.equal(c.monitorTests+c.localEvmTests+c.legacyTests,c.javascriptAndEvmTests);assert.equal(c.javascriptAndEvmTests+c.pythonTests,c.totalVerifiedChecks);
 assert.equal(r.verifiedCheckpointResearch.totalVerifiedChecks,944);assert.equal(r.testCounts.total,408);assert.equal(a.testCounts.total,387);assert.ok(r.notice.length<=4096);
});
test('fresh prospective historical WETH returned events and 48 exact-parent/event conditional rows remain separate from actual quotes',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.prospectiveWethResearch,{asOfUtc:'2026-12-31T06:55:33.887Z',rangeAsOfUtc:'2026-12-31T06:53:32.470Z',rangeOriginReads:42,rangeReadCap:47,rangeElapsedMs:31073,rangeMinObservedPaceMs:527,
  firstBlock:'77547743',lastBlock:'77548042',sampledBlocks:300,poolBlockCells:1200,returnedLogs:75,returnedSwaps:69,positiveEligibleEvents:1,negativeEligibleEvents:0,selectedVenue:'pancakeswap-v3',selectedFeePips:100,
  selectedSignedUsdcUnits:'1068295668',parentBlock:'77547769',eventBlock:'77547770',exactAnchorsReconciled:1,spotOriginReads:23,spotReadCap:23,spotElapsedMs:19142,spotMinObservedPaceMs:535,spotHeads:2,poolHeadObservations:8,aggregateChildReads:70,
  plannedRows:48,grossNonpositiveRows:46,referenceFeeNonpositiveRows:2,inconclusiveRows:0,withheldRows:0,loanFeeBps:5,actualQuoteAttempted:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,
  transactionBoundaryStateVerified:false,currentVerified:false,candidateEligible:false,executable:false,heads:[
   {blockNumber:'77547769',bestTenGrossUpperUsdcUnits:'-1851',bestTenAfterReferenceFeeUpperUsdcUnits:'-6851',bestTenAfterReserveUpperUsdcUnits:'-56851',bestThousandGrossUpperUsdcUnits:'-185038',bestThousandAfterReferenceFeeUpperUsdcUnits:'-685038',bestThousandAfterReserveUpperUsdcUnits:'-735038'},
   {blockNumber:'77547770',bestTenGrossUpperUsdcUnits:'337',bestTenAfterReferenceFeeUpperUsdcUnits:'-4663',bestTenAfterReserveUpperUsdcUnits:'-54663',bestThousandGrossUpperUsdcUnits:'33797',bestThousandAfterReferenceFeeUpperUsdcUnits:'-466203',bestThousandAfterReserveUpperUsdcUnits:'-516203'}],
   independentDirectGetterParityAtNewHeads:false,assumedGasReserveUsdcUnits:'50000',loanAvailability:'unknown',actualExecutionGasUsdcUnits:null});
 assert.equal(r.additionalArchiveBudgetResearch.observedOriginRequests,1069);assert.equal(r.shockRangeParityResearch.comparedBlocks,570);assert.equal(r.aeroClHoldingsResearch.observedHoldings,4);
 assert.equal(r.laterVerifiedCheckpointResearch.totalVerifiedChecks,982);assert.equal(r.verifiedCheckpointResearch.totalVerifiedChecks,944);assert.ok(r.notice.length<=4096);
 assert.doesNotMatch(JSON.stringify(r.prospectiveWethResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('Aero CL transformed runtime source witness and raw configuration getters remain distinct from actual fee and swap depth',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.aeroClConfigResearch,{asOfUtc:'2026-12-31T06:57:16.775Z',blockNumber:'77486951',originReads:17,readCap:17,elapsedMs:13622,minObservedPaceMs:525,
  selectedPools:2,plannedGetters:11,observedGetters:11,sourceRuntimeMatches:4,runtimeRechecks:3,defaultScalingFactorRaw:'0',defaultFeeCapRawPips:'50000',secondsAgo:120,recordCallGasLimit:250000,
  mevTaxModulePointerObserved:true,clPoolTapePointerObserved:true,pointerInvocations:0,pools:[
   {pair:'USDC/EURC',baseFeeRawPips:'60',feeCapRawPips:'500',scalingFactorRaw:'1900000',initialFeeEnabled:false,initialFeeRawPips:'0',storedBlockFeeRawPips:'0'},
   {pair:'USDC/USDbC',baseFeeRawPips:'53',feeCapRawPips:'200',scalingFactorRaw:'1400000',initialFeeEnabled:false,initialFeeRawPips:'0',storedBlockFeeRawPips:'0'}],
  sourceBytecodeEquivalence:false,independentCompilerRebuild:false,zeroCacheIsEffectiveFee:false,quoteAttempted:false,hookDispatchInvoked:false,effectiveFeeVerified:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false});
 assert.equal(r.aeroClHoldingsResearch.observedHoldings,4);assert.equal(r.aeroClHoldingsResearch.effectiveFeeVerified,false);assert.equal(r.prospectiveWethResearch.plannedRows,48);assert.equal(r.laterVerifiedCheckpointResearch.totalVerifiedChecks,982);
 assert.ok(r.notice.length<=4096);assert.doesNotMatch(JSON.stringify(r.aeroClConfigResearch),/0x[a-f0-9]{40}|https?:|journal/);
});
test('first possible usable tick conditional ceiling replay links frozen historical routes and fresh marginal rows',async()=>{
 const r=await readResearchProgress();
 assert.deepEqual(r.firstBoundaryResearch,{asOfUtc:'2026-12-31T07:02:00Z',historicalPlannedRows:304,historicalActualRows:288,historicalUnavailableRows:16,historicalRouteViolations:0,historicalUniqueLegs:341,historicalLegViolations:0,freshRows:48,freshGrossNonpositiveRows:47,allSizeConditionalExcludedRows:48,bestGrossUpperUsdcUnits:'244',eventThousandGrossUpperUsdcUnits:'-91575',eventThousandAfterAssumedReserveUpperUsdcUnits:'-141575',assumedReserveUsdcUnits:'50000',actualQuoteAttempted:false,currentVerified:false,executable:false});
 assert.equal(r.prospectiveWethResearch.plannedRows,48);assert.ok(r.notice.length<=4096);
});
test('stable CL prospective returned-event census preserves all eight zero observations and no selected anchors; actual archives fail closed on mutation',async()=>{
 const r=await readResearchProgress(),s=r.stableClEventResearch;
 assert.deepEqual({...s,perPool:undefined},{asOfUtc:'2026-12-31T07:24:08.954Z',status:'observed_historical_range_flow_only',failure:null,completed:true,originReads:107,readCap:117,
  elapsedMs:67557,minObservedPaceMs:527,firstBlock:'77556034',lastBlock:'77557033',plannedBlocks:1000,plannedPoolBlockCells:8000,rawRetainedRangeBlocks:1000,sampledBlocks:1000,poolBlockCells:8000,returnedLogs:0,returnedSwaps:0,selectedPools:0,exactAnchorsReconciled:0,perPool:undefined,
  currentRuntimeIdentityVerified:false,currentVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false});
 const pairs=['USDC/EURC','USDC/USDbC','USDC/EURC','USDC/EURC','USDC/EURC','USDC/EURC','USDC/USDbC','USDC/USDbC'],venues=['aero-new-cl','aero-new-cl','uniswap-v3','uniswap-v3','pancakeswap-v3','pancakeswap-v3','uniswap-v3','pancakeswap-v3'],fees=[null,null,100,500,100,500,100,100];
 assert.equal(s.perPool.length,8);
 for(const [i,p] of s.perPool.entries())assert.deepEqual(p,{pair:pairs[i],venue:venues[i],role:i<2?'new_cl_sample':'ordinary_context_only',feePips:fees[i],tickSpacing:i<2?1:null,
  returnedLogs:0,returnedSwaps:0,unclassifiedSwaps:0,positiveNativeUsdc:0,negativeNativeUsdc:0,zeroNativeUsdc:0,selectedSignedUsdcUnits:null,eventBlock:null,parentBlock:null});
 assert.doesNotMatch(JSON.stringify(s),/0x[a-f0-9]{40}|https?:|journal/);assert.ok(r.notice.length<=4096);
 assert.deepEqual(r.latestVerifiedCheckpointResearch,{sourceCommit:'a74d63fb27fbc23d0acf655eb562089a8a827314',sourceTree:'8b8227ed5e627db94879b6be3ed4d4c878128b25',monitorTests:946,localEvmTests:69,legacyTests:16,javascriptAndEvmTests:1031,pythonTests:8,totalVerifiedChecks:1039,syntaxFiles:425,boundaries:5,optionalPublicReferenceTestsNotRegistered:7,registeredFailures:0,registeredSkips:0,currentCandidateVerified:false,sourceStatus:'latest_previous_verified_engineering_checkpoint'});
 assert.equal(r.laterVerifiedCheckpointResearch.totalVerifiedChecks,982);assert.equal(r.verifiedCheckpointResearch.totalVerifiedChecks,944);assert.equal(r.testCounts.total,408);
 const b=await evidence();
 for(const suffix of ['result.json.gz','journal.jsonl.gz']){
  const k=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-stable-cl-prospective-range-'+suffix);assert.ok(k>=0);
  const mutant=b.slice();mutant[k]=Buffer.from(b[k]);mutant[k][mutant[k].length-1]^=1;
  assert.throws(()=>projectResearchProgress(mutant),/Research progress evidence invalid or unavailable/);
 }
});
test('V4 fixed-key historical identity archive replays all 28 requests, preserves four exact row observations and cannot promote eligibility',async()=>{
 const r=await readResearchProgress(),v=r.v4IdentityResearch;
 assert.deepEqual(v,{
  asOfUtc:'2026-12-31T07:53:22.214Z',status:'historical_identity_observed',blockNumber:'77557043',blockHash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',
  originReads:28,originReadCap:28,canonicalRecheckMatched:true,managerRuntimeMatchesVerifier:true,stateViewRuntimeMatchesVerifier:true,
  rows:[
   {name:'WETH/USDC 100/1',poolId:'0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511',status:'parity_state_observation',
    activeLiquidity:'0',sqrtPriceX96:'4125593611853186161943899',lpFeePips:100,protocolFeeZeroForOnePips:0,protocolFeeOneForZeroPips:0},
   {name:'WETH/USDC 500/10',poolId:'0x90333bb05c258fe0dddb2840ef66f1a05165aa7dac6815d24e807cc6ebd943a0',status:'parity_state_observation',
    activeLiquidity:'23198695787769',sqrtPriceX96:'3207909389160698345563593',lpFeePips:500,protocolFeeZeroForOnePips:125,protocolFeeOneForZeroPips:125},
   {name:'USDC/cbBTC 100/1',poolId:'0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2',status:'parity_state_observation',
    activeLiquidity:'595939',sqrtPriceX96:'3501082102553641307728026220',lpFeePips:100,protocolFeeZeroForOnePips:25,protocolFeeOneForZeroPips:25},
   {name:'USDC/cbBTC 500/10',poolId:'0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078',status:'parity_state_observation',
    activeLiquidity:'78517965831',sqrtPriceX96:'3510311390828223577446800288',lpFeePips:500,protocolFeeZeroForOnePips:125,protocolFeeOneForZeroPips:125}
  ],failureReason:null,sourceBytecodeEquivalence:false,initializationEventVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false
 });
 // Nonzero sqrt and zero active liquidity remain literal observations, not
 // a liquidity, registration, current-state or trade-admission assertion.
 assert.equal(v.rows.filter(x=>x.activeLiquidity==='0').length,1);
 assert.equal(r.stableClEventResearch.originReads,107);assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.latestVerifiedCheckpointResearch.totalVerifiedChecks,1039);assert.equal(r.testCounts.total,408);
 assert.doesNotMatch(JSON.stringify(v),/https?:|wss?:|journal|rawSlot0|rawLiquidity|endpoint|provider|verifiedInitialized/);
 const b=await evidence();
 for(const suffix of ['manifest.json','result.json.gz','journal.jsonl.gz']){
  const k=RESEARCH_ARCHIVES.findIndex(p=>p.name==='base-2026-12-31-v4-hookless-identity-'+suffix);assert.ok(k>=0);
  const mutant=b.slice();mutant[k]=Buffer.from(b[k]);mutant[k][mutant[k].length-1]^=1;
  assert.throws(()=>projectResearchProgress(mutant),/Research progress evidence invalid or unavailable/);
 }
});

test('V4 finite historical study replays only pinned actual archives with separate fixed row denominator; unavailable is not zero',async()=>{
 const r=await readResearchProgress(),prefix='base-2026-12-31-v4-fixed-quote-study-';
 const source=RESEARCH_ARCHIVES.filter(p=>p.name.startsWith(prefix));
 if(source.length===0){
  // No actual root-reviewed run yet: the optional projection must be absent.
  assert.equal(Object.hasOwn(r,'v4FiniteSizeResearch'),false);return;
 }
 assert.equal(source.length,3);
 const v=r.v4FiniteSizeResearch;
 const a=JSON.parse(gunzipSync(await readFile(new URL('../../docs/evidence/'+prefix+'result.json.gz',import.meta.url))));
 assert.equal(v.originReads,a.requests);assert.equal(v.originReadCap,38);assert.equal(v.quoteReads,a.quoteAttempts);
 assert.equal(v.plannedRows,16);assert.equal(v.rows.length,16);
 assert.equal(v.completeRows+v.unavailableRows+v.notObservedRows,16);
 assert.deepEqual(v.rows.map(q=>q.principalUnits),['10000','100000','1000000','10000000','12500000','20000000','50000000','100000000'].flatMap(x=>[x,x]));
 const fees=['100-500','500-100'];
 assert.deepEqual(v.rows.map(q=>q.rowId.split(':')[1]),Array.from({length:8},()=>fees.slice().reverse()).flat());
 assert.deepEqual(v.rows.map(q=>q.order),a.projection.rows.map(q=>q.order));
 assert.equal(v.canonicalRecheckMatched,a.gates.canonicalRecheckMatched);
 const flags=['sourceBytecodeEquivalence','independentlyVerifiedInitialized','tokenBehaviorVerified','settledInputVerified','realExecutionFeesVerified','loanAvailabilityVerified','currentVerified','candidateEligible','executable'];
 assert.ok(flags.every(k=>v[k]===false));
 const amounts=['firstOutputUnits','secondOutputUnits','grossDeltaUnits','illustrativeLoanFeeUnits','illustrativeAfterCostsDeltaUnits','illustrativeZeroLoanFeeAfterReserveDeltaUnits','firstSimulatedGasUnits','secondSimulatedGasUnits'];
 if(!v.canonicalRecheckMatched){
  assert.equal(v.status,'partial_or_unavailable');assert.equal(v.completeRows,0);
  assert.equal(v.positiveGrossRows,null);assert.equal(v.positiveAfterCostsRows,null);
  assert.ok(v.rows.every(q=>['not_observed','withheld_no_final_header'].includes(q.status)&&amounts.every(k=>q[k]===null)));
 }else{
  assert.equal(v.status,'historical_v4_simulation_observed');assert.equal(v.notObservedRows,0);assert.equal(v.identityComplete,true);
  assert.equal(v.positiveGrossRows,v.rows.filter(q=>q.grossDeltaUnits!==null&&BigInt(q.grossDeltaUnits)>0n).length);
  assert.equal(v.positiveAfterCostsRows,v.rows.filter(q=>q.illustrativeAfterCostsDeltaUnits!==null&&BigInt(q.illustrativeAfterCostsDeltaUnits)>0n).length);
  for(const [i,q] of v.rows.entries()){
   const p=a.projection.rows[i];
   assert.equal(q.status,p.status);
   assert.equal(q.firstOutputUnits,p.firstLeg?.outputUnits??null);assert.equal(q.secondOutputUnits,p.secondLeg?.outputUnits??null);
   if(q.status==='historical_two_leg_nominal_outputs'){
    const input=BigInt(q.principalUnits),gross=BigInt(q.secondOutputUnits)-input,loan=(input*5n+9999n)/10000n;
    assert.equal(q.grossDeltaUnits,String(gross));assert.equal(q.illustrativeLoanFeeUnits,String(loan));
    assert.equal(q.illustrativeAfterCostsDeltaUnits,String(gross-loan-50000n));
    assert.equal(q.illustrativeZeroLoanFeeAfterReserveDeltaUnits,String(gross-50000n));
   }else assert.ok(amounts.slice(2,6).every(k=>q[k]===null));
  }
 }
 // Preserve the original identity and quote samples and never emit journal/raw provider fields.
 assert.equal(r.v4IdentityResearch.originReads,28);assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.stableClEventResearch.originReads,107);assert.equal(r.testCounts.total,408);
 assert.doesNotMatch(JSON.stringify(v),/https?:|wss?:|journal|rawResult|endpoint|providerURL/);
 const b=await evidence();
 for(const p of source){
  const k=RESEARCH_ARCHIVES.indexOf(p);assert.ok(k>=0);
  const mutant=b.slice();mutant[k]=Buffer.from(b[k]);mutant[k][mutant[k].length-1]^=1;
  assert.throws(()=>projectResearchProgress(mutant),/Research progress evidence invalid or unavailable/);
 }
});

test('V4 event census exposes all four fixed keys only after exact pinned replay, with raw partial range coverage separate',async()=>{
 const r=await readResearchProgress(),prefix='base-2026-12-31-v4-event-census-';
 const source=RESEARCH_ARCHIVES.filter(p=>p.name.startsWith(prefix));
 if(source.length===0){
  assert.equal(Object.hasOwn(r,'v4EventCensusResearch'),false);return;
 }
 assert.equal(source.length,3);
 const v=r.v4EventCensusResearch;
 const a=JSON.parse(gunzipSync(await readFile(new URL('../../docs/evidence/'+prefix+'result.json.gz',import.meta.url))));
 const p=a.projection,full=a.status==='observed_historical_v4_event_census';
 assert.equal(v.originReads,a.requests);assert.equal(v.originReadCap,109);
 assert.equal(v.plannedRanges,100);assert.equal(v.completedRanges,p.rawRetainedRangeBlocks/10);
 assert.equal(v.canonicalRecheckMatched,p.rangeEndpointsMatched);assert.equal(v.canonicalRecheckMatched,full);
 assert.equal(v.firstBlock,'77556034');assert.equal(v.lastBlock,'77557033');
 assert.deepEqual(v.rows.map(q=>q.poolId),[
  '0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511',
  '0x90333bb05c258fe0dddb2840ef66f1a05165aa7dac6815d24e807cc6ebd943a0',
  '0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2',
  '0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078'
 ]);
 assert.deepEqual(v.rows.map(q=>q.name),['WETH/USDC 100/1','WETH/USDC 500/10','USDC/cbBTC 100/1','USDC/cbBTC 500/10']);
 const flags=['sourceBytecodeEquivalence','independentCompletenessVerified','initializationEventRegistrationIndependentlyVerified','settlementVerified','currentVerified','candidateEligible','executable'];
 assert.ok(flags.every(k=>v[k]===false));
 if(!full){
  assert.equal(v.status,'partial_or_unavailable');
  assert.equal(v.totalEvents,null);assert.equal(v.classifiedSwaps,null);assert.equal(v.unclassifiedSwaps,null);
  assert.ok(v.rows.every(q=>q.eventCounts===null&&q.classifiedSwapCount===null&&q.unclassifiedSwapCount===null&&q.selectedAnchor===null));
 }else{
  assert.equal(v.status,'historical_v4_event_census_observed');
  assert.equal(v.completedRanges,100);assert.equal(v.originReads,109);
  assert.equal(v.totalEvents,p.returnedLogCount);
  // Exact retained observation, not a synthetic event or execution result.
  assert.equal(v.totalEvents,1);assert.equal(v.classifiedSwaps,1);assert.equal(v.unclassifiedSwaps,0);
  assert.ok(v.rows.slice(0,3).every(q=>Object.values(q.eventCounts).every(n=>n===0)&&q.selectedAnchor===null));
  assert.deepEqual(v.rows[3].eventCounts,{Initialize:0,Swap:1,ModifyLiquidity:0,Donate:0,ProtocolFeeUpdated:0});
  assert.deepEqual(v.rows[3].selectedAnchor,{
   blockNumber:'77556461',blockHash:'0x79772703f3adabdbccfa6251c195d5822f80eb3b689c71edc445029b7934a365',
   transactionHash:'0xcc4a27bd259528f2903c26b786986b71779ce58a298341ae2c12c9d3bca2e190',
   transactionIndex:'20',logIndex:'109',usdcDeltaUnits:'38364024'
  });
  assert.equal(v.classifiedSwaps,v.rows.reduce((n,q)=>n+q.classifiedSwapCount,0));
  assert.equal(v.unclassifiedSwaps,v.rows.reduce((n,q)=>n+q.unclassifiedSwapCount,0));
  assert.equal(v.totalEvents,v.rows.reduce((n,q)=>n+Object.values(q.eventCounts).reduce((a,b)=>a+b,0),0));
  for(const [i,q] of v.rows.entries()){
   const raw=p.perPool[i],anchor=raw.selectedAnchor;
   assert.deepEqual(q.eventCounts,raw.eventCounts);
   assert.equal(q.classifiedSwapCount,raw.classifiedSwapCount);assert.equal(q.unclassifiedSwapCount,raw.unclassifiedSwapCount);
   assert.equal(q.classifiedSwapCount+q.unclassifiedSwapCount,q.eventCounts.Swap);
   if(anchor){
    const {poolId,...rest}=anchor;assert.deepEqual(q.selectedAnchor,rest);
    assert.match(q.selectedAnchor.usdcDeltaUnits,/^-?[1-9][0-9]*$/);
    assert.equal(typeof q.selectedAnchor.transactionIndex,'string');
   }else assert.equal(q.selectedAnchor,null);
  }
 }
 assert.equal(r.v4IdentityResearch.originReads,28);assert.equal(r.v4FiniteSizeResearch.plannedRows,16);
 assert.equal(r.stableClEventResearch.originReads,107);assert.equal(r.holdout.quotedRows,144);
 assert.equal(r.latestVerifiedCheckpointResearch.totalVerifiedChecks,1039);assert.equal(r.testCounts.total,408);
 assert.doesNotMatch(JSON.stringify(v),/https?:|wss?:|journal|rawResult|endpoint|providerURL|profit|ranking/);
 const b=await evidence();
 for(const pin of source){
  const k=RESEARCH_ARCHIVES.indexOf(pin),mutant=b.slice();mutant[k]=Buffer.from(b[k]);mutant[k][mutant[k].length-1]^=1;
  assert.throws(()=>projectResearchProgress(mutant),/Research progress evidence invalid or unavailable/);
 }
});

test('address-qualified Aero registry archive projection is scoped, exact and never an economic observation',async()=>{
 const prefix='base-2026-12-31-aero-token-registry-';
 const source=RESEARCH_ARCHIVES.filter(p=>p.name.startsWith(prefix)),r=await readResearchProgress();
 if(source.length===0){assert.equal(Object.hasOwn(r,'aeroTokenRegistryObservation'),false);return;}
 assert.equal(source.length,3);
 const p=r.aeroTokenRegistryObservation,a=JSON.parse(gunzipSync(await readFile(new URL('../../docs/evidence/'+prefix+'result.json.gz',import.meta.url))));
 const full=a.status==='observed_registry_only',q=a.projection;
 assert.equal(p.originReads,a.requests);assert.equal(p.originReadCap,51);
 assert.equal(p.blockNumber,'77557033');assert.equal(p.blockHash,'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e');
 assert.equal(p.canonicalRecheckMatched,full);assert.equal(p.plannedSlots,36);
 for(const k of ['rawRetainedLookupSlots','reconciledSlots','nonzeroLookupRows','zeroAddressRows','perToken','lookups','tokens','factories','enabledSpacings'])assert.deepEqual(p[k],q[k]);
 assert.ok(['poolRuntimeVerified','tokenBehaviorVerified','sourceBytecodeEquivalence','registryMembershipVerified','feeContextVerified','providerCompletenessVerified','currentVerified','candidateEligible','executable'].every(k=>p[k]===false));
 if(full){
  assert.equal(p.originReads,51);assert.equal(p.reconciledSlots,36);assert.equal(p.nonzeroLookupRows+p.zeroAddressRows,36);
  assert.equal(p.perToken[0].address,'0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee');assert.equal(p.perToken[1].address,'0x940181a94a35a4569e4529a3cdfb74e38fd98631');
  assert.equal(p.lookups.filter(x=>x.tokenId==='new_aero').length,18);
  assert.equal(p.lookups.filter(x=>x.tokenId==='legacy_aero').length,18);
  assert.equal(new Set(p.lookups.filter(x=>x.poolAddress!==null).map(x=>x.poolAddress)).size,p.nonzeroLookupRows);
  assert.deepEqual(p.enabledSpacings.sorted,[1,10,50,100,150,200,250]);
  assert.equal(p.nonzeroLookupRows,8);assert.equal(p.zeroAddressRows,28);
  assert.deepEqual(p.perToken.map(t=>[t.nonzeroLookupRows,t.zeroAddressRows]),[[7,11],[1,17]]);
  assert.deepEqual(p.tokens.map(t=>t.decimals),[18,18,6,18]);
  assert.notEqual(p.tokens[0].runtime.keccak256,p.tokens[1].runtime.keccak256);
  assert.deepEqual(p.lookups.filter(x=>x.poolAddress!==null).map(x=>[x.slotId,x.poolAddress,x.receiptJournalId]),[
   ['new_aero/usdc|volatile','0xf634058dc94e6bf8e828e27621320c423bc8b18e',16],
   ['new_aero/usdc|cl:1','0xb27460d0e2b4ec0fd2b2c29f0c2b29d4c045f863',17],
   ['new_aero/usdc|cl:100','0x422df9aa896e883c9cdcbad309c0785b7364a1cf',20],
   ['new_aero/usdc|cl:200','0xd0acf293547457fb4fe9ee32ca93e89497626816',22],
   ['new_aero/weth|stable','0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431',24],
   ['new_aero/weth|volatile','0xc04ba378e83ff61cdb542ee4da88e1241cc54e60',25],
   ['new_aero/weth|cl:200','0xc85d5cb72d1aad6f152a8decad228ae4a59ac9b3',31],
   ['legacy_aero/usdc|cl:1','0x8633de99c8905812921a1dc3c308715bb3dae2e1',35]
  ]);
 }else{
  for(const k of ['nonzeroLookupRows','zeroAddressRows','perToken','lookups','tokens','factories','enabledSpacings'])assert.equal(p[k],null);
  assert.equal(p.reconciledSlots,0);
 }
 // Existing historical samples are not overwritten or relabelled.
 assert.equal(r.v4EventCensusResearch.originReads,109);assert.equal(r.holdout.quotedRows,144);
 assert.doesNotMatch(JSON.stringify(p),/https?:|wss?:|"journal"|"rawResult"|"endpoint"|"providerURL"/);
 const b=await evidence();
 for(const pin of source){const i=RESEARCH_ARCHIVES.indexOf(pin),bad=b.slice();bad[i]=Buffer.from(b[i]);bad[i][bad[i].length-1]^=1;assert.throws(()=>projectResearchProgress(bad),/Research progress evidence invalid or unavailable/);}
});
