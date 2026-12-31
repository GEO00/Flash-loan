// Offline conditional arithmetic only. A fixed-fee monotone V3 marginal
// ceiling and a zero-Basic-fee constant-product saturation ceiling are
// assumptions about nominal token views, not deployed execution proof.
const Q192=1n<<192n, PIPS=1000000n, BPS=10000n, U256=(1n<<256n)-1n;
const directions=['UNI_AERO','AERO_UNI'];
const ok=v=>{if(!v)throw Error('Unsupported depth ceiling input');};
const raw=(s,zero=false)=>{ok(typeof s==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(s));const n=BigInt(s);ok(n<=U256&&(zero||n>0n));return n;};
const min=(a,b)=>a<b?a:b, max=(a,b)=>a>b?a:b;
const floorDiv=(a,b)=>{ok(b>0n);return a>=0n?a/b:-((-a+b-1n)/b);};
const ceilDiv=(a,b)=>-floorDiv(-a,b);

function coefficients({sqrtPriceX96,reserve0,reserve1,feePips,order}) {
  const p=raw(sqrtPriceX96), rw=raw(reserve0), ru=raw(reserve1), fee=raw(String(feePips),true);
  ok(p<1n<<160n&&fee<PIPS&&directions.includes(order));
  // Exact raw order WETH token0 / native USDC token1. Convert no human units.
  // V3 first: x <= q*N/D WETH; then Basic USDC out <= ru*x/(rw+x).
  // Basic first: WETH out <= rw*q/(ru+q); then V3 USDC out <= WETH*N/D.
  if(order==='UNI_AERO') {
    const n=Q192*(PIPS-fee),d=p*p*PIPS;
    return {A:ru*n,B:rw*d,C:n,n,d,rw,ru};
  }
  const n=p*p*(PIPS-fee),d=Q192*PIPS;
  return {A:rw*n,B:ru*d,C:d,n,d,rw,ru};
}
function integerUpper(c, q, order) {
  if(order==='UNI_AERO'){
    const x=q*c.n/c.d;
    return c.ru*x/(c.rw+x);
  }
  const x=c.rw*q/(c.ru+q);
  return x*c.n/c.d;
}
// Strict positive sign of A*q/(B+C*q) minus a continuous cost lower bound.
// P(q) is concave quadratic, so a positive interval on integer q is found
// exactly by vertex neighbor and two binary searches (no floating roots).
export function necessaryPositiveInterval({A,B,C}, feeBps, reserve, lo, hi) {
  ok([A,B,C,feeBps,reserve,lo,hi].every(x=>typeof x==='bigint')&&A>0n&&B>0n&&C>0n&&
    feeBps>=0n&&feeBps<=1000n&&reserve>=0n&&lo>0n&&lo<=hi);
  const a=(BPS+feeBps)*C;
  const b=BPS*A-(BPS+feeBps)*B-BPS*reserve*C;
  const c=BPS*reserve*B;
  const P=q=>-a*q*q+b*q-c;
  const l=max(lo,min(hi,floorDiv(b,2n*a))),r=max(lo,min(hi,ceilDiv(b,2n*a)));
  const peak=P(l)>=P(r)?l:r;
  if(P(peak)<=0n) return null;
  let left=lo,right=peak;
  while(left<right){const mid=(left+right)/2n;if(P(mid)>0n)right=mid;else left=mid+1n;}
  const first=left;
  left=peak;right=hi;
  while(left<right){const mid=(left+right+1n)/2n;if(P(mid)>0n)left=mid;else right=mid-1n;}
  return [first.toString(),left.toString()];
}
export function analyzeMixedDepth(input) {
  // Fail-closed scope marker set only by an independently reviewed historical
  // projection. It does not attest deployed source equivalence or actual fees.
  ok(input.scope==='same_hash_verified_identity_conditional_zero_basic_fee'&&
    /^0x[0-9a-f]{64}$/.test(input.headHash)&&input.actualAeroFeeUnknown===true&&
    input.sourceBytecodeEquivalent===false&&input.exactQuoteAttempted===false&&input.currentVerified===false&&
    input.executable===false&&input.tokenOrder?.length===2&&input.tokenOrder[0]==='WETH18'&&input.tokenOrder[1]==='nativeUSDC6');
  const lo=raw(input.domain[0]),hi=raw(input.domain[1]),feeBps=raw(String(input.premiumReferenceBps),true),
    reserve=raw(input.assumedReserveUsdcUnits,true);
  ok(hi>=lo&&feeBps<=1000n&&Array.isArray(input.principalUnits)&&input.principalUnits.length>0&&input.principalUnits.length<=20);
  const amounts=input.principalUnits.map(s=>raw(s));
  ok(amounts.every(q=>q>=lo&&q<=hi)&&new Set(amounts.map(String)).size===amounts.length);
  const c=coefficients(input);
  const scenarios=[['gross_zero_basic_fee',0n,0n],['historical_loan_reference_only',feeBps,0n],['reference_plus_assumed_reserve',feeBps,reserve]];
  return {headHash:input.headHash,order:input.order,domain:[String(lo),String(hi)],
    continuousUpperCoefficients:{A:String(c.A),B:String(c.B),C:String(c.C)},
    cases:scenarios.map(([name,bps,g])=>({
      name,referenceFeeBps:String(bps),assumedReserveUsdcUnits:String(g),
      necessaryPositiveInterval:necessaryPositiveInterval(c,bps,g,lo,hi),
      rows:amounts.map(q=>{const u=integerUpper(c,q,input.order),fee=(q*bps+BPS-1n)/BPS,net=u-q-fee-g;return {
        principalUnits:String(q),conditionalReturnedUpperUsdcUnits:String(u),conditionalAfterScenarioUpperUsdcUnits:String(net),
        status:net<=0n?'conditional_excluded':'conditional_inconclusive'
      };})
    })),actualAeroFeeUnknown:true,sourceBytecodeEquivalent:false,exactQuoteAttempted:false,
    actualConsumedInputVerified:false,actualExecutionGasUsdcUnits:null,loanAvailability:'unknown',
    currentVerified:false,candidateEligible:false,executable:false};
}

