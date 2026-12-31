// Historical nominal token holding ceiling; no quote or execution inference.
import {readVerifiedEvidence} from './curve-ng-stage-b2-runner.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-stage-b2-';
const pins=Object.freeze({result:'a77a98f0d48e710433829d7630fece864bb120d50aaeb883962dc0c4ac77859a',journal:'007bea07eecf8f17822a6165be70537e1f3e5630e968b73f942ebcffaa7ed9d3'});
const a=readVerifiedEvidence(new URL(prefix+'result.json.gz',dir),pins.result,new URL(prefix+'journal.jsonl.gz',dir),pins.journal);
const ok=(x,r)=>{if(!x)throw Error(r)},uint=x=>typeof x==='string'&&/^\d+$/.test(x)&&BigInt(x)<2n**256n;
const limitations=Object.freeze(['single_pool_output_token_only','same_historical_state_without_intervening_liquidity_injection','actual_token_balance_must_be_truthful','ordinary_transfer_cannot_credit_more_than_debited','no_mint_rebase_callback_or_external_output_funding','does_not_establish_swap_success_or_consumed_input','different_token_units_not_value_or_profit']);
const noExecution={currentVerified:false,sourceBytecodeEquivalent:false,usableLiquidityInferred:null,quoteAttempted:false,amountOutQuoted:null,profit:null,candidateEligible:false,executable:false};
export function conditionalHoldingCap({holdingUnits,scopeConfirmed}={}){
 if(scopeConfirmed!==true||!uint(holdingUnits))return {status:'withheld_holding_unknown_or_scope',nominalOutputHoldingCapUnits:null,...noExecution};
 return {status:'conditional_nominal_output_holding_cap',nominalOutputHoldingCapUnits:BigInt(holdingUnits).toString(),conditions:[...limitations],...noExecution};
}
export function replayHoldingCaps(){
 ok(a.status==='observed_reserve_configuration_only'&&a.canonicalRecheckMatched&&a.requests===74&&a.rows.length===8,'source_scope');
 const rows=a.rows.flatMap(r=>{
  const order=r.tokenOrder,pairTokens=r.pair==='USDC/USDbC'?['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca']:['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42'];
  return [pairTokens,[pairTokens[1],pairTokens[0]]].flatMap(([tokenIn,tokenOut],direction)=>['10000000','1000000000'].map(inputUnits=>{
   const index=order.indexOf(tokenOut),scope=r.status==='reserve_configuration_getters_observed_requires_source_review'&&r.pair==='USDC/USDbC'&&r.accounting?.length===2&&r.accounting[index]?.coin===tokenOut&&r.accounting[index].classification==='observed_equal';
   const cap=conditionalHoldingCap({holdingUnits:r.values.tokenHoldings?.[index],scopeConfirmed:scope});
   return {poolAddress:r.poolAddress,pair:r.pair,index:r.index,direction,tokenIn,tokenOut,inputUnits,inputDecimals:6,outputDecimals:6,underlyingObservationStatus:r.status,...cap,scopeReceiptIds:[...r.receiptIds],inputConsumptionVerified:false,
    nominalOutputCapBelowInputQuantity:cap.nominalOutputHoldingCapUnits===null?null:BigInt(cap.nominalOutputHoldingCapUnits)<BigInt(inputUnits),sameTokenOrEconomicComparison:false};
  }));
 });
 ok(rows.length===32,'fixed_denominator');
 const numeric=rows.filter(r=>r.nominalOutputHoldingCapUnits!==null);
 return {schemaVersion:1,sourceType:'actual_historical_receipt_derived_conditional_ceiling',sourcePins:pins,head:a.head,rows,counts:{planned:rows.length,conditionalHoldingCaps:numeric.length,withheld:rows.length-numeric.length,capBelowInputQuantity:numeric.filter(r=>r.nominalOutputCapBelowInputQuantity).length},conditions:[...limitations],...noExecution};
}
