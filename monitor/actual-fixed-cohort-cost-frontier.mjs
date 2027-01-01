// Archive-only economic arithmetic for the fixed seven broad receipt-pattern cases.
// No transport, quote request, trade, admission change, or inference of actual profit.
import {readSevenTransferObservations} from './base-seven-candidate-transfer-observations.mjs';
import {readVerifiedEvidence as readFirst} from './candidate-first-cycle-fee-reference-runner.mjs';
import {readVerifiedEvidence as readSecond} from './candidate-second-cycle-fee-reference-runner.mjs';
import {weiToUsdcUnits} from './costs.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const pins=Object.freeze([
 Object.freeze({name:'first', manifest:'745feb590b2692d2f52ff83f2034158177b7407bfb43b2e609b4ee9f51c80a56', rg:'230ac0abef1f7f590b1e7aeaf6418e6263b9738bb96f5499b282298b02242cb3',rr:'543d353469ca943c5779d81797d8b025e3e1bf53c0a928d3c76b96b86bff5c8a',jg:'4bfa9621f8e1d3ba4f664e73218b9051692284a1ef90f99b18de88e27c3e8766',jr:'2506bf17407b7d9fc4d56d9da320ea5a7905142139d83b0d100e7d731f7b54f9',hash:'0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891'}),
 Object.freeze({name:'second',manifest:'baffb9d44df61ff78a3fa7c540e02e87f70f6179895563fac88104f93990c059',rg:'2ec1013cfdd68445dca250d9d051aae17b3e63ad3ee8271227d1fe3e1d569434',rr:'fe98d6b0a93ad93e8b7aff6c0c82261108e8dfd196396834e5de54de2a76fdaa',jg:'9b640c120ae0e2c2e384020032337313a619879e51a7c5f2f7ebf827b39e0ac1',jr:'80c71dc13aec6e7b74ffc433d028a3c7f4f9492580d83222fc766f39075ea6b6',hash:'0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86'})
]);
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',WETH='0x4200000000000000000000000000000000000006';
const SHA=x=>createHash('sha256').update(x).digest('hex');
const ok=(x,r)=>{if(!x)throw Error(r)};
const as=x=>{ok(typeof x==='string'&&/^(0|[1-9][0-9]*)$/.test(x),'invalid_unsigned_decimal');return BigInt(x)};
const exactRatio=(n,d)=>{ok(d>0n,'invalid_denominator');return {numerator:String(n),denominator:String(d)}};
const signedFlags=Object.freeze({actualAllInCostVerified:false,actualBalanceChangesVerified:false,actualSettlementVerified:false,ownershipVerified:false,costPayerAssociationVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
const forbiddenReferenceFlags=['operatorFeeKnown','costPayerAssociationVerified','privateSubmissionCostKnown','actualAllInCostVerified','transactionPrestateVerified','settlementVerified','profitDetermined','candidateEligible','executable','currentVerified','tokenDecimalsVerified','ownershipVerified'];

function readOracleReference(row,pin,reader){
 const f=n=>new URL('../docs/evidence/base-2026-12-31-candidate-'+pin.name+'-cycle-fee-reference-'+n,import.meta.url);
 ok(SHA(readFileSync(f('manifest.json')))===pin.manifest,'fee_manifest_pin');
 const a=reader(f('result.json.gz'),pin.rg,pin.rr,f('journal.jsonl.gz'),pin.jg,pin.jr);
 ok(a.fixture===false&&a.requests===9&&a.failure===null&&a.manifestSHA256===pin.manifest&&a.projection.canonicalRecheckMatched===true&&a.projection.rows.length===1,'fee_archive_scope');
 ok(forbiddenReferenceFlags.every(k=>a[k]===false),'fee_reference_claim_widened');
 const r=a.projection.rows[0];
 ok(row.transactionHash===pin.hash&&r.blockHash===row.blockHash&&r.originalReceiptGasSubsetWei===row.feeReference.sumWei&&r.conversionAssumedTokenDecimals.weth===18&&r.conversionAssumedTokenDecimals.usdc===6&&r.baseCurrency==='USD'&&r.currencyUnit==='100000000','fee_archive_row_mismatch');
 const weth=as(r.wethPrice),usdc=as(r.usdcPrice);
 ok(weth>0n&&usdc>0n,'fee_oracle_price_invalid');
 return {r,weth,usdc};
}

// For ceil(wei * numerator / denominator), the exact last affordable wei
// is floor(raw budget * denominator / numerator). Strictly positive raw
// arithmetic requires at least one remaining unit. These are thresholds,
// not estimates of additional fees, and never account for unknown fee payer.
function frontier(residual,observedWei,numerator,denominator,feeRaw){
 ok(residual>0n&&numerator>0n&&denominator>0n,'frontier_domain');
 const breakEvenWei=residual*denominator/numerator;
 const strictlyPositiveWei=(residual-1n)*denominator/numerator;
 const difference=residual-feeRaw;
 const ceil=n=>(n*numerator+denominator-1n)/denominator;
 ok(ceil(observedWei)===feeRaw&&ceil(breakEvenWei)<=residual&&ceil(breakEvenWei+1n)>residual&&ceil(strictlyPositiveWei)<=residual-1n&&ceil(strictlyPositiveWei+1n)>residual-1n,'frontier_boundary');
 return {conditionalResidualRaw:String(residual),convertedObservedFeeSubsetRaw:String(feeRaw),residualMinusKnownFeeSubsetRaw:String(difference),observedFeeSubsetWei:String(observedWei),
  conversionRawUnitsPerWei:exactRatio(numerator,denominator),
  maxTotalFeeWeiNonnegativeRawArithmetic:String(breakEvenWei),
  maxTotalFeeWeiStrictlyPositiveRawArithmetic:String(strictlyPositiveWei),
  signedAdditionalFeeWeiHeadroomNonnegativeRawArithmetic:String(breakEvenWei-observedWei),
  signedAdditionalFeeWeiHeadroomStrictlyPositiveRawArithmetic:String(strictlyPositiveWei-observedWei),
  feeSubsetShareOfResidual:exactRatio(feeRaw,residual),
  strictPositiveArithmeticAtObservedFeeSubset:difference>0n};
}
function bpsDenominator(kind,raw,residual,difference){
 return {kind,rawDenominator:String(raw),emittedResidualBps:exactRatio(residual*10000n,raw),afterFeeSubsetArithmeticBps:exactRatio(difference*10000n,raw),interpretation:'Same-address transfer magnitude denominator; not capital return, exposure or a scale estimate.'};
}
function usdcFrontier(row,pin,reader,caseIndex){
 const {r,weth,usdc}=readOracleReference(row,pin,reader);
 const observedWei=as(row.feeReference.sumWei),residual=as(r.emittedResidualUsdcUnits),feeRaw=weiToUsdcUnits(observedWei,weth,usdc);
 ok(r.originalReceiptGasSubsetReferenceUsdcUnits===String(feeRaw)&&r.emittedResidualMinusFeeSubsetReferenceUsdcUnits===String(residual-feeRaw),'fee_arithmetic_mismatch');
 const observedFlow=row.actorRows.find(a=>a.token===USDC);
 const denominatorRows=[];
 let residualAttribution;
 if(caseIndex===0){
  const s=row.fixedCycleShape,repayment=as(s.repaidUSDCAddressRaw);
  ok(as(s.returnedUSDCAddressRaw)-repayment===residual&&s.actorResidualUSDCAddressRaw===String(residual)&&observedFlow?.rawNetEmittedUnits===String(residual),'first_residual_mismatch');
  residualAttribution='outer_recipient_emitted_net_residual';
  denominatorRows.push(bpsDenominator('emitted_first_leg_repayment',repayment,residual,residual-feeRaw));
 }else{
  const at=index=>row.transfers.find(t=>t.index===index);
  const forwarded=at(80),funding=at(63),repayment=at(81),spends=[at(65),at(68)],returns=[at(74),at(79)];
  ok(observedFlow?.rawNetEmittedUnits==='0'&&forwarded?.token===USDC&&forwarded.from===row.providerOuterTo&&forwarded.to!==row.providerOuterTo&&as(forwarded.rawAmount)===residual,'second_forwarded_residual_mismatch');
  ok(funding?.token===USDC&&repayment?.token===USDC&&funding.to===row.providerOuterTo&&repayment.from===row.providerOuterTo&&funding.from===repayment.to&&funding.rawAmount===repayment.rawAmount,'second_financing_shape');
  ok(spends.every(t=>t?.token===USDC&&t.from===row.providerOuterTo)&&returns.every(t=>t?.token===USDC&&t.to===row.providerOuterTo),'second_swap_shape');
  const grossSpend=spends.reduce((s,t)=>s+as(t.rawAmount),0n),grossReturn=returns.reduce((s,t)=>s+as(t.rawAmount),0n);
  ok(grossReturn-grossSpend===residual,'second_spend_residual');
  residualAttribution='forwarded_emitted_residual_to_distinct_address_outer_recipient_net_zero';
  denominatorRows.push(bpsDenominator('sum_emitted_swap_spends',grossSpend,residual,residual-feeRaw),bpsDenominator('emitted_financing_transfer',as(funding.rawAmount),residual,residual-feeRaw));
 }
 return {comparisonKind:'conditional_usdc_address_oracle_ratio',residualAttribution,feeOracle:{blockHash:row.blockHash,wethPriceRaw:String(weth),usdcPriceRaw:String(usdc),currencyUnit:r.currencyUnit,assumedNativeDecimals:18,assumedUsdcDecimals:6,blockEndNotPrestate:true,feedFreshnessVerified:false},
  frontier:frontier(residual,observedWei,weth,usdc*10n**12n,feeRaw),denominatorRows};
}

export function readActualFixedCohortCostFrontier(){
 const cohort=readSevenTransferObservations();
 ok(cohort.selectedCandidates===7&&cohort.verifiedCandidates===7&&cohort.rows.length===7&&cohort.economicDenominator===null&&cohort.allInProfitVerified===false,'cohort_scope');
 const rows=cohort.rows.map((row,i)=>{
  ok(row.feeReference.operatorFeeWei===null&&row.feeReference.feeMetadataReceiptRootCommitted===false&&row.allInProfitVerified===false,'cohort_fee_scope');
  let comparison;
  if(i===0||i===1)comparison=usdcFrontier(row,pins[i],i===0?readFirst:readSecond,i);
  else if(i===3||i===6){
   const residual=as(row.actorRows.find(r=>r.token===WETH)?.rawNetEmittedUnits),fee=as(row.feeReference.sumWei);
   const f=frontier(residual,fee,1n,1n,fee);
   ok(f.residualMinusKnownFeeSubsetRaw===row.conditionalWrappedNativeFeeSubsetDifferenceRaw,'wrapped_arithmetic_mismatch');
   comparison={comparisonKind:'conditional_wrapped_native_1_to_1_no_oracle',residualAttribution:'outer_recipient_emitted_weth_address_net_residual',feeOracle:null,frontier:f,denominatorRows:[]};
  }else{
   const reason=i===2?'negative_emitted_weth_address_flow_not_complete_balance_accounting':i===4?'no_qualifying_actor_transfer_not_zero_balance':'zero_emitted_usdc_address_flow_not_verified_settlement';
   comparison={comparisonKind:'withheld',reason,residualAttribution:null,feeOracle:null,frontier:null,denominatorRows:[]};
  }
  return {transactionHash:row.transactionHash,blockHash:row.blockHash,blockNumber:row.blockNumber,transactionIndex:row.transactionIndex,
   actorRows:row.actorRows,feeReference:row.feeReference,comparison,...signedFlags};
 });
 return {schemaVersion:1,sourceType:'actual_archive_backed_fixed_cohort_conditional_fee_frontier',receiptArchivePins:cohort.archivePins,oracleArchivePins:pins,selectedCases:rows.length,conditionalComparedCases:rows.filter(r=>r.comparison.frontier!==null).length,
  withheldCases:rows.filter(r=>r.comparison.frontier===null).length,strictPositiveConditionalArithmeticCases:rows.filter(r=>r.comparison.frontier?.strictPositiveArithmeticAtObservedFeeSubset===true).length,
  economicallyVerifiedCases:0,economicDenominator:null,rows,feeSubsetOnly:true,operatorFeeKnown:false,privateSubmissionCostKnown:false,financingCostVerified:false,capacityVerified:false,marketRecallDetermined:false,...signedFlags};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) console.log(JSON.stringify(readActualFixedCohortCostFrontier(),null,2));