// Exact contextual fee scenario for the observed Basic-first input only.
// No promotion to execution fee or transfer of fee to another amount/head.
export function analyzeContextualAeroFirstFee(depth, feeBlock) {
  ok(depth.order==='AERO_UNI'&&depth.scope==='same_hash_verified_identity_conditional_zero_basic_fee'&&
    depth.headHash===feeBlock.head?.hash&&feeBlock.canonicalRecheckMatched===true&&
    feeBlock.status==='observed_contextual_fee_only'&&feeBlock.context?.amountIn0Units==='0'&&
    feeBlock.context.reserve0===depth.reserve0&&feeBlock.context.reserve1===depth.reserve1&&
    depth.actualAeroFeeUnknown===true&&depth.sourceBytecodeEquivalent===false&&depth.exactQuoteAttempted===false&&
    depth.currentVerified===false&&depth.executable===false);
  const q=raw(feeBlock.context.amountIn1Units), bps=raw(String(depth.premiumReferenceBps),true),
    reserve=raw(depth.assumedReserveUsdcUnits,true);
  const obs=feeBlock.feeObservations;
  ok(Array.isArray(obs)&&obs.length===3&&obs[0].role==='base_fee_zero_sender'&&
    obs[1].role==='total_fee_zero_sender'&&obs[2].role==='total_fee_metaquoter_sender_argument');
  const f=raw(obs[0].feeBps,true);
  ok(f<10000n&&obs.every(x=>x.feeBps===String(f))&&obs[0].mevFeeBps===null&&obs[0].toxic===null&&
    obs.slice(1).every(x=>x.mevFeeBps==='0'&&x.toxic===false)&&
    feeBlock.interpretation?.equalBaseZeroMeta===true&&feeBlock.interpretation.zeroAndMetaMevFree===true&&
    feeBlock.interpretation.zeroAndMetaToxicFree===true&&feeBlock.interpretation.actualEffectiveExecutionFeeVerified===false&&
    feeBlock.interpretation.exactQuoteAttempted===false&&bps<=1000n);
  const c=coefficients(depth), fee=q*f/BPS, net=q-fee;
  const first=c.rw*net/(c.ru+net), u=first*c.n/c.d, referenceFee=(q*bps+BPS-1n)/BPS;
  return {headHash:depth.headHash,order:'AERO_UNI',nominalPrincipalUsdcUnits:String(q),
    observedContextFeeBps:String(f),observedContextMevFeeBps:'0',observedContextToxic:false,
    conditionalBasicFeeFloorUnits:String(fee),conditionalBasicFirstOutputUpperWethRaw:String(first),
    conditionalReturnedUpperUsdcUnits:String(u),conditionalGrossUpperUsdcUnits:String(u-q),
    conditionalAfterReferenceFeeUpperUsdcUnits:String(u-q-referenceFee),
    conditionalAfterAssumedReserveUpperUsdcUnits:String(u-q-referenceFee-reserve),
    status:u<=q?'conditional_context_gross_excluded':'conditional_context_gross_inconclusive',
    actualEffectiveExecutionFeeVerified:false,actualQuoteAttempted:false,actualConsumedInputVerified:false,
    loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
}
