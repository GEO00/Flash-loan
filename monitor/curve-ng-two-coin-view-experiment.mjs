// Original mathematical implementation of a narrow official-source nominal
// two-coin Views model. Synthetic fixtures only; no deployed/runtime parity,
// token transfer behavior, real quote, route activation, or execution.
const U=(1n<<256n)-1n,AP=100n,Q=10n**18n,F=10n**10n,R=10n**30n;
const check=(v,why)=>{if(!v)throw Error(why);};
const ui=n=>{check(typeof n==='bigint'&&n>=0n&&n<=U,'uint256_arithmetic');return n;};
const parse=s=>{check(typeof s==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(s),'raw_units_invalid');return ui(BigInt(s));};
const plus=(a,b)=>ui(a+b),minus=(a,b)=>ui(a-b),times=(a,b)=>ui(a*b),div=(a,b)=>{check(b>0n,'division_by_zero');return a/b;};
const absolute=n=>n<0n?-n:n;
const product=(...factors)=>factors.reduce(times,1n);
const fixedPoint=(seed,next,name)=>{
 let v=seed;
 for(let iteration=1;iteration<=255;iteration++){
  const updated=next(v);
  if(absolute(updated-v)<=1n)return {value:updated,iterations:iteration};
  v=updated;
 }
 throw Error(name+'_not_converged');
};
// D root solves the two-coin StableSwap invariant. Preserve the
// source-specific integer discretization: normalized product contribution
// is divided sequentially by each xp, then four, not by (2*xp) each time.
function invariant(balance,ann){
 const sum=plus(balance[0],balance[1]),scaledAnnSum=div(times(ann,sum),AP);
 return fixedPoint(sum,d=>{
  const dp=div(balance.reduce((acc,x)=>div(times(acc,d),x),d),4n);
  const numerator=times(plus(scaledAnnSum,times(2n,dp)),d);
  const derivative=plus(div(times(minus(ann,AP),d),AP),times(3n,dp));
  return div(numerator,derivative);
 },'invariant');
}
// For the input-updated normalized balance X and fixed D, solve
// Y²+(X+D/A_n-D)Y-C=0 using positive-root Newton iteration.
function outputBalance(x,d,ann){
 const c=div(product(div(times(d,d),times(2n,x)),d,AP),times(ann,2n));
 const b=plus(x,div(times(d,AP),ann));
 return fixedPoint(d,y=>div(plus(times(y,y),c),minus(plus(times(2n,y),b),d)),'output');
}
function midpointFee(a,b,base,mult){
 if(mult<=F)return base;
 const total=plus(a,b),denom=plus(F,div(product(minus(mult,F),4n,a,b),times(total,total)));
 return div(times(mult,base),denom);
}
const noAuthority=Object.freeze({actualQuoteAttempted:false,currentVerified:false,sourceBytecodeEquivalent:false,consumedInputUnits:null,candidateEligible:false,executable:false,profit:null});
export function simulateTwoCoinView(fixture){
 try{
  check(fixture&&fixture.sourceType==='synthetic_fixture'&&fixture.scope==='standard_two_coin_six_decimals'&&fixture.isMeta===false,'unsupported_scope');
  check(Array.isArray(fixture.balancesUnits)&&fixture.balancesUnits.length===2&&JSON.stringify(fixture.decimals)==='[6,6]'&&JSON.stringify(fixture.assetTypes)==='[0,0]'&&JSON.stringify(fixture.ratesUnits)===JSON.stringify([R.toString(),R.toString()]),'unsupported_asset_or_precision');
  const i=fixture.inputIndex,j=fixture.outputIndex;
  check((i===0||i===1)&&(j===0||j===1)&&i!==j,'invalid_indices');
  const balances=fixture.balancesUnits.map(parse),dx=parse(fixture.amountInUnits),aPrecise=parse(fixture.APrecise),aCoarse=parse(fixture.A),fee=parse(fixture.feeUnits),offpeg=parse(fixture.offpegMultiplierUnits);
  check(balances.every(x=>x>0n)&&dx>0n,'zero_balance_or_input');
  check(aCoarse===aPrecise/AP&&aCoarse>0n&&aPrecise<100000000n,'amplification_scope_or_coarse_conflict');
  check(fee<=5000000000n&&times(fee,offpeg)<=5000000000n*F,'fee_scope');
  const effectiveAmp=times(aCoarse,AP),ann=times(effectiveAmp,2n),xp=balances.map(b=>div(times(b,R),Q));
  const d=invariant(xp,ann),newIn=plus(xp[i],div(times(dx,R),Q)),y=outputBalance(newIn,d.value,ann),gross=minus(minus(xp[j],y.value),1n);
  const feeRate=midpointFee(div(plus(xp[i],newIn),2n),div(plus(xp[j],y.value),2n),fee,offpeg);
  const deducted=div(times(gross,feeRate),F),out=div(times(minus(gross,deducted),Q),R);
  check(out<=balances[j],'output_beyond_observed_balance');
  return {status:'synthetic_nominal_view_result',sourceType:'synthetic_fixture',amountInUnits:dx.toString(),syntheticAmountOutUnits:out.toString(),effectiveViewsAmpUnits:effectiveAmp.toString(),preciseAmpUnits:aPrecise.toString(),coarseRampDifference:aPrecise!==effectiveAmp,normalizedInvariant:d.value.toString(),normalizedOutputBalance:y.value.toString(),normalizedGrossOutput:gross.toString(),normalizedFee:deducted.toString(),dynamicFeeUnits:feeRate.toString(),invariantIterations:d.iterations,outputIterations:y.iterations,...noAuthority};
 }catch(e){return {status:'withheld_synthetic',sourceType:'synthetic_fixture',syntheticAmountOutUnits:null,reasonCode:/^[a-z0-9_]+$/.test(e.message)?e.message:'invalid_fixture',...noAuthority};}
}
