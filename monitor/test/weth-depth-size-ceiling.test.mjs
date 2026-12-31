import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeMixedDepth,necessaryPositiveInterval} from '../weth-depth-size-ceiling.mjs';

test('strict integer necessary intervals equal exhaustive arithmetic on small domains',()=>{
 for(const A of [2n,12n,100n,123n])for(const B of [2n,10n,50n])for(const C of [1n,2n,7n])for(const bps of [0n,5n,1000n])for(const g of [0n,1n,12n]){
  const actual=[];for(let q=1n;q<=99n;q++)if(10000n*A*q>((10000n+bps)*q+10000n*g)*(B+C*q))actual.push(q.toString());
  assert.deepEqual(necessaryPositiveInterval({A,B,C},bps,g,1n,99n),actual.length?[actual[0],actual.at(-1)]:null);
 }
});
const base={scope:'same_hash_verified_identity_conditional_zero_basic_fee',headHash:'0x'+'a'.repeat(64),
 tokenOrder:['WETH18','nativeUSDC6'],sqrtPriceX96:'3238753378371084000000000',reserve0:'1593156355605670463243',reserve1:'2617146663074',
 feePips:500,premiumReferenceBps:'5',assumedReserveUsdcUnits:'50000',domain:['10000000','10000000000'],principalUnits:['10000000','1000000000','5000000000','10000000000'],
 actualAeroFeeUnknown:true,sourceBytecodeEquivalent:false,exactQuoteAttempted:false,currentVerified:false,executable:false};
test('both mixed directions keep optimistic conditional saturation distinct from execution',()=>{
 for(const order of ['UNI_AERO','AERO_UNI']){
  const a=analyzeMixedDepth({...base,order});assert.equal(a.cases.length,3);
  assert.equal(a.actualAeroFeeUnknown,true);assert.equal(a.actualExecutionGasUsdcUnits,null);assert.equal(a.loanAvailability,'unknown');assert.equal(a.executable,false);
  const [{A,B,C}]=[a.continuousUpperCoefficients];for(const scenario of a.cases)for(const row of scenario.rows){
   const q=BigInt(row.principalUnits),u=BigInt(row.conditionalReturnedUpperUsdcUnits);
   assert.ok(u*(BigInt(B)+BigInt(C)*q)<=BigInt(A)*q);
   if(scenario.necessaryPositiveInterval===null)assert.equal(row.status,'conditional_excluded');
   else if(q<BigInt(scenario.necessaryPositiveInterval[0])||q>BigInt(scenario.necessaryPositiveInterval[1]))assert.equal(row.status,'conditional_excluded');
  }
 }
});
test('unverified scope, inverted tokens and duplicate principal are withheld',()=>{
 for(const delta of [{scope:'unknown'},{sourceBytecodeEquivalent:true},{currentVerified:true},{tokenOrder:['nativeUSDC6','WETH18']},{actualAeroFeeUnknown:false},{principalUnits:['10000000','10000000']},{reserve0:'0'},{order:'OTHER'}]){
  assert.throws(()=>analyzeMixedDepth({...base,order:'UNI_AERO',...delta}),/Unsupported depth ceiling input/);
 }
});

import {analyzeContextualAeroFirstFee} from '../weth-depth-size-ceiling.mjs';
test('observed contextual fee bound is confined to exact reserve and amount context',()=>{
 const depth={...base,order:'AERO_UNI'},block={head:{hash:base.headHash},canonicalRecheckMatched:true,status:'observed_contextual_fee_only',
 context:{amountIn0Units:'0',amountIn1Units:'1000000000',reserve0:base.reserve0,reserve1:base.reserve1},
 feeObservations:[
  {role:'base_fee_zero_sender',feeBps:'30',mevFeeBps:null,toxic:null},
  {role:'total_fee_zero_sender',feeBps:'30',mevFeeBps:'0',toxic:false},
  {role:'total_fee_metaquoter_sender_argument',feeBps:'30',mevFeeBps:'0',toxic:false}],
 interpretation:{equalBaseZeroMeta:true,zeroAndMetaMevFree:true,zeroAndMetaToxicFree:true,actualEffectiveExecutionFeeVerified:false,exactQuoteAttempted:false}};
 const a=analyzeContextualAeroFirstFee(depth,block);
 assert.equal(a.conditionalBasicFeeFloorUnits,'3000000');assert.equal(a.nominalPrincipalUsdcUnits,'1000000000');
 assert.equal(a.actualEffectiveExecutionFeeVerified,false);assert.equal(a.executable,false);
 const diff=structuredClone(block);diff.feeObservations[2].feeBps='15';assert.throws(()=>analyzeContextualAeroFirstFee(depth,diff),/Unsupported/);
 const toxic=structuredClone(block);toxic.feeObservations[1].toxic=true;assert.throws(()=>analyzeContextualAeroFirstFee(depth,toxic),/Unsupported/);
 const head=structuredClone(block);head.head.hash='0x'+'b'.repeat(64);assert.throws(()=>analyzeContextualAeroFirstFee(depth,head),/Unsupported/);
 const reserve=structuredClone(block);reserve.context.reserve1='9999';assert.throws(()=>analyzeContextualAeroFirstFee(depth,reserve),/Unsupported/);
});
