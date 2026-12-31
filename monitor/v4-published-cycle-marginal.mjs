// Conditional marginal screen for the three predeclared hookless keys only.
// Not an exact finite-size quote, actual fee, settlement, or executable candidate.
const ids=['0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0','0xd3020570106c58635ff7f549659c4c310409c9a5d698cb826842bc8a39e3ce81','0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a'];
const Q=1n<<192n,P=1000000n;
const gcd=(a,b)=>{while(b){[a,b]=[b,a%b]}return a};
const exact=(x,max)=>typeof x==='string'&&/^(0|[1-9][0-9]{0,47})$/.test(x)&&BigInt(x)<=max;
const pips=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;
const flags={finiteQuote:false,realExecutionFeesVerified:false,actualProfitVerified:false,currentVerified:false,candidateEligible:false,executable:false};
export function conditionalV4PublishedCycle(states){
 if(!Array.isArray(states)||states.length!==3||new Set(states.map(s=>s?.poolId)).size!==3||ids.some(id=>!states.some(s=>s?.poolId===id)))return {status:'scope_unavailable',...flags};
 const x=ids.map(id=>states.find(s=>s.poolId===id));
 if(x.some(s=>s.status!=='nonzero_state_positive_active_liquidity'||s.storageViewParity!==true||!exact(s.sqrtPriceX96,(1n<<160n)-1n)||BigInt(s.sqrtPriceX96)===0n||!exact(s.liquidity,(1n<<128n)-1n)||BigInt(s.liquidity)===0n||!pips(s.lpFeePips,1000000)||!pips(s.feeZeroForOnePips,1000)||!pips(s.feeOneForZeroPips,1000)))return {status:'state_unavailable_or_no_active_liquidity',...flags};
 if(x.some((s,i)=>s.lpFeePips!==[200,20,500][i]))return {status:'fee_mismatch',...flags};
 function ratio(order){
  let n=1n,d=1n;const fees=[];
  for(const [idx,z] of order){
   const s=x[idx],p=BigInt(z?s.feeZeroForOnePips:s.feeOneForZeroPips),l=BigInt(s.lpFeePips),fee=p+l-p*l/P,sq=BigInt(s.sqrtPriceX96)**2n;
   fees.push(Number(fee));n*= (z?sq:Q)*(P-fee);d*=(z?Q:sq)*P;const g=gcd(n,d);n/=g;d/=g;
  }
  return {marginalRatioNumerator:n.toString(),marginalRatioDenominator:d.toString(),marginalDifferencePartsPerBillion:((n-d)*1000000000n/d).toString(),directionalCombinedFeePips:fees,positiveBeforeOtherCosts:n>d};
 }
 return {status:'conditional_marginal_screen_only',originalThirdHookExcluded:true,alternativeThirdPoolId:ids[2],forward:ratio([[0,true],[1,false],[2,false]]),reverse:ratio([[2,true],[1,true],[0,false]]),...flags};
}
