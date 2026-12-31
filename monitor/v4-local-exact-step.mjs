// Independent read-only V4 amount model. Official core gitlink e50237c43811bd9b526eff40f26772152a42daba.
// Scope: exact-input, zero hooks, static fee, finite explicit price limit, complete traversed bitmap words.
// The V4 partial-step input accounting is NOT V3's recomputed delta.
// Only Q96 tick-price indexing is reused: V4 TickMath and V3 have the same base,
// bounds and rounding; no V3 swap step, fees, tick traversal or quote function is reused.
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const Q96=1n<<96n,P=1000000n,M256=(1n<<256n)-1n,M160=(1n<<160n)-1n,M128=(1n<<128n)-1n,M127=(1n<<127n)-1n;
const MIN_TICK=-887272,MAX_TICK=887272,MIN=sqrtPriceAtTick(MIN_TICK),MAX=sqrtPriceAtTick(MAX_TICK);
const ZERO='0x'+'0'.repeat(40),HASH=/^0x[0-9a-f]{64}$/;
const MAX_WORDS=64,MAX_STEPS=256,MAX_SIZES=32;
export const V4_CORE_SOURCE=Object.freeze({
 revision:'e50237c43811bd9b526eff40f26772152a42daba',
 poolSHA256:'59c493035ad25d56f24a457e8b40d9d1e3784504b8ff13d171db1eb25c6f128e',
 archivedPoolSHA256:'38579997b81467bf29a9792b70607d82ac6dd46c2434d8364a1a50e6b73636e9',
 archiveResponseSHA256:'e0e4e1a008c7d50c1a23a5534fcdea9207a359d41bef5f0ca16d40db493b5d55',
 swapMathSHA256:'eb3971ea0ba84ff0a01f2fbe43f62f9c393121ef1724774ed3f3ab7760780e4a',
 sqrtPriceMathSHA256:'42440c21bbab86c7eed4716b281ed5ca281cf14af8b5e06dc6dc3bc6864bcfdf',
 protocolFeeLibrarySHA256:'f8d96d9c8b5d12ab927b34551699bd7086750475f70254c9505e636f2cafe56a',
 tickBitmapSHA256:'19b25dccfac8bd90f9d615fb182547eb7b5908a5cbf21a1c5920b92c47383cb6',
 tickMathSHA256:'272d4f6d3ff9ae33596ebcdb84a71a3c2d4542ae8fb5c88ddf1aca8043f5d06b'
});
class Invalid extends Error{constructor(reason,details=null){super(reason);this.details=details}}
const check=(a,b,details=null)=>{if(!a)throw new Invalid(b,details)};
const uint=(x,m,reason)=>{check(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),reason);const v=BigInt(x);check(v<=m,reason);return v};
const sint=(x)=>{check(typeof x==='string'&&/^(0|-?[1-9][0-9]{0,38})$/.test(x),'invalid_liquidity_net');const v=BigInt(x);check(v>=-M127&&v<=M127,'invalid_liquidity_net');return v};
const int=(x,min,max,reason)=>{check(Number.isInteger(x)&&x>=min&&x<=max,reason);return x};
const ceil=(n,d)=>{check(n>=0n&&d>0n,'invalid_division');return n===0n?0n:(n-1n)/d+1n};
const d0=(a,b,L,up)=>{const lo=a<b?a:b,hi=a<b?b:a,n=L*Q96*(hi-lo),d=hi*lo;return up?ceil(n,d):n/d};
const d1=(a,b,L,up)=>{const n=L*(a<b?b-a:a-b);return up?ceil(n,Q96):n/Q96};
export function directionalFeePips(lp,protocol){
 int(lp,0,1000000,'invalid_lp_fee');int(protocol,0,1000,'invalid_protocol_fee');
 const a=BigInt(lp),b=BigInt(protocol);return Number(a+b-a*b/P);
}
function nextPrice(price,L,inAmount,down){
 check(price>0n&&L>0n,'invalid_price_or_liquidity');
 if(inAmount===0n)return price;
 if(!down){const v=price+inAmount*Q96/L;check(v<=M160,'sqrt_price_overflow');return v}
 const scaled=L*Q96,product=inAmount*price;
 // Source fallback on 256-bit multiplication/add overflow uses floor(scaled/price)
 // before denominator addition. Unrestricted BigInt top formula is NOT equivalent there.
 if(product<=M256&&scaled+product<=M256)return ceil(scaled*price,scaled+product);
 const den=scaled/price+inAmount;check(den<=M256,'sqrt_price_overflow');return ceil(scaled,den);
}
function step(price,target,L,remaining,lp,protocol){
 const fee=BigInt(directionalFeePips(lp,protocol)),down=price>=target;
 const usable=remaining*(P-fee)/P;
 const targetIn=down?d0(price,target,L,true):d1(price,target,L,true);
 let next,amountIn,feeAmount;
 if(usable>=targetIn){next=target;amountIn=targetIn;feeAmount=fee===P?targetIn:ceil(targetIn*fee,P-fee)}
 else{
   // Critical V4 distinction: amountIn is directly the floor-discounted remaining
   // amount, even if price integer rounding made its rounded delta smaller.
   amountIn=usable;next=nextPrice(price,L,usable,down);feeAmount=remaining-usable;
 }
 const amountOut=down?d1(next,price,L,false):d0(price,next,L,false);
 check(amountIn+feeAmount<=remaining&&amountOut<=M256&&(down?(next<=price&&next>=target):(next>=price&&next<=target)),'step_arithmetic');
 const protocolAmount=fee===BigInt(protocol)?feeAmount:(amountIn+feeAmount)*BigInt(protocol)/P;
 check(protocolAmount<=feeAmount,'protocol_fee_exceeds_total');
 return {next,amountIn,amountOut,feeAmount,protocolAmount,lpAmount:feeAmount-protocolAmount};
}
// This pure single-step helper is useful for independent arithmetic characterization.
// It is not a quote, since caller-provided target does not establish tick coverage.
export function computeV4ExactInputStep({sqrtPriceCurrentX96,sqrtPriceTargetX96,liquidity,remainingInputUnits,lpFeePips,protocolFeePips}){
 const p=uint(sqrtPriceCurrentX96,M160,'invalid_price'),t=uint(sqrtPriceTargetX96,M160,'invalid_price'),L=uint(liquidity,M128,'invalid_liquidity'),r=uint(remainingInputUnits,M127,'invalid_input');
 check(p>0n&&t>0n&&r>0n,'invalid_step_input');
 const s=step(p,t,L,r,lpFeePips,protocolFeePips);
 return {sqrtPriceNextX96:String(s.next),amountInExcludingFeeUnits:String(s.amountIn),amountOutUnits:String(s.amountOut),combinedFeeUnits:String(s.feeAmount),protocolFeeUnits:String(s.protocolAmount),lpFeeUnits:String(s.lpAmount),combinedFeePips:directionalFeePips(lpFeePips,protocolFeePips),arithmeticOnly:true};
}
function pos(t){const word=Math.floor(t/256);return {word,bit:t-word*256}}
function snapshot(s){
 check(s&&['synthetic_fixture','historical_tick_evidence_unverified'].includes(s.sourceType)&&HASH.test(s.blockHash)&&HASH.test(s.poolId),'snapshot_identity');
 check(s.hooks===ZERO&&s.feeMode==='static','hook_or_dynamic_fee_unsupported');
 const p=uint(s.sqrtPriceX96,M160,'invalid_price'),L=uint(s.liquidity,M128,'invalid_liquidity');
 const tick=int(s.tick,MIN_TICK,MAX_TICK-1,'invalid_tick'),spacing=int(s.tickSpacing,1,32767,'invalid_spacing');
 check(p>=MIN&&p<MAX&&sqrtPriceAtTick(tick)<=p&&p<=sqrtPriceAtTick(tick+1),'price_tick_mismatch');
 const lp=int(s.lpFeePips,0,1000000,'invalid_lp_fee'),p0=int(s.feeZeroForOnePips,0,1000,'invalid_protocol_fee'),p1=int(s.feeOneForZeroPips,0,1000,'invalid_protocol_fee');
 const coverageMode=s.coverageMode??'whole_word';
 check(['whole_word','traversed_interval'].includes(coverageMode),'invalid_coverage_mode');
 check(Array.isArray(s.bitmapWords)&&s.bitmapWords.length>=1&&s.bitmapWords.length<=MAX_WORDS,'bitmap_coverage_missing');
 const words=new Map(),nets=new Map();
 const grossCap=M128/BigInt(Math.trunc(MAX_TICK/spacing)-Math.floor(MIN_TICK/spacing)+1);
 // A word is accepted only if all set bits are reconciled with aligned tick rows.
 for(const w of s.bitmapWords){
   const word=int(w.word,-32768,32767,'invalid_bitmap_word');
   check(!words.has(word),'duplicate_bitmap_word');
   const bitmap=uint(w.bitmap,M256,'invalid_bitmap');
   check(Array.isArray(w.ticks)&&w.ticks.length<=256,'invalid_tick_rows');
   let actual=0n;
   for(const t of w.ticks){
     const index=int(t.tick,MIN_TICK,MAX_TICK,'invalid_tick');
     check(index%spacing===0&&!nets.has(index),'misaligned_or_duplicate_tick');
     const loc=pos(index/spacing);check(loc.word===word,'tick_wrong_word');
     const g=uint(t.liquidityGross,M128,'invalid_liquidity_gross'),net=sint(t.liquidityNet);
     check(g>0n&&g<=grossCap&&net>=-g&&net<=g&&(g-net)%2n===0n,'inconsistent_tick_liquidity');
     actual|=1n<<BigInt(loc.bit);nets.set(index,net);
   }
   if(coverageMode==='whole_word')check(actual===bitmap,'incomplete_bitmap_tick_coverage');
   else check((actual&bitmap)===actual,'tick_row_not_in_observed_bitmap');
   words.set(word,bitmap);
 }
 return {p,L,tick,spacing,lp,p0,p1,words,nets,coverageMode};
}
function nextTick(s,tick,down,visited){
 // V4 TickBitmap.compress floors toward -infinity for negative unaligned ticks.
 const compressed=Math.floor(tick/s.spacing)+(down?0:1);
 const {word,bit}=pos(compressed);
 check(s.words.has(word),'unknown_bitmap_word',{word,direction:down?'zeroForOne':'oneForZero'});visited.add(word);
 const bitmap=s.words.get(word);
 for(let i=bit;i>=0&&i<256;i+=down?-1:1)if(bitmap&(1n<<BigInt(i)))return {index:(word*256+i)*s.spacing,initialized:true};
 return {index:(word*256+(down?0:255))*s.spacing,initialized:false};
}
const withheld=(reason,missingCoverage=null)=>({status:'unavailable',reason,missingCoverage,outputUnits:null,consumedInputUnits:null,remainingInputUnits:null,completeInput:false,completeTraversedBitmapCoverage:false,actualStateVerified:false,realQuoteParityVerified:false,settlementVerified:false,candidateEligible:false,executable:false});
export function quoteLocalV4ExactInput({state,zeroForOne,amountInUnits,sqrtPriceLimitX96,maxSteps=64}={}){
 try{
   check(typeof zeroForOne==='boolean','invalid_direction');
   const s=snapshot(state),down=zeroForOne,amount=uint(amountInUnits,M127,'invalid_input'),limit=uint(sqrtPriceLimitX96,M160,'invalid_limit');
   check(amount>0n&&limit>MIN&&limit<MAX&&(down?limit<s.p:limit>s.p),'invalid_limit_or_amount');
   int(maxSteps,1,MAX_STEPS,'invalid_step_cap');
   const protocol=down?s.p0:s.p1,visited=new Set(),crossed=[],trace=[];
   let p=s.p,L=s.L,tick=s.tick,left=amount,out=0n,totalFee=0n,protocolFee=0n;
   while(left>0n&&p!==limit){
     check(trace.length<maxSteps,'step_cap_exceeded');
     const n=nextTick(s,tick,down,visited),index=Math.max(MIN_TICK,Math.min(MAX_TICK,n.index)),boundary=sqrtPriceAtTick(index),target=down?(boundary<limit?limit:boundary):(boundary>limit?limit:boundary);
     check(down?target<=p:target>=p,'inconsistent_direction');
     const prevP=p,prevTick=tick,prevL=L;
     const a=step(p,target,L,left,s.lp,protocol);
     left-=a.amountIn+a.feeAmount;out+=a.amountOut;totalFee+=a.feeAmount;protocolFee+=a.protocolAmount;p=a.next;
     check(out<=M127&&amount-left<=M127,'balance_delta_int128_overflow');
     if(p===boundary){
       if(n.initialized){
         check(n.index===index&&s.nets.has(index),'missing_initialized_tick',{tick:index,word:pos(index/s.spacing).word,direction:down?'zeroForOne':'oneForZero'});
         const net=s.nets.get(index);L+=down?-net:net;check(L>=0n&&L<=M128,'liquidity_transition_out_of_range');
         crossed.push(index);
       }
       tick=down?index-1:index;
     }else if(p!==prevP)tick=tickAtSqrtPrice(p);
     check(tick>=MIN_TICK&&tick<MAX_TICK,'tick_out_of_range');
     check(a.amountIn+a.feeAmount>0n||p!==prevP||tick!==prevTick,'no_step_progress');
     trace.push({startTick:prevTick,endTick:tick,startLiquidity:String(prevL),endLiquidity:String(L),sqrtPriceStartX96:String(prevP),sqrtPriceNextX96:String(p),amountInExcludingFeeUnits:String(a.amountIn),amountOutUnits:String(a.amountOut),combinedFeeUnits:String(a.feeAmount),protocolFeeUnits:String(a.protocolAmount),lpFeeUnits:String(a.lpAmount)});
   }
   const complete=left===0n;
   return {status:complete?'model_full_input':'model_partial_price_limit',sourceType:state.sourceType,blockHash:state.blockHash,poolId:state.poolId,amountInUnits,outputUnits:String(out),consumedInputUnits:String(amount-left),remainingInputUnits:String(left),completeInput:complete,combinedFeePips:directionalFeePips(s.lp,protocol),combinedFeeUnits:String(totalFee),protocolFeeUnits:String(protocolFee),lpFeeUnits:String(totalFee-protocolFee),finalSqrtPriceX96:String(p),finalTick:tick,finalLiquidity:String(L),initializedTicksCrossed:crossed,visitedBitmapWords:[...visited],trace,coverageMode:s.coverageMode,wholeWordLiquidityCoverage:s.coverageMode==='whole_word',completeTraversedBitmapCoverage:true,actualStateVerified:false,realQuoteParityVerified:false,settlementVerified:false,candidateEligible:false,executable:false};
 }catch(e){return withheld(e instanceof Invalid?e.message:'invalid_snapshot_or_arithmetic',e instanceof Invalid?e.details:null)}
}
// Bounded explicit sample evaluation; no concavity claim and no interpolation.
export function evaluateLocalV4Sizes({sizes,state,zeroForOne,sqrtPriceLimitX96,maxSteps=64}={}){
 check(Array.isArray(sizes)&&sizes.length>0&&sizes.length<=MAX_SIZES&&new Set(sizes).size===sizes.length,'invalid_size_grid');
 sizes.forEach(s=>check(uint(s,M127,'invalid_input')>0n,'invalid_input'));
 return {rows:sizes.map(amountInUnits=>quoteLocalV4ExactInput({state,zeroForOne,amountInUnits,sqrtPriceLimitX96,maxSteps})),continuousOptimum:null,monotonicityVerified:false,concavityVerified:false,candidateEligible:false,executable:false};
}
