// Read-only browser projection. No wallet, bot, network provider or trading API.
// All financial quantities remain exact integer micro-USDC until display.
const SIGNED=/^-?(?:0|[1-9][0-9]{0,77})$/;
const DECIMAL=/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$/;
const number=v=>Number.isSafeInteger(v)&&v>=0;
const integral=v=>typeof v==='string'&&SIGNED.test(v);
const quantity=v=>v===null||integral(v);
const nonempty=v=>typeof v==='string'&&v.length>0&&v.length<5000;
const sum=values=>values.reduce((a,b)=>a+b,0);
const recognizedMetrics=['realizedProfit','successRate','roi','mevSavings','tradingVolume','liquidity','marketDepth','aiAccuracy'];
const validSample=s=>s&&nonempty(s.label)&&nonempty(s.amountUsdc)&&DECIMAL.test(s.amountUsdc)&&number(s.quotedCycles)&&quantity(s.bestGrossUsdcUnits)&&quantity(s.bestNetUsdcUnits)&&nonempty(s.status)&&nonempty(s.source);
const validPath=p=>p&&Array.isArray(p.tokenOrder)&&p.tokenOrder.length===4&&p.tokenOrder.every(nonempty)&&Array.isArray(p.venueOrder)&&p.venueOrder.length===3&&p.venueOrder.every(nonempty)&&Array.isArray(p.poolIds)&&p.poolIds.length===3&&p.poolIds.every(nonempty);
const validPathRows=rows=>Array.isArray(rows)&&rows.length<=200&&rows.every(p=>p&&validPath(p.bestPath)&&integral(p.grossUsdcUnits)&&integral(p.netUsdcUnits)&&quantity(p.zeroFeeWithGasUsdcUnits));
function maxValue(rows,key){return rows.length?rows.reduce((a,r)=>a===null||BigInt(r[key])>BigInt(a)?r[key]:a,null):null;}
const positiveInteger=v=>number(v)&&v>0;
const blockNumber=v=>typeof v==='string'&&/^[1-9][0-9]{0,15}$/.test(v);
const milliseconds=v=>number(v)&&v<=600000;
const exactKeys=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const utc=v=>{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))return false;
 return new Date(v).toISOString()===(v.includes('.')?v:v.slice(0,-1)+'.000Z');
};
const v3Keys=['localV3','sizeDirectionHoldout','aggregateState','liveLocal'];
const positiveDuration=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=600000;
const countFields=(obj,fields)=>fields.every(k=>number(obj[k])&&obj[k]<=1000000);
function validateV3Research(p){
 const l=p.localV3,h=p.sizeDirectionHoldout,a=p.aggregateState,v=p.liveLocal;
 const lk=['parityLegs','parityMatched','stateReads','poolSnapshots','recordedPaths','medianUs','p95Us'];
 if(!exactKeys(l,[...lk,'localOnly'])||!countFields(l,lk)||!positiveInteger(l.parityLegs)||l.parityMatched!==l.parityLegs||!positiveInteger(l.stateReads)||!positiveInteger(l.poolSnapshots)||l.poolSnapshots>l.stateReads||!positiveInteger(l.recordedPaths)||!positiveInteger(l.medianUs)||l.p95Us<l.medianUs||l.localOnly!==true)throw Error('Invalid local V3 parity evidence');
 const hk=['actualPaths','priorControl','newPaths','localMatchedNew','abstainedNew','actualLegs','localExactLegs','localAbstainedLegs','mismatches','grossPositive'];
 if(!exactKeys(h,[...hk,'sameBlockOnly'])||!countFields(h,hk)||!positiveInteger(h.actualPaths)||!positiveInteger(h.priorControl)||!positiveInteger(h.newPaths)||h.actualPaths!==h.priorControl+h.newPaths||h.newPaths!==h.localMatchedNew+h.abstainedNew||h.actualLegs!==2*h.actualPaths||h.actualLegs!==h.localExactLegs+h.localAbstainedLegs||h.mismatches!==0||h.grossPositive!==0||h.sameBlockOnly!==true)throw Error('Invalid size and direction holdout evidence');
 const ak=['historicalBlocks','serialReads','aggregateReads','gettersMatched','gettersTotal'];
 if(!exactKeys(a,[...ak,'perCallMs','sourceBytecodeEquivalence'])||!countFields(a,ak)||!positiveInteger(a.historicalBlocks)||!positiveInteger(a.serialReads)||a.serialReads!==l.stateReads||!positiveInteger(a.aggregateReads)||a.aggregateReads>=a.serialReads||!positiveInteger(a.gettersTotal)||a.gettersMatched!==a.gettersTotal||!Array.isArray(a.perCallMs)||a.perCallMs.length!==a.historicalBlocks||!a.perCallMs.every(positiveDuration)||a.sourceBytecodeEquivalence!==false)throw Error('Invalid aggregate state evidence');
 const vk=['attempts','completed','dataReads','originRequests','quotedRows','supersededRows','sameHeadRows','positiveCandidates'];
 if(!exactKeys(v,[...vk,'durationMs','localOnly','observedCurrentQuoter'])||!countFields(v,vk)||!positiveInteger(v.attempts)||!positiveInteger(v.completed)||v.completed>v.attempts||!positiveInteger(v.dataReads)||v.originRequests<v.dataReads||!positiveInteger(v.quotedRows)||v.supersededRows!==v.quotedRows||v.sameHeadRows!==0||v.positiveCandidates!==0||!Array.isArray(v.durationMs)||v.durationMs.length!==v.completed||!v.durationMs.every(x=>milliseconds(x)&&x>0)||v.localOnly!==true||v.observedCurrentQuoter!==false)throw Error('Invalid bounded local quote evidence');
}
// This later cohort has its own timestamp; the older research checkpoint is unchanged.
function validateWethEventResearch(w){
 const counts=['blocks','nonemptyBlocks','totalLogs','pancakeLogs','uniswapLogs','coveredStateMatched','coveredStateTotal','preflightGapMs','preflightRequiredMs','headerResponsesRehashed','addressChecksExcluded','addressChecksPossible','addressChecksAligned','counterfactualLogReadsAvoided','actualLogReadsAvoided','actualQuotePaths','localMatchedPaths','actualQuoteLegs','localExactLegs','grossPositive','quoteOriginRequests'];
 if(!exactKeys(w,['asOfUtc',...counts,'qualifiedState','strictPreflightPassed','currentVerified','executable'])||!utc(w.asOfUtc)||!countFields(w,counts)||
 !positiveInteger(w.blocks)||!positiveInteger(w.nonemptyBlocks)||w.nonemptyBlocks>w.blocks||w.totalLogs<w.nonemptyBlocks||w.totalLogs!==w.pancakeLogs+w.uniswapLogs||
 !positiveInteger(w.coveredStateTotal)||w.coveredStateMatched!==w.coveredStateTotal||w.qualifiedState!==false||w.strictPreflightPassed!==false||!positiveInteger(w.preflightGapMs)||w.preflightGapMs>=w.preflightRequiredMs||
 w.headerResponsesRehashed!==2*w.blocks||w.addressChecksAligned!==2*w.blocks||w.addressChecksAligned!==w.addressChecksExcluded+w.addressChecksPossible||w.counterfactualLogReadsAvoided!==w.blocks-w.nonemptyBlocks||2*w.counterfactualLogReadsAvoided>w.addressChecksExcluded||w.actualLogReadsAvoided!==0||
 !positiveInteger(w.actualQuotePaths)||w.actualQuoteLegs!==2*w.actualQuotePaths||w.localMatchedPaths!==w.actualQuotePaths||w.localExactLegs!==w.actualQuoteLegs||w.grossPositive!==0||!positiveInteger(w.quoteOriginRequests)||w.currentVerified!==false||w.executable!==false)throw Error('Invalid WETH event research evidence');
}
// Later bounded stream evidence and broader historical quote sample remain separate.
function validateDualStreamResearch(x){
 const counts=['heads','scopeLogs','matchedLogs','matchedBlocks','exactBlocks','localArrivalOffsetMinMs','localArrivalOffsetMaxMs','teardownLogs','exactReads','firstNonemptyOrderedLogs','coveredStateMatched','coveredStateTotal','preflightMinObservedMs','preflightRequiredMs','preflightPaceViolations','projectionIterations','projectionMedianUs','projectionP95Us','projectionMatchedRoutes','broaderPools','broaderOriginReads','broaderUniqueQuoteCalls','broaderRows','grossPositive','feePositive','assumedReservePositive','loanFeeBps','localComparedPaths','localExactPaths','localComparedLegs','localExactLegs','notComparedNon100Rows'];
 if(!exactKeys(x,['asOfUtc',...counts,'headsUnsubscribed','logsUnsubscribed','strictPreflightPassed','broaderFeePips','assumedGasReserveUsdcUnits','loanCapacityUsdcUnits','currentVerified','executable'])||!utc(x.asOfUtc)||!countFields(x,counts)||
 !positiveInteger(x.heads)||!positiveInteger(x.scopeLogs)||x.matchedLogs!==x.scopeLogs||x.matchedBlocks!==x.heads||x.exactBlocks!==x.heads||x.headsUnsubscribed!==true||x.logsUnsubscribed!==true||
 !milliseconds(x.localArrivalOffsetMinMs)||!milliseconds(x.localArrivalOffsetMaxMs)||x.localArrivalOffsetMinMs>x.localArrivalOffsetMaxMs||!positiveInteger(x.teardownLogs)||x.exactReads!==3*x.exactBlocks+1||
 !positiveInteger(x.firstNonemptyOrderedLogs)||x.firstNonemptyOrderedLogs>x.scopeLogs||!positiveInteger(x.coveredStateTotal)||x.coveredStateMatched!==x.coveredStateTotal||x.strictPreflightPassed!==true||!positiveInteger(x.preflightRequiredMs)||x.preflightMinObservedMs<x.preflightRequiredMs||x.preflightPaceViolations!==0||
 !positiveInteger(x.projectionIterations)||!positiveInteger(x.projectionMedianUs)||x.projectionP95Us<x.projectionMedianUs||!positiveInteger(x.projectionMatchedRoutes)||
 x.broaderPools!==4||!Array.isArray(x.broaderFeePips)||x.broaderFeePips.length!==2||x.broaderFeePips[0]!==100||x.broaderFeePips[1]!==500||x.broaderOriginReads<x.broaderUniqueQuoteCalls||!positiveInteger(x.broaderUniqueQuoteCalls)||x.broaderRows!==2*x.broaderPools*(x.broaderPools-1)||x.broaderUniqueQuoteCalls<x.broaderRows||
 x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<0n||x.loanFeeBps>10000||!integral(x.loanCapacityUsdcUnits)||BigInt(x.loanCapacityUsdcUnits)<=0n||
 !positiveInteger(x.localComparedPaths)||x.localComparedPaths!==x.localExactPaths||x.localComparedLegs!==2*x.localComparedPaths||x.localExactLegs!==x.localComparedLegs||x.localComparedPaths!==x.projectionMatchedRoutes||x.localComparedPaths+x.notComparedNon100Rows!==x.broaderRows||x.currentVerified!==false||x.executable!==false)throw Error('Invalid dual-stream research evidence');
}
// The later full-scope arithmetic comparison is an extension of the frozen dual lane.
function validateFourPoolV2Research(x,d){
 const counts=['historicalBlocks','stateOriginReads','preflightOriginReads','stateGetterOriginReads','preflightMinObservedMs','stateMinObservedMs','requiredPaceMs','actualRoutes','localMatchedRoutes','uniqueDirectLegs','localExactUniqueLegs','fee100Legs','fee500Legs','abstainedLegs','mismatchLegs','uniqueLocalQuotes','cacheHits','grossPositive'];
 if(!exactKeys(x,['asOfUtc',...counts,'strictPacingPassed','currentVerified','executable'])||!utc(x.asOfUtc)||!d||Date.parse(x.asOfUtc)<=Date.parse(d.asOfUtc)||!countFields(x,counts)||
 x.historicalBlocks!==1||!positiveInteger(x.preflightOriginReads)||!positiveInteger(x.stateGetterOriginReads)||x.stateOriginReads!==x.preflightOriginReads+x.stateGetterOriginReads||!positiveInteger(x.requiredPaceMs)||x.preflightMinObservedMs<x.requiredPaceMs||x.stateMinObservedMs<x.requiredPaceMs||x.strictPacingPassed!==true||
 x.actualRoutes!==d.broaderRows||x.localMatchedRoutes!==x.actualRoutes||x.uniqueDirectLegs!==d.broaderUniqueQuoteCalls||x.localExactUniqueLegs!==x.uniqueDirectLegs||!positiveInteger(x.fee100Legs)||!positiveInteger(x.fee500Legs)||x.fee100Legs+x.fee500Legs!==x.uniqueDirectLegs||
 x.abstainedLegs!==0||x.mismatchLegs!==0||x.uniqueLocalQuotes!==x.uniqueDirectLegs||x.uniqueLocalQuotes+x.cacheHits!==2*x.actualRoutes||x.grossPositive!==0||x.currentVerified!==false||x.executable!==false)throw Error('Invalid full four-pool V2 research evidence');
}
// Wider three-asset route search is quote-only evidence, distinct from prior arithmetic parity.
function validateTwelvePoolResearch(x,f){
 const counts=['historicalBlocks','pools','tokens','plannedRows','quotedRows','unavailableRows','clippedUniqueQuoteKeys','unsearchedRows','tenPlanned','tenQuoted','thousandPlanned','thousandQuoted','thousandTwoHopPlanned','thousandTwoHopQuoted','thousandThreeHopPlanned','thousandThreeHopQuoted','originReads','newQuoteReads','priorQuoteSeeds','cacheHits','minObservedPaceMs','grossPositive','feePositive','assumedReservePositive','loanFeeBps'];
 if(!exactKeys(x,['asOfUtc',...counts,'feePips','incomplete','bestTenGrossUsdcUnits','bestThousandGrossUsdcUnits','assumedGasReserveUsdcUnits','historicalLoanReference','localParityVerified','currentVerified','executable'])||!utc(x.asOfUtc)||!f||Date.parse(x.asOfUtc)<=Date.parse(f.asOfUtc)||!countFields(x,counts)||
 x.historicalBlocks!==1||x.pools!==12||x.tokens!==3||!Array.isArray(x.feePips)||x.feePips.length!==2||x.feePips[0]!==100||x.feePips[1]!==500||
 !positiveInteger(x.plannedRows)||!positiveInteger(x.quotedRows)||x.plannedRows!==x.quotedRows+x.unavailableRows||!positiveInteger(x.unavailableRows)||!positiveInteger(x.clippedUniqueQuoteKeys)||x.clippedUniqueQuoteKeys>x.unavailableRows||x.unsearchedRows!==0||x.incomplete!==false||
 !positiveInteger(x.tenPlanned)||x.tenPlanned!==x.thousandPlanned||x.tenQuoted!==x.tenPlanned||x.plannedRows!==x.tenPlanned+x.thousandPlanned||x.quotedRows!==x.tenQuoted+x.thousandQuoted||x.thousandPlanned!==x.thousandQuoted+x.unavailableRows||
 x.thousandTwoHopPlanned!==24||x.thousandTwoHopQuoted!==x.thousandTwoHopPlanned||x.thousandThreeHopPlanned!==128||x.thousandThreeHopPlanned!==x.thousandThreeHopQuoted+x.unavailableRows||x.thousandTwoHopPlanned+x.thousandThreeHopPlanned!==x.thousandPlanned||x.thousandTwoHopQuoted+x.thousandThreeHopQuoted!==x.thousandQuoted||
 !positiveInteger(x.newQuoteReads)||x.originReads<x.newQuoteReads||x.priorQuoteSeeds!==f.uniqueDirectLegs||!positiveInteger(x.cacheHits)||x.minObservedPaceMs<f.requiredPaceMs||
 x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||!integral(x.bestTenGrossUsdcUnits)||BigInt(x.bestTenGrossUsdcUnits)>=0n||!integral(x.bestThousandGrossUsdcUnits)||BigInt(x.bestThousandGrossUsdcUnits)>=0n||
 x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<0n||x.historicalLoanReference!==true||x.localParityVerified!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid twelve-pool historical search evidence');
}
// Later local parity preserves the direct quote-only denominator and all abstentions.
function validateTwelvePoolLocalResearch(x,t){
 const counts=['historicalBlocks','stateOriginReads','preflightOriginReads','stateGetterOriginReads','preflightMinObservedMs','stateMinObservedMs','requiredPaceMs','newStateEntries','totalReviewedStateEntries','retainedRows','exactRows','localWithheldRows','directUnavailableRows','mismatchRows','actualUniqueQuotedLegs','exactLegs','localWithheldLegs','unknownBitmapWordLegs','mismatchLegs','directUnavailableKeys','directUnavailableBothWithheld','localQuotesWithoutDirect','uniqueLocalQuotes','cacheHits','localQuotedRows','localWithheldTotalRows','localUnsearchedRows'];
 if(!exactKeys(x,['asOfUtc',...counts,'strictPacingPassed','currentVerified','executable'])||!utc(x.asOfUtc)||!t||Date.parse(x.asOfUtc)<=Date.parse(t.asOfUtc)||!countFields(x,counts)||
 x.historicalBlocks!==t.historicalBlocks||!positiveInteger(x.preflightOriginReads)||!positiveInteger(x.stateGetterOriginReads)||x.stateOriginReads!==x.preflightOriginReads+x.stateGetterOriginReads||!positiveInteger(x.requiredPaceMs)||x.preflightMinObservedMs<x.requiredPaceMs||x.stateMinObservedMs<x.requiredPaceMs||x.strictPacingPassed!==true||
 x.totalReviewedStateEntries!==t.pools||x.newStateEntries!==x.totalReviewedStateEntries-4||
 x.retainedRows!==t.plannedRows||x.directUnavailableRows!==t.unavailableRows||x.retainedRows!==x.exactRows+x.localWithheldRows+x.directUnavailableRows||x.exactRows+x.localWithheldRows!==t.quotedRows||!positiveInteger(x.exactRows)||!positiveInteger(x.localWithheldRows)||x.mismatchRows!==0||
 !positiveInteger(x.actualUniqueQuotedLegs)||!positiveInteger(x.exactLegs)||!positiveInteger(x.localWithheldLegs)||x.actualUniqueQuotedLegs!==x.exactLegs+x.localWithheldLegs||x.unknownBitmapWordLegs!==x.localWithheldLegs||x.mismatchLegs!==0||x.directUnavailableKeys!==t.clippedUniqueQuoteKeys||x.directUnavailableBothWithheld!==x.directUnavailableKeys||x.localQuotesWithoutDirect!==0||
 !positiveInteger(x.uniqueLocalQuotes)||!positiveInteger(x.cacheHits)||x.localQuotedRows!==x.exactRows||x.localWithheldTotalRows!==x.localWithheldRows+x.directUnavailableRows||x.localQuotedRows+x.localWithheldTotalRows!==x.retainedRows||x.localUnsearchedRows!==0||x.currentVerified!==false||x.executable!==false)throw Error('Invalid bounded twelve-pool local comparison evidence');
}
// Cross-family view evidence is a distinct fixed-scope cohort, not combined local parity.
function validateCrossFamilyResearch(x,l){
 const counts=['historicalBlocks','pools','originReads','independentDirectViews','plannedRoutes','quotedRoutes','nonV3Routes','grossPositive','feePositive','assumedReservePositive','loanFeeBps','newAeroFeeObservations','newAeroFeeBps','newAeroExactDirectLegs','newAeroUsageRefs'];
 if(!exactKeys(x,['asOfUtc',...counts,'bestGrossUsdcUnits','bestNonV3GrossUsdcUnits','assumedGasReserveUsdcUnits','sourceBytecodeEquivalence','mixedVenueLocalParityVerified','currentVerified','executable'])||!utc(x.asOfUtc)||!l||Date.parse(x.asOfUtc)<=Date.parse(l.asOfUtc)||!countFields(x,counts)||
 x.historicalBlocks!==1||x.pools!==5||x.plannedRoutes!==x.pools*(x.pools-1)||x.quotedRoutes!==x.plannedRoutes||x.nonV3Routes!==x.quotedRoutes-2||!positiveInteger(x.independentDirectViews)||x.independentDirectViews>x.originReads||
 x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||!integral(x.bestGrossUsdcUnits)||BigInt(x.bestGrossUsdcUnits)>=0n||!integral(x.bestNonV3GrossUsdcUnits)||BigInt(x.bestNonV3GrossUsdcUnits)>BigInt(x.bestGrossUsdcUnits)||
 x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<0n||!positiveInteger(x.newAeroFeeObservations)||x.newAeroFeeBps>10000||x.newAeroExactDirectLegs!==x.newAeroFeeObservations||x.newAeroExactDirectLegs>x.independentDirectViews||x.newAeroUsageRefs!==2*(x.pools-1)||x.newAeroUsageRefs<x.newAeroExactDirectLegs||
 x.sourceBytecodeEquivalence!==false||x.mixedVenueLocalParityVerified!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical cross-family quote comparison');
}
// Same retained graph, faster offline compute; conditional spot ceilings are not quote parity.
function validateSearchEfficiencyResearch(x,l,t){
 const counts=['plannedRows','exactRows','withheldRows','timedPairs','v3MedianUs','v4MedianUs','v3P95Us','v4P95Us','equalEntireGraphs','boundNonpositiveRows','boundInconclusiveRows','directQuotedRows','directBoundViolations','distinctQuotedLegs','legBoundViolations','spotWithheldRows'];
 if(!exactKeys(x,['asOfUtc',...counts,'networkTimingIncluded','currentVerified','executable'])||!utc(x.asOfUtc)||!l||!t||Date.parse(x.asOfUtc)<=Date.parse(l.asOfUtc)||!countFields(x,counts)||
 x.plannedRows!==l.retainedRows||x.exactRows!==l.exactRows||x.withheldRows!==l.localWithheldTotalRows||x.exactRows+x.withheldRows!==x.plannedRows||
 !positiveInteger(x.timedPairs)||x.equalEntireGraphs!==2*x.timedPairs||!positiveInteger(x.v3MedianUs)||!positiveInteger(x.v4MedianUs)||x.v3P95Us<x.v3MedianUs||x.v4P95Us<x.v4MedianUs||x.v4MedianUs>=x.v3MedianUs||x.v4P95Us>=x.v3P95Us||
 x.boundNonpositiveRows+x.boundInconclusiveRows+x.spotWithheldRows!==x.plannedRows||x.spotWithheldRows!==0||x.directQuotedRows!==t.quotedRows||x.directBoundViolations!==0||x.distinctQuotedLegs!==l.actualUniqueQuotedLegs||x.legBoundViolations!==0||
 x.networkTimingIncluded!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid offline search efficiency evidence');
}
// Independent EURC cohort with capped reads and explicit direct-view failures.
function validateEurcResearch(x){
 const counts=['plannedRows','quotedRows','unavailableRows','registeredPools','originReads','readCap','attemptedViews','viewCap','contractReverts','grossPositive','feePositive','assumedReservePositive','loanFeeBps','requiredPaceMs','minObservedPaceMs'];
 if(!exactKeys(x,['asOfUtc',...counts,'bestTenGrossUsdcUnits','bestThousandGrossUsdcUnits','assumedGasReserveUsdcUnits','currentVerified','executable'])||!utc(x.asOfUtc)||!countFields(x,counts)||
 x.registeredPools!==6||x.plannedRows!==2*x.registeredPools*(x.registeredPools-1)||!positiveInteger(x.quotedRows)||!positiveInteger(x.unavailableRows)||x.plannedRows!==x.quotedRows+x.unavailableRows||
 !positiveInteger(x.originReads)||x.originReads>x.readCap||!positiveInteger(x.attemptedViews)||x.attemptedViews>x.viewCap||x.attemptedViews>x.originReads||!positiveInteger(x.contractReverts)||x.contractReverts>x.attemptedViews||
 x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||!integral(x.bestTenGrossUsdcUnits)||BigInt(x.bestTenGrossUsdcUnits)>=0n||!integral(x.bestThousandGrossUsdcUnits)||BigInt(x.bestThousandGrossUsdcUnits)>=0n||
 x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<0n||!positiveInteger(x.requiredPaceMs)||x.minObservedPaceMs<x.requiredPaceMs||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical EURC research evidence');
}
// A bounded conditional screen and exact local quote pipeline performs different work.
function validateScreenedPipelineResearch(x,e,l){
 const counts=['plannedRows','screenedRows','inconclusiveRows','localQuotedRows','localWithheldRows','fullUniqueQuoteCalls','screenUniqueQuoteCalls','fullMedianUs','screenMedianUs','fullP95Us','screenP95Us','timedPairs','matchedOutputs'];
 if(!exactKeys(x,['asOfUtc',...counts,'networkTimingIncluded','currentVerified','executable'])||!utc(x.asOfUtc)||!e||!l||Date.parse(x.asOfUtc)<=Date.parse(e.asOfUtc)||!countFields(x,counts)||
 x.plannedRows!==e.plannedRows||x.screenedRows!==e.boundNonpositiveRows||x.inconclusiveRows!==e.boundInconclusiveRows||x.screenedRows+x.inconclusiveRows!==x.plannedRows||x.localQuotedRows!==0||x.localWithheldRows!==x.inconclusiveRows||
 x.fullUniqueQuoteCalls!==l.uniqueLocalQuotes||!positiveInteger(x.screenUniqueQuoteCalls)||x.screenUniqueQuoteCalls>=x.fullUniqueQuoteCalls||
 !positiveInteger(x.fullMedianUs)||!positiveInteger(x.screenMedianUs)||x.fullP95Us<x.fullMedianUs||x.screenP95Us<x.screenMedianUs||x.screenMedianUs>=x.fullMedianUs||x.screenP95Us>=x.fullP95Us||
 !positiveInteger(x.timedPairs)||x.matchedOutputs!==2*x.timedPairs||x.networkTimingIncluded!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid conditional screened pipeline evidence');
}
// Bounded historic spot aggregates: only the middle head has direct getter parity.
function validateTemporalSpotResearch(x){
 const counts=['historicalHeads','originReads','validatedGetters','poolHeadObservations','middleIndependentMatches','aggregateOnlyHeads','elapsedMs','requiredPaceMs','minObservedPaceMs','conditionalRows','nonpositiveCeilings','inconclusiveCeilings','withheldCeilings','newDirectQuoteCallsInSpotCohort'];
 if(!exactKeys(x,['asOfUtc','sourceStatus',...counts,'heads','currentVerified','executable'])||!utc(x.asOfUtc)||x.sourceStatus!=='observed'||!countFields(x,counts)||
 x.historicalHeads!==3||x.aggregateOnlyHeads!==2||x.poolHeadObservations!==x.historicalHeads*12||x.validatedGetters!==x.historicalHeads*x.middleIndependentMatches||x.middleIndependentMatches!==88||!positiveInteger(x.originReads)||!positiveDuration(x.elapsedMs)||!positiveInteger(x.requiredPaceMs)||x.minObservedPaceMs<x.requiredPaceMs||
 x.conditionalRows!==x.nonpositiveCeilings+x.inconclusiveCeilings+x.withheldCeilings||x.withheldCeilings!==0||!Array.isArray(x.heads)||x.heads.length!==x.historicalHeads||
 !x.heads.every((h,i)=>exactKeys(h,['blockNumber','conditionalRows','nonpositiveCeilings','inconclusiveCeilings','independentMatches'])&&blockNumber(h.blockNumber)&&countFields(h,['conditionalRows','nonpositiveCeilings','inconclusiveCeilings','independentMatches'])&&h.conditionalRows===304&&h.conditionalRows===h.nonpositiveCeilings+h.inconclusiveCeilings&&h.independentMatches===(i===1?x.middleIndependentMatches:0)&&(i===0||BigInt(h.blockNumber)>BigInt(x.heads[i-1].blockNumber)))||
 sum(x.heads.map(h=>h.conditionalRows))!==x.conditionalRows||sum(x.heads.map(h=>h.nonpositiveCeilings))!==x.nonpositiveCeilings||sum(x.heads.map(h=>h.inconclusiveCeilings))!==x.inconclusiveCeilings||
 x.newDirectQuoteCallsInSpotCohort!==0||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical temporal spot evidence');
}
// Fee-only and assumed-budget ceilings are conditional, not observed quote outcomes.
function validateCostCeilingResearch(x,t){
 const counts=['historicalBlocks','plannedRows','feeOnlyNonpositiveRows','feeOnlyInconclusiveRows','feeAndAssumedBudgetNonpositiveRows','feeAndAssumedBudgetInconclusiveRows','directUnavailableRows','loanFeeBps'];
 if(!exactKeys(x,['asOfUtc',...counts,'assumedGasReserveUsdcUnits','currentVerified','executable'])||!utc(x.asOfUtc)||!t||Date.parse(x.asOfUtc)<Date.parse(t.asOfUtc)||!countFields(x,counts)||
 x.historicalBlocks!==1||x.plannedRows!==t.heads[1].conditionalRows||x.feeOnlyNonpositiveRows!==t.heads[1].nonpositiveCeilings||x.feeOnlyInconclusiveRows!==t.heads[1].inconclusiveCeilings||
 x.feeAndAssumedBudgetNonpositiveRows+x.feeAndAssumedBudgetInconclusiveRows!==x.plannedRows||x.feeAndAssumedBudgetNonpositiveRows<x.feeOnlyNonpositiveRows||x.directUnavailableRows>x.plannedRows||x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<=0n||x.currentVerified!==false||x.executable!==false)throw Error('Invalid conditional cost-ceiling evidence');
}
// Historical direct quote follow-up retains only predeclared outer-head inconclusive rows.
function validateTemporalDirectResearch(x,t){
 const counts=['historicalHeads','plannedFollowupRows','quotedRows','unavailableRows','conditionalExcludedRows','existingMiddleRows','originReads','quoteViews','cacheHits','elapsedMs','requiredPaceMs','minObservedPaceMs','grossPositive','feePositive','assumedReservePositive','boundViolations','loanFeeBps'];
 if(!exactKeys(x,['asOfUtc',...counts,'assumedGasReserveUsdcUnits','heads','sourceStatus','currentVerified','executable'])||!utc(x.asOfUtc)||x.sourceStatus!=='observed'||!t||Date.parse(x.asOfUtc)<=Date.parse(t.asOfUtc)||!countFields(x,counts)||
 x.historicalHeads!==2||x.existingMiddleRows!==t.heads[1].conditionalRows||x.plannedFollowupRows!==x.quotedRows+x.unavailableRows||x.plannedFollowupRows+x.conditionalExcludedRows!==t.heads[0].conditionalRows+t.heads[2].conditionalRows||
 !positiveInteger(x.originReads)||!positiveInteger(x.quoteViews)||x.quoteViews>x.originReads||!positiveInteger(x.cacheHits)||!positiveDuration(x.elapsedMs)||x.requiredPaceMs!==t.requiredPaceMs||x.minObservedPaceMs<x.requiredPaceMs||
 x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||x.boundViolations!==0||x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<=0n||x.currentVerified!==false||x.executable!==false||
 !Array.isArray(x.heads)||x.heads.length!==2)throw Error('Invalid historical temporal direct follow-up evidence');
 const keys=['bestTenGrossUsdcUnits','bestTenAfterFeeUsdcUnits','bestTenAfterReserveUsdcUnits','bestThousandGrossUsdcUnits','bestThousandAfterFeeUsdcUnits','bestThousandAfterReserveUsdcUnits'];
 const hcounts=['plannedRows','quotedRows','unavailableRows','conditionalExcludedRows'];
 const reserve=BigInt(x.assumedGasReserveUsdcUnits),fee=BigInt(x.loanFeeBps);
 if(!x.heads.every((h,i)=>{
  const earlier=t.heads[i===0?0:2];
  return exactKeys(h,['blockNumber',...hcounts,...keys])&&countFields(h,hcounts)&&h.blockNumber===earlier.blockNumber&&h.plannedRows===earlier.inconclusiveCeilings&&h.conditionalExcludedRows===earlier.nonpositiveCeilings&&h.plannedRows===h.quotedRows+h.unavailableRows&&positiveInteger(h.quotedRows)&&keys.every(k=>integral(h[k])&&BigInt(h[k])<0n)&&
    BigInt(h.bestTenAfterFeeUsdcUnits)===BigInt(h.bestTenGrossUsdcUnits)-10000000n*fee/10000n&&BigInt(h.bestTenAfterReserveUsdcUnits)===BigInt(h.bestTenAfterFeeUsdcUnits)-reserve&&BigInt(h.bestThousandAfterFeeUsdcUnits)===BigInt(h.bestThousandGrossUsdcUnits)-1000000000n*fee/10000n&&BigInt(h.bestThousandAfterReserveUsdcUnits)===BigInt(h.bestThousandAfterFeeUsdcUnits)-reserve;
 })||sum(x.heads.map(h=>h.plannedRows))!==x.plannedFollowupRows||sum(x.heads.map(h=>h.quotedRows))!==x.quotedRows||sum(x.heads.map(h=>h.unavailableRows))!==x.unavailableRows||sum(x.heads.map(h=>h.conditionalExcludedRows))!==x.conditionalExcludedRows)throw Error('Invalid temporal direct rows or assumed cost arithmetic');
}
// Discovery records lookup addresses, not validated pools or pricing.
function validateAeroRegistryResearch(x){
 const counts=['originReads','elapsedMs','requiredPaceMs','minObservedPaceMs','lookupSlots','nonzeroLookups','basicNonzero','clNonzero','zeroLookups','unknownLookups','priorRuntimeMatches','unapprovedObservedRuntimes'];
 const expectedPairs=['USDC/EURC','USDC/USDbC','EURC/USDbC','USDC/WETH','USDC/cbBTC'],expectedSpacings=[1,10,50,100,150,200,250];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'enabledSpacings','pairs','sourceStatus','quoteAttempted','poolRuntimeVerified','sourceBytecodeEquivalence','currentVerified','executable'])||!utc(x.asOfUtc)||!blockNumber(x.blockNumber)||x.sourceStatus!=='observed_registry_only'||!countFields(x,counts)||
 !positiveInteger(x.originReads)||!positiveDuration(x.elapsedMs)||!positiveInteger(x.requiredPaceMs)||x.minObservedPaceMs<x.requiredPaceMs||!Array.isArray(x.enabledSpacings)||x.enabledSpacings.length!==expectedSpacings.length||x.enabledSpacings.some((n,i)=>n!==expectedSpacings[i])||
 x.lookupSlots!==expectedPairs.length*(2+x.enabledSpacings.length)||x.nonzeroLookups!==x.basicNonzero+x.clNonzero||x.lookupSlots!==x.nonzeroLookups+x.zeroLookups+x.unknownLookups||x.unknownLookups!==0||x.priorRuntimeMatches!==4||x.unapprovedObservedRuntimes!==1||
 !Array.isArray(x.pairs)||x.pairs.length!==expectedPairs.length||!x.pairs.every((r,i)=>exactKeys(r,['pair','nonzero','basic','cl'])&&r.pair===expectedPairs[i]&&countFields(r,['nonzero','basic','cl'])&&r.basic<=2&&r.cl<=x.enabledSpacings.length&&r.nonzero===r.basic+r.cl)||
 sum(x.pairs.map(r=>r.nonzero))!==x.nonzeroLookups||sum(x.pairs.map(r=>r.basic))!==x.basicNonzero||sum(x.pairs.map(r=>r.cl))!==x.clNonzero||x.quoteAttempted!==false||x.poolRuntimeVerified!==false||x.sourceBytecodeEquivalence!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical Aero registry discovery evidence');
}
// Structural archive keys deliberately do not imply source-context equivalence.
function validateDirectEvidenceLedgerResearch(x){
 const counts=['sourceArchives','sourceOccurrences','distinctStructuralKeys','repeatedOccurrences','distinctBlockHashes','directNumericKeys','directUnavailableOnlyKeys','conditionalOnlyKeys','conflictingKeys','directPlusConditionalKeys','carriedMiddleOccurrences','grossPositiveKeys'];
 if(!exactKeys(x,['asOfUtc',...counts,'sourceContextEquivalence','currentVerified','executable'])||!utc(x.asOfUtc)||!countFields(x,counts)||
 !positiveInteger(x.sourceArchives)||!positiveInteger(x.distinctBlockHashes)||!positiveInteger(x.distinctStructuralKeys)||x.sourceOccurrences!==x.distinctStructuralKeys+x.repeatedOccurrences||x.distinctStructuralKeys!==x.directNumericKeys+x.directUnavailableOnlyKeys+x.conditionalOnlyKeys||x.conflictingKeys!==0||
 !positiveInteger(x.directNumericKeys)||x.directPlusConditionalKeys>x.directNumericKeys+x.directUnavailableOnlyKeys||x.carriedMiddleOccurrences>x.sourceOccurrences||x.grossPositiveKeys!==0||x.sourceContextEquivalence!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical direct evidence ledger');
}
// Later Basic identities and exact reserve units do not authorize pricing or execution.
function validateAeroBasicIdentityResearch(x,r){
 const counts=['originReads','readCap','elapsedMs','requiredPaceMs','minObservedPaceMs','identityOnlyPools','balanceReserveMatches','stableDefaultFeeBps','volatileDefaultFeeBps','rawZeroOverridesObserved'];
 const expected=[['USDC/EURC','volatile','EURC','USDC',6,6],['USDC/WETH','stable','WETH','USDC',18,6],['USDC/WETH','volatile','WETH','USDC',18,6],['USDC/cbBTC','volatile','USDC','cbBTC',6,8]];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'pools','sourceStatus','quoteAttempted','effectiveFeeVerified','sourceBytecodeEquivalence','currentVerified','executable'])||!utc(x.asOfUtc)||!r||x.blockNumber!==r.blockNumber||Date.parse(x.asOfUtc)<=Date.parse(r.asOfUtc)||x.sourceStatus!=='observed_identity_only'||!countFields(x,counts)||
 !positiveInteger(x.originReads)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.requiredPaceMs!==r.requiredPaceMs||x.minObservedPaceMs<x.requiredPaceMs||x.identityOnlyPools!==r.basicNonzero||x.identityOnlyPools!==expected.length||x.balanceReserveMatches!==x.identityOnlyPools||x.stableDefaultFeeBps>10000||x.volatileDefaultFeeBps>10000||
 !Array.isArray(x.pools)||x.pools.length!==expected.length||!x.pools.every((p,i)=>exactKeys(p,['pair','factoryRole','token0','token1','decimals0','decimals1','reserve0Units','reserve1Units','balanceReserveMatched','rawFeeOverride'])&&['pair','factoryRole','token0','token1','decimals0','decimals1'].every((k,j)=>p[k]===expected[i][j])&&['reserve0Units','reserve1Units'].every(k=>integral(p[k])&&BigInt(p[k])>=0n)&&p.balanceReserveMatched===true&&p.rawFeeOverride===(i===1?null:'0'))||
 x.rawZeroOverridesObserved!==x.pools.filter(p=>p.rawFeeOverride==='0').length||x.quoteAttempted!==false||x.effectiveFeeVerified!==false||x.sourceBytecodeEquivalence!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical Aero Basic identity evidence');
}
function exactTokenAmount(units,decimals,symbol){
 const n=BigInt(units),scale=10n**BigInt(decimals),whole=String(n/scale).replace(/\B(?=(\d{3})+(?!\d))/g,','),frac=String(n%scale).padStart(decimals,'0').replace(/0+$/,'');
 return whole+(frac?'.'+frac:'')+' '+symbol;
}
// Provisional event anchors remain event observations, not exact quote/return outcomes.
function validateShockStreamResearch(x){
 const counts=['captureDurationMs','heads','scopeLogs','controls','integrityIssues','provisionalTriggers'];
 if(!exactKeys(x,['asOfUtc','startedAt',...counts,'bothAcknowledged','bothUnsubscribed','thresholdNativeUsdcUnits','triggers','sourceStatus','selectionStatus','providerCompletenessProven','currentVerified','executable'])||!utc(x.asOfUtc)||!utc(x.startedAt)||!countFields(x,counts)||
 !positiveDuration(x.captureDurationMs)||Date.parse(x.asOfUtc)-Date.parse(x.startedAt)!==x.captureDurationMs||!positiveInteger(x.heads)||!positiveInteger(x.scopeLogs)||x.controls!==5||x.bothAcknowledged!==true||x.bothUnsubscribed!==true||x.integrityIssues!==0||!integral(x.thresholdNativeUsdcUnits)||BigInt(x.thresholdNativeUsdcUnits)<=0n||
 x.provisionalTriggers!==2||!Array.isArray(x.triggers)||x.triggers.length!==x.provisionalTriggers||!x.triggers.every((r,i)=>exactKeys(r,['blockNumber','pair','venue','feePips','signedNativeUsdcDeltaUnits','logIndex'])&&r.pair==='WETH/USDC'&&r.venue===(i===0?'pancakeswap-v3':'uniswap-v3')&&r.feePips===(i===0?100:500)&&blockNumber(r.blockNumber)&&(i===0||BigInt(r.blockNumber)>BigInt(x.triggers[i-1].blockNumber))&&integral(r.signedNativeUsdcDeltaUnits)&&(BigInt(r.signedNativeUsdcDeltaUnits)<0n?-BigInt(r.signedNativeUsdcDeltaUnits):BigInt(r.signedNativeUsdcDeltaUnits))>=BigInt(x.thresholdNativeUsdcUnits)&&integral(r.logIndex)&&BigInt(r.logIndex)>=0n)||
 x.sourceStatus!=='observed'||x.selectionStatus!=='observed_shock_anchors_requires_exact_reconciliation'||x.providerCompletenessProven!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid provisional historical shock capture evidence');
}
// Reconciliation is scoped to the original two provisional selections, not a full log completeness guarantee.
function validateShockExactResearch(x,s){
 const counts=['originReads','readCap','elapsedMs','requiredPaceMs','minObservedPaceMs','originalTriggers','reconciledTriggers','missingTriggers','scopedLogs','prePostHeaderPairs'];
 if(!exactKeys(x,['asOfUtc',...counts,'anchors','sourceStatus','providerCompletenessProven','currentVerified','executable'])||!utc(x.asOfUtc)||!s||Date.parse(x.asOfUtc)<=Date.parse(s.asOfUtc)||!countFields(x,counts)||
 !positiveInteger(x.originReads)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||!positiveInteger(x.requiredPaceMs)||x.minObservedPaceMs<x.requiredPaceMs||x.originalTriggers!==s.provisionalTriggers||x.reconciledTriggers!==x.originalTriggers||x.missingTriggers!==0||x.prePostHeaderPairs!==2*x.originalTriggers||
 !Array.isArray(x.anchors)||x.anchors.length!==x.reconciledTriggers||!x.anchors.every((a,i)=>exactKeys(a,['blockNumber','pair','venue','feePips','exactLogCount'])&&['blockNumber','pair','venue','feePips'].every(k=>a[k]===s.triggers[i][k])&&positiveInteger(a.exactLogCount))||sum(x.anchors.map(a=>a.exactLogCount))!==x.scopedLogs||
 x.sourceStatus!=='all_observed_triggers_reconciled'||x.providerCompletenessProven!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid exact historical shock reconciliation evidence');
}
// Paired parent/event direct quotes compare identical paths; they prove no causal or current signal.
function validateShockDirectResearch(x,e){
 const counts=['historicalHeads','originReads','readCap','elapsedMs','requiredPaceMs','minObservedPaceMs','plannedRows','quotedRows','unavailableRows','quotedViews','cacheHits','pairedRoutes','improvedPairs','worsenedPairs','unchangedPairs','grossPositive','feePositive','assumedReservePositive','loanFeeBps'];
 if(!exactKeys(x,['asOfUtc',...counts,'assumedGasReserveUsdcUnits','heads','pairedImprovements','sourceStatus','providerCompletenessProven','currentVerified','executable'])||!utc(x.asOfUtc)||!e||Date.parse(x.asOfUtc)<=Date.parse(e.asOfUtc)||!countFields(x,counts)||
 x.historicalHeads!==2*e.reconciledTriggers||!positiveInteger(x.originReads)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.requiredPaceMs!==e.requiredPaceMs||x.minObservedPaceMs<x.requiredPaceMs||!positiveInteger(x.plannedRows)||x.quotedRows!==x.plannedRows||x.unavailableRows!==0||
 !positiveInteger(x.quotedViews)||x.quotedViews>x.originReads||x.quotedViews+x.cacheHits!==2*x.quotedRows||!positiveInteger(x.pairedRoutes)||x.quotedRows!==2*x.pairedRoutes||x.improvedPairs+x.worsenedPairs+x.unchangedPairs!==x.pairedRoutes||x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<=0n||
 !Array.isArray(x.heads)||x.heads.length!==x.historicalHeads||!x.heads.every((h,i)=>{const anchor=Math.floor(i/2),event=i%2===1;return exactKeys(h,['blockNumber','anchorIndex','phase','bestTenGrossUsdcUnits','bestThousandGrossUsdcUnits'])&&blockNumber(h.blockNumber)&&h.anchorIndex===anchor&&h.phase===(event?'event':'parent')&&BigInt(h.blockNumber)===BigInt(e.anchors[anchor].blockNumber)-(event?0n:1n)&&['bestTenGrossUsdcUnits','bestThousandGrossUsdcUnits'].every(k=>integral(h[k])&&BigInt(h[k])<0n);})||
 !Array.isArray(x.pairedImprovements)||x.pairedImprovements.length!==e.reconciledTriggers||!x.pairedImprovements.every((r,i)=>exactKeys(r,['anchorIndex','maxTenGrossChangeUsdcUnits','maxThousandGrossChangeUsdcUnits'])&&r.anchorIndex===i&&['maxTenGrossChangeUsdcUnits','maxThousandGrossChangeUsdcUnits'].every(k=>integral(r[k])&&BigInt(r[k])>0n))||
 x.sourceStatus!=='observed'||x.providerCompletenessProven!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical shock quote comparison evidence');
}
// Later cbBTC mixed-family conditional direct views do not prove actual input consumption.
function validateAeroCbBtcResearch(x,b){
 const counts=['plannedRows','conditionalQuotedRows','unavailableRows','originReads','readCap','elapsedMs','requiredPaceMs','minObservedPaceMs','fixedPreQuoteReads','postHeaderReads','v3UniqueViews','aeroUniqueContexts','aeroFeeCalls','aeroOutputCalls','cacheHits','matchingAeroContexts','baseFeeBps','totalFeeBps','metaquoterFeeBps','mevFeeBps','toxicContexts','grossPositive','feePositive','assumedReservePositive','loanFeeBps'];
 const values=['bestTenGrossUsdcUnits','bestTenAfterFeeUsdcUnits','bestTenAfterReserveUsdcUnits','bestThousandGrossUsdcUnits','bestThousandAfterFeeUsdcUnits','bestThousandAfterReserveUsdcUnits'];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,...values,'assumedGasReserveUsdcUnits','actualConsumedInputVerified','sourceStatus','currentVerified','executable'])||!utc(x.asOfUtc)||!b||x.blockNumber!==b.blockNumber||Date.parse(x.asOfUtc)<=Date.parse(b.asOfUtc)||!countFields(x,counts)||
 !positiveInteger(x.plannedRows)||x.conditionalQuotedRows!==x.plannedRows||x.unavailableRows!==0||!positiveInteger(x.originReads)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.requiredPaceMs!==b.requiredPaceMs||x.minObservedPaceMs<x.requiredPaceMs||
 !positiveInteger(x.fixedPreQuoteReads)||x.postHeaderReads!==1||x.originReads!==x.fixedPreQuoteReads+x.postHeaderReads+x.v3UniqueViews+x.aeroFeeCalls+x.aeroOutputCalls||x.v3UniqueViews!==x.plannedRows||!positiveInteger(x.aeroUniqueContexts)||x.aeroFeeCalls!==3*x.aeroUniqueContexts||x.aeroOutputCalls!==3*x.aeroUniqueContexts||x.aeroUniqueContexts+x.cacheHits!==x.plannedRows||x.matchingAeroContexts!==x.aeroUniqueContexts||
 x.baseFeeBps>10000||x.totalFeeBps!==x.baseFeeBps||x.metaquoterFeeBps!==x.totalFeeBps||x.mevFeeBps!==0||x.toxicContexts!==0||x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||x.loanFeeBps>10000||!integral(x.assumedGasReserveUsdcUnits)||BigInt(x.assumedGasReserveUsdcUnits)<=0n||
 !values.every(k=>integral(x[k])&&BigInt(x[k])<0n)||x.actualConsumedInputVerified!==false||x.sourceStatus!=='observed_conditional_view_chains'||x.currentVerified!==false||x.executable!==false)throw Error('Invalid historical Aero cbBTC conditional quote evidence');
 const fee=BigInt(x.loanFeeBps),reserve=BigInt(x.assumedGasReserveUsdcUnits);
 if(BigInt(x.bestTenAfterFeeUsdcUnits)!==BigInt(x.bestTenGrossUsdcUnits)-10000000n*fee/10000n||BigInt(x.bestTenAfterReserveUsdcUnits)!==BigInt(x.bestTenAfterFeeUsdcUnits)-reserve||BigInt(x.bestThousandAfterFeeUsdcUnits)!==BigInt(x.bestThousandGrossUsdcUnits)-1000000000n*fee/10000n||BigInt(x.bestThousandAfterReserveUsdcUnits)!==BigInt(x.bestThousandAfterFeeUsdcUnits)-reserve)throw Error('Invalid Aero cbBTC cost calculation');
}
// Selected historical receipt identities and emitted transfer claims are consistency evidence, not trie or balance proofs.
function validateShockReceiptResearch(x,e){
 const counts=['originReads','elapsedMs','minObservedPaceMs','plannedReceipts','matchedReceipts','returnedLogs','transferEvents','swapEvents','matchingTransferClaims','supplementalMatches','reportedTransactionPositions'];
 if(!exactKeys(x,['asOfUtc',...counts,'blocks','transactionRootProven','receiptRootProven','providerCompletenessProven','transactionBoundaryStateVerified','balanceChangesIndependentlyVerified','currentVerified','executable'])||!utc(x.asOfUtc)||!e||Date.parse(x.asOfUtc)<=Date.parse(e.asOfUtc)||!countFields(x,counts)||
 !positiveInteger(x.originReads)||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<e.requiredPaceMs||x.plannedReceipts!==e.scopedLogs||x.matchedReceipts!==x.plannedReceipts||x.originReads!==1+4*e.originalTriggers+x.plannedReceipts||
 x.returnedLogs!==x.transferEvents+x.swapEvents||x.swapEvents!==x.matchedReceipts||x.transferEvents!==2*x.matchedReceipts||x.matchingTransferClaims!==x.matchedReceipts||x.supplementalMatches!==x.matchedReceipts||
 !Array.isArray(x.blocks)||x.blocks.length!==e.anchors.length||!x.blocks.every((b,i)=>exactKeys(b,['blockNumber','reportedTransactions','checkedReceipts','matchingHeaderLists'])&&countFields(b,['reportedTransactions','checkedReceipts','matchingHeaderLists'])&&b.blockNumber===e.anchors[i].blockNumber&&b.checkedReceipts===e.anchors[i].exactLogCount&&b.checkedReceipts<=b.reportedTransactions&&b.matchingHeaderLists===4)||
 sum(x.blocks.map(b=>b.reportedTransactions))!==x.reportedTransactionPositions||sum(x.blocks.map(b=>b.checkedReceipts))!==x.matchedReceipts||
 !['transactionRootProven','receiptRootProven','providerCompletenessProven','transactionBoundaryStateVerified','balanceChangesIndependentlyVerified','currentVerified','executable'].every(k=>x[k]===false))throw Error('Invalid historical shock receipt consistency evidence');
}
// Archived raw payload plus explicit published-rate budget models; actual account quota remains unknown.
function validatePaperBudgetResearch(x){
 const ints=['distinctWssSessions','totalKnownWssBytes','estimatedTotalCentiCu','continuous30DayCu','freeMonthlyCu','sampledWssMinutesPerDay','sampledWssStudyCu','sampledWssWithReserveCu','sharedReserveCu','maxBlocksPerRange','nominalBlockMs'];
 const r=x?.archivedShockRangeComparison,rc=['observedHeads','observedContiguousBlocks','plannedLogCalls','plannedHeaderReads','plannedChainReads','plannedOriginReads','estimatedCu','wssEstimatedCentiCu','actualRetrospectiveReads'];
 const sc=['intervalSeconds','nominalBlocksPerInterval','plannedRangesPerInterval','continuousStudyCu','continuousWithReserveCu','sampledStudyCu','sampledWithReserveCu'];
 if(!exactKeys(x,['asOfUtc',...ints,'shockPayloadCuPerSecond','actualAccountUsageCu','actualRemainingQuotaCu','retrospectiveScenarios','archivedShockRangeComparison','coverageVerified','currentVerified','executable'])||!utc(x.asOfUtc)||!ints.every(k=>number(x[k]))||
 x.distinctWssSessions!==3||!positiveInteger(x.totalKnownWssBytes)||x.estimatedTotalCentiCu!==4*x.totalKnownWssBytes+4000*x.distinctWssSessions||typeof x.shockPayloadCuPerSecond!=='number'||!Number.isFinite(x.shockPayloadCuPerSecond)||x.shockPayloadCuPerSecond<=0||Math.abs(x.continuous30DayCu-x.shockPayloadCuPerSecond*2592000)>13000||x.freeMonthlyCu!==30000000||
 x.actualAccountUsageCu!==null||x.actualRemainingQuotaCu!==null||x.sampledWssMinutesPerDay!==15||x.sampledWssStudyCu<=0||x.sharedReserveCu<=0||x.sampledWssWithReserveCu!==x.sampledWssStudyCu+x.sharedReserveCu||x.maxBlocksPerRange!==10||x.nominalBlockMs!==200||
 !Array.isArray(x.retrospectiveScenarios)||x.retrospectiveScenarios.length!==3||!x.retrospectiveScenarios.every((s,i)=>exactKeys(s,sc)&&sc.every(k=>number(s[k]))&&s.intervalSeconds===[30,60,300][i]&&s.nominalBlocksPerInterval===s.intervalSeconds*1000/x.nominalBlockMs&&s.plannedRangesPerInterval===Math.ceil(s.nominalBlocksPerInterval/x.maxBlocksPerRange)&&s.continuousStudyCu===Math.ceil(2592000000/x.nominalBlockMs/x.maxBlocksPerRange)*100+300000&&s.sampledStudyCu===Math.ceil(x.sampledWssMinutesPerDay*60000*30/x.nominalBlockMs/x.maxBlocksPerRange)*100+300000&&s.continuousWithReserveCu===s.continuousStudyCu+x.sharedReserveCu&&s.sampledWithReserveCu===s.sampledStudyCu+x.sharedReserveCu)||
 !exactKeys(r,[...rc,'coverageVerified','currentVerified','executable'])||!rc.every(k=>number(r[k]))||!positiveInteger(r.observedHeads)||r.observedContiguousBlocks!==r.observedHeads||r.plannedLogCalls!==Math.ceil(r.observedContiguousBlocks/x.maxBlocksPerRange)||r.plannedHeaderReads!==4||r.plannedChainReads!==1||r.plannedOriginReads!==r.plannedLogCalls+r.plannedHeaderReads+r.plannedChainReads||r.estimatedCu!==60*r.plannedLogCalls+20*r.plannedHeaderReads||!positiveInteger(r.wssEstimatedCentiCu)||r.actualRetrospectiveReads!==0||
 ![x,r].every(v=>['coverageVerified','currentVerified','executable'].every(k=>v[k]===false)))throw Error('Invalid archived paper budget model');
}
// Root reconstruction is a later independent scope; sampled receipt claims remain separately qualified.
function validateShockReceiptRootResearch(x,r){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','completeBlocks','verifiedReceiptCount','verifiedLogCount','depositCount','verifiedScopedLogCount','matchingSampledReceipts'];
 const bc=['verifiedReceiptCount','verifiedLogCount','depositCount','verifiedScopedLogCount'];
 if(!exactKeys(x,['asOfUtc',...counts,'blocks','receiptContentsCommitted','transactionBodyRootVerified','fullStateVerified','intermediateStateVerified','providerCompletenessProven','currentVerified','executable'])||!utc(x.asOfUtc)||!r||Date.parse(x.asOfUtc)<=Date.parse(r.asOfUtc)||!countFields(x,counts)||
 x.originReads!==x.readCap||x.originReads!==1+3*x.completeBlocks||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.completeBlocks!==r.blocks.length||x.verifiedReceiptCount!==r.reportedTransactionPositions||x.verifiedScopedLogCount!==r.swapEvents||x.matchingSampledReceipts!==r.matchedReceipts||x.receiptContentsCommitted!==true||
 !Array.isArray(x.blocks)||x.blocks.length!==x.completeBlocks||!x.blocks.every((b,i)=>exactKeys(b,['blockNumber',...bc])&&countFields(b,bc)&&b.blockNumber===r.blocks[i].blockNumber&&b.verifiedReceiptCount===r.blocks[i].reportedTransactions&&b.verifiedScopedLogCount===r.blocks[i].checkedReceipts&&b.depositCount<=b.verifiedReceiptCount&&b.verifiedLogCount>=b.verifiedScopedLogCount)||
 !bc.every(k=>sum(x.blocks.map(b=>b[k]))===x[k])||!['transactionBodyRootVerified','fullStateVerified','intermediateStateVerified','providerCompletenessProven','currentVerified','executable'].every(k=>x[k]===false))throw Error('Invalid full historical receipt root evidence');
}
// Actual historical range comparison is separate from the earlier zero-read budget model.
function validateShockRangeParityResearch(x,b,s){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','rangeCalls','maxBlocksPerRange','scopedPools','comparedBlocks','comparedPoolBlockCells','withheldBlocks','archivedWssLogs','rangeReturnedLogs','matchingLogs','wssOnly','rangeOnly','conflicts','matchingEmptyBlocks','methodCuEstimate','wssEstimatedCentiCu'];
 const plan=b?.archivedShockRangeComparison;
 if(!exactKeys(x,['asOfUtc',...counts,'canonicalEndpointsMatched','providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','currentVerified','executable'])||!utc(x.asOfUtc)||!plan||!s||Date.parse(x.asOfUtc)<=Date.parse(b.asOfUtc)||!counts.every(k=>number(x[k]))||
 x.originReads!==x.readCap||x.originReads!==plan.plannedOriginReads||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.rangeCalls!==plan.plannedLogCalls||x.maxBlocksPerRange!==b.maxBlocksPerRange||x.scopedPools!==14||x.comparedBlocks!==plan.observedContiguousBlocks||x.comparedBlocks!==s.heads||x.comparedPoolBlockCells!==x.comparedBlocks*x.scopedPools||x.withheldBlocks!==0||
 x.archivedWssLogs!==s.scopeLogs||x.rangeReturnedLogs!==x.archivedWssLogs||x.matchingLogs!==x.archivedWssLogs||x.wssOnly!==0||x.rangeOnly!==0||x.conflicts!==0||x.matchingEmptyBlocks>x.comparedBlocks||
 x.methodCuEstimate!==plan.estimatedCu||x.wssEstimatedCentiCu!==plan.wssEstimatedCentiCu||x.canonicalEndpointsMatched!==true||!['providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','currentVerified','executable'].every(k=>x[k]===false))throw Error('Invalid actual historical range parity evidence');
}
// Standard Curve B2 reserve/holding accounting is a bounded historical resource observation, not usable liquidity.
function validateCurveNgResearch(x){
 const counts=['originReads','elapsedMs','minObservedPaceMs','registrySlots','scheduledPools','excludedPools','accountingMatches','zeroBalancePools','capRows','conditionalCapRows','withheldCapRows','belowInputQuantityRows','sourceRuntimeMatches','sourceExactByteMatches'];
 const expectedOrders=[['USDbC','USDC'],['USDC','USDbC'],['USDbC','USDC'],['USDC','USDbC']];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'pools','sourceBytecodeEquivalent','reservesVerified','consumedInputVerified','quoteAttempted','usableLiquidityInferred','profit','currentVerified','executable'])||!utc(x.asOfUtc)||!blockNumber(x.blockNumber)||!countFields(x,counts)||
 !positiveInteger(x.originReads)||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.registrySlots!==x.scheduledPools+x.excludedPools||x.scheduledPools!==4||x.excludedPools!==4||x.accountingMatches!==2*x.scheduledPools||x.capRows!==4*x.registrySlots||x.conditionalCapRows!==4*x.scheduledPools||x.withheldCapRows!==4*x.excludedPools||x.belowInputQuantityRows!==x.conditionalCapRows||x.sourceRuntimeMatches!==x.scheduledPools||x.sourceExactByteMatches!==0||
 !Array.isArray(x.pools)||x.pools.length!==x.scheduledPools||!x.pools.every((p,i)=>exactKeys(p,['index','tokenOrder','poolBalanceUnits','adminBalanceUnits','tokenHoldingUnits','aPrecise','nominalOutputCapUsdcToUsdbcUnits','nominalOutputCapUsdbcToUsdcUnits'])&&p.index===i&&Array.isArray(p.tokenOrder)&&p.tokenOrder.length===2&&p.tokenOrder.every((v,j)=>v===expectedOrders[i][j])&&
 ['poolBalanceUnits','adminBalanceUnits','tokenHoldingUnits'].every(k=>Array.isArray(p[k])&&p[k].length===2&&p[k].every(v=>integral(v)&&BigInt(v)>=0n))&&p.poolBalanceUnits.every((v,j)=>BigInt(v)+BigInt(p.adminBalanceUnits[j])===BigInt(p.tokenHoldingUnits[j]))&&
 integral(p.aPrecise)&&BigInt(p.aPrecise)>0n&&p.nominalOutputCapUsdcToUsdbcUnits===p.tokenHoldingUnits[p.tokenOrder.indexOf('USDbC')]&&p.nominalOutputCapUsdbcToUsdcUnits===p.tokenHoldingUnits[p.tokenOrder.indexOf('USDC')])||
 x.zeroBalancePools!==x.pools.filter(p=>p.poolBalanceUnits.every(v=>BigInt(v)===0n)).length||x.usableLiquidityInferred!==null||x.profit!==null||!['sourceBytecodeEquivalent','reservesVerified','consumedInputVerified','quoteAttempted','currentVerified','executable'].every(k=>x[k]===false))throw Error('Invalid historical Curve NG resource triage');
}
// Direct historical endpoint agreement is descriptive and does not prove intermediate state.
function validateShockSpotEndpointResearch(x){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','completeHeads','observedPoolHeadRows','plannedPoolHeadRows','actualGetterReads','activeTerminalMatches','silentEndpointEqual','activeTerminalMismatches','silentEndpointDiffer','withheldComparisons','sourceRuntimeMatches','publicExactMatches','actualCommonBoundaryRows'];
 const parents=['77511950','77511963'],events=['77511951','77511964'],venues=['pancakeswap-v3','uniswap-v3','pancakeswap-v3','uniswap-v3'];
 const compkeys=['anchorIndex','venue','feePips','status','parentHead','eventHead','parentTick','eventTick','parentSqrtPriceX96','eventSqrtPriceX96','parentLiquidity','eventLiquidity'];
 if(!exactKeys(x,['asOfUtc',...counts,'conditionalOnly','sourceBytecodeEquivalence','writerInvariantVerified','intermediateStateVerified','currentVerified','executable','comparisons'])||!utc(x.asOfUtc)||!countFields(x,counts)||
 x.originReads!==x.readCap||x.completeHeads!==4||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.plannedPoolHeadRows!==4*x.completeHeads||x.observedPoolHeadRows!==x.plannedPoolHeadRows||x.actualGetterReads!==2*x.observedPoolHeadRows||x.originReads!==1+2*x.completeHeads+x.actualGetterReads||
 x.activeTerminalMatches!==4||x.silentEndpointEqual!==4||x.activeTerminalMismatches!==0||x.silentEndpointDiffer!==0||x.withheldComparisons!==0||x.sourceRuntimeMatches!==x.observedPoolHeadRows||x.publicExactMatches!==0||x.actualCommonBoundaryRows!==0||x.conditionalOnly!==true||
 !Array.isArray(x.comparisons)||x.comparisons.length!==x.activeTerminalMatches+x.silentEndpointEqual||!x.comparisons.every((r,i)=>exactKeys(r,compkeys)&&r.anchorIndex===Math.floor(i/4)&&r.venue===venues[i%4]&&r.feePips===(i%4<2?100:500)&&r.parentHead===parents[r.anchorIndex]&&r.eventHead===events[r.anchorIndex]&&['terminal_event_fields_match_endpoint','silent_endpoint_values_equal_only'].includes(r.status)&&['parentTick','eventTick'].every(k=>Number.isSafeInteger(r[k])&&Math.abs(r[k])<=887272)&&['parentSqrtPriceX96','eventSqrtPriceX96'].every(k=>integral(r[k])&&BigInt(r[k])>0n)&&['parentLiquidity','eventLiquidity'].every(k=>integral(r[k])&&BigInt(r[k])>=0n)&&(r.status!=='silent_endpoint_values_equal_only'||r.parentTick===r.eventTick&&r.parentSqrtPriceX96===r.eventSqrtPriceX96&&r.parentLiquidity===r.eventLiquidity))||
 x.comparisons.filter(r=>r.status==='terminal_event_fields_match_endpoint').length!==x.activeTerminalMatches||x.comparisons.filter(r=>r.status==='silent_endpoint_values_equal_only').length!==x.silentEndpointEqual||!['sourceBytecodeEquivalence','writerInvariantVerified','intermediateStateVerified','currentVerified','executable'].every(k=>x[k]===false))throw Error('Invalid historical spot endpoint comparison evidence');
}
// A historical selection screen reports conditional ceilings only, not directly observed returns.
function validateFlowScreenResearch(x){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','completeHeads','observedPoolHeads','aggregateSubcalls','plannedRows','grossNonpositiveCeilings','referenceFeeNonpositiveCeilings','assumedReserveNonpositiveCeilings','inconclusiveCeilings','withheldRows','sourceSwaps','priorQuoteExcludedSwaps','eligibleSwaps','selectedStrata','cbBtcInconclusiveCeilings','loanFeeBps'];
 const limits=['exactQuoteAttempted','independentDirectGetterParityAtNewHeads','providerCompletenessProven','sourceBytecodeEquivalent','currentVerified','candidateEligible','executable'];
 if(!exactKeys(x,['asOfUtc',...counts,'largestObservedWethFlowUnits','assumedGasReserveUsdcUnits','laterPartitionIsNotBlindHoldout',...limits])||!utc(x.asOfUtc)||!countFields(x,counts)||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||
 x.originReads!==x.readCap||x.completeHeads!==6||x.observedPoolHeads!==28||x.aggregateSubcalls!==243||x.plannedRows!==168||x.plannedRows!==x.grossNonpositiveCeilings+x.referenceFeeNonpositiveCeilings+x.assumedReserveNonpositiveCeilings+x.inconclusiveCeilings+x.withheldRows||x.withheldRows!==0||x.cbBtcInconclusiveCeilings!==x.inconclusiveCeilings||
 x.sourceSwaps!==x.priorQuoteExcludedSwaps+x.eligibleSwaps||x.selectedStrata!==8||!integral(x.largestObservedWethFlowUnits)||BigInt(x.largestObservedWethFlowUnits)<=0n||x.loanFeeBps!==5||x.assumedGasReserveUsdcUnits!=='50000'||x.laterPartitionIsNotBlindHoldout!==true||!limits.every(k=>x[k]===false))throw Error('Invalid historical flow-selected ceiling evidence');
}
function validateFlowDirectResearch(x,screen){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','plannedRows','plannedFollowupRows','conditionalDeclines','quotedRows','unavailableRows','withheldOrNotAttemptedRows','quoteReads','cacheHits','positiveGrossRows','positiveAfterReferenceFeeRows','positiveAfterAssumedReserveRows','completeHeads','loanFeeBps'];
 const amounts=['bestGrossConditionalUsdcUnits','bestAfterReferenceFeeConditionalUsdcUnits','bestAfterAssumedReserveConditionalUsdcUnits'];
 const limits=['actualConsumedInputVerified','sourceBytecodeEquivalent','currentVerified','candidateEligible','executable'];
 if(!exactKeys(x,['asOfUtc',...counts,...amounts,'assumedGasReserveUsdcUnits','loanAvailability','actualExecutionGasUsdcUnits',...limits])||!utc(x.asOfUtc)||!countFields(x,counts)||!screen||Date.parse(x.asOfUtc)<=Date.parse(screen.asOfUtc)||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.originReads!==x.readCap||x.plannedRows!==screen.plannedRows||x.plannedFollowupRows!==screen.inconclusiveCeilings||x.conditionalDeclines+x.plannedFollowupRows!==x.plannedRows||x.quotedRows!==x.plannedFollowupRows||x.unavailableRows!==0||x.withheldOrNotAttemptedRows!==0||x.positiveGrossRows!==0||x.positiveAfterReferenceFeeRows!==0||x.positiveAfterAssumedReserveRows!==0||x.completeHeads!==4||x.loanFeeBps!==screen.loanFeeBps||x.assumedGasReserveUsdcUnits!==screen.assumedGasReserveUsdcUnits||!amounts.every(k=>integral(x[k])&&BigInt(x[k])<0n)||x.loanAvailability!=='unknown'||x.actualExecutionGasUsdcUnits!==null||!limits.every(k=>x[k]===false))throw Error('Invalid historical flow direct views');
}
function validateCurveContinuationResearch(x){
 const counts=['registryOriginReads','holdingOriginReads','priorSlots','newSlots','observedHoldingRows','belowThresholdRows','zeroHoldingRows'];
 const limits=['registryMembershipVerified','poolRuntimeVerified','reservesVerified','usableLiquidityInferred','sourceBytecodeEquivalence','quoteAttempted','currentVerified','executable'];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'minimumRawUnitsPerToken',...limits])||!utc(x.asOfUtc)||!blockNumber(x.blockNumber)||!countFields(x,counts)||x.registryOriginReads!==18||x.holdingOriginReads!==23||x.priorSlots!==8||x.newSlots!==8||x.observedHoldingRows!==x.newSlots||x.belowThresholdRows!==x.observedHoldingRows||x.zeroHoldingRows>x.belowThresholdRows||x.minimumRawUnitsPerToken!=='10000000'||!limits.every(k=>x[k]===false))throw Error('Invalid Curve continuation holdings');
}
function validateCurveLegacyResearch(x){
 const counts=['originReads','plannedCoins','reconciledCoins'],limits=['sourceBytecodeEquivalence','tokenBehaviorVerified','fullDepthVerified','withdrawabilityVerified','quoteAttempted','currentVerified','candidateEligible','executable'],symbols=['USDC','USDbC','axlUSDC','crvUSD'];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'coins',...limits])||!utc(x.asOfUtc)||!blockNumber(x.blockNumber)||!countFields(x,counts)||x.originReads!==39||x.plannedCoins!==4||x.reconciledCoins!==4||!Array.isArray(x.coins)||x.coins.length!==4||!x.coins.every((c,i)=>exactKeys(c,['symbol','decimals','storedBalanceRaw','holdingRaw','adminResidueRaw'])&&c.symbol===symbols[i]&&c.decimals===(i===3?18:6)&&['storedBalanceRaw','holdingRaw','adminResidueRaw'].every(k=>integral(c[k])&&BigInt(c[k])>=0n)&&BigInt(c.storedBalanceRaw)+BigInt(c.adminResidueRaw)===BigInt(c.holdingRaw))||!limits.every(k=>x[k]===false))throw Error('Invalid legacy Curve holdings');
}
function validateCurveLegacyCompareResearch(x){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','plannedRows','quotedRows','unavailableRows','uniqueQuoteViews','cacheHits','grossPositive','feePositive','assumedReservePositive','loanFeeBps'];
 const amounts=['bestTenGrossUsdcUnits','bestTenAfterFeeUsdcUnits','bestTenAfterReserveUsdcUnits','bestThousandGrossUsdcUnits','bestThousandAfterFeeUsdcUnits','bestThousandAfterReserveUsdcUnits'];
 const limits=['localArithmeticVerified','actualConsumedInputVerified','currentVerified','candidateEligible','executable'];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,...amounts,'assumedGasReserveUsdcUnits','curveAPrecise','curveFeeRaw','curveFeeDenominator','canonicalRecheckMatched','loanAvailability','actualExecutionGasUsdcUnits',...limits])||!utc(x.asOfUtc)||!blockNumber(x.blockNumber)||!countFields(x,counts)||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||!positiveInteger(x.originReads)||x.originReads>x.readCap||x.plannedRows!==8||x.quotedRows!==x.plannedRows||x.unavailableRows!==0||x.uniqueQuoteViews+x.cacheHits!==2*x.quotedRows||
 x.grossPositive!==0||x.feePositive!==0||x.assumedReservePositive!==0||x.loanFeeBps!==5||x.assumedGasReserveUsdcUnits!=='50000'||!amounts.every(k=>integral(x[k])&&BigInt(x[k])<0n)||BigInt(x.bestTenGrossUsdcUnits)-5000n!==BigInt(x.bestTenAfterFeeUsdcUnits)||BigInt(x.bestThousandGrossUsdcUnits)-500000n!==BigInt(x.bestThousandAfterFeeUsdcUnits)||BigInt(x.bestTenAfterFeeUsdcUnits)-50000n!==BigInt(x.bestTenAfterReserveUsdcUnits)||BigInt(x.bestThousandAfterFeeUsdcUnits)-50000n!==BigInt(x.bestThousandAfterReserveUsdcUnits)||
 !['curveAPrecise','curveFeeRaw','curveFeeDenominator'].every(k=>integral(x[k])&&BigInt(x[k])>0n)||BigInt(x.curveFeeRaw)>=BigInt(x.curveFeeDenominator)||x.canonicalRecheckMatched!==true||x.loanAvailability!=='unknown'||x.actualExecutionGasUsdcUnits!==null||!limits.every(k=>x[k]===false))throw Error('Invalid legacy Curve historical comparisons');
}
function validateFirstViewResourceResearch(x,direct){
 const counts=['plannedRows','priorConditionalDeclines','hypotheticalGrossExcludedRows','actualQuotedRows','actualOriginReads','actualUniqueQuoteReads','actualUniqueFirstViewReads','actualUniqueSecondViewReads','hypotheticalAvoidableUniqueSecondReads','hypotheticalRequiredUniqueQuoteReads','hypotheticalOriginReads','actualSavedReads','actualSavedCU'];
 const limits=['actualQuoteAttemptedInThisReplay','currentVerified','candidateEligible','executable'];
 if(!exactKeys(x,['asOfUtc',...counts,'maxTenReturnedUpperUsdcUnits','maxThousandReturnedUpperUsdcUnits','counterfactualOnly',...limits])||!utc(x.asOfUtc)||!countFields(x,counts)||!direct||x.asOfUtc!==direct.asOfUtc||x.plannedRows!==direct.plannedRows||x.priorConditionalDeclines!==direct.conditionalDeclines||x.actualQuotedRows!==direct.quotedRows||x.priorConditionalDeclines+x.actualQuotedRows!==x.plannedRows||x.hypotheticalGrossExcludedRows!==x.actualQuotedRows||x.actualOriginReads!==direct.originReads||x.actualUniqueQuoteReads!==direct.quoteReads||
 x.actualUniqueFirstViewReads+x.actualUniqueSecondViewReads!==x.actualUniqueQuoteReads||x.hypotheticalAvoidableUniqueSecondReads!==x.actualUniqueSecondViewReads||x.hypotheticalRequiredUniqueQuoteReads!==x.actualUniqueFirstViewReads||x.hypotheticalOriginReads!==x.actualOriginReads-x.hypotheticalAvoidableUniqueSecondReads||x.actualSavedReads!==0||x.actualSavedCU!==0||!integral(x.maxTenReturnedUpperUsdcUnits)||BigInt(x.maxTenReturnedUpperUsdcUnits)<0n||BigInt(x.maxTenReturnedUpperUsdcUnits)>=10000000n||!integral(x.maxThousandReturnedUpperUsdcUnits)||BigInt(x.maxThousandReturnedUpperUsdcUnits)<0n||BigInt(x.maxThousandReturnedUpperUsdcUnits)>=1000000000n||x.counterfactualOnly!==true||!limits.every(k=>x[k]===false))throw Error('Invalid retrospective first-view resource counterfactual');
}
function validateVerifiedCheckpointResearch(x){
 const counts=['monitorTests','monitorFullSuiteTests','monitorFinalArchiveTests','localEvmTests','legacyTests','javascriptAndEvmTests','pythonTests','totalVerifiedChecks','syntaxFiles','boundaries'];
 if(!exactKeys(x,['sourceCommit','sourceTree',...counts,'currentCandidateVerified','sourceStatus'])||!/^([a-f0-9]{40})$/.test(x.sourceCommit)||!/^([a-f0-9]{40})$/.test(x.sourceTree)||x.sourceCommit===x.sourceTree||!countFields(x,counts)||
 !counts.every(k=>positiveInteger(x[k]))||x.monitorTests!==x.monitorFullSuiteTests+x.monitorFinalArchiveTests||x.javascriptAndEvmTests!==x.monitorTests+x.localEvmTests+x.legacyTests||x.totalVerifiedChecks!==x.javascriptAndEvmTests+x.pythonTests||x.currentCandidateVerified!==false||x.sourceStatus!=='previous_independently_verified_engineering_checkpoint')throw Error('Invalid previous verified engineering checkpoint');
}
function validateAdditionalArchiveBudgetResearch(x,budget){
 const counts=['completedRuns','observedOriginRequests','estimatedMethodCu','observedExactHashViewRecords','distinctExactMethodParamKeys','crossRunRepeatedKeys','crossRunRepeatedOccurrences','conflictingKeys','withinRunRepeatOccurrences','nominalRepeatMethodCu','actualRequestsSaved','actualCuSaved'];
 const limits=['safeToReuseEstablished','paidPlanAuthorized','currentVerified','executable'];
 if(!exactKeys(x,['asOfUtc',...counts,'actualBilledCu','actualRemainingQuota',...limits])||!utc(x.asOfUtc)||!budget||Date.parse(x.asOfUtc)<=Date.parse(budget.asOfUtc)||!countFields(x,counts)||!positiveInteger(x.completedRuns)||!positiveInteger(x.observedOriginRequests)||!positiveInteger(x.estimatedMethodCu)||
 x.observedExactHashViewRecords>x.observedOriginRequests||x.observedExactHashViewRecords!==x.distinctExactMethodParamKeys+x.crossRunRepeatedOccurrences||x.crossRunRepeatedKeys>x.crossRunRepeatedOccurrences||x.crossRunRepeatedKeys>x.distinctExactMethodParamKeys||x.conflictingKeys!==0||x.withinRunRepeatOccurrences!==0||x.nominalRepeatMethodCu>x.estimatedMethodCu||
 x.actualRequestsSaved!==0||x.actualCuSaved!==0||x.actualBilledCu!==null||x.actualRemainingQuota!==null||!limits.every(k=>x[k]===false))throw Error('Invalid additional archived journal method budget');
}
function validateWethDepthResearch(x){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','plannedHeads','completeHeads','marginalRows','marginalExcludedRows','marginalInconclusiveRows','withheldRows','tightenedRows','tightenedExcludedRows','tightenedInconclusiveRows','fiveThousandGrossExcludedRows','loanFeeBps','allSizeExcludedDirections'];
 const limits=['actualQuoteAttempted','actualConsumedInputVerified','currentVerified','candidateEligible','executable'];
 const headKeys=['blockNumber','uniSqrtPriceX96','uniTick','uniActiveLiquidityRaw','survivingThousandAfterReserveUpperUsdcUnits'];
 if(!exactKeys(x,['asOfUtc',...counts,'aeroReserveWethRaw','aeroReserveUsdcRaw','assumedGasReserveUsdcUnits','heads','sizeDomainRawUnits','actualAeroFeeUnknown','loanAvailability','actualExecutionGasUsdcUnits',...limits])||!utc(x.asOfUtc)||!countFields(x,counts)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.plannedHeads!==2||x.completeHeads!==x.plannedHeads||
 x.marginalRows!==4*x.completeHeads||x.tightenedRows!==x.marginalRows||x.withheldRows!==0||x.marginalRows!==x.marginalExcludedRows+x.marginalInconclusiveRows||x.tightenedRows!==x.tightenedExcludedRows+x.tightenedInconclusiveRows||x.tightenedExcludedRows<x.marginalExcludedRows||x.fiveThousandGrossExcludedRows!==2*x.completeHeads||x.tightenedInconclusiveRows!==x.completeHeads||
 !['aeroReserveWethRaw','aeroReserveUsdcRaw'].every(k=>integral(x[k])&&BigInt(x[k])>0n)||x.loanFeeBps!==5||x.assumedGasReserveUsdcUnits!=='50000'||!Array.isArray(x.heads)||x.heads.length!==x.completeHeads||!x.heads.every((h,i)=>exactKeys(h,headKeys)&&h.blockNumber===['77512003','77512004'][i]&&integral(h.uniSqrtPriceX96)&&BigInt(h.uniSqrtPriceX96)>0n&&Number.isSafeInteger(h.uniTick)&&Math.abs(h.uniTick)<=887272&&integral(h.uniActiveLiquidityRaw)&&BigInt(h.uniActiveLiquidityRaw)>0n&&integral(h.survivingThousandAfterReserveUpperUsdcUnits)&&BigInt(h.survivingThousandAfterReserveUpperUsdcUnits)>0n)||
 (!Array.isArray(x.sizeDomainRawUnits)||x.sizeDomainRawUnits.length!==2||x.sizeDomainRawUnits[0]!=='10000000'||x.sizeDomainRawUnits[1]!=='5000000000')||x.allSizeExcludedDirections!==2||x.actualAeroFeeUnknown!==true||x.loanAvailability!=='unknown'||x.actualExecutionGasUsdcUnits!==null||!limits.every(k=>x[k]===false))throw Error('Invalid historical WETH depth ceilings');
}
function validateWethDepthFeeResearch(x,d){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','plannedContexts','observedContexts','observedFeeGetters','plannedPriorRows','priorConditionallyExcludedRows','contextConditionallyExcludedRows','contextConditionallyInconclusiveRows','observedBaseFeeBps','totalZeroSenderFeeBps','totalMetaquoterArgumentFeeBps','totalFeeMevBps','loanFeeBps'];
 const limits=['actualEffectiveExecutionFeeVerified','actualQuoteAttempted','actualConsumedInputVerified','currentVerified','candidateEligible','executable'];
 const amounts=['contextGrossUpperUsdcUnits','contextAfterReferenceFeeUpperUsdcUnits','contextAfterAssumedReserveUpperUsdcUnits'];
 if(!exactKeys(x,['asOfUtc',...counts,'nominalPrincipalUsdcUnits','assumedGasReserveUsdcUnits','heads','totalFeeToxic','loanAvailability','actualExecutionGasUsdcUnits',...limits])||!utc(x.asOfUtc)||!d||Date.parse(x.asOfUtc)<=Date.parse(d.asOfUtc)||!countFields(x,counts)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.plannedContexts!==d.tightenedInconclusiveRows||x.observedContexts!==x.plannedContexts||x.observedFeeGetters!==3*x.observedContexts||x.plannedPriorRows!==d.tightenedRows||x.priorConditionallyExcludedRows!==d.tightenedExcludedRows||x.contextConditionallyExcludedRows!==x.observedContexts||x.contextConditionallyInconclusiveRows!==0||x.nominalPrincipalUsdcUnits!=='1000000000'||x.observedBaseFeeBps!==30||x.totalZeroSenderFeeBps!==30||x.totalMetaquoterArgumentFeeBps!==30||x.totalFeeMevBps!==0||x.totalFeeToxic!==false||x.loanFeeBps!==d.loanFeeBps||x.assumedGasReserveUsdcUnits!==d.assumedGasReserveUsdcUnits||
 !Array.isArray(x.heads)||x.heads.length!==x.observedContexts||!x.heads.every((h,i)=>exactKeys(h,['blockNumber','priorZeroFeeAfterReserveUpperUsdcUnits',...amounts])&&h.blockNumber===d.heads[i].blockNumber&&h.priorZeroFeeAfterReserveUpperUsdcUnits===d.heads[i].survivingThousandAfterReserveUpperUsdcUnits&&amounts.every(k=>integral(h[k])&&BigInt(h[k])<0n)&&BigInt(h.contextGrossUpperUsdcUnits)-500000n===BigInt(h.contextAfterReferenceFeeUpperUsdcUnits)&&BigInt(h.contextAfterReferenceFeeUpperUsdcUnits)-50000n===BigInt(h.contextAfterAssumedReserveUpperUsdcUnits))||
 x.loanAvailability!=='unknown'||x.actualExecutionGasUsdcUnits!==null||!limits.every(k=>x[k]===false))throw Error('Invalid contextual WETH depth fee observation');
}
function validateLaterVerifiedCheckpointResearch(x,prior){
 const counts=['monitorTests','localEvmTests','legacyTests','javascriptAndEvmTests','pythonTests','totalVerifiedChecks','syntaxFiles','boundaries','optionalPublicReferenceTestsNotRegistered','registeredFailures','registeredSkips'];
 if(!exactKeys(x,['sourceCommit','sourceTree',...counts,'currentCandidateVerified','sourceStatus'])||!prior||!/^([a-f0-9]{40})$/.test(x.sourceCommit)||!/^([a-f0-9]{40})$/.test(x.sourceTree)||x.sourceCommit===x.sourceTree||x.sourceCommit===prior.sourceCommit||!countFields(x,counts)||x.javascriptAndEvmTests!==x.monitorTests+x.localEvmTests+x.legacyTests||x.totalVerifiedChecks!==x.javascriptAndEvmTests+x.pythonTests||x.totalVerifiedChecks<=prior.totalVerifiedChecks||x.registeredFailures!==0||x.registeredSkips!==0||x.optionalPublicReferenceTestsNotRegistered!==7||x.currentCandidateVerified!==false||x.sourceStatus!=='later_verified_engineering_checkpoint')throw Error('Invalid later verified engineering checkpoint');
}
function validateAeroClHoldingsResearch(x,r){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','registrySlots','selectedPools','excludedZeroInRange','plannedHoldings','observedHoldings','priorRuntimeFingerprintMatches','linkedLibraryRuntimeBytes'];
 const limits=['sourceBytecodeEquivalence','swapSpendabilityVerified','usableLiquidityVerified','quoteAttempted','hookInvoked','effectiveFeeVerified','actualConsumedInputVerified','currentVerified','candidateEligible','executable'];
 const pairs=['USDC/EURC','USDC/USDbC'],symbols=[['EURC','USDC'],['USDC','USDbC']];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'linkedLibraryFingerprintObserved','pools','excludedPair','excludedInRangeLiquidityRaw',...limits])||!utc(x.asOfUtc)||!r||!blockNumber(x.blockNumber)||x.blockNumber!==r.blockNumber||Date.parse(x.asOfUtc)<=Date.parse(r.asOfUtc)||!countFields(x,counts)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.registrySlots!==35||x.selectedPools!==2||x.excludedZeroInRange!==1||x.plannedHoldings!==2*x.selectedPools||x.observedHoldings!==x.plannedHoldings||x.priorRuntimeFingerprintMatches!==6||!positiveInteger(x.linkedLibraryRuntimeBytes)||x.linkedLibraryFingerprintObserved!==true||
 !Array.isArray(x.pools)||x.pools.length!==x.selectedPools||!x.pools.every((p,i)=>exactKeys(p,['pair','spacing','holdings'])&&p.pair===pairs[i]&&p.spacing===1&&Array.isArray(p.holdings)&&p.holdings.length===2&&p.holdings.every((v,j)=>exactKeys(v,['symbol','decimals','holdingRaw'])&&v.symbol===symbols[i][j]&&v.decimals===6&&integral(v.holdingRaw)&&BigInt(v.holdingRaw)>=0n))||x.excludedPair!=='USDC/WETH'||x.excludedInRangeLiquidityRaw!=='0'||!limits.every(k=>x[k]===false))throw Error('Invalid Aero CL literal holding evidence');
}
function validateProspectiveWethResearch(x){
 const counts=['rangeOriginReads','rangeReadCap','rangeElapsedMs','rangeMinObservedPaceMs','sampledBlocks','poolBlockCells','returnedLogs','returnedSwaps','positiveEligibleEvents','negativeEligibleEvents','selectedFeePips','exactAnchorsReconciled','spotOriginReads','spotReadCap','spotElapsedMs','spotMinObservedPaceMs','spotHeads','poolHeadObservations','aggregateChildReads','plannedRows','grossNonpositiveRows','referenceFeeNonpositiveRows','inconclusiveRows','withheldRows','loanFeeBps'];
 const amountKeys=['bestTenGrossUpperUsdcUnits','bestTenAfterReferenceFeeUpperUsdcUnits','bestTenAfterReserveUpperUsdcUnits','bestThousandGrossUpperUsdcUnits','bestThousandAfterReferenceFeeUpperUsdcUnits','bestThousandAfterReserveUpperUsdcUnits'];
 const limits=['actualQuoteAttempted','independentDirectGetterParityAtNewHeads','providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','currentVerified','candidateEligible','executable'];
 if(!exactKeys(x,['asOfUtc','rangeAsOfUtc',...counts,'firstBlock','lastBlock','selectedVenue','selectedSignedUsdcUnits','parentBlock','eventBlock','heads','assumedGasReserveUsdcUnits','loanAvailability','actualExecutionGasUsdcUnits',...limits])||!utc(x.asOfUtc)||!utc(x.rangeAsOfUtc)||Date.parse(x.asOfUtc)<=Date.parse(x.rangeAsOfUtc)||!countFields(x,counts)||x.rangeOriginReads>x.rangeReadCap||!positiveDuration(x.rangeElapsedMs)||!positiveDuration(x.spotElapsedMs)||x.rangeMinObservedPaceMs<520||x.spotMinObservedPaceMs<520||
 ![x.firstBlock,x.lastBlock,x.parentBlock,x.eventBlock].every(blockNumber)||BigInt(x.lastBlock)-BigInt(x.firstBlock)+1n!==BigInt(x.sampledBlocks)||x.poolBlockCells!==4*x.sampledBlocks||x.returnedSwaps>x.returnedLogs||x.positiveEligibleEvents!==1||x.negativeEligibleEvents!==0||x.selectedVenue!=='pancakeswap-v3'||x.selectedFeePips!==100||!integral(x.selectedSignedUsdcUnits)||BigInt(x.selectedSignedUsdcUnits)<=0n||BigInt(x.eventBlock)!==BigInt(x.parentBlock)+1n||BigInt(x.parentBlock)<BigInt(x.firstBlock)||BigInt(x.eventBlock)>BigInt(x.lastBlock)||x.exactAnchorsReconciled!==1||
 x.spotOriginReads!==x.spotReadCap||x.spotHeads!==2||x.poolHeadObservations!==4*x.spotHeads||!positiveInteger(x.aggregateChildReads)||x.plannedRows!==48||x.plannedRows!==x.grossNonpositiveRows+x.referenceFeeNonpositiveRows+x.inconclusiveRows+x.withheldRows||x.inconclusiveRows!==0||x.withheldRows!==0||x.loanFeeBps!==5||x.assumedGasReserveUsdcUnits!=='50000'||x.loanAvailability!=='unknown'||x.actualExecutionGasUsdcUnits!==null||
 !Array.isArray(x.heads)||x.heads.length!==x.spotHeads||!x.heads.every((h,i)=>exactKeys(h,['blockNumber',...amountKeys])&&h.blockNumber===[x.parentBlock,x.eventBlock][i]&&amountKeys.every(k=>integral(h[k]))&&BigInt(h.bestTenGrossUpperUsdcUnits)-5000n===BigInt(h.bestTenAfterReferenceFeeUpperUsdcUnits)&&BigInt(h.bestThousandGrossUpperUsdcUnits)-500000n===BigInt(h.bestThousandAfterReferenceFeeUpperUsdcUnits)&&BigInt(h.bestTenAfterReferenceFeeUpperUsdcUnits)-50000n===BigInt(h.bestTenAfterReserveUpperUsdcUnits)&&BigInt(h.bestThousandAfterReferenceFeeUpperUsdcUnits)-50000n===BigInt(h.bestThousandAfterReserveUpperUsdcUnits)&&BigInt(h.bestTenAfterReferenceFeeUpperUsdcUnits)<=0n&&BigInt(h.bestThousandAfterReferenceFeeUpperUsdcUnits)<=0n)||!limits.every(k=>x[k]===false))throw Error('Invalid separate prospective historical WETH study');
}
function validateAeroClConfigResearch(x,h){
 const counts=['originReads','readCap','elapsedMs','minObservedPaceMs','selectedPools','plannedGetters','observedGetters','sourceRuntimeMatches','runtimeRechecks','secondsAgo','recordCallGasLimit','pointerInvocations'];
 const limits=['sourceBytecodeEquivalence','independentCompilerRebuild','zeroCacheIsEffectiveFee','quoteAttempted','hookDispatchInvoked','effectiveFeeVerified','actualConsumedInputVerified','currentVerified','candidateEligible','executable'];
 const raw=['baseFeeRawPips','feeCapRawPips','scalingFactorRaw','initialFeeRawPips','storedBlockFeeRawPips'];
 if(!exactKeys(x,['asOfUtc','blockNumber',...counts,'defaultScalingFactorRaw','defaultFeeCapRawPips','mevTaxModulePointerObserved','clPoolTapePointerObserved','pools',...limits])||!utc(x.asOfUtc)||!h||x.blockNumber!==h.blockNumber||Date.parse(x.asOfUtc)<=Date.parse(h.asOfUtc)||!countFields(x,counts)||x.originReads!==x.readCap||!positiveDuration(x.elapsedMs)||x.minObservedPaceMs<520||x.selectedPools!==h.selectedPools||x.plannedGetters!==11||x.observedGetters!==x.plannedGetters||x.sourceRuntimeMatches!==4||x.runtimeRechecks!==3||x.defaultScalingFactorRaw!=='0'||x.defaultFeeCapRawPips!=='50000'||x.secondsAgo!==120||x.recordCallGasLimit!==250000||x.mevTaxModulePointerObserved!==true||x.clPoolTapePointerObserved!==true||x.pointerInvocations!==0||
 !Array.isArray(x.pools)||x.pools.length!==x.selectedPools||!x.pools.every((p,i)=>exactKeys(p,['pair',...raw,'initialFeeEnabled'])&&p.pair===h.pools[i].pair&&raw.every(k=>integral(p[k])&&BigInt(p[k])>=0n)&&BigInt(p.baseFeeRawPips)>0n&&BigInt(p.feeCapRawPips)>=BigInt(p.baseFeeRawPips)&&p.initialFeeEnabled===false&&p.initialFeeRawPips==='0'&&p.storedBlockFeeRawPips==='0')||!limits.every(k=>x[k]===false))throw Error('Invalid Aero CL historical storage configuration evidence');
}
function validateFirstBoundaryResearch(x,p){
 const counts=['historicalPlannedRows','historicalActualRows','historicalUnavailableRows','historicalRouteViolations','historicalUniqueLegs','historicalLegViolations','freshRows','freshGrossNonpositiveRows','allSizeConditionalExcludedRows'];
 if(!exactKeys(x,['asOfUtc',...counts,'bestGrossUpperUsdcUnits','eventThousandGrossUpperUsdcUnits','eventThousandAfterAssumedReserveUpperUsdcUnits','assumedReserveUsdcUnits','actualQuoteAttempted','currentVerified','executable'])||!utc(x.asOfUtc)||!p||Date.parse(x.asOfUtc)<=Date.parse(p.asOfUtc)||!countFields(x,counts)||x.historicalPlannedRows!==x.historicalActualRows+x.historicalUnavailableRows||x.historicalRouteViolations!==0||x.historicalLegViolations!==0||x.freshRows!==p.plannedRows||x.freshGrossNonpositiveRows!==x.freshRows-1||x.allSizeConditionalExcludedRows!==x.freshRows||!integral(x.bestGrossUpperUsdcUnits)||BigInt(x.bestGrossUpperUsdcUnits)<=0n||x.assumedReserveUsdcUnits!=='50000'||BigInt(x.bestGrossUpperUsdcUnits)>=50000n||!integral(x.eventThousandGrossUpperUsdcUnits)||BigInt(x.eventThousandGrossUpperUsdcUnits)>=0n||!integral(x.eventThousandAfterAssumedReserveUpperUsdcUnits)||BigInt(x.eventThousandGrossUpperUsdcUnits)-50000n!==BigInt(x.eventThousandAfterAssumedReserveUpperUsdcUnits)||x.actualQuoteAttempted!==false||x.currentVerified!==false||x.executable!==false)throw Error('Invalid conditional first-boundary envelope evidence');
}
function validateLatestVerifiedCheckpointResearch(x,prior){
 const counts=['monitorTests','localEvmTests','legacyTests','javascriptAndEvmTests','pythonTests','totalVerifiedChecks','syntaxFiles','boundaries','optionalPublicReferenceTestsNotRegistered','registeredFailures','registeredSkips'];
 if(!exactKeys(x,['sourceCommit','sourceTree',...counts,'currentCandidateVerified','sourceStatus'])||!prior||!/^([a-f0-9]{40})$/.test(x.sourceCommit)||!/^([a-f0-9]{40})$/.test(x.sourceTree)||x.sourceCommit===x.sourceTree||x.sourceCommit===prior.sourceCommit||!countFields(x,counts)||x.javascriptAndEvmTests!==x.monitorTests+x.localEvmTests+x.legacyTests||x.totalVerifiedChecks!==x.javascriptAndEvmTests+x.pythonTests||x.totalVerifiedChecks<=prior.totalVerifiedChecks||x.optionalPublicReferenceTestsNotRegistered!==7||x.registeredFailures!==0||x.registeredSkips!==0||x.currentCandidateVerified!==false||x.sourceStatus!=='latest_previous_verified_engineering_checkpoint')throw Error('Invalid latest previous engineering checkpoint');
}
function validateStableClEventResearch(x){
 const counts=['originReads','readCap','elapsedMs','plannedBlocks','plannedPoolBlockCells','rawRetainedRangeBlocks','sampledBlocks','poolBlockCells','selectedPools','exactAnchorsReconciled'];
 const perCounts=['returnedLogs','returnedSwaps','unclassifiedSwaps','positiveNativeUsdc','negativeNativeUsdc','zeroNativeUsdc'],perKeys=['pair','venue','role','feePips','tickSpacing',...perCounts,'selectedSignedUsdcUnits','eventBlock','parentBlock'];
 const limits=['currentRuntimeIdentityVerified','providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','exactQuoteAttempted','currentVerified','candidateEligible','executable'];
 if(!exactKeys(x,['asOfUtc',...counts,'minObservedPaceMs','completed','status','failure','firstBlock','lastBlock','returnedLogs','returnedSwaps','perPool',...limits])||!utc(x.asOfUtc)||!countFields(x,counts)||typeof x.completed!=='boolean'||x.originReads>x.readCap||!positiveDuration(x.elapsedMs)||!(x.minObservedPaceMs===null||number(x.minObservedPaceMs))||x.plannedBlocks!==1000||x.plannedPoolBlockCells!==8000||x.rawRetainedRangeBlocks>x.plannedBlocks||x.sampledBlocks>x.rawRetainedRangeBlocks||x.poolBlockCells!==8*x.sampledBlocks||x.selectedPools>2||x.exactAnchorsReconciled>x.selectedPools||!limits.every(k=>x[k]===false))throw Error('Invalid stable activity archive');
 if(x.completed?(x.status!=='observed_historical_range_flow_only'||x.failure!==null||x.sampledBlocks!==x.plannedBlocks||x.minObservedPaceMs<520||x.exactAnchorsReconciled!==x.selectedPools):(x.status!=='partial_or_unavailable'||!exactKeys(x.failure,['id','role','reason'])||!number(x.failure.id)||!nonempty(x.failure.role)||!nonempty(x.failure.reason)))throw Error('Invalid stable activity completion status');
 if((x.firstBlock===null)!==(x.lastBlock===null)||x.firstBlock!==null&&(!blockNumber(x.firstBlock)||!blockNumber(x.lastBlock)||BigInt(x.lastBlock)-BigInt(x.firstBlock)+1n!==BigInt(x.plannedBlocks))||x.completed&&x.firstBlock===null)throw Error('Invalid stable activity block window');
 if(x.perPool===null){
  if(x.completed||x.returnedLogs!==null||x.returnedSwaps!==null||x.selectedPools!==0||x.exactAnchorsReconciled!==0)throw Error('Invalid unavailable stable activity evidence');
  return;
 }
 if(!Array.isArray(x.perPool)||x.perPool.length!==8||!number(x.returnedLogs)||!number(x.returnedSwaps)||x.returnedSwaps>x.returnedLogs||x.firstBlock===null||!x.perPool.every((r,i)=>exactKeys(r,perKeys)&&r.pair===['USDC/EURC','USDC/USDbC','USDC/EURC','USDC/EURC','USDC/EURC','USDC/EURC','USDC/USDbC','USDC/USDbC'][i]&&countFields(r,perCounts)&&r.returnedSwaps<=r.returnedLogs&&r.returnedSwaps===r.unclassifiedSwaps+r.positiveNativeUsdc+r.negativeNativeUsdc+r.zeroNativeUsdc&&
 (i<2?r.role==='new_cl_sample'&&r.venue==='aero-new-cl'&&r.feePips===null&&r.tickSpacing===1:r.role==='ordinary_context_only'&&r.venue===['uniswap-v3','uniswap-v3','pancakeswap-v3','pancakeswap-v3','uniswap-v3','pancakeswap-v3'][i-2]&&r.feePips===[100,500,100,500,100,100][i-2]&&r.tickSpacing===null&&r.selectedSignedUsdcUnits===null)&&
 (r.selectedSignedUsdcUnits===null?(r.eventBlock===null&&r.parentBlock===null):integral(r.selectedSignedUsdcUnits)&&BigInt(r.selectedSignedUsdcUnits)!==0n&&r.role==='new_cl_sample'&&((r.eventBlock===null&&r.parentBlock===null)||blockNumber(r.eventBlock)&&blockNumber(r.parentBlock)&&BigInt(r.eventBlock)===BigInt(r.parentBlock)+1n&&BigInt(r.parentBlock)>=BigInt(x.firstBlock)&&BigInt(r.eventBlock)<=BigInt(x.lastBlock)))))throw Error('Invalid per-pool stable activity archive');
 if(sum(x.perPool.map(r=>r.returnedLogs))!==x.returnedLogs||sum(x.perPool.map(r=>r.returnedSwaps))!==x.returnedSwaps||x.selectedPools!==x.perPool.filter(r=>r.selectedSignedUsdcUnits!==null).length||x.exactAnchorsReconciled!==x.perPool.filter(r=>r.eventBlock!==null).length)throw Error('Invalid stable activity totals');
}
// One fixed historical V4 identity study. Exact keys are not registry discovery.
const v4IdentityKeys=[
 ['WETH/USDC 100/1','0xf97566d3f65c048c9fa568ac3346c7970fd8030e62eeb5c0bdf409fe17c7c511',100],
 ['WETH/USDC 500/10','0x90333bb05c258fe0dddb2840ef66f1a05165aa7dac6815d24e807cc6ebd943a0',500],
 ['USDC/cbBTC 100/1','0x4ca7dd5d68319a4b73b14d821d8ebd621c1c5cf6b2d40016d3e37240aa954fd2',100],
 ['USDC/cbBTC 500/10','0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078',500]
];
function validateV4IdentityResearch(x){
 const flags=['sourceBytecodeEquivalence','initializationEventVerified','quoteAttempted','currentVerified','candidateEligible','executable'];
 const numeric=['activeLiquidity','sqrtPriceX96','lpFeePips','protocolFeeZeroForOnePips','protocolFeeOneForZeroPips'];
 const complete=x?.status==='historical_identity_observed';
 const runtime=v=>v===true||v===false||v===null;
 if(!exactKeys(x,['asOfUtc','status','blockNumber','blockHash','originReads','originReadCap','canonicalRecheckMatched','managerRuntimeMatchesVerifier','stateViewRuntimeMatchesVerifier','rows','failureReason',...flags])||
 !utc(x.asOfUtc)||!['historical_identity_observed','partial_or_unavailable'].includes(x.status)||
 x.blockNumber!=='77557043'||x.blockHash!=='0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1'||
 x.originReadCap!==28||!number(x.originReads)||x.originReads>x.originReadCap||
 x.canonicalRecheckMatched!==complete||!runtime(x.managerRuntimeMatchesVerifier)||!runtime(x.stateViewRuntimeMatchesVerifier)||
 (complete?(x.originReads!==x.originReadCap||x.managerRuntimeMatchesVerifier!==true||x.stateViewRuntimeMatchesVerifier!==true||x.failureReason!==null):(!nonempty(x.failureReason)||x.failureReason.length>200))||
 (x.originReads<3&&x.managerRuntimeMatchesVerifier!==null)||(x.originReads<4&&x.stateViewRuntimeMatchesVerifier!==null)||
 (x.stateViewRuntimeMatchesVerifier!==null&&x.managerRuntimeMatchesVerifier!==true)||!flags.every(k=>x[k]===false)||
 !Array.isArray(x.rows)||x.rows.length!==4)throw Error('Invalid V4 historical identity envelope');
 const uint=(v,bits)=>typeof v==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(v)&&BigInt(v)<(1n<<BigInt(bits));
 const fee=(v,max)=>number(v)&&v<=max;
 for(let i=0;i<x.rows.length;i++){
  const r=x.rows[i],key=v4IdentityKeys[i];
  if(!exactKeys(r,['name','poolId','status',...numeric])||r.name!==key[0]||r.poolId!==key[1]||
  !['parity_state_observation','withheld_no_final_header','not_attempted'].includes(r.status))throw Error('Invalid V4 fixed key row');
  if(complete){
   if(r.status!=='parity_state_observation'||!uint(r.activeLiquidity,128)||!uint(r.sqrtPriceX96,160)||
   !fee(r.lpFeePips,1000000)||!fee(r.protocolFeeZeroForOnePips,1000)||!fee(r.protocolFeeOneForZeroPips,1000))throw Error('Invalid V4 parity state');
   const sqrt=BigInt(r.sqrtPriceX96);
   if(sqrt===0n?(r.activeLiquidity!=='0'||r.lpFeePips!==0||r.protocolFeeZeroForOnePips!==0||r.protocolFeeOneForZeroPips!==0):
    (sqrt<4295128739n||sqrt>=1461446703485210103287273052203988822378723970342n||r.lpFeePips!==key[2]))throw Error('Invalid V4 zero or fixed fee state');
  }else if(r.status==='parity_state_observation'||!numeric.every(k=>r[k]===null)||(r.status==='withheld_no_final_header'&&x.originReads<=11+4*i))throw Error('Unreconciled V4 state must be withheld');
 }
}
// Fixed historical V4 two-key simulation study. Its numerical returns are
// provider model observations from separate reverted calls, never settlement.
const v4FiniteSizes=['10000','100000','1000000','10000000','12500000','20000000','50000000','100000000'];
const v4FiniteRows=v4FiniteSizes.flatMap(principalUnits=>[
 {rowId:principalUnits+':500-100',principalUnits,order:[v4IdentityKeys[3][1],v4IdentityKeys[2][1]]},
 {rowId:principalUnits+':100-500',principalUnits,order:[v4IdentityKeys[2][1],v4IdentityKeys[3][1]]}
]);
function validateV4FiniteSizeResearch(x){
 const flags=['sourceBytecodeEquivalence','independentlyVerifiedInitialized','tokenBehaviorVerified','settledInputVerified','realExecutionFeesVerified','loanAvailabilityVerified','currentVerified','candidateEligible','executable'];
 const amounts=['firstOutputUnits','secondOutputUnits','grossDeltaUnits','illustrativeLoanFeeUnits','illustrativeAfterCostsDeltaUnits','illustrativeZeroLoanFeeAfterReserveDeltaUnits','firstSimulatedGasUnits','secondSimulatedGasUnits'];
 const counts=['originReads','quoteReads','plannedRows','completeRows','unavailableRows','notObservedRows'];
 const full=x?.status==='historical_v4_simulation_observed',isPositive=(v,max)=>typeof v==='string'&&/^[1-9][0-9]{0,38}$/.test(v)&&BigInt(v)<=max;
 const validFirst=r=>isPositive(r.firstOutputUnits,100000000n)&&isPositive(r.firstSimulatedGasUnits,5000000n);
 const validSecond=r=>isPositive(r.secondOutputUnits,(1n<<127n)-1n)&&isPositive(r.secondSimulatedGasUnits,5000000n);
 if(!exactKeys(x,['asOfUtc','status','blockNumber','blockHash','identityComplete','canonicalRecheckMatched','originReadCap',...counts,'positiveGrossRows','positiveAfterCostsRows','rows','failureReason',...flags])||
 !utc(x.asOfUtc)||!['historical_v4_simulation_observed','partial_or_unavailable'].includes(x.status)||x.blockNumber!=='77557043'||x.blockHash!=='0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1'||
 typeof x.identityComplete!=='boolean'||x.canonicalRecheckMatched!==full||x.originReadCap!==38||!countFields(x,counts)||x.originReads>x.originReadCap||x.quoteReads>32||x.quoteReads>x.originReads||x.originReads-x.quoteReads>6||x.plannedRows!==16||
 x.completeRows+x.unavailableRows+x.notObservedRows!==16||!flags.every(k=>x[k]===false)||!Array.isArray(x.rows)||x.rows.length!==16||
 (full?(!x.identityComplete||x.failureReason!==null||x.originReads!==6+x.quoteReads||x.notObservedRows!==0||!number(x.positiveGrossRows)||!number(x.positiveAfterCostsRows)):(!nonempty(x.failureReason)||x.failureReason.length>200||x.completeRows!==0||x.positiveGrossRows!==null||x.positiveAfterCostsRows!==null))||
 (x.quoteReads>0&&(!x.identityComplete||x.originReads-x.quoteReads<5)))throw Error('Invalid V4 finite-size observation envelope');
 let complete=0,unavailable=0,notObserved=0,grossPositive=0,costPositive=0,reads=0,seenUnattempted=false;
 for(let i=0;i<x.rows.length;i++){
  const r=x.rows[i],fixed=v4FiniteRows[i],allNull=()=>amounts.every(k=>r[k]===null);
  if(!exactKeys(r,['rowId','principalUnits','order','status',...amounts])||r.rowId!==fixed.rowId||r.principalUnits!==fixed.principalUnits||
   !Array.isArray(r.order)||r.order.length!==2||!r.order.every((v,j)=>v===fixed.order[j]))throw Error('Invalid V4 fixed finite-size row');
  if(!full){
   if(!allNull()||!['withheld_no_final_header','not_observed'].includes(r.status)||seenUnattempted&&r.status!=='not_observed')throw Error('Unreconciled V4 finite-size data must be withheld');
   if(r.status==='withheld_no_final_header')unavailable++;else{notObserved++;seenUnattempted=true;}
   continue;
  }
  if(r.status==='first_leg_unavailable'){
   if(!allNull())throw Error('Unavailable first simulated leg must be null');
   unavailable++;reads++;continue;
  }
  if(r.status==='second_leg_unavailable'){
   if(!validFirst(r)||amounts.filter(k=>!['firstOutputUnits','firstSimulatedGasUnits'].includes(k)).some(k=>r[k]!==null))throw Error('Unavailable second simulated leg must be null');
   unavailable++;reads+=2;continue;
  }
  if(r.status!=='historical_two_leg_nominal_outputs'||!validFirst(r)||!validSecond(r))throw Error('Invalid V4 historical nominal leg output');
  const principal=BigInt(r.principalUnits),gross=BigInt(r.secondOutputUnits)-principal,fee=(principal*5n+9999n)/10000n,after=gross-fee-50000n,zeroFee=gross-50000n;
  if(r.grossDeltaUnits!==String(gross)||r.illustrativeLoanFeeUnits!==String(fee)||r.illustrativeAfterCostsDeltaUnits!==String(after)||r.illustrativeZeroLoanFeeAfterReserveDeltaUnits!==String(zeroFee))throw Error('Invalid V4 illustrative cost arithmetic');
  complete++;reads+=2;if(gross>0n)grossPositive++;if(after>0n)costPositive++;
 }
 if(complete!==x.completeRows||unavailable!==x.unavailableRows||notObserved!==x.notObservedRows||
  (full?(reads!==x.quoteReads||grossPositive!==x.positiveGrossRows||costPositive!==x.positiveAfterCostsRows):(x.quoteReads<unavailable||x.quoteReads>2*unavailable)))throw Error('Invalid V4 finite-size denominators');
}
// Fixed historical provider-returned event census. No quotes or settlement.
const v4EventFlags=['sourceBytecodeEquivalence','independentCompletenessVerified','initializationEventRegistrationIndependentlyVerified','settlementVerified','currentVerified','candidateEligible','executable'];
const v4EventKinds=['Initialize','Swap','ModifyLiquidity','Donate','ProtocolFeeUpdated'];
function validateV4EventCensusResearch(x){
 const complete=x?.status==='historical_v4_event_census_observed';
 if(!exactKeys(x,['asOfUtc','status','firstBlock','lastBlock','originReads','originReadCap','plannedRanges','completedRanges','canonicalRecheckMatched','totalEvents','classifiedSwaps','unclassifiedSwaps','rows','failureReason',...v4EventFlags])||
 !utc(x.asOfUtc)||(!complete&&x.status!=='partial_or_unavailable')||x.firstBlock!=='77556034'||x.lastBlock!=='77557033'||x.originReadCap!==109||x.plannedRanges!==100||!number(x.originReads)||x.originReads>109||!number(x.completedRanges)||x.completedRanges>100||x.completedRanges>Math.max(0,x.originReads-6)||x.originReads-x.completedRanges>9||x.canonicalRecheckMatched!==complete||!v4EventFlags.every(k=>x[k]===false)||!Array.isArray(x.rows)||x.rows.length!==4)throw Error('Invalid V4 event census envelope');
 if(complete?(x.originReads!==109||x.completedRanges!==100||x.failureReason!==null):(!nonempty(x.failureReason)||x.failureReason.length>200))throw Error('Invalid V4 event census completion');
 const count=n=>number(n)&&n<=8192;
 const hash=h=>typeof h==='string'&&/^0x[0-9a-f]{64}$/.test(h)&&h!=='0x'+'0'.repeat(64);
 const index=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,19})$/.test(v)&&BigInt(v)<(1n<<64n);
 const signedUnits=v=>typeof v==='string'&&/^-?[1-9][0-9]{0,38}$/.test(v)&&BigInt(v)>=-(1n<<127n)&&BigInt(v)<(1n<<127n);
 const seen=new Set(),headers=new Map(),blocksByHash=new Map(),txIds=new Map(),txIndexes=new Map();
 for(const [i,r] of x.rows.entries()){
  if(!exactKeys(r,['poolId','name','eventCounts','classifiedSwapCount','unclassifiedSwapCount','selectedAnchor'])||r.poolId!==v4IdentityKeys[i][1]||r.name!==v4IdentityKeys[i][0])throw Error('Invalid V4 event pool key');
  if(!complete){if([r.eventCounts,r.classifiedSwapCount,r.unclassifiedSwapCount,r.selectedAnchor].some(v=>v!==null))throw Error('Unreconciled V4 event row must be null');continue;}
  if(!exactKeys(r.eventCounts,v4EventKinds)||!v4EventKinds.every(k=>count(r.eventCounts[k]))||!count(r.classifiedSwapCount)||!count(r.unclassifiedSwapCount)||r.classifiedSwapCount+r.unclassifiedSwapCount!==r.eventCounts.Swap||r.eventCounts.Initialize>1)throw Error('Invalid V4 event census counts');
  if(r.classifiedSwapCount===0){if(r.selectedAnchor!==null)throw Error('Unexpected V4 event anchor');continue;}
  const a=r.selectedAnchor;
  if(!exactKeys(a,['blockNumber','blockHash','transactionHash','transactionIndex','logIndex','usdcDeltaUnits'])||!blockNumber(a.blockNumber)||BigInt(a.blockNumber)<77556034n||BigInt(a.blockNumber)>77557033n||!hash(a.blockHash)||!hash(a.transactionHash)||!index(a.transactionIndex)||!index(a.logIndex)||!signedUnits(a.usdcDeltaUnits)||seen.has(a.blockHash+':'+a.logIndex)||(headers.has(a.blockNumber)&&headers.get(a.blockNumber)!==a.blockHash))throw Error('Invalid V4 event anchor');
  const txKey=a.blockNumber+':'+a.transactionIndex;
  if((blocksByHash.has(a.blockHash)&&blocksByHash.get(a.blockHash)!==a.blockNumber)||(txIds.has(a.transactionHash)&&txIds.get(a.transactionHash)!==txKey)||(txIndexes.has(txKey)&&txIndexes.get(txKey)!==a.transactionHash))throw Error('Conflicting V4 event anchor identities');
  seen.add(a.blockHash+':'+a.logIndex);headers.set(a.blockNumber,a.blockHash);blocksByHash.set(a.blockHash,a.blockNumber);txIds.set(a.transactionHash,txKey);txIndexes.set(txKey,a.transactionHash);
 }
 const totalKeys=['totalEvents','classifiedSwaps','unclassifiedSwaps'];
 if(!complete){if(totalKeys.some(k=>x[k]!==null))throw Error('Unreconciled V4 event totals must be null');return;}
 if(!totalKeys.every(k=>count(x[k]))||x.totalEvents!==sum(x.rows.map(r=>sum(v4EventKinds.map(k=>r.eventCounts[k]))))||x.classifiedSwaps!==sum(x.rows.map(r=>r.classifiedSwapCount))||x.unclassifiedSwaps!==sum(x.rows.map(r=>r.unclassifiedSwapCount)))throw Error('Invalid V4 event census totals');
}
// New and legacy Aero are separate addresses even where labels resemble each other.
const aeroAddressRegistryTokens=[
 ['new_aero','0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',null,'New AERO (source-identified)'],
 ['legacy_aero','0x940181a94a35a4569e4529a3cdfb74e38fd98631',null,'Legacy AERO (address control)'],
 ['usdc','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',6,'USDC'],
 ['weth','0x4200000000000000000000000000000000000006',18,'WETH']
];
const aeroAddressRegistryFactories=[
 ['stable','0x78589e876edcebdce72ee3436ab3c9ad3a7cef2d',11002,'2eac0b98f1300bd06c61790ddf0dd5cb9983efb3bcfa4012d6e94954a4d68f1a','0x3b34cd7ed303be01986b097c49f1a29d211783ef63f5e920db0ffb9291396cc2',4],
 ['volatile','0x8e6a9fcd1d638cc760ffba397605fe3355de76d2',11002,'9b51923b1a3d0854177d2aec17ce34d443abf46831b5331ffc5f428204bd7dad','0x975417bdbc8e5df051479a271f5a03582df5f09f179771c68e2708dddeb56ef0',5],
 ['cl','0x9cb220581b91b0c83223012fe69688b92ad07a76',9547,'900dd0737867952f7a419bf2ce1f03f9d91399c8dfe14302714c2013ee18ff98','0x6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6',6]
];
const aeroAddressRegistryFlags=['poolRuntimeVerified','tokenBehaviorVerified','sourceBytecodeEquivalence','registryMembershipVerified','feeContextVerified','providerCompletenessVerified','currentVerified','candidateEligible','executable'];
const aeroAddressRegistryFields=['nonzeroLookupRows','zeroAddressRows','perToken','lookups','tokens','factories','enabledSpacings'];
const aeroRegistrySpacing=[1,10,50,100,150,200,250];
function validateAeroTokenRegistryObservation(x){
 const full=x?.status==='observed_registry_only';
 if(!exactKeys(x,['asOfUtc','status','blockNumber','blockHash','originReads','originReadCap','failureReason','sourceType','canonicalRecheckMatched','plannedSlots','rawRetainedLookupSlots','reconciledSlots',...aeroAddressRegistryFields,...aeroAddressRegistryFlags])||
 !utc(x.asOfUtc)||(!full&&x.status!=='partial_or_unavailable')||x.sourceType!=='historical_aero_address_qualified_registry'||x.blockNumber!=='77557033'||x.blockHash!=='0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e'||x.originReadCap!==51||!number(x.originReads)||x.originReads>51||x.plannedSlots!==36||!number(x.rawRetainedLookupSlots)||x.rawRetainedLookupSlots>36||x.rawRetainedLookupSlots>Math.max(0,x.originReads-14)||x.originReads-x.rawRetainedLookupSlots>15||x.canonicalRecheckMatched!==full||!aeroAddressRegistryFlags.every(k=>x[k]===false))throw Error('Invalid address-qualified Aero registry envelope');
 if(!full){
  if(x.reconciledSlots!==0||!nonempty(x.failureReason)||!/^[a-z0-9_]{1,80}$/.test(x.failureReason)||aeroAddressRegistryFields.some(k=>x[k]!==null))throw Error('Unreconciled Aero registry results must be withheld');
  return;
 }
 if(x.originReads!==51||x.rawRetainedLookupSlots!==36||x.reconciledSlots!==36||x.failureReason!==null||!number(x.nonzeroLookupRows)||!number(x.zeroAddressRows)||x.nonzeroLookupRows+x.zeroAddressRows!==36)throw Error('Invalid completed Aero registry census counts');
 validateAeroTokenRegistryRows(x);
}
function validateAeroTokenRegistryRows(x){
 const packedCode=r=>exactKeys(r,['bytes','sha256','keccak256'])&&positiveInteger(r.bytes)&&r.bytes<=24576&&typeof r.sha256==='string'&&/^[0-9a-f]{64}$/.test(r.sha256)&&typeof r.keccak256==='string'&&/^0x[0-9a-f]{64}$/.test(r.keccak256);
 if(!Array.isArray(x.tokens)||x.tokens.length!==4||!x.tokens.every((r,i)=>{
  const [tokenId,address,expectedDecimals,displayName]=aeroAddressRegistryTokens[i];
  return exactKeys(r,['tokenId','address','displayName','expectedDecimals','runtime','codeReceiptJournalId','decimals','precisionReceiptJournalId','tokenBehaviorVerified','tokenSymbolVerified','sourceBytecodeEquivalence'])&&r.tokenId===tokenId&&r.address===address&&r.displayName===displayName&&r.expectedDecimals===expectedDecimals&&number(r.decimals)&&r.decimals<=255&&(expectedDecimals===null||r.decimals===expectedDecimals)&&packedCode(r.runtime)&&r.codeReceiptJournalId===6+i&&r.precisionReceiptJournalId===10+i&&r.tokenBehaviorVerified===false&&r.tokenSymbolVerified===false&&r.sourceBytecodeEquivalence===false;
 }))throw Error('Invalid historical Aero token code or precision evidence');
 if(!Array.isArray(x.factories)||x.factories.length!==3||!x.factories.every((r,i)=>{
  const [factoryRole,address,bytes,sha256,keccak256,priorReceiptId]=aeroAddressRegistryFactories[i];
  return exactKeys(r,['factoryRole','address','priorReceiptId','bytes','sha256','keccak256','receiptJournalId','priorRuntimeFingerprintMatched','sourceBytecodeEquivalence'])&&r.factoryRole===factoryRole&&r.address===address&&r.bytes===bytes&&r.sha256===sha256&&r.keccak256===keccak256&&r.priorReceiptId===priorReceiptId&&r.receiptJournalId===3+i&&r.priorRuntimeFingerprintMatched===true&&r.sourceBytecodeEquivalence===false;
 }))throw Error('Invalid Aero prior factory fingerprints');
 const v=x.enabledSpacings;
 if(!exactKeys(v,['original','sorted','count','receiptJournalId'])||v.count!==7||v.receiptJournalId!==14||!Array.isArray(v.original)||!Array.isArray(v.sorted)||v.original.length!==7||v.sorted.length!==7||!aeroRegistrySpacing.every((n,i)=>v.sorted[i]===n&&v.original.includes(n)))throw Error('Invalid historical CL spacing set');
 const expected=aeroAddressRegistryTokens.slice(0,2).flatMap(t=>aeroAddressRegistryTokens.slice(2).flatMap(r=>aeroAddressRegistryFactories.flatMap(f=>(f[0]==='cl'?aeroRegistrySpacing:[null]).map(n=>[t,r,f,n]))));
 const reserved=new Set([...aeroAddressRegistryTokens.map(t=>t[1]),...aeroAddressRegistryFactories.map(f=>f[1]),'0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e','0x1ddfec5058180c207f55bb77d95acdd0d8227868','0x'+'0'.repeat(40)]),seen=new Set();
 if(!Array.isArray(x.lookups)||x.lookups.length!==36||!x.lookups.every((r,i)=>{
  const [t,ref,f,n]=expected[i],pair=t[0]+'/'+ref[0];
  if(!exactKeys(r,['slotId','pairId','tokenId','tokenAddress','referenceTokenId','referenceTokenAddress','factoryRole','factoryAddress','tickSpacing','status','poolAddress','receiptJournalId','poolRuntimeVerified','registryMembershipVerified'])||r.slotId!==pair+'|'+f[0]+(n===null?'':':'+n)||r.pairId!==pair||r.tokenId!==t[0]||r.tokenAddress!==t[1]||r.referenceTokenId!==ref[0]||r.referenceTokenAddress!==ref[1]||r.factoryRole!==f[0]||r.factoryAddress!==f[1]||r.tickSpacing!==n||r.receiptJournalId!==15+i||r.poolRuntimeVerified!==false||r.registryMembershipVerified!==false)return false;
  if(r.status==='zero_address_observed')return r.poolAddress===null;
  if(r.status!=='nonzero_factory_lookup_observed'||typeof r.poolAddress!=='string'||!/^0x[0-9a-f]{40}$/.test(r.poolAddress)||reserved.has(r.poolAddress)||seen.has(r.poolAddress))return false;
  seen.add(r.poolAddress);return true;
 }))throw Error('Invalid or aliased address-qualified Aero lookup rows');
 if(!Array.isArray(x.perToken)||x.perToken.length!==2||!x.perToken.every((r,i)=>{
  const [tokenId,address]=aeroAddressRegistryTokens[i],count=x.lookups.filter(k=>k.tokenId===tokenId&&k.poolAddress!==null).length;
  return exactKeys(r,['tokenId','address','plannedSlots','nonzeroLookupRows','zeroAddressRows'])&&r.tokenId===tokenId&&r.address===address&&r.plannedSlots===18&&r.nonzeroLookupRows===count&&r.zeroAddressRows===18-count;
 })||x.nonzeroLookupRows!==seen.size||x.zeroAddressRows!==36-seen.size)throw Error('Inconsistent Aero lookup denominators');
}
function renderAeroTokenRegistryRows(x,$,make){
 const list=$('aero-token-registry-rows');
 for(const t of x.tokens){
  const li=make('li');li.append(make('strong',t.displayName+' · '+t.decimals+' observed decimals'),make('small',t.address),make('small','Runtime '+t.runtime.bytes+' bytes · journal code #'+t.codeReceiptJournalId+' / precision #'+t.precisionReceiptJournalId),make('small','Runtime Keccak-256 '+t.runtime.keccak256),make('small','Runtime SHA-256 '+t.runtime.sha256));list.append(li);
 }
 for(const f of x.factories){
  const li=make('li');li.append(make('strong',(f.factoryRole==='cl'?'CL':f.factoryRole==='stable'?'Basic stable':'Basic volatile')+' factory · prior fingerprint matched'),make('small',f.address),make('small','Runtime '+f.bytes+' bytes · journal #'+f.receiptJournalId+' · prior receipt #'+f.priorReceiptId),make('small','Runtime Keccak-256 '+f.keccak256),make('small','Runtime SHA-256 '+f.sha256));list.append(li);
 }
 const sp=make('li');sp.append(make('strong','Returned enabled CL spacing set'),make('small',x.enabledSpacings.sorted.join(', ')+' · journal #'+x.enabledSpacings.receiptJournalId),make('small','Returned order: '+x.enabledSpacings.original.join(', ')));list.append(sp);
 for(const t of x.perToken){
  const li=make('li');li.append(make('strong',(t.tokenId==='new_aero'?'New AERO':'Legacy AERO')+' · '+t.nonzeroLookupRows+' / '+t.plannedSlots+' nonzero · '+t.zeroAddressRows+' zero'),make('small',t.address));list.append(li);
  for(const ref of ['usdc','weth']){
   const r=x.lookups.filter(k=>k.tokenId===t.tokenId&&k.referenceTokenId===ref),group=make('li');
   group.append(make('strong',(t.tokenId==='new_aero'?'New AERO':'Legacy AERO')+' / '+ref.toUpperCase()+' · '+r.filter(k=>k.poolAddress!==null).length+' / 9 nonzero'));
   for(const k of r)group.append(make('small',(k.factoryRole==='cl'?'CL spacing '+k.tickSpacing:k.factoryRole==='stable'?'Basic stable':'Basic volatile')+' · '+(k.poolAddress===null?'zero address returned':k.poolAddress)+' · journal #'+k.receiptJournalId));
   list.append(group);
  }
 }
}
// An independently pinned, completed read-only study, never an execution result.
// The optional lane is validated separately so older archives remain usable.
export function validateResearchProgress(p){
 if(!exactKeys(p,['asOfUtc','testCounts','holdout','headStream','eventRead','notice',...(p&&Object.hasOwn(p,'eventQuote')?['eventQuote']:[]),...(p&&v3Keys.some(k=>Object.hasOwn(p,k))?v3Keys:[]),...(p&&Object.hasOwn(p,'wethEventResearch')?['wethEventResearch']:[]),...(p&&Object.hasOwn(p,'dualStreamResearch')?['dualStreamResearch']:[]),...(p&&Object.hasOwn(p,'fourPoolV2Research')?['fourPoolV2Research']:[]),...(p&&Object.hasOwn(p,'twelvePoolResearch')?['twelvePoolResearch']:[]),...(p&&Object.hasOwn(p,'twelvePoolLocalResearch')?['twelvePoolLocalResearch']:[]),...(p&&Object.hasOwn(p,'crossFamilyResearch')?['crossFamilyResearch']:[]),...(p&&Object.hasOwn(p,'searchEfficiencyResearch')?['searchEfficiencyResearch']:[]),...(p&&Object.hasOwn(p,'eurcResearch')?['eurcResearch']:[]),...(p&&Object.hasOwn(p,'screenedPipelineResearch')?['screenedPipelineResearch']:[]),...(p&&Object.hasOwn(p,'temporalSpotResearch')?['temporalSpotResearch']:[]),...(p&&Object.hasOwn(p,'costCeilingResearch')?['costCeilingResearch']:[]),...(p&&Object.hasOwn(p,'temporalDirectResearch')?['temporalDirectResearch']:[]),...(p&&Object.hasOwn(p,'aeroRegistryResearch')?['aeroRegistryResearch']:[]),...(p&&Object.hasOwn(p,'directEvidenceLedgerResearch')?['directEvidenceLedgerResearch']:[]),...(p&&Object.hasOwn(p,'aeroBasicIdentityResearch')?['aeroBasicIdentityResearch']:[]),...(p&&Object.hasOwn(p,'shockStreamResearch')?['shockStreamResearch']:[]),...(p&&Object.hasOwn(p,'shockExactResearch')?['shockExactResearch']:[]),...(p&&Object.hasOwn(p,'shockDirectResearch')?['shockDirectResearch']:[]),...(p&&Object.hasOwn(p,'aeroCbBtcResearch')?['aeroCbBtcResearch']:[]),...(p&&Object.hasOwn(p,'shockReceiptResearch')?['shockReceiptResearch']:[]),...(p&&Object.hasOwn(p,'paperBudgetResearch')?['paperBudgetResearch']:[]),...(p&&Object.hasOwn(p,'shockReceiptRootResearch')?['shockReceiptRootResearch']:[]),...(p&&Object.hasOwn(p,'shockRangeParityResearch')?['shockRangeParityResearch']:[]),...(p&&Object.hasOwn(p,'curveNgResearch')?['curveNgResearch']:[]),...(p&&Object.hasOwn(p,'shockSpotEndpointResearch')?['shockSpotEndpointResearch']:[]),...(p&&Object.hasOwn(p,'flowScreenResearch')?['flowScreenResearch']:[]),...(p&&Object.hasOwn(p,'flowDirectResearch')?['flowDirectResearch']:[]),...(p&&Object.hasOwn(p,'curveContinuationResearch')?['curveContinuationResearch']:[]),...(p&&Object.hasOwn(p,'curveLegacyResearch')?['curveLegacyResearch']:[]),...(p&&Object.hasOwn(p,'curveLegacyCompareResearch')?['curveLegacyCompareResearch']:[]),...(p&&Object.hasOwn(p,'firstViewResourceResearch')?['firstViewResourceResearch']:[]),...(p&&Object.hasOwn(p,'verifiedCheckpointResearch')?['verifiedCheckpointResearch']:[]),...(p&&Object.hasOwn(p,'additionalArchiveBudgetResearch')?['additionalArchiveBudgetResearch']:[]),...(p&&Object.hasOwn(p,'wethDepthResearch')?['wethDepthResearch']:[]),...(p&&Object.hasOwn(p,'wethDepthFeeResearch')?['wethDepthFeeResearch']:[]),...(p&&Object.hasOwn(p,'laterVerifiedCheckpointResearch')?['laterVerifiedCheckpointResearch']:[]),...(p&&Object.hasOwn(p,'aeroClHoldingsResearch')?['aeroClHoldingsResearch']:[]),...(p&&Object.hasOwn(p,'prospectiveWethResearch')?['prospectiveWethResearch']:[]),...(p&&Object.hasOwn(p,'aeroClConfigResearch')?['aeroClConfigResearch']:[]),...(p&&Object.hasOwn(p,'firstBoundaryResearch')?['firstBoundaryResearch']:[]),...(p&&Object.hasOwn(p,'latestVerifiedCheckpointResearch')?['latestVerifiedCheckpointResearch']:[]),...(p&&Object.hasOwn(p,'stableClEventResearch')?['stableClEventResearch']:[]),...(p&&Object.hasOwn(p,'v4IdentityResearch')?['v4IdentityResearch']:[]),...(p&&Object.hasOwn(p,'v4FiniteSizeResearch')?['v4FiniteSizeResearch']:[]),...(p&&Object.hasOwn(p,'v4EventCensusResearch')?['v4EventCensusResearch']:[]),...(p&&Object.hasOwn(p,'aeroTokenRegistryObservation')?['aeroTokenRegistryObservation']:[])])||!utc(p.asOfUtc)||!nonempty(p.notice))throw Error('Invalid research progress envelope');
 const t=p.testCounts;
 if(!exactKeys(t,['total','monitor','localEvm','legacy','sourceTree'])||!['total','monitor','localEvm','legacy'].every(k=>number(t[k]))||!positiveInteger(t.total)||t.monitor+t.localEvm+t.legacy!==t.total||typeof t.sourceTree!=='string'||!/^[0-9a-f]{40}$/.test(t.sourceTree))throw Error('Invalid research progress test checkpoint');
 const h=p.holdout;
 if(!exactKeys(h,['sampleCount','quotedRows','declaredRows','positiveGross','positiveAfterAssumedCosts','positiveZeroFeeCounterfactual','bestEstimatedNetUsdcUnits','gasAssumptionUsdcUnits','loanFeeBps','samples'])||!positiveInteger(h.sampleCount)||h.sampleCount>100||!positiveInteger(h.quotedRows)||!positiveInteger(h.declaredRows)||h.quotedRows>h.declaredRows||h.positiveGross!==0||h.positiveAfterAssumedCosts!==0||h.positiveZeroFeeCounterfactual!==0||!integral(h.bestEstimatedNetUsdcUnits)||BigInt(h.bestEstimatedNetUsdcUnits)>0n||!integral(h.gasAssumptionUsdcUnits)||BigInt(h.gasAssumptionUsdcUnits)<0n||!integral(h.loanFeeBps)||BigInt(h.loanFeeBps)<0n||BigInt(h.loanFeeBps)>10000n||!Array.isArray(h.samples)||h.samples.length!==h.sampleCount)throw Error('Invalid fixed holdout summary');
 if(!h.samples.every(s=>exactKeys(s,['blockNumber','blockTimestamp','quotedRows','declaredRows','provider','bestEstimatedNetUsdcUnits'])&&blockNumber(s.blockNumber)&&utc(s.blockTimestamp)&&Date.parse(s.blockTimestamp)<=Date.parse(p.asOfUtc)&&positiveInteger(s.quotedRows)&&number(s.declaredRows)&&s.quotedRows<=s.declaredRows&&['public_base_https','alchemy_base_mainnet_api_key'].includes(s.provider)&&integral(s.bestEstimatedNetUsdcUnits)&&BigInt(s.bestEstimatedNetUsdcUnits)<=0n))throw Error('Invalid fixed holdout samples');
 if(h.samples.some((s,i)=>i>0&&(BigInt(s.blockNumber)<=BigInt(h.samples[i-1].blockNumber)||Date.parse(s.blockTimestamp)<Date.parse(h.samples[i-1].blockTimestamp)))||sum(h.samples.map(s=>s.quotedRows))!==h.quotedRows||sum(h.samples.map(s=>s.declaredRows))!==h.declaredRows||h.bestEstimatedNetUsdcUnits!==maxValue(h.samples,'bestEstimatedNetUsdcUnits'))throw Error('Inconsistent fixed holdout denominators');
 const w=p.headStream;
 if(!exactKeys(w,['received','contiguousTransitions','gaps','medianInterArrivalMs','p95InterArrivalMs','unsubscribed','startedAt','finishedAt'])||!positiveInteger(w.received)||w.received<2||!number(w.contiguousTransitions)||!number(w.gaps)||w.gaps!==0||w.contiguousTransitions!==w.received-1||!milliseconds(w.medianInterArrivalMs)||!milliseconds(w.p95InterArrivalMs)||w.p95InterArrivalMs<w.medianInterArrivalMs||w.unsubscribed!==true||!utc(w.startedAt)||!utc(w.finishedAt)||Date.parse(w.startedAt)>=Date.parse(w.finishedAt)||Date.parse(w.finishedAt)>Date.parse(p.asOfUtc))throw Error('Invalid bounded head stream observation');
 const e=p.eventRead;
 if(!exactKeys(e,['watchedPools','reads','observedLogCount','priorQuoteKeyAccepted'])||!positiveInteger(e.watchedPools)||!positiveInteger(e.reads)||!number(e.observedLogCount)||e.priorQuoteKeyAccepted!==false)throw Error('Invalid historical event read');
 if(Object.hasOwn(p,'eventQuote')){
  const q=p.eventQuote;
  if(!exactKeys(q,['attempts','completed','superseded','sameLatestObservedHead','durationMs','grossUsdcUnits','estimatedNetUsdcUnits','assumedGasReserveUsdcUnits','loanFeeBps','startedAt','finishedAt'])||!positiveInteger(q.attempts)||q.attempts>100||!positiveInteger(q.completed)||q.completed>q.attempts||q.superseded!==q.completed||q.sameLatestObservedHead!==0||!Array.isArray(q.durationMs)||q.durationMs.length!==q.completed||!q.durationMs.every(v=>milliseconds(v)&&v>0)||!integral(q.grossUsdcUnits)||BigInt(q.grossUsdcUnits)>0n||!integral(q.estimatedNetUsdcUnits)||!integral(q.assumedGasReserveUsdcUnits)||BigInt(q.assumedGasReserveUsdcUnits)<0n||!integral(q.loanFeeBps)||BigInt(q.loanFeeBps)<0n||BigInt(q.loanFeeBps)>10000n||BigInt(q.estimatedNetUsdcUnits)>BigInt(q.grossUsdcUnits)-BigInt(q.assumedGasReserveUsdcUnits)||!utc(q.startedAt)||!utc(q.finishedAt)||Date.parse(q.startedAt)>=Date.parse(q.finishedAt)||Date.parse(q.finishedAt)>Date.parse(p.asOfUtc))throw Error('Invalid bounded event-triggered quote evidence');
 }
 if(v3Keys.some(k=>Object.hasOwn(p,k)))validateV3Research(p);
 if(Object.hasOwn(p,'wethEventResearch'))validateWethEventResearch(p.wethEventResearch);
 if(Object.hasOwn(p,'dualStreamResearch'))validateDualStreamResearch(p.dualStreamResearch);
 if(Object.hasOwn(p,'fourPoolV2Research'))validateFourPoolV2Research(p.fourPoolV2Research,p.dualStreamResearch);
 if(Object.hasOwn(p,'twelvePoolResearch'))validateTwelvePoolResearch(p.twelvePoolResearch,p.fourPoolV2Research);
 if(Object.hasOwn(p,'twelvePoolLocalResearch'))validateTwelvePoolLocalResearch(p.twelvePoolLocalResearch,p.twelvePoolResearch);
 if(Object.hasOwn(p,'crossFamilyResearch'))validateCrossFamilyResearch(p.crossFamilyResearch,p.twelvePoolLocalResearch);
 if(Object.hasOwn(p,'searchEfficiencyResearch'))validateSearchEfficiencyResearch(p.searchEfficiencyResearch,p.twelvePoolLocalResearch,p.twelvePoolResearch);
 if(Object.hasOwn(p,'eurcResearch'))validateEurcResearch(p.eurcResearch);
 if(Object.hasOwn(p,'screenedPipelineResearch'))validateScreenedPipelineResearch(p.screenedPipelineResearch,p.searchEfficiencyResearch,p.twelvePoolLocalResearch);
 if(Object.hasOwn(p,'temporalSpotResearch'))validateTemporalSpotResearch(p.temporalSpotResearch);
 if(Object.hasOwn(p,'costCeilingResearch'))validateCostCeilingResearch(p.costCeilingResearch,p.temporalSpotResearch);
 if(Object.hasOwn(p,'temporalDirectResearch'))validateTemporalDirectResearch(p.temporalDirectResearch,p.temporalSpotResearch);
 if(Object.hasOwn(p,'aeroRegistryResearch'))validateAeroRegistryResearch(p.aeroRegistryResearch);
 if(Object.hasOwn(p,'directEvidenceLedgerResearch'))validateDirectEvidenceLedgerResearch(p.directEvidenceLedgerResearch);
 if(Object.hasOwn(p,'aeroBasicIdentityResearch'))validateAeroBasicIdentityResearch(p.aeroBasicIdentityResearch,p.aeroRegistryResearch);
 if(Object.hasOwn(p,'shockStreamResearch'))validateShockStreamResearch(p.shockStreamResearch);
 if(Object.hasOwn(p,'shockExactResearch'))validateShockExactResearch(p.shockExactResearch,p.shockStreamResearch);
 if(Object.hasOwn(p,'shockDirectResearch'))validateShockDirectResearch(p.shockDirectResearch,p.shockExactResearch);
 if(Object.hasOwn(p,'aeroCbBtcResearch'))validateAeroCbBtcResearch(p.aeroCbBtcResearch,p.aeroBasicIdentityResearch);
 if(Object.hasOwn(p,'shockReceiptResearch'))validateShockReceiptResearch(p.shockReceiptResearch,p.shockExactResearch);
 if(Object.hasOwn(p,'paperBudgetResearch'))validatePaperBudgetResearch(p.paperBudgetResearch);
 if(Object.hasOwn(p,'shockReceiptRootResearch'))validateShockReceiptRootResearch(p.shockReceiptRootResearch,p.shockReceiptResearch);
 if(Object.hasOwn(p,'shockRangeParityResearch'))validateShockRangeParityResearch(p.shockRangeParityResearch,p.paperBudgetResearch,p.shockStreamResearch);
 if(Object.hasOwn(p,'curveNgResearch'))validateCurveNgResearch(p.curveNgResearch);
 if(Object.hasOwn(p,'shockSpotEndpointResearch'))validateShockSpotEndpointResearch(p.shockSpotEndpointResearch);
 if(Object.hasOwn(p,'flowScreenResearch'))validateFlowScreenResearch(p.flowScreenResearch);
 if(Object.hasOwn(p,'flowDirectResearch'))validateFlowDirectResearch(p.flowDirectResearch,p.flowScreenResearch);
 if(Object.hasOwn(p,'curveContinuationResearch'))validateCurveContinuationResearch(p.curveContinuationResearch);
 if(Object.hasOwn(p,'curveLegacyResearch'))validateCurveLegacyResearch(p.curveLegacyResearch);
 if(Object.hasOwn(p,'curveLegacyCompareResearch'))validateCurveLegacyCompareResearch(p.curveLegacyCompareResearch);
 if(Object.hasOwn(p,'firstViewResourceResearch'))validateFirstViewResourceResearch(p.firstViewResourceResearch,p.flowDirectResearch);
 if(Object.hasOwn(p,'verifiedCheckpointResearch'))validateVerifiedCheckpointResearch(p.verifiedCheckpointResearch);
 if(Object.hasOwn(p,'additionalArchiveBudgetResearch'))validateAdditionalArchiveBudgetResearch(p.additionalArchiveBudgetResearch,p.paperBudgetResearch);
 if(Object.hasOwn(p,'wethDepthResearch'))validateWethDepthResearch(p.wethDepthResearch);
 if(Object.hasOwn(p,'wethDepthFeeResearch'))validateWethDepthFeeResearch(p.wethDepthFeeResearch,p.wethDepthResearch);
 if(Object.hasOwn(p,'laterVerifiedCheckpointResearch'))validateLaterVerifiedCheckpointResearch(p.laterVerifiedCheckpointResearch,p.verifiedCheckpointResearch);
 if(Object.hasOwn(p,'aeroClHoldingsResearch'))validateAeroClHoldingsResearch(p.aeroClHoldingsResearch,p.aeroRegistryResearch);
 if(Object.hasOwn(p,'prospectiveWethResearch'))validateProspectiveWethResearch(p.prospectiveWethResearch);
 if(Object.hasOwn(p,'aeroClConfigResearch'))validateAeroClConfigResearch(p.aeroClConfigResearch,p.aeroClHoldingsResearch);
 if(Object.hasOwn(p,'firstBoundaryResearch'))validateFirstBoundaryResearch(p.firstBoundaryResearch,p.prospectiveWethResearch);
 if(Object.hasOwn(p,'latestVerifiedCheckpointResearch'))validateLatestVerifiedCheckpointResearch(p.latestVerifiedCheckpointResearch,p.laterVerifiedCheckpointResearch);
 if(Object.hasOwn(p,'stableClEventResearch'))validateStableClEventResearch(p.stableClEventResearch);
 if(Object.hasOwn(p,'v4IdentityResearch'))validateV4IdentityResearch(p.v4IdentityResearch);
 if(Object.hasOwn(p,'v4FiniteSizeResearch'))validateV4FiniteSizeResearch(p.v4FiniteSizeResearch);
 if(Object.hasOwn(p,'v4EventCensusResearch'))validateV4EventCensusResearch(p.v4EventCensusResearch);
 if(Object.hasOwn(p,'aeroTokenRegistryObservation'))validateAeroTokenRegistryObservation(p.aeroTokenRegistryObservation);
 return p;
}
export function validateOperationsReview(d){
 if(!d||d.mode!=='historical_operations_review'||d.executable!==false||d.chainId!==8453||d.actualGasMeasured!==false||d.actualExecutionVerified!==false||!nonempty(d.blockNumber)||!/^\d+$/.test(d.blockNumber)||!nonempty(d.blockTimestamp)||!Number.isFinite(Date.parse(d.blockTimestamp))||!nonempty(d.notice))throw Error('Invalid historical operations review');
 if(!d.counts||!['quotedPathSizeObservations','positiveGross','executedTradesInResearch','completedSamples','unavailableSamples'].every(k=>number(d.counts[k]))||d.counts.executedTradesInResearch!==0||d.counts.positiveGross!==0)throw Error('Invalid historical evidence counts');
 if(!Array.isArray(d.samples)||d.samples.length>40||!d.samples.every(validSample)||d.samples.some(s=>s.bestGrossUsdcUnits!==null&&BigInt(s.bestGrossUsdcUnits)>0n))throw Error('Invalid quote samples');
 if(!d.metrics||!recognizedMetrics.every(k=>d.metrics[k]===null))throw Error('Unverified performance measures must be unavailable');
 const t=d.testCounts;if(!t||!['monitor','localEvm','legacy','total'].every(k=>number(t[k]))||t.monitor+t.localEvm+t.legacy!==t.total)throw Error('Invalid test count');
 if(!quantity(d.observedLenderFeeBps)||!quantity(d.assumedGasReserveUsdcUnits)||[d.observedLenderFeeBps,d.assumedGasReserveUsdcUnits].some(v=>v!==null&&BigInt(v)<0n))throw Error('Invalid recorded cost basis');
 const six=d.sixFamily,expanded=d.expandedAsset;
 if(six&&(!validPathRows(six.additionalPaths)||six.executable!==false||six.blockNumber!==d.blockNumber||six.blockTimestamp!==d.blockTimestamp||!number(six.counts?.additional)||!number(six.counts?.repeated)||!number(six.counts?.quotedCycles)||six.counts.additional!==six.additionalPaths.length||six.counts.quotedCycles!==six.counts.repeated+six.counts.additional||six.counts.grossPositive!==0||six.additionalPaths.some(r=>BigInt(r.grossUsdcUnits)>0n)||!Array.isArray(six.assetPair)||!six.assetPair.every(nonempty)||!DECIMAL.test(six.amountUsdc)||!nonempty(six.source)))throw Error('Invalid six-family evidence');
 if(expanded&&(!validPathRows(expanded.paths)||expanded.executable!==false||expanded.blockNumber!==d.blockNumber||expanded.blockTimestamp!==d.blockTimestamp||!number(expanded.counts?.quotedCycles)||expanded.counts.quotedCycles!==expanded.paths.length||expanded.counts.grossPositive!==0||expanded.paths.some(r=>BigInt(r.grossUsdcUnits)>0n)||!Array.isArray(expanded.assetPair)||!expanded.assetPair.every(nonempty)||!DECIMAL.test(expanded.amountUsdc)||!nonempty(expanded.source)))throw Error('Invalid expanded asset evidence');
 const baseline=sum(d.samples.map(s=>s.quotedCycles));
 const unique=baseline+(six?.counts.additional??0)+(expanded?.counts.quotedCycles??0);
 if(d.counts.quotedPathSizeObservations!==unique||d.counts.completedSamples!==d.samples.filter(s=>s.status!=='unavailable').length+(six?1:0)+(expanded?1:0)||d.counts.unavailableSamples!==d.samples.filter(s=>s.status==='unavailable').length)throw Error('Inconsistent research denominators');
 if(d.counts.rawQuotedPathSizeReceipts!==undefined&&d.counts.rawQuotedPathSizeReceipts!==unique+(six?.counts.repeated??0))throw Error('Inconsistent raw receipts');
 if(Object.hasOwn(d,'researchProgress'))validateResearchProgress(d.researchProgress);
 return d;
}
export function money(v,{unit=true,plus=false}={}){
 if(v===null||v===undefined)return '—';
 if(!integral(v))throw Error('Invalid USDC units');
 const n=BigInt(v),abs=n<0n?-n:n,whole=String(abs/1000000n).replace(/\B(?=(\d{3})+(?!\d))/g,','),frac=String(abs%1000000n).padStart(6,'0').replace(/0+$/,'');
 return (n<0n?'−':plus&&n>0n?'+':'')+whole+(frac?'.'+frac:'.00')+(unit?' USDC':'');
}
export function parseReserve(v){
 if(typeof v!=='string'||!DECIMAL.test(v))return null;
 const [whole,fraction='']=v.split('.');
 return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0')||'0');
}
export function buildRows(d){
 validateOperationsReview(d);
 const baseline=d.samples.map((s,i)=>({...s,id:'baseline-'+i,lane:'baseline',laneLabel:'Baseline archive',details:[]}));
 const six=d.sixFamily,expanded=d.expandedAsset;
 if(six){
  const paths=six.additionalPaths;
  baseline.push({id:'six',lane:'six',laneLabel:'Additional six-family paths',label:six.assetPair.join(' / '),amountUsdc:six.amountUsdc,quotedCycles:six.counts.additional,bestGrossUsdcUnits:maxValue(paths,'grossUsdcUnits'),bestNetUsdcUnits:maxValue(paths,'netUsdcUnits'),status:'observed_partial',source:six.source,sourceSHA256:six.sourceSHA256,counts:six.counts,details:paths,notice:six.notice,requestCount:six.requestCount,elapsedMs:six.elapsedMs});
 }
 if(expanded){
  const paths=expanded.paths;
  baseline.push({id:'expanded',lane:'expanded',laneLabel:'Expanded asset archive',label:expanded.assetPair.join(' / '),amountUsdc:expanded.amountUsdc,quotedCycles:expanded.counts.quotedCycles,bestGrossUsdcUnits:maxValue(paths,'grossUsdcUnits'),bestNetUsdcUnits:maxValue(paths,'netUsdcUnits'),status:'observed_partial',source:expanded.source,sourceSHA256:expanded.sourceSHA256,counts:expanded.counts,details:paths,notice:expanded.notice,requestCount:expanded.requestCount,elapsedMs:expanded.elapsedMs});
 }
 return baseline;
}
export function filterRows(rows,{search='',size='',lane='',sort='net'}={}){
 const query=String(search).trim().toLowerCase();
 const filtered=rows.filter(r=>(!size||r.amountUsdc===size)&&(!lane||r.lane===lane)&&(!query||[r.label,r.source,r.laneLabel,...(r.bestPath?.tokenOrder??[]),...(r.bestPath?.venueOrder??[]),...r.details.flatMap(p=>[...p.bestPath.tokenOrder,...p.bestPath.venueOrder,...p.bestPath.poolIds])].join(' ').toLowerCase().includes(query)));
 const k=sort==='gross'?'bestGrossUsdcUnits':'bestNetUsdcUnits';
 if(sort!=='archive')filtered.sort((a,b)=>a[k]===null?b[k]===null?0:1:b[k]===null?-1:BigInt(a[k])>BigInt(b[k])?-1:BigInt(a[k])<BigInt(b[k])?1:0);
 return filtered;
}
function el(tag,text='',className=''){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attrs){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
function labelFor(r){return r.status==='unavailable'?'Unavailable':r.bestGrossUsdcUnits===null?'Unassessed':BigInt(r.bestGrossUsdcUnits)<=0n?'Non-positive':'Quote only';}
function costClass(v){return v===null?'unavailable':BigInt(v)<0n?'negative':BigInt(v)>0n?'positive':'';}
function chartBar(value,max){
 const n=svg('svg',{viewBox:'0 0 1000 18',preserveAspectRatio:'none','aria-hidden':'true'}),v=BigInt(value),abs=v<0n?-v:v,w=max>0n?Number(abs*1000n/max):0;
 for(const x of [0,250,500,750,999])n.append(svg('line',{x1:x,x2:x,y1:0,y2:18,stroke:'#344056','stroke-width':2}));
 n.append(svg('rect',{x:1000-w,y:3,width:w,height:12,rx:2,fill:v>0n?'#66deb6':'#f28c9c'}));return n;
}
function applyDate(t){return new Date(t).toLocaleString('en-GB',{timeZone:'UTC',dateStyle:'medium',timeStyle:'medium'})+' UTC';}
function createDetail(container,row,d){
 container.replaceChildren();container.hidden=false;
 const head=el('div','', 'section-head'),title=el('div');title.append(el('h3',row.label+' · '+row.amountUsdc+' USDC'),el('p',row.laneLabel+' · block '+d.blockNumber));head.append(title);
 const close=el('button','Close','button quiet');close.type='button';close.addEventListener('click',()=>{container.hidden=true;container.dispatchEvent(new Event('archive-detail-close'));});head.append(close);container.append(head);
 const dl=el('dl');
 const pair=(k,v)=>{const x=el('div');x.append(el('dt',k),el('dd',v));dl.append(x);};
 pair('Observed quote count',String(row.quotedCycles));pair('Best gross',money(row.bestGrossUsdcUnits));pair('Best estimated net',money(row.bestNetUsdcUnits));pair('Archive source',row.source);
 if(row.sourceSHA256)pair('SHA-256',row.sourceSHA256);
 if(row.bestPath&&validPath(row.bestPath)){pair('Best quoted token order',row.bestPath.tokenOrder.join(' → '));pair('Venue order',row.bestPath.venueOrder.join(' → '));}
 if(row.counts){
  for(const [k,v] of [['Possible cycles',row.counts.possibleCycles],['Pruned cycles',row.counts.prunedCycles],['Blocked cycles',row.counts.blockedCycles],['Failed closures',row.counts.failedClosures],['Repeated paths',row.counts.repeated]])if(number(v))pair(k,String(v));
 }else for(const [k,v] of [['Possible cycles',row.possibleCycles],['Attempted closures',row.attemptedClosures],['Pruned cycles',row.prunedCycles],['Blocked cycles',row.blockedCycles],['Failed closures',row.failedClosures]])if(number(v))pair(k,String(v));
 if(number(row.requestCount))pair('Recorded read receipts',String(row.requestCount));
 if(number(row.elapsedMs))pair('Observed read duration',(row.elapsedMs/1000).toFixed(3)+' s');
 if(row.originalAssessmentMismatchCount)pair('Reclassified assessments',String(row.originalAssessmentMismatchCount));
 container.append(dl);
 if(row.bestPath&&validPath(row.bestPath)){const pools=el('details'),s=el('summary','Best quoted path pool addresses');pools.append(s,...row.bestPath.poolIds.map((p,i)=>el('p','Leg '+(i+1)+': '+p)));container.append(pools);}
 if(row.details.length){const group=el('details'),s=el('summary','Inspect '+row.details.length+' exact ordered path quotes');group.append(s);
  for(const p of row.details){const detail=el('details');detail.append(el('summary',p.bestPath.tokenOrder.join(' → ')+' · gross '+money(p.grossUsdcUnits)),el('p',p.bestPath.venueOrder.join(' → ')+' · estimated net '+money(p.netUsdcUnits)+' · zero-fee sensitivity '+money(p.zeroFeeWithGasUsdcUnits)));for(const id of p.bestPath.poolIds)detail.append(el('code',id),el('br'));group.append(detail);}container.append(group);
 }
 container.append(el('p',row.notice??'Historical same-block quote evidence only. No trade, P&L, actual execution cost, or validated outcome.'));
}
export function renderResearchProgress(progress,root=document){
 const $=id=>root.getElementById(id),put=(id,v)=>{$(id).textContent=v;},section=$('research-progress');
 const make=(tag,text='')=>{const node=root.createElement(tag);node.textContent=text;return node;};
 const clearEventQuote=()=>{$('event-quote').hidden=true;for(const id of ['event-quote-superseded','event-quote-note','event-quote-same-head','event-quote-duration','event-quote-gross','event-quote-net','event-quote-costs','event-quote-window'])put(id,'');$('event-quote-net').className='';$('event-quote-gross').className='';};
 const v3Ids=['v3-compute','v3-parity','v3-pools','v3-recorded','v3-holdout','v3-holdout-paths','v3-holdout-legs','v3-holdout-mismatch','v3-holdout-gross','v3-state-reads','v3-state-getters','v3-state-duration','v3-local-attempts','v3-local-requests','v3-local-rows','v3-local-duration','v3-local-positive'];
 const clearV3=()=>{$('v3-research').hidden=true;for(const id of v3Ids)put(id,'');};
 const wethIds=['weth-date','weth-logs','weth-blocks','weth-venues','weth-state','weth-preflight','weth-header-count','weth-addresses','weth-aligned','weth-counterfactual','weth-actual-avoided','weth-paths','weth-legs','weth-positive','weth-requests'];
 const clearWeth=()=>{$('weth-event-research').hidden=true;for(const id of wethIds)put(id,'');};
 const dualIds=['dual-date','dual-stream','dual-reconcile','dual-offset','dual-teardown','dual-state','dual-pacing','dual-cpu','dual-routes','dual-calls','dual-gross','dual-fee','dual-net','dual-local-paths','dual-local-legs','dual-local-uncompared','dual-aave'];
 const clearDual=()=>{$('dual-stream-research').hidden=true;for(const id of dualIds)put(id,'');};
 const fourPoolIds=['fourpool-v2-date','fourpool-v2-parity','fourpool-v2-legs','fourpool-v2-state','fourpool-v2-computations','fourpool-v2-limits'];
 const clearFourPool=()=>{$('fourpool-v2-research').hidden=true;for(const id of fourPoolIds)put(id,'');};
 const twelveIds=['twelvepool-date','twelvepool-coverage','twelvepool-scope','twelvepool-small','twelvepool-large','twelvepool-two-hop','twelvepool-three-hop','twelvepool-unavailable','twelvepool-reads','twelvepool-pacing','twelvepool-positive','twelvepool-costs'];
 const clearTwelve=()=>{$('twelvepool-research').hidden=true;for(const id of twelveIds)put(id,'');};
 const twelveLocalIds=['twelvepool-local-date','twelvepool-local-parity','twelvepool-local-state','twelvepool-local-routes','twelvepool-local-legs','twelvepool-local-clipped','twelvepool-local-computations','twelvepool-local-coverage'];
 const clearTwelveLocal=()=>{$('twelvepool-local-research').hidden=true;for(const id of twelveLocalIds)put(id,'');};
 const crossFamilyIds=['crossfamily-date','crossfamily-coverage','crossfamily-scope','crossfamily-best','crossfamily-nonv3-best','crossfamily-positive','crossfamily-reads','crossfamily-aero-fee','crossfamily-aero-parity','crossfamily-limits'];
 const clearCrossFamily=()=>{$('crossfamily-research').hidden=true;for(const id of crossFamilyIds)put(id,'');};
 const efficiencyIds=['efficiency-date','efficiency-median','efficiency-p95','efficiency-equal','efficiency-coverage','efficiency-bounds','efficiency-direct','efficiency-legs','efficiency-limits'];
 const eurcIds=['eurc-date','eurc-coverage','eurc-positive','eurc-ten','eurc-thousand','eurc-reads','eurc-views','eurc-reverts','eurc-pacing','eurc-costs'];
 const pipelineIds=['screened-pipeline-date','screened-pipeline-median','screened-pipeline-timing','screened-pipeline-calls','screened-pipeline-coverage'];
 const temporalSpotIds=['temporal-spot-date','temporal-spot-summary','temporal-spot-getters','temporal-spot-origin','temporal-spot-direct','temporal-spot-earlier','temporal-spot-middle','temporal-spot-later'];
 const temporalCostIds=['temporal-cost-date','temporal-cost-gross','temporal-cost-estimate','temporal-cost-assumptions'];
 const temporalDirectIds=['temporal-direct-date','temporal-direct-summary','temporal-direct-exclusions','temporal-direct-origin','temporal-direct-positive','temporal-direct-earlier','temporal-direct-earlier-gross','temporal-direct-later','temporal-direct-later-gross','temporal-direct-net-ten','temporal-direct-net-thousand','temporal-direct-costs'];
 const aeroRegistryIds=['aero-registry-date','aero-registry-summary','aero-registry-types','aero-registry-eurc','aero-registry-bridged','aero-registry-crossstable','aero-registry-weth','aero-registry-cbbtc','aero-registry-reads','aero-registry-runtime'];
 const ledgerIds=['evidence-ledger-date','evidence-ledger-summary','evidence-ledger-overlap','evidence-ledger-numeric','evidence-ledger-unavailable','evidence-ledger-conditional','evidence-ledger-reused','evidence-ledger-compatible'];
 const aeroBasicIds=['aero-stageb-date','aero-stageb-summary','aero-stageb-reads','aero-stageb-eurc','aero-stageb-stableweth','aero-stageb-weth','aero-stageb-cbbtc','aero-stageb-fees'];
 const shockIds=['shock-stream-date','shock-stream-summary','shock-stream-control','shock-stream-first','shock-stream-second'];
 const shockExactIds=['shock-exact-date','shock-exact-summary','shock-exact-reads','shock-exact-first','shock-exact-second'];
 const shockQuoteIds=['shock-quote-date','shock-quote-summary','shock-quote-changes','shock-quote-reads','shock-quote-first-ten','shock-quote-first-thousand','shock-quote-second-ten','shock-quote-second-thousand','shock-quote-improvements','shock-quote-costs'];
 const aeroCbBtcIds=['aero-cbbtc-date','aero-cbbtc-summary','aero-cbbtc-reads','aero-cbbtc-contexts','aero-cbbtc-parity','aero-cbbtc-ten','aero-cbbtc-thousand','aero-cbbtc-costs'];
 const shockReceiptIds=['shock-receipt-date','shock-receipt-summary','shock-receipt-reads','shock-receipt-logs','shock-receipt-transfer','shock-receipt-supplement','shock-receipt-first','shock-receipt-second','shock-receipt-position'];
 const budgetIds=['paper-budget-date','paper-budget-payload','paper-budget-estimate','paper-budget-rate','paper-budget-continuous','paper-budget-free','paper-budget-actual','paper-budget-sampled','paper-budget-range','paper-budget-shock-backfill'];
 const receiptRootIds=['receipt-root-date','receipt-root-summary','receipt-root-reads','receipt-root-scoped','receipt-root-first','receipt-root-second'];
 const rangeArchiveIds=['range-archive-date','range-archive-summary','range-archive-reads','range-archive-matches','range-archive-costs'];
 const curveB2Ids=['curve-b2-date','curve-b2-summary','curve-b2-reads','curve-b2-0','curve-b2-1','curve-b2-2','curve-b2-3','curve-b2-accounting','curve-b2-caps'];
 const shockEndpointIds=['shock-endpoint-date','shock-endpoint-summary','shock-endpoint-reads','shock-endpoint-comparisons','shock-endpoint-source'];
 const flowScreenIds=['flow-screen-date','flow-screen-summary','flow-screen-selection','flow-screen-reads','flow-screen-coverage','flow-screen-largest','flow-screen-limits'];
 const laterFlowIds=['flow-direct-date','flow-direct-summary','flow-direct-reads','flow-direct-values','flow-direct-limits','curve-cont-date','curve-cont-summary','curve-cont-reads','curve-legacy-date','curve-legacy-summary','curve-legacy-reads'];
 const compareResourceIds=['curve-legacy-compare-date','curve-legacy-compare-summary','curve-legacy-compare-reads','curve-legacy-compare-ten','curve-legacy-compare-thousand','curve-legacy-compare-limits','first-view-resource-date','first-view-resource-summary','first-view-resource-reads','first-view-resource-ceiling','first-view-resource-limits'];
 const checkpointIds=['verified-checkpoint-total','verified-checkpoint-breakdown','verified-checkpoint-scope','verified-checkpoint-source'];
 const archiveBudgetIds=['archive-method-budget-date','archive-method-budget-summary','archive-method-budget-reads','archive-method-budget-limits'];
 const wethDepthIds=['weth-depth-date','weth-depth-summary','weth-depth-reads','weth-depth-ceilings','weth-depth-reserves','weth-depth-limits'];
 const wethFeeIds=['weth-depth-fee-date','weth-depth-fee-summary','weth-depth-fee-reads','weth-depth-fee-limits'];
 const newStageIds=['aero-stagec-date','aero-stagec-summary','aero-stagec-reads','later-checkpoint-total','later-checkpoint-breakdown','later-checkpoint-scope','later-checkpoint-source'];
 const prospectiveWethIds=['prospective-weth-date','prospective-weth-summary','prospective-weth-range','prospective-weth-event','prospective-weth-spot','prospective-weth-limits'];
 const aeroClConfigIds=['aero-stagec-config-date','aero-stagec-config-summary','aero-stagec-config-reads','aero-stagec-config-limits'];
 const boundaryIds=['prospective-tick-envelope-date','prospective-tick-envelope-summary','prospective-tick-envelope-validation','prospective-tick-envelope-bounds','prospective-tick-envelope-limits'];
 const stableActivityIds=['stable-activity-date','stable-activity-summary','stable-activity-reads','stable-activity-selection','stable-activity-limits','verified-1039-total','verified-1039-breakdown','verified-1039-scope','verified-1039-source'];
 const v4IdentityIds=['v4-identity-date','v4-identity-summary','v4-identity-reads','v4-identity-runtime','v4-identity-block','v4-identity-limits'];
 const v4FiniteIds=['v4-finite-date','v4-finite-summary','v4-finite-reads','v4-finite-results','v4-finite-block','v4-finite-limits'];
 const v4EventIds=['v4-event-date','v4-event-summary','v4-event-reads','v4-event-results','v4-event-limits'];
 const aeroTokenRegistryIds=['aero-token-registry-date','aero-token-registry-summary','aero-token-registry-reads','aero-token-registry-tokens','aero-token-registry-hash','aero-token-registry-limits'];
 const clearRecent=()=>{$('aero-token-registry-research').hidden=true;$('aero-token-registry-details').open=false;$('aero-token-registry-rows').replaceChildren();$('v4-event-research').hidden=true;$('v4-event-details').open=false;$('v4-event-rows').replaceChildren();$('v4-finite-research').hidden=true;$('v4-finite-details').open=false;$('v4-finite-rows').replaceChildren();$('v4-identity-research').hidden=true;$('v4-identity-details').open=false;$('v4-identity-rows').replaceChildren();$('stable-activity-research').hidden=true;$('stable-activity-details').open=false;$('stable-activity-pools').replaceChildren();$('verified-1039-research').hidden=true;$('prospective-tick-envelope-research').hidden=true;$('aero-stagec-config-research').hidden=true;$('aero-stagec-config-pools').replaceChildren();$('prospective-weth-research').hidden=true;$('prospective-weth-heads').replaceChildren();$('prospective-weth-details').open=false;$('aero-stagec-research').hidden=true;$('aero-stagec-pools').replaceChildren();$('later-checkpoint-research').hidden=true;$('weth-depth-fee-research').hidden=true;$('weth-depth-fee-heads').replaceChildren();$('weth-depth-research').hidden=true;$('weth-depth-heads').replaceChildren();$('weth-depth-details').open=false;$('archive-method-budget-research').hidden=true;$('verified-checkpoint-research').hidden=true;$('curve-legacy-compare-research').hidden=true;$('first-view-resource-research').hidden=true;$('flow-direct-research').hidden=true;$('curve-cont-research').hidden=true;$('curve-legacy-research').hidden=true;$('curve-legacy-coins').replaceChildren();$('flow-screen-research').hidden=true;$('recent-research').hidden=true;$('curve-b2-research').hidden=true;$('shock-endpoint-research').hidden=true;$('curve-b2-raw').replaceChildren();$('curve-b2-details').open=false;$('shock-endpoint-raw').replaceChildren();$('shock-endpoint-details').open=false;$('range-archive-research').hidden=true;$('receipt-root-research').hidden=true;$('paper-budget-research').hidden=true;$('paper-budget-scenarios').replaceChildren();$('paper-budget-retrospective').open=false;$('shock-receipt-research').hidden=true;$('aero-cbbtc-research').hidden=true;$('efficiency-research').hidden=true;$('eurc-research').hidden=true;$('screened-pipeline-research').hidden=true;$('temporal-spot-research').hidden=true;$('temporal-cost-research').hidden=true;$('temporal-direct-research').hidden=true;$('aero-registry-research').hidden=true;$('evidence-ledger-research').hidden=true;$('aero-stageb-research').hidden=true;$('shock-stream-research').hidden=true;$('shock-exact-research').hidden=true;$('shock-quote-research').hidden=true;for(const id of [...efficiencyIds,...eurcIds,...pipelineIds,...temporalSpotIds,...temporalCostIds,...temporalDirectIds,...aeroRegistryIds,...ledgerIds,...aeroBasicIds,...shockIds,...shockExactIds,...shockQuoteIds,...aeroCbBtcIds,...shockReceiptIds,...budgetIds,...receiptRootIds,...rangeArchiveIds,...curveB2Ids,...shockEndpointIds,...flowScreenIds,...laterFlowIds,...compareResourceIds,...checkpointIds,...archiveBudgetIds,...wethDepthIds,...wethFeeIds,...newStageIds,...prospectiveWethIds,...aeroClConfigIds,...boundaryIds,...stableActivityIds,...v4IdentityIds,...v4FiniteIds,...v4EventIds,...aeroTokenRegistryIds])put(id,'');};
 if(progress===undefined){
  clearEventQuote();clearV3();clearWeth();clearDual();clearFourPool();clearTwelve();clearTwelveLocal();clearCrossFamily();clearRecent();
  section.hidden=true;$('holdout-samples').replaceChildren();
  for(const id of ['progress-as-of','holdout-coverage','holdout-note','holdout-gross','holdout-net-positive','holdout-zero-fee','holdout-best-net','holdout-cost-basis','head-cadence','head-p95','head-received','head-contiguous','head-gaps','head-note','head-window','event-note','event-old-quote','progress-tests','progress-test-detail','progress-notice'])put(id,'');
  $('holdout-best-net').className='';return;
 }
 let p;
 try{p=validateResearchProgress(progress);}catch(err){renderResearchProgress(undefined,root);throw err;}
 const h=p.holdout,w=p.headStream,e=p.eventRead,t=p.testCounts;
 put('progress-as-of','Evidence checkpoint · '+applyDate(p.asOfUtc)+' · not connected to a live bot');
 put('holdout-coverage',h.quotedRows+' / '+h.declaredRows);
 put('holdout-note',h.sampleCount+' predeclared sampled blocks. Separate from the original fixed-block triangle observations above.');
 put('holdout-gross',String(h.positiveGross));put('holdout-net-positive',String(h.positiveAfterAssumedCosts));put('holdout-zero-fee',String(h.positiveZeroFeeCounterfactual));
 put('holdout-best-net',money(h.bestEstimatedNetUsdcUnits));$('holdout-best-net').className=costClass(h.bestEstimatedNetUsdcUnits);
 put('holdout-cost-basis','Observed '+h.loanFeeBps+' bps loan fee · assumed '+money(h.gasAssumptionUsdcUnits)+' gas reserve. No measured execution cost or realized return.');
 const list=$('holdout-samples');list.replaceChildren();
 for(const sample of h.samples){
  const item=make('li');
  item.append(make('strong','Block '+sample.blockNumber+' · '+sample.quotedRows+' / '+sample.declaredRows+' quotes'),make('small',applyDate(sample.blockTimestamp)+' · '+(sample.provider==='public_base_https'?'Public Base HTTPS':'Dedicated Alchemy HTTPS')),make('small','Best estimated net '+money(sample.bestEstimatedNetUsdcUnits)));
  list.append(item);
 }
 put('head-cadence',w.medianInterArrivalMs+' ms');put('head-p95',w.p95InterArrivalMs+' ms');put('head-received',String(w.received));put('head-contiguous',String(w.contiguousTransitions));put('head-gaps',String(w.gaps));
 put('head-note','Dedicated Alchemy WebSocket verified in a bounded read-only test; unsubscribed. Cadence is not quote or execution latency.');
 put('head-window',applyDate(w.startedAt)+' – '+applyDate(w.finishedAt));
 put('event-note',e.reads+' exact reads, '+e.watchedPools+' watched historical pools, '+e.observedLogCount+' returned logs. Empty logs do not establish unchanged prices.');
 put('event-old-quote','Rejected');
 clearEventQuote();
 if(p.eventQuote){
  const q=p.eventQuote;
  put('event-quote-superseded',q.superseded+' / '+q.completed);
  put('event-quote-note',q.attempts+' attempts; all completed quotes returned after a newer observed head. No current trading signal.');
  put('event-quote-same-head',String(q.sameLatestObservedHead));
  put('event-quote-duration',q.durationMs.join(' / ')+' ms');
  put('event-quote-gross',money(q.grossUsdcUnits));$('event-quote-gross').className=costClass(q.grossUsdcUnits);
  put('event-quote-net',money(q.estimatedNetUsdcUnits));$('event-quote-net').className=costClass(q.estimatedNetUsdcUnits);
  put('event-quote-costs','Identical gross and net estimates in this completed sample. Recorded '+q.loanFeeBps+' bps loan fee · assumed '+money(q.assumedGasReserveUsdcUnits)+' gas reserve. No measured execution cost.');
  put('event-quote-window',applyDate(q.startedAt)+' – '+applyDate(q.finishedAt));
  $('event-quote').hidden=false;
 }
 clearV3();
 if(p.localV3){
  const l=p.localV3,h=p.sizeDirectionHoldout,a=p.aggregateState,v=p.liveLocal;
  put('v3-compute',(l.medianUs/1000).toFixed(3)+' ms median · '+(l.p95Us/1000).toFixed(3)+' ms p95');
  put('v3-parity',l.parityMatched+' / '+l.parityLegs+' exact legs');
  put('v3-pools',l.stateReads+' reads · '+l.poolSnapshots+' pool snapshots');
  put('v3-recorded',String(l.recordedPaths));
  put('v3-holdout',h.actualPaths+' paths · '+h.priorControl+' prior control · '+h.newPaths+' new');
  put('v3-holdout-paths',h.localMatchedNew+' matched · '+h.abstainedNew+' abstained');
  put('v3-holdout-legs',h.localExactLegs+' exact · '+h.localAbstainedLegs+' abstained / '+h.actualLegs);
  put('v3-holdout-mismatch',String(h.mismatches));
  put('v3-holdout-gross',String(h.grossPositive));
  put('v3-state-reads',a.serialReads+' serial → '+a.aggregateReads+' aggregate');
  put('v3-state-getters',a.gettersMatched+' / '+a.gettersTotal+' across '+a.historicalBlocks+' blocks');
  put('v3-state-duration',a.perCallMs.join(' / ')+' ms');
  put('v3-local-attempts',v.completed+' / '+v.attempts);
  put('v3-local-requests',v.dataReads+' data reads · '+v.originRequests+' origin requests');
  put('v3-local-rows',v.supersededRows+' / '+v.quotedRows+' superseded · '+v.sameHeadRows+' same head');
  put('v3-local-duration',v.durationMs.join(' / ')+' ms');
  put('v3-local-positive',String(v.positiveCandidates));
  $('v3-research').hidden=false;
 }
 clearWeth();
 if(p.wethEventResearch){
  const x=p.wethEventResearch;
  put('weth-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('weth-logs',x.totalLogs+' returned logs');
  put('weth-blocks',x.nonemptyBlocks+' / '+x.blocks);
  put('weth-venues',x.pancakeLogs+' PancakeSwap · '+x.uniswapLogs+' Uniswap');
  put('weth-state',x.coveredStateMatched+' / '+x.coveredStateTotal+' pools matched numerically');
  put('weth-preflight',x.preflightGapMs+' ms < '+x.preflightRequiredMs+' ms required');
  put('weth-header-count',String(x.headerResponsesRehashed));
  put('weth-addresses',x.addressChecksExcluded+' excluded · '+x.addressChecksPossible+' possible');
  put('weth-aligned',String(x.addressChecksAligned));
  put('weth-counterfactual',String(x.counterfactualLogReadsAvoided));
  put('weth-actual-avoided',String(x.actualLogReadsAvoided));
  put('weth-paths',x.localMatchedPaths+' / '+x.actualQuotePaths);
  put('weth-legs',x.localExactLegs+' / '+x.actualQuoteLegs);
  put('weth-positive',String(x.grossPositive));
  put('weth-requests',String(x.quoteOriginRequests));
  $('weth-event-research').hidden=false;
 }
 clearDual();
 if(p.dualStreamResearch){
  const x=p.dualStreamResearch;
  put('dual-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('dual-stream',x.heads+' heads · '+x.scopeLogs+' scoped logs');
  put('dual-reconcile',x.matchedLogs+' / '+x.scopeLogs+' logs · '+x.matchedBlocks+' / '+x.exactBlocks+' blocks · '+x.exactReads+' reads');
  put('dual-offset',x.localArrivalOffsetMinMs+'–'+x.localArrivalOffsetMaxMs+' ms');
  put('dual-teardown','Both unsubscribed · '+x.teardownLogs+' teardown logs retained separately');
  put('dual-state',x.coveredStateMatched+' / '+x.coveredStateTotal+' pools · '+x.firstNonemptyOrderedLogs+' ordered logs');
  put('dual-pacing',x.preflightMinObservedMs+' ms ≥ '+x.preflightRequiredMs+' ms · '+x.preflightPaceViolations+' violations');
  put('dual-cpu',(x.projectionMedianUs/1000).toFixed(3)+' ms median / '+(x.projectionP95Us/1000).toFixed(3)+' ms p95 · '+x.projectionMatchedRoutes+' estimates × '+x.projectionIterations+' iterations');
  put('dual-routes',x.broaderRows+' ordered routes · '+x.broaderPools+' pools · '+x.broaderFeePips.join('/')+' pip tiers');
  put('dual-calls',x.broaderUniqueQuoteCalls+' unique quotes · '+x.broaderOriginReads+' origin reads');
  put('dual-gross',String(x.grossPositive));
  put('dual-fee',String(x.feePositive));
  put('dual-net',String(x.assumedReservePositive));
  put('dual-local-paths',x.localExactPaths+' / '+x.localComparedPaths);
  put('dual-local-legs',x.localExactLegs+' / '+x.localComparedLegs);
  put('dual-local-uncompared',String(x.notComparedNon100Rows));
  put('dual-aave','Historical Aave reference: '+money(x.loanCapacityUsdcUnits)+' capacity, '+x.loanFeeBps+' bps fee; assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve. Neither current borrowing availability nor measured transaction cost is established.');
  $('dual-stream-research').hidden=false;
 }
 clearFourPool();
 if(p.fourPoolV2Research){
  const x=p.fourPoolV2Research;
  put('fourpool-v2-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('fourpool-v2-parity',x.localMatchedRoutes+' / '+x.actualRoutes+' routes · '+x.localExactUniqueLegs+' / '+x.uniqueDirectLegs+' unique exact legs');
  put('fourpool-v2-legs',x.fee100Legs+' legs at 100 pips · '+x.fee500Legs+' at 500 pips · '+x.mismatchLegs+' mismatches · '+x.abstainedLegs+' abstentions');
  put('fourpool-v2-state','Independent fee500 state: '+x.stateOriginReads+' origin reads ('+x.preflightOriginReads+' preflight, '+x.stateGetterOriginReads+' state). Strict pacing passed: '+x.preflightMinObservedMs+' / '+x.stateMinObservedMs+' ms observed ≥ '+x.requiredPaceMs+' ms required.');
  put('fourpool-v2-computations',x.uniqueLocalQuotes+' unique local quote computations · '+x.cacheHits+' cache hits');
  put('fourpool-v2-limits',x.grossPositive+' gross-positive routes; no execution or cost measurement.');
  $('fourpool-v2-research').hidden=false;
 }
 clearTwelve();
 if(p.twelvePoolResearch){
  const x=p.twelvePoolResearch;
  put('twelvepool-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('twelvepool-coverage',x.quotedRows+' / '+x.plannedRows+' quoted · '+x.unavailableRows+' unavailable');
  put('twelvepool-scope',x.pools+' pools · '+x.tokens+' tokens · '+x.feePips.join('/')+' pip tiers · one fixed historical block. Completed bounded search: '+x.unsearchedRows+' unsearched.');
  put('twelvepool-small',x.tenQuoted+' / '+x.tenPlanned+' · best gross '+money(x.bestTenGrossUsdcUnits));
  put('twelvepool-large',x.thousandQuoted+' / '+x.thousandPlanned+' · best gross '+money(x.bestThousandGrossUsdcUnits));
  put('twelvepool-two-hop',x.thousandTwoHopQuoted+' / '+x.thousandTwoHopPlanned+' at $1,000');
  put('twelvepool-three-hop',x.thousandThreeHopQuoted+' / '+x.thousandThreeHopPlanned+' at $1,000');
  put('twelvepool-unavailable',x.clippedUniqueQuoteKeys+' keys · '+x.unavailableRows+' affected $1,000 triangles');
  put('twelvepool-reads',x.originReads+' origin · '+x.newQuoteReads+' new quotes · '+x.priorQuoteSeeds+' prior same-hash seeds · '+x.cacheHits+' hits');
  put('twelvepool-pacing','Passed · '+x.minObservedPaceMs+' ms ≥ '+p.fourPoolV2Research.requiredPaceMs+' ms required');
  put('twelvepool-positive',x.grossPositive+' / '+x.feePositive+' / '+x.assumedReservePositive);
  put('twelvepool-costs','Historical Aave reference '+x.loanFeeBps+' bps fee · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve. Full local arithmetic parity is not verified for this sample.');
  $('twelvepool-research').hidden=false;
 }
 clearTwelveLocal();
 if(p.twelvePoolLocalResearch){
  const x=p.twelvePoolLocalResearch;
  put('twelvepool-local-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('twelvepool-local-parity',x.exactRows+' / '+x.retainedRows+' retained routes exact · '+x.mismatchRows+' mismatches');
  put('twelvepool-local-state',x.newStateEntries+' new pool-state entries · '+x.totalReviewedStateEntries+' total reviewed. '+x.stateOriginReads+' origin reads ('+x.preflightOriginReads+' preflight, '+x.stateGetterOriginReads+' state). Strict pacing passed: '+x.preflightMinObservedMs+' / '+x.stateMinObservedMs+' ms ≥ '+x.requiredPaceMs+' ms required.');
  put('twelvepool-local-routes',x.localQuotedRows+' exact · '+x.localWithheldRows+' local-only withheld · '+x.directUnavailableRows+' direct unavailable');
  put('twelvepool-local-legs',x.exactLegs+' / '+x.actualUniqueQuotedLegs+' exact · '+x.unknownBitmapWordLegs+' withheld (unknown bitmap word) · '+x.mismatchLegs+' mismatches');
  put('twelvepool-local-clipped',x.directUnavailableBothWithheld+' / '+x.directUnavailableKeys+' withheld by both · '+x.localQuotesWithoutDirect+' local quotes without direct comparison');
  put('twelvepool-local-computations',x.uniqueLocalQuotes+' unique · '+x.cacheHits+' cache hits');
  put('twelvepool-local-coverage',x.localWithheldTotalRows+' total withheld routes · '+x.localUnsearchedRows+' unsearched. The earlier quote-only checkpoint is unchanged.');
  $('twelvepool-local-research').hidden=false;
 }
 clearCrossFamily();
 if(p.crossFamilyResearch){
  const x=p.crossFamilyResearch;
  put('crossfamily-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('crossfamily-coverage',x.quotedRoutes+' / '+x.plannedRoutes+' ordered $10 routes · '+x.nonV3Routes+' involving non-V3');
  put('crossfamily-scope',x.pools+' observed pool identities: Uniswap V3, PancakeSwap V3, legacy Aerodrome, Uniswap V2 and new Aero. One fixed historical block.');
  put('crossfamily-best',money(x.bestGrossUsdcUnits));
  put('crossfamily-nonv3-best',money(x.bestNonV3GrossUsdcUnits));
  put('crossfamily-positive',x.grossPositive+' / '+x.feePositive+' / '+x.assumedReservePositive);
  put('crossfamily-reads',x.originReads+' origin reads · '+x.independentDirectViews+' unique direct views');
  put('crossfamily-aero-fee',x.newAeroFeeObservations+' distinct input/context reads · '+x.newAeroFeeBps+' bps');
  put('crossfamily-aero-parity',x.newAeroExactDirectLegs+' unique exact views · '+x.newAeroUsageRefs+' route leg references');
  put('crossfamily-limits','Historical Aave fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve. Local new Aero formula only; source-bytecode equivalence and mixed-venue local parity are not established. Actual borrowing availability and execution costs remain unknown.');
  $('crossfamily-research').hidden=false;
 }
 clearRecent();
 if(p.searchEfficiencyResearch){
  const x=p.searchEfficiencyResearch,ms=v=>(v/1000).toFixed(3)+' ms';
  put('efficiency-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('efficiency-median',ms(x.v3MedianUs)+' → '+ms(x.v4MedianUs)+' median');
  put('efficiency-p95','95th percentile: '+ms(x.v3P95Us)+' → '+ms(x.v4P95Us));
  put('efficiency-equal',x.equalEntireGraphs+' matched runs · '+x.timedPairs+' timed pairs');
  put('efficiency-coverage',x.plannedRows+' retained · '+x.exactRows+' exact · '+x.withheldRows+' withheld');
  put('efficiency-bounds',x.boundNonpositiveRows+' nonpositive · '+x.boundInconclusiveRows+' inconclusive');
  put('efficiency-direct',x.directQuotedRows+' direct quoted routes · '+x.directBoundViolations+' violations');
  put('efficiency-legs',x.distinctQuotedLegs+' actual quoted legs · '+x.legBoundViolations+' violations');
  put('efficiency-limits',x.spotWithheldRows+' spot-screen withheld rows (separate metric from '+x.withheldRows+' local quote abstentions). This benchmark reuses historical observations, so adds no new quote count.');
  $('efficiency-research').hidden=false;
 }
 if(p.eurcResearch){
  const x=p.eurcResearch;
  put('eurc-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('eurc-coverage',x.quotedRows+' / '+x.plannedRows+' quoted · '+x.unavailableRows+' unavailable');
  put('eurc-positive',x.registeredPools+' registered pools · '+x.grossPositive+' gross-positive, '+x.feePositive+' after estimated fee, '+x.assumedReservePositive+' after assumed reserve. All quoted gross results negative.');
  put('eurc-ten',money(x.bestTenGrossUsdcUnits));
  put('eurc-thousand',money(x.bestThousandGrossUsdcUnits));
  put('eurc-reads',x.originReads+' / '+x.readCap);
  put('eurc-views',x.attemptedViews+' / '+x.viewCap);
  put('eurc-reverts',String(x.contractReverts));
  put('eurc-pacing','Passed · '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms required');
  put('eurc-costs','Historical Aave fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve. No borrowing availability or actual execution costs are established.');
  $('eurc-research').hidden=false;
 }
 if(p.screenedPipelineResearch){
  const x=p.screenedPipelineResearch,ms=v=>(v/1000).toFixed(3)+' ms';
  put('screened-pipeline-date','Separate evidence checkpoint · '+applyDate(x.asOfUtc));
  put('screened-pipeline-median',ms(x.fullMedianUs)+' → '+ms(x.screenMedianUs)+' median CPU');
  put('screened-pipeline-timing','95th percentile '+ms(x.fullP95Us)+' → '+ms(x.screenP95Us)+' · '+x.timedPairs+' pairs · '+x.matchedOutputs+' independently validated outputs');
  put('screened-pipeline-calls',x.fullUniqueQuoteCalls+' → '+x.screenUniqueQuoteCalls+' unique local exact-amount calls');
  put('screened-pipeline-coverage',x.plannedRows+' retained · '+x.screenedRows+' conditionally screened · '+x.inconclusiveRows+' inconclusive, '+x.localWithheldRows+' locally withheld · '+x.localQuotedRows+' local quotes returned');
  $('screened-pipeline-research').hidden=false;
 }
 if(p.temporalSpotResearch){
  const x=p.temporalSpotResearch;
  put('temporal-spot-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('temporal-spot-summary',x.conditionalRows+' conditional rows · '+x.nonpositiveCeilings+' nonpositive gross ceilings · '+x.inconclusiveCeilings+' inconclusive');
  put('temporal-spot-getters',x.historicalHeads+' historical heads · '+x.poolHeadObservations+' pool/head observations · '+x.validatedGetters+' validated getter results');
  put('temporal-spot-origin',x.originReads+' actual origin reads in '+(x.elapsedMs/1000).toFixed(3)+' s · minimum pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms required');
  put('temporal-spot-direct',x.middleIndependentMatches+' / '+x.middleIndependentMatches+' independently compared raw getter results matched at middle head ONLY · '+x.aggregateOnlyHeads+' aggregate-only outer heads · '+x.newDirectQuoteCallsInSpotCohort+' new direct quote calls in spot cohort');
  for(const [i,id] of ['temporal-spot-earlier','temporal-spot-middle','temporal-spot-later'].entries()){
   const h=x.heads[i];put(id,'Block '+h.blockNumber+' · '+h.nonpositiveCeilings+' nonpositive / '+h.inconclusiveCeilings+' inconclusive');
  }
  $('temporal-spot-research').hidden=false;
 }
 if(p.costCeilingResearch){
  const x=p.costCeilingResearch;
  put('temporal-cost-date','Derived checkpoint · '+applyDate(x.asOfUtc));
  put('temporal-cost-gross',x.feeOnlyNonpositiveRows+' nonpositive / '+x.feeOnlyInconclusiveRows+' inconclusive · gross and historical-fee-only');
  put('temporal-cost-estimate',x.feeAndAssumedBudgetNonpositiveRows+' nonpositive / '+x.feeAndAssumedBudgetInconclusiveRows+' inconclusive only under fee + assumed budget');
  put('temporal-cost-assumptions',x.plannedRows+' retained rows, including '+x.directUnavailableRows+' unavailable direct rows. Historical fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas budget; not measured execution cost.');
  $('temporal-cost-research').hidden=false;
 }
 if(p.temporalDirectResearch){
  const x=p.temporalDirectResearch,a=x.heads[0],b=x.heads[1];
  put('temporal-direct-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('temporal-direct-summary',x.quotedRows+' / '+x.plannedFollowupRows+' actual quotes · '+x.unavailableRows+' unavailable');
  put('temporal-direct-exclusions',x.conditionalExcludedRows+' conditionally excluded, not quoted · '+x.existingMiddleRows+' prior middle-head rows unchanged');
  put('temporal-direct-origin',x.originReads+' origin reads · '+x.quoteViews+' unique direct views · '+x.cacheHits+' cache hits · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms');
  put('temporal-direct-positive',x.grossPositive+' gross-positive · '+x.feePositive+' after historical fee · '+x.assumedReservePositive+' after assumed reserve · '+x.boundViolations+' bound violations among tested outcomes');
  const showHead=(h,name)=>{
   put('temporal-direct-'+name,'Block '+h.blockNumber+' · '+h.quotedRows+' / '+h.plannedRows+' quoted · '+h.unavailableRows+' unavailable');
   put('temporal-direct-'+name+'-gross',money(h.bestTenGrossUsdcUnits)+' / '+money(h.bestThousandGrossUsdcUnits));
  };
  showHead(a,'earlier');showHead(b,'later');
  put('temporal-direct-net-ten',money(a.bestTenAfterReserveUsdcUnits)+' / '+money(b.bestTenAfterReserveUsdcUnits));
  put('temporal-direct-net-thousand',money(a.bestThousandAfterReserveUsdcUnits)+' / '+money(b.bestThousandAfterReserveUsdcUnits));
  put('temporal-direct-costs','Historical Aave fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve. Actual borrowing and execution cost not verified.');
  $('temporal-direct-research').hidden=false;
 }
 if(p.aeroRegistryResearch){
  const x=p.aeroRegistryResearch;
  put('aero-registry-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('aero-registry-summary',x.nonzeroLookups+' / '+x.lookupSlots+' nonzero lookup addresses · '+x.zeroLookups+' zero · '+x.unknownLookups+' unknown');
  put('aero-registry-types',x.basicNonzero+' Basic · '+x.clNonzero+' concentrated liquidity (CL). '+x.enabledSpacings.length+' enabled CL spacings: '+x.enabledSpacings.join(', ')+'.');
  for(const [i,id] of ['aero-registry-eurc','aero-registry-bridged','aero-registry-crossstable','aero-registry-weth','aero-registry-cbbtc'].entries()){
   const r=x.pairs[i];put(id,r.nonzero+' nonzero · '+r.basic+' Basic / '+r.cl+' CL');
  }
  put('aero-registry-reads','Block '+x.blockNumber+' · '+x.originReads+' reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms');
  put('aero-registry-runtime',x.priorRuntimeMatches+' prior runtime fingerprints matched; '+x.unapprovedObservedRuntimes+' newly observed CL runtime remains unapproved. No pool runtime verification or source-bytecode equivalence; no quotes attempted.');
  $('aero-registry-research').hidden=false;
 }
 if(p.directEvidenceLedgerResearch){
  const x=p.directEvidenceLedgerResearch;
  put('evidence-ledger-date','Derived archive checkpoint · '+applyDate(x.asOfUtc));
  put('evidence-ledger-summary',x.distinctStructuralKeys+' distinct structural keys · '+x.sourceOccurrences+' source occurrences');
  put('evidence-ledger-overlap',x.sourceArchives+' archives · '+x.distinctBlockHashes+' block hashes · '+x.repeatedOccurrences+' repeated occurrences · '+x.conflictingKeys+' conflicts');
  put('evidence-ledger-numeric',x.directNumericKeys+' numeric · '+x.grossPositiveKeys+' gross-positive');
  put('evidence-ledger-unavailable',String(x.directUnavailableOnlyKeys));
  put('evidence-ledger-conditional',String(x.conditionalOnlyKeys));
  put('evidence-ledger-reused',String(x.carriedMiddleOccurrences));
  put('evidence-ledger-compatible',x.directPlusConditionalKeys+' observed compatible keys; source contexts not proven equivalent');
  $('evidence-ledger-research').hidden=false;
 }
 if(p.aeroBasicIdentityResearch){
  const x=p.aeroBasicIdentityResearch;
  put('aero-stageb-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('aero-stageb-summary',x.identityOnlyPools+' identity-only pools · '+x.balanceReserveMatches+' / '+x.identityOnlyPools+' reserve/balance matches');
  put('aero-stageb-reads','Block '+x.blockNumber+' · '+x.originReads+' / '+x.readCap+' reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms');
  for(const [i,id] of ['aero-stageb-eurc','aero-stageb-stableweth','aero-stageb-weth','aero-stageb-cbbtc'].entries()){
   const r=x.pools[i],v0=exactTokenAmount(r.reserve0Units,r.decimals0,r.token0),v1=exactTokenAmount(r.reserve1Units,r.decimals1,r.token1);
   put(id,r.token0==='USDC'?v0+' + '+v1:v1+' + '+v0);
  }
  put('aero-stageb-fees','Factory defaults: stable '+x.stableDefaultFeeBps+' bps, volatile '+x.volatileDefaultFeeBps+' bps. Not effective fees. '+x.rawZeroOverridesObserved+' raw override values were zero; zero override is not a zero swap fee. No quotes attempted.');
  $('aero-stageb-research').hidden=false;
 }
 if(p.shockStreamResearch){
  const x=p.shockStreamResearch;
  put('shock-stream-date','Observed capture · '+applyDate(x.startedAt)+' – '+applyDate(x.asOfUtc));
  put('shock-stream-summary',x.heads+' heads · '+x.scopeLogs+' scoped logs · '+(x.captureDurationMs/1000).toFixed(3)+' s');
  put('shock-stream-control',x.controls+' controls · both subscriptions acknowledged and unsubscribed · '+x.integrityIssues+' recorded integrity issues; provider completeness not proven. '+x.provisionalTriggers+' provisional triggers at '+money(x.thresholdNativeUsdcUnits)+' absolute signed movement threshold.');
  for(const [i,id] of ['shock-stream-first','shock-stream-second'].entries()){
   const r=x.triggers[i];put(id,'Block '+r.blockNumber+' · '+r.pair+' · '+r.venue+' '+r.feePips+' pip · log '+r.logIndex+' · '+money(r.signedNativeUsdcDeltaUnits,{plus:true})+' signed movement');
  }
  $('shock-stream-research').hidden=false;
 }
 if(p.shockExactResearch){
  const x=p.shockExactResearch;
  put('shock-exact-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('shock-exact-summary',x.reconciledTriggers+' / '+x.originalTriggers+' reconciled · '+x.missingTriggers+' missing · '+x.scopedLogs+' scoped logs');
  put('shock-exact-reads',x.originReads+' / '+x.readCap+' origin reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms · '+x.prePostHeaderPairs+' pre/post header pairs');
  for(const [i,id] of ['shock-exact-first','shock-exact-second'].entries()){
   const a=x.anchors[i];put(id,'Block '+a.blockNumber+' · '+a.pair+' · '+a.venue+' '+a.feePips+' pip · '+a.exactLogCount+' exact scoped logs');
  }
  $('shock-exact-research').hidden=false;
 }
 if(p.shockDirectResearch){
  const x=p.shockDirectResearch;
  put('shock-quote-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('shock-quote-summary',x.quotedRows+' / '+x.plannedRows+' quoted · '+x.pairedRoutes+' paired route / size comparisons · '+x.unavailableRows+' unavailable');
  put('shock-quote-changes',x.improvedPairs+' improved · '+x.worsenedPairs+' worsened · '+x.unchangedPairs+' unchanged. All gross quotes negative; '+x.grossPositive+' gross-positive, '+x.feePositive+' after historical fee, '+x.assumedReservePositive+' after assumed reserve.');
  put('shock-quote-reads',x.historicalHeads+' historical heads · '+x.originReads+' / '+x.readCap+' origin reads · '+x.quotedViews+' unique direct views · '+x.cacheHits+' cache hits · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms');
  for(const [i,name] of ['first','second'].entries()){
   const a=x.heads[2*i],b=x.heads[2*i+1];
   put('shock-quote-'+name+'-ten',money(a.bestTenGrossUsdcUnits)+' → '+money(b.bestTenGrossUsdcUnits));
   put('shock-quote-'+name+'-thousand',money(a.bestThousandGrossUsdcUnits)+' → '+money(b.bestThousandGrossUsdcUnits));
  }
  const a=x.pairedImprovements[0],b=x.pairedImprovements[1];
  put('shock-quote-improvements','Largest matched-path gross improvement: first anchor '+money(a.maxTenGrossChangeUsdcUnits,{plus:true})+' ($10), '+money(a.maxThousandGrossChangeUsdcUnits,{plus:true})+' ($1,000); second '+money(b.maxTenGrossChangeUsdcUnits,{plus:true})+' ($10), '+money(b.maxThousandGrossChangeUsdcUnits,{plus:true})+' ($1,000). Still negative.');
  put('shock-quote-costs','Historical Aave fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve. Actual borrowing availability and execution cost not verified.');
  $('shock-quote-research').hidden=false;
 }
 if(p.aeroCbBtcResearch){
  const x=p.aeroCbBtcResearch;
  put('aero-cbbtc-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('aero-cbbtc-summary',x.conditionalQuotedRows+' / '+x.plannedRows+' conditional view chains · '+x.unavailableRows+' unavailable');
  put('aero-cbbtc-reads','Block '+x.blockNumber+' · '+x.originReads+' / '+x.readCap+' origin reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms ≥ '+x.requiredPaceMs+' ms · '+x.fixedPreQuoteReads+' prequote + '+x.postHeaderReads+' post-header reads');
  put('aero-cbbtc-contexts',x.v3UniqueViews+' unique V3 views · '+x.aeroUniqueContexts+' unique Aero input contexts · '+x.aeroFeeCalls+' fee + '+x.aeroOutputCalls+' output calls · '+x.cacheHits+' cache hits');
  put('aero-cbbtc-parity',x.matchingAeroContexts+' / '+x.aeroUniqueContexts+' contexts matched all three output views against fee-first local arithmetic. Sender-argument base/total/metaquoter fee '+x.baseFeeBps+'/'+x.totalFeeBps+'/'+x.metaquoterFeeBps+' bps, MEV fee '+x.mevFeeBps+' bps, '+x.toxicContexts+' toxic contexts; not actual swap fee measurement.');
  put('aero-cbbtc-ten',[x.bestTenGrossUsdcUnits,x.bestTenAfterFeeUsdcUnits,x.bestTenAfterReserveUsdcUnits].map(v=>money(v)).join(' / '));
  put('aero-cbbtc-thousand',[x.bestThousandGrossUsdcUnits,x.bestThousandAfterFeeUsdcUnits,x.bestThousandAfterReserveUsdcUnits].map(v=>money(v)).join(' / '));
  put('aero-cbbtc-costs','All gross and cost estimates negative: '+x.grossPositive+' gross-positive, '+x.feePositive+' after historical fee, '+x.assumedReservePositive+' after assumed reserve. Aave reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' gas reserve, not measured.');
  $('aero-cbbtc-research').hidden=false;
 }
 if(p.shockReceiptResearch){
  const x=p.shockReceiptResearch;
  put('shock-receipt-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('shock-receipt-summary',x.matchedReceipts+' / '+x.plannedReceipts+' selected receipt identities matched');
  put('shock-receipt-reads',x.originReads+' origin reads · '+(x.elapsedMs/1000).toFixed(3)+' s · minimum observed pace '+x.minObservedPaceMs+' ms');
  put('shock-receipt-logs',x.returnedLogs+' returned · '+x.transferEvents+' Transfer / '+x.swapEvents+' Swap');
  put('shock-receipt-transfer',x.matchingTransferClaims+' / '+x.matchedReceipts+' two-token emitted claim matches');
  put('shock-receipt-supplement',x.supplementalMatches+' / '+x.matchedReceipts+' bloom / index consistency matches');
  for(const [i,name] of ['first','second'].entries()){
   const b=x.blocks[i];put('shock-receipt-'+name,'Block '+b.blockNumber+' · '+b.checkedReceipts+' checked of '+b.reportedTransactions+' reported positions · '+b.matchingHeaderLists+' agreeing header lists');
  }
  put('shock-receipt-position',x.matchedReceipts+' selected receipts out of '+x.reportedTransactionPositions+' provider-reported transaction positions; this is not a full-block coverage or completeness estimate.');
  $('shock-receipt-research').hidden=false;
 }
 if(p.paperBudgetResearch){
  const x=p.paperBudgetResearch,r=x.archivedShockRangeComparison,cu=v=>v.toLocaleString('en-US')+' CU',centi=v=>(v/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' CU';
  put('paper-budget-date','Derived archive checkpoint · '+applyDate(x.asOfUtc));
  put('paper-budget-payload',x.totalKnownWssBytes.toLocaleString('en-US')+' observed notification bytes');
  put('paper-budget-estimate',x.distinctWssSessions+' distinct archived WSS sessions · '+centi(x.estimatedTotalCentiCu)+' modeled usage including control calls');
  put('paper-budget-rate',x.shockPayloadCuPerSecond.toFixed(2)+' CU/s modeled');
  put('paper-budget-continuous',cu(x.continuous30DayCu)+' if sampled traffic persisted');
  put('paper-budget-free',cu(x.freeMonthlyCu)+' published allowance, not confirmed remaining');
  put('paper-budget-actual','Unknown · not accessed');
  put('paper-budget-sampled',x.sampledWssMinutesPerDay+' min/day · '+cu(x.sampledWssStudyCu)+' study + '+cu(x.sharedReserveCu)+' reserve = '+cu(x.sampledWssWithReserveCu));
  put('paper-budget-range',x.maxBlocksPerRange+' blocks maximum per free Base getLogs range; nominal '+x.nominalBlockMs+' ms blocks. At 60 s: '+x.retrospectiveScenarios[1].plannedRangesPerInterval+' capped ranges, not one request. Estimated continuous and 15-minute/day sampled costs include modeled verification.');
  const list=$('paper-budget-scenarios');
  for(const v of x.retrospectiveScenarios){
   const row=make('div');row.append(make('dt',v.intervalSeconds+' s · '+v.nominalBlocksPerInterval+' nominal blocks / '+v.plannedRangesPerInterval+' capped ranges'),make('dd',cu(v.continuousStudyCu)+' continuous / '+cu(v.continuousWithReserveCu)+' with reserve; '+cu(v.sampledStudyCu)+' sampled / '+cu(v.sampledWithReserveCu)+' with reserve'));list.append(row);
  }
  put('paper-budget-shock-backfill','Archival comparison for '+r.observedHeads+' observed contiguous heads: '+r.plannedLogCalls+' log calls + '+r.plannedHeaderReads+' header reads + '+r.plannedChainReads+' chain read = '+r.plannedOriginReads+' modeled origin reads, '+cu(r.estimatedCu)+' vs '+centi(r.wssEstimatedCentiCu)+' modeled WSS. '+r.actualRetrospectiveReads+' retrospective reads actually made; coverage unverified in this earlier planning checkpoint. See any later actual range study separately.');
  $('paper-budget-research').hidden=false;
 }
 if(p.additionalArchiveBudgetResearch){
  const x=p.additionalArchiveBudgetResearch,n=v=>v.toLocaleString('en-US');
  put('archive-method-budget-date','Latest source checkpoint · '+applyDate(x.asOfUtc));
  put('archive-method-budget-summary',n(x.completedRuns)+' archived journals · '+n(x.observedOriginRequests)+' observed origin requests · '+n(x.estimatedMethodCu)+' modeled method CU');
  put('archive-method-budget-reads',n(x.observedExactHashViewRecords)+' exact-hash view records · '+n(x.distinctExactMethodParamKeys)+' distinct method/parameter keys · '+n(x.crossRunRepeatedKeys)+' repeated across runs ('+n(x.crossRunRepeatedOccurrences)+' repeat occurrences, '+n(x.nominalRepeatMethodCu)+' nominal method CU) · '+n(x.conflictingKeys)+' conflicting keys · '+n(x.withinRunRepeatOccurrences)+' within-run repeat occurrences.');
  put('archive-method-budget-limits','Fixed archive subset, not additive to other lanes or total account usage; excludes WSS/account-wide traffic. Safe reuse not established: '+x.actualRequestsSaved+' actual requests and '+x.actualCuSaved+' actual CU saved. Actual billed CU and remaining quota unknown. No paid plan authorization, current monitoring or execution.');
  $('archive-method-budget-research').hidden=false;
 }
 if(p.shockReceiptRootResearch){
  const x=p.shockReceiptRootResearch;
  put('receipt-root-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('receipt-root-summary',x.completeBlocks+' exact receipt roots matched · '+x.verifiedReceiptCount+' committed receipt contents');
  put('receipt-root-reads',x.originReads+' / '+x.readCap+' origin reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms');
  put('receipt-root-scoped',x.verifiedLogCount+' receipt logs · '+x.depositCount+' deposit receipts · '+x.verifiedScopedLogCount+' scoped logs · '+x.matchingSampledReceipts+' earlier sampled identities matched. Contents committed against the two observed historical headers.');
  for(const [i,name] of ['first','second'].entries()){
   const b=x.blocks[i];put('receipt-root-'+name,'Block '+b.blockNumber+' · '+b.verifiedReceiptCount+' receipts · '+b.verifiedLogCount+' logs · '+b.depositCount+' deposits · '+b.verifiedScopedLogCount+' scoped');
  }
  $('receipt-root-research').hidden=false;
 }
 if(p.shockRangeParityResearch){
  const x=p.shockRangeParityResearch,cu=v=>v.toLocaleString('en-US')+' CU';
  put('range-archive-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('range-archive-summary',x.matchingLogs+' / '+x.archivedWssLogs+' archived WSS logs matched by actual range queries');
  put('range-archive-reads',x.originReads+' / '+x.readCap+' actual origin reads · '+x.rangeCalls+' ranges at max '+x.maxBlocksPerRange+' blocks · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms');
  put('range-archive-matches',x.comparedBlocks+' / '+x.comparedBlocks+' compared blocks · '+x.scopedPools+' pools · '+x.comparedPoolBlockCells.toLocaleString('en-US')+' pool/block cells · '+x.matchingEmptyBlocks+' both-empty blocks · '+x.wssOnly+' WSS-only, '+x.rangeOnly+' range-only, '+x.conflicts+' conflicts, '+x.withheldBlocks+' withheld. Canonical endpoints matched.');
  put('range-archive-costs',cu(x.methodCuEstimate)+' modeled method cost vs '+(x.wssEstimatedCentiCu/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' CU modeled WSS byte + controls ('+(x.wssEstimatedCentiCu/100/x.methodCuEstimate).toFixed(1)+'× ratio). Actual provider billing and independent completeness, consensus or transaction-boundary state not established.');
  $('range-archive-research').hidden=false;
 }
 if(p.curveNgResearch){
  const x=p.curveNgResearch;
  put('curve-b2-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('curve-b2-summary',x.scheduledPools+' / '+x.registrySlots+' standard pools observed · '+x.excludedPools+' nonstandard EURC slots withheld');
  put('curve-b2-reads','Block '+x.blockNumber+' · '+x.originReads+' fixed reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms');
  for(const r of x.pools){
   const amounts=r.poolBalanceUnits.map((v,j)=>exactTokenAmount(v,6,r.tokenOrder[j]));
   put('curve-b2-'+r.index,amounts.join(' + '));
   const li=make('li');li.append(make('strong','Slot '+r.index+' · '+r.tokenOrder.join(' / ')),make('small','Raw pool '+r.poolBalanceUnits.join(' / ')+' · admin '+r.adminBalanceUnits.join(' / ')+' · holdings '+r.tokenHoldingUnits.join(' / ')+' (6 decimals each) · A_precise '+r.aPrecise),make('small','Nominal output holding cap: USDC→USDbC '+r.nominalOutputCapUsdcToUsdbcUnits+' raw, reverse '+r.nominalOutputCapUsdbcToUsdcUnits+' raw. Neither is an actual consumed-input or quote guarantee.'));$('curve-b2-raw').append(li);
  }
  put('curve-b2-accounting',x.accountingMatches+' / '+x.accountingMatches+' raw holding = balance + admin matches · '+x.zeroBalancePools+' observed zero-balance pool. '+x.sourceRuntimeMatches+' runtime observations matched prior evidence; '+x.sourceExactByteMatches+' exact source-byte equivalences established.');
  put('curve-b2-caps',x.capRows+' nominal holding-cap rows · '+x.conditionalCapRows+' conditional, '+x.withheldCapRows+' withheld; '+x.belowInputQuantityRows+' conditional caps below requested nominal input quantity (not a trade result or slippage proof).');
  $('curve-b2-research').hidden=false;
 }
 if(p.shockSpotEndpointResearch){
  const x=p.shockSpotEndpointResearch;
  put('shock-endpoint-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('shock-endpoint-summary',x.observedPoolHeadRows+' / '+x.plannedPoolHeadRows+' pool/head observations · '+x.completeHeads+' exact historical heads');
  put('shock-endpoint-reads',x.originReads+' / '+x.readCap+' origin reads · '+x.actualGetterReads+' getter reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms');
  put('shock-endpoint-comparisons',x.activeTerminalMatches+' terminal event field matches · '+x.silentEndpointEqual+' silent parent/event endpoints equal only · '+x.activeTerminalMismatches+' terminal mismatches · '+x.silentEndpointDiffer+' silent differences · '+x.withheldComparisons+' withheld');
  put('shock-endpoint-source',x.sourceRuntimeMatches+' historical runtime matches, '+x.publicExactMatches+' exact source-byte equivalences established; '+x.actualCommonBoundaryRows+' actual common-boundary rows.');
  for(const r of x.comparisons){
   const li=make('li');li.append(make('strong',r.venue+' '+r.feePips+' pip · '+r.parentHead+' → '+r.eventHead),make('small',r.status==='terminal_event_fields_match_endpoint'?'Terminal event matched observed event-block endpoint':'Silent parent/event endpoints equal only'),make('small','Tick '+r.parentTick+' → '+r.eventTick+' · sqrtPriceX96 '+r.parentSqrtPriceX96+' → '+r.eventSqrtPriceX96+' · active liquidity '+r.parentLiquidity+' → '+r.eventLiquidity));$('shock-endpoint-raw').append(li);
  }
  $('shock-endpoint-research').hidden=false;
 }
 if(p.flowScreenResearch){
  const x=p.flowScreenResearch;
  put('flow-screen-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('flow-screen-summary',x.plannedRows+' conditional rows · '+x.inconclusiveCeilings+' inconclusive (all cbBTC)');
  put('flow-screen-selection',x.sourceSwaps+' returned swaps · '+x.priorQuoteExcludedSwaps+' excluded from earlier quoted heads · '+x.eligibleSwaps+' eligible · '+x.selectedStrata+' selected strata. The later partition is not a blind holdout.');
  put('flow-screen-reads',x.originReads+' / '+x.readCap+' origin reads · '+x.completeHeads+' historical heads · '+x.observedPoolHeads+' pool/head observations · '+x.aggregateSubcalls+' aggregate child observations · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms');
  put('flow-screen-coverage',x.grossNonpositiveCeilings+' gross-nonpositive ceilings · '+x.referenceFeeNonpositiveCeilings+' further nonpositive after reference fee · '+x.assumedReserveNonpositiveCeilings+' further nonpositive with assumed reserve · '+x.inconclusiveCeilings+' inconclusive · '+x.withheldRows+' withheld.');
  put('flow-screen-largest','Largest selected WETH signed flow: '+money(x.largestObservedWethFlowUnits,{plus:true})+' (not profit).');
  put('flow-screen-limits','Historical fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' reserve, not measured gas. No direct quote attempted; independent getter parity at new heads and provider completeness not established.');
  $('flow-screen-research').hidden=false;
 }
 if(p.flowDirectResearch){
  const x=p.flowDirectResearch;
  put('flow-direct-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('flow-direct-summary',x.quotedRows+' / '+x.plannedFollowupRows+' conditional views quoted · all negative · '+x.conditionalDeclines+' earlier conditional declines retained unquoted');
  put('flow-direct-reads',x.originReads+' / '+x.readCap+' origin reads · '+x.completeHeads+' exact historical heads · '+x.quoteReads+' unique quote reads · '+x.cacheHits+' cache hits · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms · '+x.unavailableRows+' unavailable, '+x.withheldOrNotAttemptedRows+' withheld');
  put('flow-direct-values','Best conditional gross '+money(x.bestGrossConditionalUsdcUnits)+' · after reference fee '+money(x.bestAfterReferenceFeeConditionalUsdcUnits)+' · after assumed reserve '+money(x.bestAfterAssumedReserveConditionalUsdcUnits)+'; '+x.positiveGrossRows+' / '+x.positiveAfterReferenceFeeRows+' / '+x.positiveAfterAssumedReserveRows+' positive.');
  put('flow-direct-limits','Historical reference '+x.loanFeeBps+' bps; assumed '+money(x.assumedGasReserveUsdcUnits)+' reserve. Non-atomic view chains only, not realized P&L; consumed input, actual gas and loan availability unknown. No current or execution claim.');
  $('flow-direct-research').hidden=false;
 }
 if(p.curveContinuationResearch){
  const x=p.curveContinuationResearch;put('curve-cont-date','Observed archive finish · '+applyDate(x.asOfUtc));put('curve-cont-summary',x.belowThresholdRows+' / '+x.observedHoldingRows+' continuation rows below threshold · '+x.zeroHoldingRows+' zero holdings');
  put('curve-cont-reads','Block '+x.blockNumber+' · '+x.priorSlots+' prior and '+x.newSlots+' additional indexed slots · '+x.registryOriginReads+' registry reads + '+x.holdingOriginReads+' holding reads · threshold '+x.minimumRawUnitsPerToken+' raw units per token.');
  $('curve-cont-research').hidden=false;
 }
 if(p.curveLegacyResearch){
  const x=p.curveLegacyResearch;put('curve-legacy-date','Observed archive finish · '+applyDate(x.asOfUtc));put('curve-legacy-summary',x.reconciledCoins+' / '+x.plannedCoins+' raw coin accounting matches');put('curve-legacy-reads','Block '+x.blockNumber+' · '+x.originReads+' origin reads');
  for(const c of x.coins){const li=make('li');li.append(make('strong',c.symbol+' · '+exactTokenAmount(c.storedBalanceRaw,c.decimals,c.symbol)+' stored'),make('small','Holding '+exactTokenAmount(c.holdingRaw,c.decimals,c.symbol)+' · accounting residue '+exactTokenAmount(c.adminResidueRaw,c.decimals,c.symbol)));$('curve-legacy-coins').append(li);}
  $('curve-legacy-research').hidden=false;
 }
 if(p.curveLegacyCompareResearch){
  const x=p.curveLegacyCompareResearch;put('curve-legacy-compare-date','Observed archive finish · '+applyDate(x.asOfUtc));put('curve-legacy-compare-summary',x.quotedRows+' / '+x.plannedRows+' conditional views quoted · all gross negative · '+x.unavailableRows+' unavailable');
  put('curve-legacy-compare-reads','Block '+x.blockNumber+' · '+x.originReads+' / '+x.readCap+' origin reads · '+x.uniqueQuoteViews+' unique quote views · '+x.cacheHits+' cache hits · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms. Canonical recheck matched.');
  put('curve-legacy-compare-ten',[x.bestTenGrossUsdcUnits,x.bestTenAfterFeeUsdcUnits,x.bestTenAfterReserveUsdcUnits].map(v=>money(v,{unit:false})).join(' / ')+' USDC');
  put('curve-legacy-compare-thousand',[x.bestThousandGrossUsdcUnits,x.bestThousandAfterFeeUsdcUnits,x.bestThousandAfterReserveUsdcUnits].map(v=>money(v,{unit:false})).join(' / ')+' USDC');
  put('curve-legacy-compare-limits','Historical fee reference '+x.loanFeeBps+' bps · assumed '+money(x.assumedGasReserveUsdcUnits)+' reserve. Zero positive on every basis. Nominal native USDC only; no peg, local arithmetic or actual consumed-input verification. Actual gas and loan availability unknown; not realized P&L or current signal.');
  $('curve-legacy-compare-research').hidden=false;
 }
 if(p.firstViewResourceResearch){
  const x=p.firstViewResourceResearch;put('first-view-resource-date','Retrospective source checkpoint · '+applyDate(x.asOfUtc));put('first-view-resource-summary',x.hypotheticalGrossExcludedRows+' existing quoted rows would be conditionally excluded; all '+x.actualQuotedRows+' actual quotes remain in the archive.');
  put('first-view-resource-reads',x.plannedRows+' planned rows · '+x.priorConditionalDeclines+' prior conditional declines · '+x.actualUniqueQuoteReads+' actual unique quote reads ('+x.actualUniqueFirstViewReads+' first views, '+x.actualUniqueSecondViewReads+' second views). Model: '+x.hypotheticalRequiredUniqueQuoteReads+' unique reads required, '+x.hypotheticalAvoidableUniqueSecondReads+' second views avoidable; '+x.actualOriginReads+' → '+x.hypotheticalOriginReads+' origin reads.');
  put('first-view-resource-ceiling','Maximum conditional return ceilings: 10 USDC input → '+money(x.maxTenReturnedUpperUsdcUnits)+'; 1,000 USDC input → '+money(x.maxThousandReturnedUpperUsdcUnits)+'.');
  put('first-view-resource-limits','Counterfactual only: '+x.actualSavedReads+' actual reads saved, '+x.actualSavedCU+' actual CU saved. No new quote in this replay, network or current-performance proof. Not a current opportunity.');
  $('first-view-resource-research').hidden=false;
 }
 if(p.wethDepthResearch){
  const x=p.wethDepthResearch;put('weth-depth-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('weth-depth-summary',x.tightenedExcludedRows+' / '+x.tightenedRows+' conditionally excluded after saturation ceiling · '+x.tightenedInconclusiveRows+' inconclusive');
  put('weth-depth-reads',x.originReads+' / '+x.readCap+' origin reads · '+x.completeHeads+' / '+x.plannedHeads+' historical heads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms');
  put('weth-depth-ceilings',x.marginalExcludedRows+' / '+x.marginalRows+' marginal ceilings excluded · '+x.marginalInconclusiveRows+' inconclusive before tightening · '+x.withheldRows+' withheld. All '+x.fiveThousandGrossExcludedRows+' 5,000 USDC rows gross-excluded. '+x.allSizeExcludedDirections+' directions excluded over the conditional '+money(x.sizeDomainRawUnits[0],{unit:false})+'–'+money(x.sizeDomainRawUnits[1])+' domain; not an optimum or guarantee.');
  put('weth-depth-reserves','Observed Aero reserves: '+exactTokenAmount(x.aeroReserveWethRaw,18,'WETH')+' + '+exactTokenAmount(x.aeroReserveUsdcRaw,6,'USDC')+'. Historical raw reserve data only, not full executable depth.');
  for(const h of x.heads){const li=make('li');li.append(make('strong','Block '+h.blockNumber+' · 1,000 USDC AERO→UNI conditional upper '+money(h.survivingThousandAfterReserveUpperUsdcUnits,{plus:true})),make('small','After reference loan fee and assumed reserve, not a quote or attainable return. Uni tick '+h.uniTick+' · sqrtPriceX96 '+h.uniSqrtPriceX96+' · raw active liquidity '+h.uniActiveLiquidityRaw+'.'));$('weth-depth-heads').append(li);}
  put('weth-depth-limits','Conditional ceilings using unknown actual Aero fee; reference loan fee '+x.loanFeeBps+' bps and assumed '+money(x.assumedGasReserveUsdcUnits)+' reserve. No actual quote, consumed input, borrowing availability, full depth or measured execution gas. Positive ceilings are inconclusive, not profit or executable candidates.');
  $('weth-depth-research').hidden=false;
 }
 if(p.wethDepthFeeResearch){
  const x=p.wethDepthFeeResearch;put('weth-depth-fee-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('weth-depth-fee-summary',x.priorConditionallyExcludedRows+' prior exclusions + '+x.contextConditionallyExcludedRows+' new context-specific conditional exclusions · '+x.contextConditionallyInconclusiveRows+' inconclusive in these rechecked contexts');
  put('weth-depth-fee-reads',x.originReads+' / '+x.readCap+' origin reads · '+x.observedContexts+' / '+x.plannedContexts+' contexts · '+x.observedFeeGetters+' fee getters · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms. Observed '+x.observedBaseFeeBps+' bps base / '+x.totalZeroSenderFeeBps+' bps zero-sender / '+x.totalMetaquoterArgumentFeeBps+' bps metaquoter-argument; MEV '+x.totalFeeMevBps+' bps, toxic false.');
  for(const h of x.heads){const li=make('li');li.append(make('strong','Block '+h.blockNumber+' · 1,000 USDC AERO→UNI'),make('small','Earlier zero-fee conditional upper after assumed costs '+money(h.priorZeroFeeAfterReserveUpperUsdcUnits,{plus:true})+'; later contextual gross upper '+money(h.contextGrossUpperUsdcUnits)+', after reference fee '+money(h.contextAfterReferenceFeeUpperUsdcUnits)+', after assumed reserve '+money(h.contextAfterAssumedReserveUpperUsdcUnits)+'.'));$('weth-depth-fee-heads').append(li);}
  put('weth-depth-fee-limits','Contextual getters only: no amount-out quote, effective execution fee, actual consumed input or borrowing proof. Reference '+x.loanFeeBps+' bps loan fee and assumed '+money(x.assumedGasReserveUsdcUnits)+' reserve, not measured gas. Conditional results apply only to these exact heads, amount and fee contexts; no all-market, current or profit claim.');
  $('weth-depth-fee-research').hidden=false;
 }
 if(p.prospectiveWethResearch){
  const x=p.prospectiveWethResearch;put('prospective-weth-date','Historical range finish · '+applyDate(x.rangeAsOfUtc)+'; spot finish · '+applyDate(x.asOfUtc));
  put('prospective-weth-summary',x.plannedRows+' conditional rows · '+x.grossNonpositiveRows+' gross nonpositive · '+x.referenceFeeNonpositiveRows+' further nonpositive after reference fee · '+x.inconclusiveRows+' inconclusive');
  put('prospective-weth-range',x.rangeOriginReads+' / '+x.rangeReadCap+' origin reads · '+x.sampledBlocks+' blocks ('+x.firstBlock+'–'+x.lastBlock+') · '+x.poolBlockCells.toLocaleString('en-US')+' pool/block cells · '+x.returnedLogs+' returned logs, '+x.returnedSwaps+' swaps · '+(x.rangeElapsedMs/1000).toFixed(3)+' s · min pace '+x.rangeMinObservedPaceMs+' ms');
  put('prospective-weth-event',x.positiveEligibleEvents+' positive eligible event, '+x.negativeEligibleEvents+' negative eligible retained. Selected '+x.selectedVenue+' '+x.selectedFeePips+' pip · '+money(x.selectedSignedUsdcUnits,{plus:true})+' signed USDC flow (not profit) · '+x.parentBlock+'→'+x.eventBlock+' · '+x.exactAnchorsReconciled+' exact anchor reconciled.');
  put('prospective-weth-spot',x.spotOriginReads+' / '+x.spotReadCap+' spot-only reads · '+x.spotHeads+' exact heads · '+x.poolHeadObservations+' pool/head observations · '+x.aggregateChildReads+' aggregate child getters · '+(x.spotElapsedMs/1000).toFixed(3)+' s · min pace '+x.spotMinObservedPaceMs+' ms · '+x.withheldRows+' withheld.');
  for(const h of x.heads){const li=make('li'),m=names=>names.map(k=>money(h[k],{plus:true,unit:false})).join(' / ')+' USDC';li.append(make('strong','Block '+h.blockNumber+' · conditional uppers'),make('small','10 USDC: '+m(['bestTenGrossUpperUsdcUnits','bestTenAfterReferenceFeeUpperUsdcUnits','bestTenAfterReserveUpperUsdcUnits'])),make('small','1,000 USDC: '+m(['bestThousandGrossUpperUsdcUnits','bestThousandAfterReferenceFeeUpperUsdcUnits','bestThousandAfterReserveUpperUsdcUnits'])));$('prospective-weth-heads').append(li);}
  put('prospective-weth-limits','Conditional ceilings with historical '+x.loanFeeBps+' bps loan fee reference and assumed '+money(x.assumedGasReserveUsdcUnits)+' reserve, not measured gas. No direct quotes, borrowing availability, current market or execution result, independent new-head getter parity, provider completeness/consensus or transaction-boundary state established.');
  $('prospective-weth-research').hidden=false;
 }
 if(p.firstBoundaryResearch){
  const x=p.firstBoundaryResearch;put('prospective-tick-envelope-date','Derived evidence checkpoint · '+applyDate(x.asOfUtc));
  put('prospective-tick-envelope-summary',x.freshGrossNonpositiveRows+' / '+x.freshRows+' fresh gross nonpositive · '+x.allSizeConditionalExcludedRows+' / '+x.freshRows+' conditionally excluded under assumed reserve');
  put('prospective-tick-envelope-validation',x.historicalActualRows+' actual historical routes of '+x.historicalPlannedRows+' retained · '+x.historicalUnavailableRows+' unavailable; '+x.historicalUniqueLegs+' unique observed legs · '+x.historicalRouteViolations+' route and '+x.historicalLegViolations+' leg envelope violations.');
  put('prospective-tick-envelope-bounds','Best conditional gross upper '+money(x.bestGrossUpperUsdcUnits,{plus:true})+'; event 1,000 USDC gross upper '+money(x.eventThousandGrossUpperUsdcUnits)+' and after assumed reserve '+money(x.eventThousandAfterAssumedReserveUpperUsdcUnits)+'.');
  put('prospective-tick-envelope-limits','Conditional affine envelopes with zero modeled funding fee and assumed '+money(x.assumedReserveUsdcUnits)+' reserve, not actual quote, funding availability, measured gas, current market or execution.');
  $('prospective-tick-envelope-research').hidden=false;
 }
 if(p.stableClEventResearch){
  const x=p.stableClEventResearch,n=v=>v.toLocaleString('en-US');put('stable-activity-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('stable-activity-summary',x.completed?n(x.sampledBlocks)+' historical blocks · '+n(x.poolBlockCells)+' observed pool/block cells · '+n(x.returnedSwaps)+' returned swaps':'Partial or unavailable · '+n(x.rawRetainedRangeBlocks)+' raw range blocks retained; unreconciled results unknown');
  put('stable-activity-reads',x.originReads+' / '+x.readCap+' origin reads · '+(x.elapsedMs/1000).toFixed(3) +' s · min pace '+(x.minObservedPaceMs===null?'unknown':x.minObservedPaceMs+' ms')+' · '+n(x.sampledBlocks)+' / '+n(x.plannedBlocks)+' completed blocks · '+n(x.poolBlockCells)+' / '+n(x.plannedPoolBlockCells)+' pool/block cells'+(x.firstBlock?' · '+x.firstBlock+'–'+x.lastBlock:' · block window unknown')+(x.returnedLogs===null?' · returned log/swap counts unknown':' · '+n(x.returnedLogs)+' returned logs, '+n(x.returnedSwaps)+' swaps')+'.');
  put('stable-activity-selection',x.selectedPools+' new CL pools with selected nonzero signed native USDC event · '+x.exactAnchorsReconciled+' exact anchor reconciliations. Six ordinary pools are context only. Event signed flow is not profit or a price.');
  for(const r of x.perPool??[]){const li=make('li');li.append(make('strong',r.pair+' · '+r.venue+(r.feePips!==null?' '+r.feePips+' pip tier':' spacing '+r.tickSpacing)+' · '+(r.role==='new_cl_sample'?'new CL scope':'ordinary context only')),make('small',n(r.returnedLogs)+' returned logs · '+n(r.returnedSwaps)+' swaps · '+n(r.positiveNativeUsdc)+' positive / '+n(r.negativeNativeUsdc)+' negative / '+n(r.zeroNativeUsdc)+' zero signed native USDC · '+n(r.unclassifiedSwaps)+' unclassified'));if(r.selectedSignedUsdcUnits!==null)li.append(make('small','Selected signed flow '+money(r.selectedSignedUsdcUnits,{plus:true})+(r.eventBlock?' · '+r.parentBlock+'→'+r.eventBlock+' exact anchor reconciled':' · exact anchor not reconciled')+' (not profit).'));$('stable-activity-pools').append(li);}
  put('stable-activity-limits',(x.failure?'Stopped: '+x.failure.reason+'. ':'')+'Archived activity only; zero returned logs do not prove no market activity, and provider completeness is not independently proven. No current runtime, price, fee, depth, quote, transaction-boundary or trading evidence.');
  $('stable-activity-research').hidden=false;
 }
 if(p.v4IdentityResearch){
  const x=p.v4IdentityResearch,complete=x.status==='historical_identity_observed';
  const runtime=v=>v===null?'unavailable':v?'matched verifier archive':'did not match verifier archive';
  put('v4-identity-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('v4-identity-summary',complete?'4 fixed keys · '+x.rows.filter(r=>r.sqrtPriceX96!=='0').length+' nonzero state observations · '+x.rows.filter(r=>r.sqrtPriceX96==='0').length+' zero state observations':'Partial or unavailable · all unreconciled pool state withheld');
  put('v4-identity-reads',x.originReads+' / '+x.originReadCap+' origin reads · historical block '+x.blockNumber+' · '+(complete?'before/after header matched':'final header not reconciled')+'.');
  put('v4-identity-runtime','Historical manager runtime: '+runtime(x.managerRuntimeMatchesVerifier)+' · StateView runtime: '+runtime(x.stateViewRuntimeMatchesVerifier)+'. Runtime archive match is not independent deployed source equivalence.');
  put('v4-identity-block',x.blockHash);
  for(const r of x.rows){
   const li=make('li');li.append(make('strong',r.name+' · hookless fixed key'),make('small','Pool ID '+r.poolId));
   if(r.status==='parity_state_observation')li.append(make('small',(r.sqrtPriceX96==='0'?'Zero storage/view state; registration unknown':'Nonzero storage/view state; usable depth unknown')+' · raw active liquidity '+r.activeLiquidity+' · sqrtPriceX96 '+r.sqrtPriceX96),make('small','LP fee '+r.lpFeePips+' pips · directional protocol fees '+r.protocolFeeZeroForOnePips+' / '+r.protocolFeeOneForZeroPips+' pips'));
   else li.append(make('small',r.status==='withheld_no_final_header'?'Partial data withheld: final header not reconciled.':'Not attempted. State unavailable.'));
   $('v4-identity-rows').append(li);
  }
  put('v4-identity-limits',(x.failureReason?'Stopped: '+x.failureReason+'. ':'')+'Zero state is not proof of no pool; nonzero state and raw liquidity are not usable depth. No initialization event, current verification, executable quote or profit verified.');
  $('v4-identity-research').hidden=false;
 }
 if(p.v4FiniteSizeResearch){
  const x=p.v4FiniteSizeResearch,full=x.status==='historical_v4_simulation_observed';
  put('v4-finite-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('v4-finite-summary',full?x.completeRows+' / '+x.plannedRows+' two-leg simulated rows · '+x.unavailableRows+' unavailable':'Partial or unavailable · '+x.unavailableRows+' attempted rows withheld · '+x.notObservedRows+' not observed');
  put('v4-finite-reads',x.originReads+' / '+x.originReadCap+' origin reads · '+x.quoteReads+' simulated quote calls · historical block '+x.blockNumber+' · '+(x.identityComplete?'Quoter identity gate complete':'Quoter identity gate incomplete')+' · '+(full?'before/after header matched':'final header not reconciled')+'.');
  put('v4-finite-results',full?x.positiveGrossRows+' positive nominal gross · '+x.positiveAfterCostsRows+' positive under illustrative costs. Not verified profit.':'Gross and illustrative after-cost counts unknown (not zero). All unreconciled numerical outputs withheld.');
  put('v4-finite-block',x.blockHash);
  for(const r of x.rows){
   const li=make('li'),route=r.order[0]===v4IdentityKeys[3][1]?'500/10 → 100/1':'100/1 → 500/10';
   li.append(make('strong',money(r.principalUnits)+' · '+route+' · USDC → cbBTC → USDC'));
   if(r.status==='historical_two_leg_nominal_outputs'){
    li.append(make('small','Nominal first output '+exactTokenAmount(r.firstOutputUnits,8,'cbBTC')+' · closing output '+money(r.secondOutputUnits)),make('small','Nominal gross '+money(r.grossDeltaUnits,{plus:true})+' · assumed loan fee '+money(r.illustrativeLoanFeeUnits)+' · after illustrative costs '+money(r.illustrativeAfterCostsDeltaUnits,{plus:true})),make('small','Zero-loan-fee sensitivity after same reserve '+money(r.illustrativeZeroLoanFeeAfterReserveDeltaUnits,{plus:true})+' · simulated gas '+r.firstSimulatedGasUnits+' / '+r.secondSimulatedGasUnits+' units (not execution gas).'));
   }else if(r.status==='second_leg_unavailable')li.append(make('small','Nominal first output '+exactTokenAmount(r.firstOutputUnits,8,'cbBTC')+' · simulated gas '+r.firstSimulatedGasUnits+' units. Second simulated leg unavailable; gross and costs unknown.'));
   else if(r.status==='first_leg_unavailable')li.append(make('small','First simulated leg unavailable; second not dispatched. No numeric result.'));
   else li.append(make('small',r.status==='withheld_no_final_header'?'Attempted row withheld: no final header reconciliation.':'Not observed; no numeric result.'));
   $('v4-finite-rows').append(li);
  }
  put('v4-finite-limits',(x.failureReason?'Stopped: '+x.failureReason+'. ':'')+'Each row chains nominal output from two separate reverted historical model calls, not an atomic or settled swap. Illustrative historical funding fee: 5 bps rounded up; assumed 0.05 USDC reserve. The zero-loan-fee sensitivity uses the same reserve. Simulated gas is not measured fees; no loan availability, initialization event, token behavior, settlement, current quote, executable route or actual profit verified.');
  $('v4-finite-research').hidden=false;
 }
 if(p.v4EventCensusResearch){
  const x=p.v4EventCensusResearch,full=x.status==='historical_v4_event_census_observed';
  put('v4-event-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('v4-event-summary',full?x.totalEvents+' returned events · '+x.classifiedSwaps+' classified swaps':'Partial or unavailable · event counts withheld');
  put('v4-event-reads',x.originReads+' / '+x.originReadCap+' origin reads · '+x.completedRanges+' / '+x.plannedRanges+(full?' ranges completed':' raw range responses retained')+' · blocks '+x.firstBlock+'–'+x.lastBlock+' · '+(full?'before/after headers matched':'final headers not reconciled')+'.');
  put('v4-event-results',full?x.unclassifiedSwaps+' returned swaps not classified. Four fixed pool keys only.':'All event counts and selected anchors unknown (not zero).');
  for(const r of x.rows){
   const li=make('li');li.append(make('strong',r.name),make('small','Pool ID '+r.poolId));
   if(full){
    li.append(make('small',v4EventKinds.map(k=>k+' '+r.eventCounts[k]).join(' · ')),make('small',r.classifiedSwapCount+' classified / '+r.unclassifiedSwapCount+' unclassified swaps'));
    const a=r.selectedAnchor;
    if(a)li.append(make('small','Largest classified native USDC movement: '+(a.usdcDeltaUnits.startsWith('-')?'':'+')+a.usdcDeltaUnits+' raw units (signed; not a fill or profit).'),make('small','Anchor block '+a.blockNumber+' · transaction index '+a.transactionIndex+' · log index '+a.logIndex),make('small','Block hash '+a.blockHash),make('small','Transaction hash '+a.transactionHash));
    else li.append(make('small','No classified swap anchor in returned logs.'));
   }else li.append(make('small','Unreconciled: counts and anchor withheld.'));
   $('v4-event-rows').append(li);
  }
  put('v4-event-limits',(x.failureReason?'Stopped: '+x.failureReason+'. ':'')+'Historical provider-returned logs in the fixed window only. Anchor ranks absolute signed native USDC movement within each pool; negative is caller input, positive caller output, not a verified fill or profit. No independent event completeness, initialization registration, source/bytecode equivalence, settlement, current quote, executable route, or activity outside this window verified. No quote calls in this census.');
  $('v4-event-research').hidden=false;
 }
 if(p.aeroTokenRegistryObservation){
  const x=p.aeroTokenRegistryObservation,full=x.status==='observed_registry_only';
  put('aero-token-registry-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('aero-token-registry-summary',full?x.nonzeroLookupRows+' / '+x.plannedSlots+' nonzero lookup slots · '+x.zeroAddressRows+' zero address':'Partial or unavailable · lookup outcomes withheld');
  put('aero-token-registry-reads','Block '+x.blockNumber+' · '+x.originReads+' / '+x.originReadCap+' origin reads · '+x.rawRetainedLookupSlots+' / '+x.plannedSlots+' raw lookup responses retained · '+(full?'final header matched':'final header not reconciled')+'.');
  put('aero-token-registry-hash',x.blockHash);
  put('aero-token-registry-tokens',full?'Separate new and legacy token addresses · same three modern factories':'All numeric lookup tallies, token/factory observations, and row details unknown (not zero).');
  if(full)renderAeroTokenRegistryRows(x,$,make);
  put('aero-token-registry-limits',(x.failureReason?'Stopped: '+x.failureReason+'. ':'')+'Address-qualified keys from the fixed historical scope. Legacy-token controls query the same modern factories, not the old deployment. A nonzero reported address is not independently verified pool membership, code, liquidity, depth, activity, quote, fee context or executable opportunity. Token code presence and precision do not verify token behavior, source/bytecode equivalence or current runtime. Zero addresses apply only to these lookup slots; provider completeness and markets outside this scope are not verified.');
  $('aero-token-registry-research').hidden=false;
 }
 $('recent-research').hidden=!p.searchEfficiencyResearch&&!p.eurcResearch&&!p.temporalSpotResearch&&!p.aeroRegistryResearch&&!p.directEvidenceLedgerResearch&&!p.shockStreamResearch&&!p.paperBudgetResearch&&!p.curveNgResearch&&!p.shockSpotEndpointResearch&&!p.flowScreenResearch&&!p.flowDirectResearch&&!p.curveContinuationResearch&&!p.curveLegacyResearch&&!p.curveLegacyCompareResearch&&!p.firstViewResourceResearch&&!p.wethDepthResearch&&!p.prospectiveWethResearch&&!p.stableClEventResearch&&!p.v4IdentityResearch&&!p.v4FiniteSizeResearch&&!p.v4EventCensusResearch&&!p.aeroTokenRegistryObservation;
 if(p.verifiedCheckpointResearch){
  const x=p.verifiedCheckpointResearch;put('verified-checkpoint-total',x.totalVerifiedChecks+' passing combined checks');
  put('verified-checkpoint-breakdown',x.javascriptAndEvmTests+' JS / EVM checks + '+x.pythonTests+' Python checks · '+x.monitorTests+' monitor ('+x.monitorFullSuiteTests+' full suite + '+x.monitorFinalArchiveTests+' final archive), '+x.localEvmTests+' local EVM, '+x.legacyTests+' legacy.');
  put('verified-checkpoint-scope',x.syntaxFiles+' files syntax-checked; '+x.boundaries+' boundaries checked separately, not added to combined test count.');
  put('verified-checkpoint-source','Commit '+x.sourceCommit+' · tree '+x.sourceTree+'.');
  $('verified-checkpoint-research').hidden=false;
 }
 if(p.laterVerifiedCheckpointResearch){
  const x=p.laterVerifiedCheckpointResearch;put('later-checkpoint-total',x.totalVerifiedChecks+' passing combined checks');
  put('later-checkpoint-breakdown',x.javascriptAndEvmTests+' JS / EVM checks + '+x.pythonTests+' Python checks · '+x.monitorTests+' monitor, '+x.localEvmTests+' local EVM, '+x.legacyTests+' legacy.');
  put('later-checkpoint-scope',x.registeredFailures+' registered failures, '+x.registeredSkips+' registered skips; '+x.optionalPublicReferenceTestsNotRegistered+' prior optional public-reference tests unavailable/not registered. '+x.syntaxFiles+' syntax files and '+x.boundaries+' boundaries checked separately. Current candidate not verified by this checkpoint.');
  put('later-checkpoint-source','Commit '+x.sourceCommit+' · tree '+x.sourceTree+'.');
  $('later-checkpoint-research').hidden=false;
 }
 if(p.aeroClHoldingsResearch){
  const x=p.aeroClHoldingsResearch;put('aero-stagec-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('aero-stagec-summary',x.observedHoldings+' / '+x.plannedHoldings+' literal token holdings observed · '+x.selectedPools+' selected CL pools');
  put('aero-stagec-reads','Block '+x.blockNumber+' · '+x.originReads+' / '+x.readCap+' origin reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms. '+x.registrySlots+' prior registry slots; '+x.priorRuntimeFingerprintMatches+' prior runtime fingerprints matched, linked library '+x.linkedLibraryRuntimeBytes.toLocaleString('en-US')+' bytes fingerprint observed (not exact source equivalence). '+x.excludedPair+' withheld: zero in-range liquidity alone does not prove empty balances or zero depth.');
  for(const r of x.pools){const li=make('li');li.append(make('strong',r.pair+' · spacing '+r.spacing),make('small',r.holdings.map(v=>exactTokenAmount(v.holdingRaw,v.decimals,v.symbol)).join(' + ')));$('aero-stagec-pools').append(li);}
  $('aero-stagec-research').hidden=false;
 }
 if(p.aeroClConfigResearch){
  const x=p.aeroClConfigResearch;
  put('aero-stagec-config-date','Observed archive finish · '+applyDate(x.asOfUtc));
  put('aero-stagec-config-summary',x.observedGetters+' / '+x.plannedGetters+' raw configuration getters · '+x.selectedPools+' pools');
  put('aero-stagec-config-reads','Block '+x.blockNumber+' · '+x.originReads+' / '+x.readCap+' origin reads · '+(x.elapsedMs/1000).toFixed(3)+' s · min pace '+x.minObservedPaceMs+' ms. '+x.sourceRuntimeMatches+' public verifier stored-byte matches to prior observed runtime; '+x.runtimeRechecks+' runtime rechecks. No independent compiler rebuild or full source equivalence.');
  for(const r of x.pools){const li=make('li');li.append(make('strong',r.pair+' · raw storage'),make('small','Base '+r.baseFeeRawPips+' pips · cap '+r.feeCapRawPips+' pips · scale '+r.scalingFactorRaw+' · initial disabled (raw '+r.initialFeeRawPips+') · block-fee cache '+r.storedBlockFeeRawPips+' raw pips. Not applied fees.'));$('aero-stagec-config-pools').append(li);}
  put('aero-stagec-config-limits','Default scale '+x.defaultScalingFactorRaw+' · cap '+x.defaultFeeCapRawPips+' raw pips · seconds-ago '+x.secondsAgo+' · record-call gas limit '+x.recordCallGasLimit.toLocaleString('en-US')+'. MEV/tape pointers observed; '+x.pointerInvocations+' invocations. Zero cache does not mean zero fee. No hook dispatch, effective execution fee, quote, consumed input, depth or current eligibility.');
  $('aero-stagec-config-research').hidden=false;
 }
 if(p.latestVerifiedCheckpointResearch){
  const x=p.latestVerifiedCheckpointResearch;put('verified-1039-total',x.totalVerifiedChecks.toLocaleString('en-US')+' passing combined checks');
  put('verified-1039-breakdown',x.javascriptAndEvmTests.toLocaleString('en-US')+' JS / EVM checks + '+x.pythonTests+' Python · '+x.monitorTests+' monitor, '+x.localEvmTests+' local EVM, '+x.legacyTests+' legacy.');
  put('verified-1039-scope',x.registeredFailures+' registered failures, '+x.registeredSkips+' registered skips; '+x.optionalPublicReferenceTestsNotRegistered+' optional public-reference checks unavailable/not registered. '+x.syntaxFiles+' syntax files and '+x.boundaries+' boundaries checked separately.');
  put('verified-1039-source','Commit '+x.sourceCommit+' · tree '+x.sourceTree+'.');$('verified-1039-research').hidden=false;
 }
 put('progress-tests',String(t.total));put('progress-test-detail',t.monitor+' monitor · '+t.localEvm+' local EVM · '+t.legacy+' legacy. Tree '+t.sourceTree.slice(0,8)+'. Tests are not a security audit.');
 put('progress-notice',p.notice);section.hidden=false;
}
function boot(){
 const $=id=>document.getElementById(id),put=(id,v)=>{$(id).textContent=v;};
 const ids=['observations','positive','executed','coverage-main','baseline-count','six-count','expanded-count','test-total','test-breakdown','loan-fee','gas-reserve','snapshot-block','snapshot-time'];
 let data=null,rows=[],selected='',loadVersion=0;
 const clearView=()=>{
  renderResearchProgress(undefined);
  for(const id of ids)put(id,'—');put('snapshot-time','No validated archive');
  put('filtered-count','—');put('candidate-note','Awaiting validated quote evidence.');
  put('repeat-note','Repeated paths and unknown outcomes remain separate.');put('gas-performance','Reserve assumptions are not actual costs.');
  put('archive-notice','All values require validated archival evidence.');
  $('gross-chart').replaceChildren(el('div','No validated quote data yet.','chart-empty'));
  $('coverage-bars').replaceChildren();$('route-rows').replaceChildren(el('tr'));const cell=el('td','No validated historical evidence.');cell.colSpan=7;$('route-rows').firstChild.append(cell);
  $('route-detail').hidden=true;$('scenario-select').replaceChildren(el('option','No validated archive'));$('scenario-select').firstChild.value='';
  $('size-filter').replaceChildren(el('option','All sizes'));$('size-filter').firstChild.value='';
  put('margin-result','—');put('margin-note','Illustrative only; no verified quote evidence.');$('export-json').disabled=true;
 };
 const renderMargin=()=>{
  const row=rows.find(r=>r.id===$('scenario-select').value),reserve=parseReserve($('margin').value);
  if(!row||row.bestNetUsdcUnits===null){put('margin-result','—');put('margin-note','No validated estimated net for this sample.');return;}
  if(reserve===null){put('margin-result','—');put('margin-note','Enter a nonnegative USDC amount with at most six decimal places.');return;}
  const adjusted=String(BigInt(row.bestNetUsdcUnits)-reserve);
  put('margin-result',money(adjusted));$('margin-result').className=costClass(adjusted);
  put('margin-note','Illustrative reserve only, on top of the archive’s gas assumption; not measured execution economics.');
 };
 const renderTable=()=>{
  if(!data)return;
  const visible=filterRows(rows,{search:$('search').value,size:$('size-filter').value,lane:$('lane-filter').value,sort:$('sort-filter').value}),body=$('route-rows');
  body.replaceChildren();put('filtered-count',visible.length+' / '+rows.length+' samples');
  if(!visible.length){const tr=el('tr'),td=el('td','No matching archived samples.');td.colSpan=7;tr.append(td);body.append(tr);}
  for(const row of visible){const tr=el('tr');if(selected===row.id)tr.className='selected-row';
   const asset=el('td');asset.append(el('strong',row.label),el('small',row.laneLabel));tr.append(asset);
   for(const v of [row.amountUsdc+' USDC',String(row.quotedCycles)])tr.append(el('td',v));
   tr.append(el('td',money(row.bestGrossUsdcUnits,{unit:false}),costClass(row.bestGrossUsdcUnits)),el('td',money(row.bestNetUsdcUnits,{unit:false}),costClass(row.bestNetUsdcUnits)),el('td',labelFor(row),row.status==='unavailable'?'unavailable':'negative'));
   const td=el('td'),button=el('button','Inspect','route-button');button.type='button';button.setAttribute('aria-label','Inspect '+row.label+' '+row.amountUsdc+' USDC '+row.laneLabel);button.addEventListener('click',()=>{selected=row.id;renderTable();createDetail($('route-detail'),row,data);$('route-detail').scrollIntoView({block:'nearest'});});td.append(button);tr.append(td);body.append(tr);
  }
  if(!visible.some(r=>r.id===selected)){$('route-detail').hidden=true;selected='';}
 };
 const render=(d)=>{
  rows=buildRows(d);data=d;renderResearchProgress(d.researchProgress);selected='';$('route-detail').hidden=true;const grossRows=rows.filter(r=>r.bestGrossUsdcUnits!==null);
  put('snapshot-block','Block '+d.blockNumber);put('snapshot-time',applyDate(d.blockTimestamp));
  put('observations',String(d.counts.quotedPathSizeObservations));put('positive',String(d.counts.positiveGross));put('executed',String(d.counts.executedTradesInResearch));
  put('coverage-main',String(d.counts.quotedPathSizeObservations));const baseline=sum(d.samples.map(s=>s.quotedCycles)),six=d.sixFamily?.counts.additional??0,expanded=d.expandedAsset?.counts.quotedCycles??0;
  put('baseline-count',String(baseline));put('six-count',d.sixFamily?String(six):'Unavailable');put('expanded-count',d.expandedAsset?String(expanded):'Unavailable');
  const coverage=$('coverage-bars');coverage.replaceChildren();const graph=svg('svg',{viewBox:'0 0 '+Math.max(1,d.counts.quotedPathSizeObservations)+' 8',preserveAspectRatio:'none','aria-hidden':'true'});let offset=0;for(const [count,fill] of [[baseline,'#66deb6'],[six,'#6aa9fb'],[expanded,'#b09af5']]){graph.append(svg('rect',{x:offset,y:0,width:count,height:8,fill}));offset+=count;}coverage.append(graph);
  put('repeat-note',d.counts.completedSamples+' completed sample reports · '+d.counts.unavailableSamples+' unavailable. '+(d.sixFamily?d.sixFamily.counts.repeated+' repeats excluded from distinct path/size count.':'Six-family evidence unavailable.'));
  const chart=$('gross-chart');chart.replaceChildren();const bars=el('div','','chart-rows');let max=0n;for(const r of grossRows){const v=BigInt(r.bestGrossUsdcUnits),a=v<0n?-v:v;if(a>max)max=a;}
  for(const r of grossRows){const item=el('div','','chart-row'),label=el('div',r.label,'chart-label');label.append(el('small',r.amountUsdc+' USDC'+(r.lane==='six'?' · additional paths':'')));const track=el('div','','track');track.append(chartBar(r.bestGrossUsdcUnits,max));item.append(label,track,el('div',money(r.bestGrossUsdcUnits,{unit:false}), 'chart-value '+costClass(r.bestGrossUsdcUnits)));bars.append(item);}chart.append(grossRows.length?bars:el('p','No validated gross quotes.'));
  put('candidate-note',d.counts.positiveGross+' gross-positive quote observations; profitable execution remains unverified.');
  put('loan-fee',d.observedLenderFeeBps===null?'Unavailable':d.observedLenderFeeBps+' bps');put('gas-reserve',money(d.assumedGasReserveUsdcUnits));put('gas-performance','Recorded assumption: '+money(d.assumedGasReserveUsdcUnits)+'. No measured execution gas.');
  put('test-total',String(d.testCounts.total));put('test-breakdown',d.testCounts.monitor+' monitor · '+d.testCounts.localEvm+' local EVM · '+d.testCounts.legacy+' legacy.'+(d.testCounts.asOfCommit?' At '+d.testCounts.asOfCommit.slice(0,8)+'.':'')+' Checks are not an audit or execution claim.');
  put('archive-notice',d.notice);$('export-json').disabled=false;
  const size=$('size-filter'),old=size.value;size.replaceChildren();const all=el('option','All sizes');all.value='';size.append(all);for(const v of [...new Set(rows.map(r=>r.amountUsdc))].sort((a,b)=>Number(a)-Number(b))){const opt=el('option',v+' USDC');opt.value=v;size.append(opt);}size.value=[...size.options].some(o=>o.value===old)?old:'';
  const sc=$('scenario-select');sc.replaceChildren();for(const r of filterRows(rows).filter(r=>r.bestNetUsdcUnits!==null)){const opt=el('option',r.label+' · '+r.amountUsdc+' USDC · '+r.laneLabel);opt.value=r.id;sc.append(opt);}if(!sc.options.length){const opt=el('option','No complete quote');opt.value='';sc.append(opt);}renderMargin();renderTable();
 };
 const setState=(message,kind)=>{const n=$('load-state');n.className='status-strip '+kind;n.replaceChildren(el('span','','pulse'),el('span',message));};
 async function fetchArchive(){
  const version=++loadVersion;$('reload').disabled=true;$('export-json').disabled=true;setState('Reading archived evidence…','');
  try{const res=await fetch('/api/operations-review',{method:'GET',cache:'no-store',credentials:'same-origin'});if(!res.ok)throw Error('Archive unavailable');const candidate=validateOperationsReview(await res.json());if(version!==loadVersion)return;render(candidate);setState(candidate.researchProgress?'Historical evidence loaded · separate archived research checks · no live trading or RPC control':'Historical evidence loaded · single pinned block · no live trading or RPC control','ready');}
  catch{if(version!==loadVersion)return;data=null;rows=[];selected='';clearView();setState('Archive unavailable or invalid. Financial and execution measures are withheld.','error');}
  finally{if(version===loadVersion)$('reload').disabled=false;}
 }
 $('reload').addEventListener('click',fetchArchive);
 $('filters').addEventListener('submit',e=>e.preventDefault());
 $('filters').addEventListener('reset',()=>{setTimeout(renderTable,0);});
 for(const id of ['search','size-filter','lane-filter','sort-filter'])$(id).addEventListener(id==='search'?'input':'change',renderTable);
 $('route-detail').addEventListener('archive-detail-close',()=>{selected='';renderTable();});
 $('sensitivity').addEventListener('submit',e=>e.preventDefault());$('scenario-select').addEventListener('change',renderMargin);$('margin').addEventListener('input',renderMargin);
 $('export-json').addEventListener('click',()=>{
  if(!data)return;const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download='flash-loan-operations-block-'+data.blockNumber+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
 });
 function highlight(){const current=location.hash||'#overview';for(const a of document.querySelectorAll('.rail nav a')){const active=a.getAttribute('href')===current;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}}
 window.addEventListener('hashchange',highlight);highlight();clearView();fetchArchive();
}
if(typeof document!=='undefined')boot();
