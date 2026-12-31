// Fixed historical V4 quoter research contract. No network, execution, or signing.
// Source: docs/V4_QUOTER_SOURCE_REFERENCE.md. Exact-source/compiler identity and
// settled input are not independently established by a nominal return.
import {Interface} from 'ethers';
import {V4_KEYS,V4_TOKENS} from './v4-identity-state.mjs';

const ensure=(condition,reason)=>{if(!condition)throw Error(reason)};
const equalKeys=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const INT128_MAX=(1n<<127n)-1n;
export const V4_QUOTER='0xe1a6c5803e3c44368b171bd680c7d32dfc92ca47';
export const V4_QUOTE_HEAD=Object.freeze({number:'77557043',hash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',parentHash:'0x8cea2179ec35101ed4f20f4ad970fcffbdc692f5f6e1984d0c57c036b05a7eaf'});
export const V4_QUOTER_ABI=new Interface([
 'function quoteExactInputSingle(((address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) poolKey,bool zeroForOne,uint128 exactAmount,bytes hookData) params) returns(uint256 amountOut,uint256 gasEstimate)'
]);
ensure(V4_QUOTER_ABI.getFunction('quoteExactInputSingle').selector==='0xaa9d21cb','v4_quoter_selector_mismatch');
// Predeclared nonadaptive dollar-principal grid, including the prior illustrative
// threshold near $12.42. These are observations, never recommended trade sizes.
export const V4_STUDY_SIZES_UNITS=Object.freeze(['10000','100000','1000000','10000000','12500000','20000000','50000000','100000000']);
const A=V4_KEYS[2],B=V4_KEYS[3],keys=[A,B];
ensure(keys.every(k=>k.currency0===V4_TOKENS.USDC&&k.currency1===V4_TOKENS.cbBTC)&&A.fee===100&&A.tickSpacing===1&&B.fee===500&&B.tickSpacing===10,'v4_quoter_key_mismatch');
export const V4_QUOTE_ROWS=Object.freeze(V4_STUDY_SIZES_UNITS.flatMap(principalUnits=>[
 Object.freeze({rowId:`${principalUnits}:500-100`,principalUnits,order:Object.freeze([B.poolId,A.poolId])}),
 Object.freeze({rowId:`${principalUnits}:100-500`,principalUnits,order:Object.freeze([A.poolId,B.poolId])})
]));
export const V4_QUOTE_MAX_GAS_UNITS='5000000';
// At most one cbBTC as accepted leg-1 output or leg-2 nominal input. Not a
// prediction of legitimate output or usable liquidity. A canonical raw return
// above this cap is retained as unavailable, but no leg 2 may be constructed.
export const V4_QUOTE_MAX_CBBTC_INPUT_UNITS='100000000';
export const V4_ASSUMPTIONS=Object.freeze({loanFeeBps:'5',loanFeeRounding:'ceil_for_illustrative_cost_only',gasReserveUsdcUnits:'50000',basis:'prior illustrative 5 bps loan and $0.05 reserve, not measured/verified at this historical block'});
function readAmount(value,max,reason){
 ensure(typeof value==='string'&&/^[1-9][0-9]{0,38}$/.test(value)&&BigInt(value)<=max,reason);
 return BigInt(value);
}
export function v4QuoteSpec(rowId,legIndex,priorOutputUnits=null){
 const row=V4_QUOTE_ROWS.find(r=>r.rowId===rowId);
 ensure(row&&[0,1].includes(legIndex),'v4_quote_row_or_leg_out_of_scope');
 const key=keys.find(k=>k.poolId===row.order[legIndex]);
 const zeroForOne=legIndex===0;
 ensure(!zeroForOne||priorOutputUnits===null,'v4_first_leg_prior_output_forbidden');
 const amount=zeroForOne?readAmount(row.principalUnits,INT128_MAX,'v4_principal_out_of_range'):
  readAmount(priorOutputUnits,BigInt(V4_QUOTE_MAX_CBBTC_INPUT_UNITS),'v4_chained_input_out_of_range');
 // Only fixed ERC20 pair, fixed fee/spacing, zero hook and empty extra data.
 const data=V4_QUOTER_ABI.encodeFunctionData('quoteExactInputSingle',[[[key.currency0,key.currency1,key.fee,key.tickSpacing,key.hooks],zeroForOne,amount,'0x']]);
 return {method:'eth_call',params:[{to:V4_QUOTER,data,gas:'0x4c4b40'},V4_QUOTE_HEAD.hash],rowId,legIndex,poolId:key.poolId,inToken:zeroForOne?key.currency0:key.currency1,outToken:zeroForOne?key.currency1:key.currency0,amountInUnits:String(amount)};
}
export function decodeV4QuoteOutput(raw,legIndex=0){
 ensure([0,1].includes(legIndex),'v4_quote_leg_out_of_scope');
 ensure(typeof raw==='string'&&/^0x[0-9a-fA-F]{128}$/.test(raw),'v4_quote_output_abi_length_or_hex');
 const result=V4_QUOTER_ABI.decodeFunctionResult('quoteExactInputSingle',raw);
 ensure(V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',result).toLowerCase()===raw.toLowerCase(),'v4_quote_output_noncanonical_abi');
 const [output,gas]=result;
 ensure(output>0n&&output<=INT128_MAX,'v4_quote_output_out_of_signed_range');
 ensure(legIndex!==0||output<=BigInt(V4_QUOTE_MAX_CBBTC_INPUT_UNITS),'v4_quote_first_leg_output_cap_exceeded');
 ensure(gas>0n&&gas<=BigInt(V4_QUOTE_MAX_GAS_UNITS),'v4_quote_simulated_gas_out_of_range');
 return {outputUnits:String(output),simulatedGasUnits:String(gas)};
}
const ERROR_CODES=new Set(['rpc_error','timeout','provider_unavailable','malformed_result','revert','withheld','transport_error','response_error','request_error','invalid_response','aborted','bound','unavailable']);
function sameSpec(actual,expected){
 if(!equalKeys(actual,Object.keys(expected)))return false;
 if(!Object.keys(expected).filter(k=>k!=='params').every(k=>actual[k]===expected[k]))return false;
 const a=actual.params,b=expected.params;
 return Array.isArray(a)&&a.length===2&&a[1]===b[1]&&equalKeys(a[0],['to','data','gas'])&&a[0].to===b[0].to&&a[0].data===b[0].data&&a[0].gas===b[0].gas;
}
function decodeObservation(observation,spec,proof){
 const hasResult=observation&&Object.hasOwn(observation,'result');
 ensure(equalKeys(observation,['spec',hasResult?'result':'error']),'v4_quote_observation_shape');
 ensure(sameSpec(observation.spec,spec),'v4_quote_observation_spec_mismatch');
 if(!hasResult){
  // Never retain arbitrary error strings, nested revert bytes, caller URLs, or
  // tokens. Classification is finite; unknown errors must map to unavailable.
  ensure(ERROR_CODES.has(observation.error),'v4_quote_error_class_unknown');
  return {status:'unavailable',reason:observation.error,rawResult:null,outputUnits:null,simulatedGasUnits:null,sourceBackedSimulatedFullInputDelta:false,settledInputVerified:false};
 }
 if(typeof observation.result!=='string'||!/^0x[0-9a-fA-F]{128}$/.test(observation.result)){
  return {status:'unavailable',reason:'invalid_canonical_output',rawResult:null,outputUnits:null,simulatedGasUnits:null,sourceBackedSimulatedFullInputDelta:false,settledInputVerified:false};
 }
 try{
  const o=decodeV4QuoteOutput(observation.result,spec.legIndex);
  return {status:'historical_nominal_simulated_output',reason:null,rawResult:observation.result.toLowerCase(),...o,sourceBackedSimulatedFullInputDelta:proof,settledInputVerified:false};
 }catch(error){
  const reason=error?.message==='v4_quote_first_leg_output_cap_exceeded'?'first_leg_output_cap_exceeded':'invalid_output_amount_or_gas';
  return {status:'unavailable',reason,rawResult:observation.result.toLowerCase(),outputUnits:null,simulatedGasUnits:null,sourceBackedSimulatedFullInputDelta:false,settledInputVerified:false};
 }
}
function costProjection(principal,returned){
 const p=BigInt(principal),o=BigInt(returned),gross=o-p;
 const fee=(p*BigInt(V4_ASSUMPTIONS.loanFeeBps)+9999n)/10000n;
 return {closingOutputUnits:String(o),grossDeltaUnits:String(gross),illustrativeLoanFeeUnits:String(fee),illustrativeAfterLoanDeltaUnits:String(gross-fee),illustrativeGasReserveUsdcUnits:V4_ASSUMPTIONS.gasReserveUsdcUnits,illustrativeAfterCostsDeltaUnits:String(gross-fee-BigInt(V4_ASSUMPTIONS.gasReserveUsdcUnits)),illustrativeZeroLoanFeeAfterReserveDeltaUnits:String(gross-BigInt(V4_ASSUMPTIONS.gasReserveUsdcUnits))};
}
// Ordered prefix only: each row's first leg followed by its exact chained
// second leg if first output is positive, canonical, and within the cap.
// Provider gaps are explicit and no observations may replace failed legs.
export function projectV4QuoteStudy(observations,{quoterIdentityVerified=false}={}){
 ensure(Array.isArray(observations)&&observations.length<=2*V4_QUOTE_ROWS.length,'v4_quote_observation_cap');
 ensure(typeof quoterIdentityVerified==='boolean','v4_quote_identity_flag');
 let i=0;
 const rows=V4_QUOTE_ROWS.map(row=>{
  const base={...row,firstLeg:null,secondLeg:null,status:'not_observed',costProjection:null,eligible:false,executable:false};
  if(i>=observations.length)return base;
  const firstSpec=v4QuoteSpec(row.rowId,0),firstLeg={spec:firstSpec,...decodeObservation(observations[i++],firstSpec,quoterIdentityVerified)};
  const first={...base,firstLeg,status:'first_leg_unavailable'};
  if(firstLeg.outputUnits===null)return first;
  if(i>=observations.length)return {...first,status:'second_leg_not_observed'};
  const secondSpec=v4QuoteSpec(row.rowId,1,firstLeg.outputUnits),secondLeg={spec:secondSpec,...decodeObservation(observations[i++],secondSpec,quoterIdentityVerified)};
  if(secondLeg.outputUnits===null)return {...first,secondLeg,status:'second_leg_unavailable'};
  return {...first,secondLeg,status:'historical_two_leg_nominal_outputs',costProjection:costProjection(row.principalUnits,secondLeg.outputUnits)};
 });
 ensure(i===observations.length,'v4_quote_extra_observations');
 return {schemaVersion:1,head:V4_QUOTE_HEAD,quoteModel:'two separately reverted historical single-hop nominal simulations, not atomic route execution',quoterRuntimeIdentityVerified:quoterIdentityVerified,sourceBytecodeEquivalence:false,independentlyVerifiedInitialized:false,tokenBehaviorVerified:false,settledInputVerified:false,realExecutionFeesVerified:false,loanAvailabilityVerified:false,currentVerified:false,candidateEligible:false,executable:false,assumptions:V4_ASSUMPTIONS,maxOriginQuoteReads:2*V4_QUOTE_ROWS.length,observedQuoteReads:observations.length,rows};
}
