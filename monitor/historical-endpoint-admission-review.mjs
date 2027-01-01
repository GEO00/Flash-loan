// Dedicated offline admission review for TWO actual historical endpoint studies.
// Never project these nominal/partial-leg inputs as trusted route evidence,
// executable candidates or a market-wide opportunity denominator.
import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence as replayHooked} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {readVerifiedEvidence as replayAltbc} from './altbc-second-candidate-historical-quotes-runner.mjs';
import {readVerifiedEvidence as replayFirstFee} from './candidate-first-cycle-fee-reference-runner.mjs';
import {readVerifiedEvidence as replaySecondFee} from './candidate-second-cycle-fee-reference-runner.mjs';

const PINS=Object.freeze({
 hooked:Object.freeze({prefix:'base-2027-01-01-first-candidate-hooked-nominal-quote-',manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'}),
 altbc:Object.freeze({prefix:'base-2026-12-31-second-candidate-altbc-historical-quotes-',manifest:'1b338fb08c53dfb502f6ec4259d29b1fd16b2bee81e38e61de573781faf2b4d0',rg:'2ffa0e629add1d3862a50d073c392e42476ddd714a3010b7ac7236a05cebdaca',rr:'ead695e6a0428fbaa4555ddb5881cdb7439780179b1748fe8382c9addf85fce4',jg:'b8fdb6399b30a7157babf01f5cb53371838b6896cbcbaee45fbf0158aa40de18',jr:'53891a90b70caa597b6fc4eceb60c8830423942b5b1407bde921d4390f656579'}),
 firstFee:Object.freeze({prefix:'base-2026-12-31-candidate-first-cycle-fee-reference-',manifest:'745feb590b2692d2f52ff83f2034158177b7407bfb43b2e609b4ee9f51c80a56',rg:'230ac0abef1f7f590b1e7aeaf6418e6263b9738bb96f5499b282298b02242cb3',rr:'543d353469ca943c5779d81797d8b025e3e1bf53c0a928d3c76b96b86bff5c8a',jg:'4bfa9621f8e1d3ba4f664e73218b9051692284a1ef90f99b18de88e27c3e8766',jr:'2506bf17407b7d9fc4d56d9da320ea5a7905142139d83b0d100e7d731f7b54f9'}),
 secondFee:Object.freeze({prefix:'base-2026-12-31-candidate-second-cycle-fee-reference-',manifest:'baffb9d44df61ff78a3fa7c540e02e87f70f6179895563fac88104f93990c059',rg:'2ec1013cfdd68445dca250d9d051aae17b3e63ad3ee8271227d1fe3e1d569434',rr:'fe98d6b0a93ad93e8b7aff6c0c82261108e8dfd196396834e5de54de2a76fdaa',jg:'9b640c120ae0e2c2e384020032337313a619879e51a7c5f2f7ebf827b39e0ac1',jr:'80c71dc13aec6e7b74ffc433d028a3c7f4f9492580d83222fc766f39075ea6b6'})
});
const FLAGS=Object.freeze({transactionPrestateVerified:false,transactionBodyRootVerified:false,settlementVerified:false,permissionlessExecutionVerified:false,actualRouteGasVerified:false,actualAllInCostVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executionAdmitted:false,executable:false});
const ALLIN=Object.freeze({actualExecutionGasUsdcUnits:null,actualAllInCostUsdcUnits:null,estimatedNetUsdcUnits:null,realizedProfitUsdcUnits:null});
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',WETH='0x4200000000000000000000000000000000000006';
const TX_FIRST='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891',TX_SECOND='0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86';
const SHA=bytes=>createHash('sha256').update(bytes).digest('hex');
const ok=(v,r)=>{if(!v)throw Error(r)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const uint=x=>{ok(typeof x==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(x)&&BigInt(x)<1n<<256n,'invalid_raw_amount');return BigInt(x)};
const signed=x=>{ok(typeof x==='string'&&/^(?:0|-?[1-9][0-9]{0,78})$/.test(x),'invalid_signed_amount');return BigInt(x)};
const flagsFalse=(a,keys)=>ok(keys.every(k=>a[k]===false),'source_boundary_mismatch');
const file=(root,p,suffix)=>new URL(p.prefix+suffix,root);
function checkedBytes(path,expected,cap){
 const info=statSync(path);ok(info.isFile()&&info.size>0&&info.size<=cap,'archive_size_or_type');
 const b=readFileSync(path);ok(b.length===info.size&&SHA(b)===expected,'archive_digest_mismatch');return b;
}
// Only the four fixed archives are accepted. Validate *all* retained manifest
// and compressed bytes first, then the original source-specific readers replay
// their decompressed JSON journals and all embedded predecessor provenance.
function preflight(root){
 ok(root instanceof URL&&root.protocol==='file:'&&root.pathname.endsWith('/'),'local_evidence_directory_required');
 const entries={};
 for(const [name,p] of Object.entries(PINS)){
  const manifest=JSON.parse(checkedBytes(file(root,p,'manifest.json'),p.manifest,1024*1024));
  checkedBytes(file(root,p,'result.json.gz'),p.rg,12*1024*1024);
  checkedBytes(file(root,p,'journal.jsonl.gz'),p.jg,6*1024*1024);
  entries[name]={manifest,p};
 }
 return entries;
}
function replay(root,e,fn){
 const {p}=e,r=fn(file(root,p,'result.json.gz'),p.rg,p.rr,file(root,p,'journal.jsonl.gz'),p.jg,p.jr);
 ok(r.fixture===false&&r.failure===null&&r.manifestSHA256===p.manifest&&r.projection?.canonicalRecheckMatched===true,'actual_archive_replay_required');return r;
}
function feeFacts(a,m,tx){
 ok(a.status==='observed_historical_oracle_cost_reference_only'&&a.requests===9&&m.receiptReference.transactionHash===tx,'fee_scope_mismatch');
 flagsFalse(a,['operatorFeeKnown','privateSubmissionCostKnown','costPayerAssociationVerified','actualRouteGasVerified','transactionPrestateVerified','actualAllInCostVerified','settlementVerified','profitDetermined','currentVerified','candidateEligible','executable']);
 const r=a.projection.rows[0],ref=m.receiptReference;
 ok(a.projection.rows.length===1&&r.headRole==='event'&&r.blockHash===a.heads.event.hash&&r.blockHash===ref.receiptBlockHash&&
   eq(r.conversionAssumedTokenDecimals,{weth:18,usdc:6})&&ref.receiptOperatorFeeWei===null,'fee_block_or_basis_mismatch');
 const wei=uint(ref.receiptExecutionGasProductWei)+uint(ref.receiptL1FeeWei),wethPrice=uint(r.wethPrice),usdcPrice=uint(r.usdcPrice),den=usdcPrice*10n**12n;
 ok(wei===uint(ref.receiptGasSubsetWei)&&wei===uint(r.originalReceiptGasSubsetWei)&&wethPrice>0n&&den>0n,'fee_values_mismatch');
 const subset=(wei*wethPrice+den-1n)/den,residual=uint(ref.emittedResidualUsdcUnits);
 ok(subset===uint(r.originalReceiptGasSubsetReferenceUsdcUnits)&&residual===uint(r.emittedResidualUsdcUnits)&&residual-subset===signed(r.emittedResidualMinusFeeSubsetReferenceUsdcUnits),'fee_arithmetic_mismatch');
 return {blockHash:r.blockHash,blockNumber:a.heads.event.number,transactionHash:tx,receiptGasSubsetWei:String(wei),
  conditionalHistoricalReceiptFeeSubsetRawUsdcUnits:String(subset),emittedResidualRawUsdcUnits:String(residual),
  emittedResidualMinusConditionalKnownFeeSubsetRawUnits:String(residual-subset),conversionAssumedTokenDecimals:{weth:18,usdc:6},
  operatorFeeKnown:false,privateSubmissionCostKnown:false,costPayerAssociationVerified:false,oracleFeedFreshnessVerified:false,
  interpretation:'Original observed receipt execution plus L1 fee subset, conditional historical oracle conversion; not fees of any nominal endpoint route.'};
}
const admission=(reasonCodes)=>({status:'blocked',reasonCodes,localReplayAdmitted:false,executionAdmitted:false});
const sign=n=>n>0n?'positive':n<0n?'negative':'zero';
function hookedLane(a,m,fee,feeManifest){
 ok(a.status==='observed_historical_nominal_reference_only'&&a.requests===40&&a.projection.nominalQuoteOrigins===5&&a.projection.canonicalNominalQuoteRows===6,'hooked_scope_mismatch');
 flagsFalse(a,['transactionPrestateVerified','transactionBodyRootVerified','permissionlessSettlementVerified','tokenTransferBehaviorVerified','allInProfitVerified','profitDetermined','v3FullInputVerified','currentVerified','executable','executionAdmitted','hooklessEligible']);
 const ref=feeManifest.receiptReference,leg=m.fixedObservedLegs,principal=uint(leg.v3.amountIn),emittedOutput=uint(leg.v4.emittedAmountOut),sub=uint(fee.conditionalHistoricalReceiptFeeSubsetRawUsdcUnits);
 ok(m.chainId===8453&&m.anchors.event.hash===fee.blockHash&&m.anchors.event.blockNumber===fee.blockNumber&&m.anchors.event.parentHash===m.anchors.parent.hash&&BigInt(m.anchors.event.blockNumber)===BigInt(m.anchors.parent.blockNumber)+1n&&
   leg.v3.tokenIn===USDC&&leg.v4.tokenIn===m.poolKey.currency0&&m.poolKey.currency1===USDC&&m.poolKey.hooks!=='0x'+'0'.repeat(40)&&
   leg.v3.emittedAmountOut===leg.v4.amountIn&&principal===uint(ref.repaidUsdcUnits)&&emittedOutput===uint(ref.returnedUsdcUnits)&&emittedOutput-principal===uint(fee.emittedResidualRawUsdcUnits),'hooked_receipt_link_mismatch');
 const endpoints=['parent','event'].map(role=>{
  const q=a.projection.anchors[role],v3=q.v3,v4=q.v4Chained,observed=q.v4Observed;
  ok(q.blockHash===m.anchors[role].hash&&q.scope==='exact_block_end_not_transaction_prestate'&&
    q.v3FullInputVerified===false&&v3.v3FullInputVerified===false&&q.permissionlessSettlementVerified===false&&q.allInProfitVerified===false&&
    [v3,v4,observed].every(x=>x.status==='nominal_output_observed')&&
    v3.requestedInputRaw===leg.v3.amountIn&&v3.emittedOutputRaw===leg.v3.emittedAmountOut&&observed.emittedOutputRaw===leg.v4.emittedAmountOut&&observed.requestedInputRaw===leg.v4.amountIn&&
    v4.requestedInputRaw===v3.amountOut&&v4.fullSpecifiedSimulatedDeltaConditional===true,'hooked_endpoint_scope_mismatch');
  const nominal=uint(v4.amountOut),delta=nominal-principal;
  ok(delta===signed(v4.nominalOutputMinusRequestedV3InputRaw),'hooked_chained_arithmetic_mismatch');
  return {role,blockNumber:m.anchors[role].blockNumber,blockHash:q.blockHash,scope:q.scope,requestedUsdcRawUnits:String(principal),
   nominalV3IntermediateRawUnits:v3.amountOut,nominalChainedUsdcOutputRawUnits:String(nominal),nominalChainedDeltaRawUnits:String(delta),
   nominalDeltaMinusOriginalReceiptKnownFeeReferenceRawUnits:String(delta-sub),nominalDeltaSign:sign(delta),
   requestedInputConsumptionVerified:false,v4SimulatedSpecifiedDeltaConditional:true,...FLAGS};
 });
 const [p,e]=endpoints,change=signed(e.nominalChainedDeltaRawUnits)-signed(p.nominalChainedDeltaRawUnits);
 ok(p.nominalDeltaSign==='positive'&&e.nominalDeltaSign==='negative','hooked_sign_reversal_missing');
 return {lane:'nominal_endpoint_only',transactionHash:fee.transactionHash,sourceStatus:a.status,archivePinNames:['hooked','firstFee'],
  receiptFeeReference:fee,hookAddress:m.poolKey.hooks,poolId:m.poolKey.poolId,nominalQuoteOrigins:a.projection.nominalQuoteOrigins,
  logicalQuoteRows:a.projection.canonicalNominalQuoteRows,endpoints,endpointDeltaChangeRawUnits:String(change),nominalSignReversal:true,
  replayAdmission:admission(['block_end_not_transaction_prestate','v3_full_input_unverified','nonzero_hook_permissionless_settlement_unverified','endpoint_nominal_sign_reversal','original_receipt_fee_reference_not_route_cost','all_in_cost_unverified']),
  ...ALLIN,...FLAGS};
}
function altbcLane(a,m,fee,feeManifest){
 const p=a.projection;
 ok(a.status==='observed_historical_nominal_quote_reference_only'&&a.requests===57&&m.chainId===8453&&a.gates.nominalQuoteResponses===4&&p.lnExactCompiledHypothesisMatchedBoth===false&&p.independentlyVerifiedLibrarySourceRuntime===false,'altbc_scope_mismatch');
 flagsFalse(a,['transactionPrestateVerified','transactionBodyRootVerified','tokenTransferBehaviorVerified','lpBehaviorVerified','linkedLnIndependentlyAudited','permissionlessExecutionVerified','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable']);
 ok(eq(a.heads,m.heads)&&a.heads.event.transactionHash===fee.transactionHash&&a.heads.event.hash===fee.blockHash&&String(BigInt(a.heads.event.numberHex))===fee.blockNumber&&
  a.heads.event.parentHash===a.heads.parent.hash&&BigInt(a.heads.event.numberHex)===BigInt(a.heads.parent.numberHex)+1n&&
  feeManifest.receiptReference.fundingTransferUsdcUnits===feeManifest.receiptReference.repaymentTransferUsdcUnits,'altbc_receipt_link_mismatch');
 const residual=uint(fee.emittedResidualRawUsdcUnits),sub=uint(fee.conditionalHistoricalReceiptFeeSubsetRawUsdcUnits),rows=p.projectionRows;
 const endpoints=['parent','event'].map(role=>{
  const legs=['pool1','pool2'].map(pool=>{
   const r=rows[role+'_'+pool+'_simSwap'],observed=m.receiptAmounts[pool];
   ok(r.tokenIn===WETH&&r.tokenOut===USDC&&r.amountInRaw===observed.amountIn&&eq(r.observedReceipt,observed)&&r.outputNetOfFees===true&&
    r.feeToken===USDC&&r.lpFeeAmountYRaw==='0'&&r.protocolFeeAmountYRaw==='0'&&r.exactReceiptComparisonQualified===false&&r.exactReceiptOutputAndFeeMatch===null&&
    rows[role+'_'+pool+'_code'].matchedReviewedStaticReconstruction===true,'altbc_leg_scope_mismatch');
   const nominal=uint(r.amountOutRaw),emitted=uint(observed.amountOut),delta=nominal-emitted;
   ok(delta===signed(r.receiptOutputDeltaRaw),'altbc_leg_arithmetic_mismatch');
   return {pool,observedWethInputRawUnits:r.amountInRaw,observedReceiptOutputRawUsdcUnits:String(emitted),nominalOutputRawUsdcUnits:String(nominal),nominalMinusReceiptOutputRawUnits:String(delta),exactReceiptComparisonQualified:false};
  });
  const code=rows[role+'_ln_code'];
  ok(code.exactCompiledHypothesisMatched===false&&code.identityOrBehaviorNotProven===true,'altbc_ln_boundary_mismatch');
  const combined=legs.reduce((n,l)=>n+signed(l.nominalMinusReceiptOutputRawUnits),0n),sensitivity=residual+combined;
  ok(combined<0n&&sensitivity<0n,'altbc_sensitivity_boundary_missing');
  return {role,blockNumber:String(BigInt(a.heads[role].numberHex)),blockHash:a.heads[role].hash,scope:'two_partial_leg_outputs_at_exact_block_end_not_transaction_prestate',legs,
   combinedNominalMinusReceiptOutputRawUnits:String(combined),substitutedResidualIfAllOtherTermsFixedRawUnits:String(sensitivity),
   substitutedResidualMinusOriginalReceiptKnownFeeReferenceRawUnits:String(sensitivity-sub),partialLegSubstitutionOnly:true,
   linkedLnRuntimeKeccak256:code.keccak256,linkedLnFullRuntimeSourceMatched:false,...FLAGS};
 });
 return {lane:'partial_leg_sensitivity',transactionHash:fee.transactionHash,sourceStatus:a.status,archivePinNames:['altbc','secondFee'],receiptFeeReference:fee,
  nominalQuoteOrigins:4,partialLegRows:4,endpoints,linkedLnIndependentSourceRuntimeVerified:false,
  replayAdmission:admission(['block_end_not_transaction_prestate','partial_leg_substitution_not_complete_route','linked_ln_runtime_exact_source_match_withheld','token_transfer_and_lp_behavior_unverified','permissionless_execution_unverified','original_receipt_fee_reference_not_route_cost','all_in_cost_unverified']),
  ...ALLIN,...FLAGS};
}
export function buildHistoricalEndpointAdmissionReview({evidenceRoot=new URL('../docs/evidence/',import.meta.url)}={}){
 const e=preflight(evidenceRoot);
 const first=replay(evidenceRoot,e.firstFee,replayFirstFee),second=replay(evidenceRoot,e.secondFee,replaySecondFee);
 const hooked=replay(evidenceRoot,e.hooked,replayHooked),altbc=replay(evidenceRoot,e.altbc,replayAltbc);
 const f1=feeFacts(first,e.firstFee.manifest,TX_FIRST),f2=feeFacts(second,e.secondFee.manifest,TX_SECOND);
 const h=hookedLane(hooked,e.hooked.manifest,f1,e.firstFee.manifest),s=altbcLane(altbc,e.altbc.manifest,f2,e.secondFee.manifest);
 // Consecutive endpoint relation is a shared historical context, not proof
 // the first transaction caused the second's state or complete market recall.
 ok(h.endpoints[1].blockHash===s.endpoints[0].blockHash&&altbc.heads.parent.transactionHash===TX_FIRST,'cross_study_anchor_mismatch');
 return {schemaVersion:1,sourceType:'offline_actual_historical_endpoint_admission_review',mode:'historical_research_only',
  asOfUtc:[first.finishedAt,second.finishedAt,hooked.finishedAt,altbc.finishedAt].sort().at(-1),chainId:8453,archivePins:structuredClone(PINS),
  provenance:{actualArchiveReplays:4,originRequestsReplayed:{hooked:hooked.requests,altbc:altbc.requests,firstFee:first.requests,secondFee:second.requests},newOriginRequests:0},
  counts:{selectedHistoricalStudies:2,admittedCandidates:0,localReplaysAdmitted:0,executableRows:0,eligibleOpportunityDenominator:null,profitVerifiedDenominator:null},
  lanes:[h,s],...ALLIN,...FLAGS,
  notice:'Two fixed exploratory historical studies, not a route-evidence or profitability population. Hooked nominal chained outputs and ALTBC partial-leg substitution differ in scope. Historical fee subset comparisons are conditional arithmetic against original receipt references, not hypothetical route gas estimates, all-in profit, current signals or executable opportunity. No admission to canonical event-state, route gate or fork execution.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{if(process.argv.length!==2)throw Error();console.log(JSON.stringify(buildHistoricalEndpointAdmissionReview(),null,2));}
 catch{console.error('Fixed historical endpoint admission review unavailable');process.exitCode=1;}
}
