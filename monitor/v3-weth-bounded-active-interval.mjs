// Narrow historical V3 arithmetic: a complete bitmap and active liquidity are
// sufficient ONLY while the quote strictly stays between adjacent initialized
// ticks. No tick-net reconstruction, incomplete tick lists, extrapolation, RPC
// or live admission. Fixed U500 WETH/native-USDC research scope.
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {assessReviewedV3Input} from './v3-reviewed-profile-v3.mjs';
const Q=1n<<96n,MAX256=(1n<<256n)-1n,MAX160=(1n<<160n)-1n,MAX128=(1n<<128n)-1n,MAX255=(1n<<255n)-1n,denom=1000000n,fee=500n;
const POOL='0xd0b53d9277642d899df5c87a3966a349a798f224',WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',SPACING=10;
const ensure=(b,r)=>{if(!b)throw Error(r)};
const maxUint=(x,maximum)=>{ensure(typeof x==='string'&&/^[1-9][0-9]{0,77}$/.test(x),'invalid_uint');const n=BigInt(x);ensure(n<=maximum,'uint_overflow');return n;};
const ceil=(n,d)=>{ensure(n>=0n&&d>0n,'arithmetic_domain');return n===0n?0n:(n-1n)/d+1n;};
const bitset=(b,i)=>i>=0&&i<256&&(b&(1n<<BigInt(i)))!==0n;
const lower=x=>typeof x==='string'?x.toLowerCase():null;
function context(s,o){
 ensure(s&&lower(s.poolAddress)===POOL&&s.venue==='uniswap-v3'&&s.feePips==='500'&&s.tickSpacing===SPACING&&lower(s.token0)===WETH&&lower(s.token1)===USDC&&s.lmPool===null&&assessReviewedV3Input(s,o)===null,'scope_unverified');
 ensure(Number.isSafeInteger(s.tick)&&s.tick>=-887272&&s.tick<887272,'invalid_tick');
 const price=maxUint(s.sqrtPriceX96,MAX160),L=maxUint(s.liquidity,MAX128);
 ensure(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&tickAtSqrtPrice(price)===s.tick,'starting_price_or_tick_ambiguous');
 const comp=Math.floor(s.tick/SPACING),word=Math.floor(comp/256);
 ensure(Array.isArray(s.bitmapWords)&&s.bitmapWords.length===1&&s.bitmapWords[0]?.word===word&&typeof s.bitmapWords[0].bitmap==='string'&&/^0x[0-9a-f]{64}$/i.test(s.bitmapWords[0].bitmap),'active_word_unknown');
 const bitmap=BigInt(s.bitmapWords[0].bitmap),bit=comp-word*256;
 let lo=null,hi=null;
 for(let i=bit;i>=0;i--)if(bitset(bitmap,i)){lo=(word*256+i)*SPACING;break;}
 for(let i=bit+1;i<=255;i++)if(bitset(bitmap,i)){hi=(word*256+i)*SPACING;break;}
 // Both next initialized ticks must be in the same known word. Empty words,
 // missing adjacent words and starting exactly at a boundary abstain.
 ensure(lo!==null&&hi!==null&&lo>=-887272&&hi<=887272,'neighboring_initialized_tick_unknown');
 const lowPrice=sqrtPriceAtTick(lo),highPrice=sqrtPriceAtTick(hi);
 ensure(lowPrice<price&&price<highPrice,'starting_at_boundary');
 return {price,L,tick:s.tick,word,bitmap,lo,hi,lowPrice,highPrice};
}
function countInitialized(c,after){
 // Periphery PoolTicksCounter uses trunc toward zero, not the floor in swap
 // bitmap search; same-negative-tick quotes can return count1 despite no crossing.
 const before=c.tick,a=Math.trunc(before/SPACING),b=Math.trunc(after/SPACING);
 ensure(Math.floor(a/256)===c.word&&Math.floor(b/256)===c.word,'tick_counter_word_unknown');
 const base=c.word*256;let count=0;
 for(let i=Math.min(a,b);i<=Math.max(a,b);i++)if(bitset(c.bitmap,i-base))count++;
 if(before>after&&after%SPACING===0&&bitset(c.bitmap,b-base))count--;
 if(before<after&&before%SPACING===0&&bitset(c.bitmap,a-base))count--;
 ensure(count>=0&&count<=256,'tick_counter_inconsistent');return count;
}
export function quoteBoundedU500Interval({snapshot,observation,tokenIn,amountInUnits}={}){
 try{
  const c=context(snapshot,observation),amount=maxUint(amountInUnits,MAX255),input=lower(tokenIn);
  ensure(input===WETH||input===USDC,'token_not_in_pool');const down=input===WETH,usable=amount*(denom-fee)/denom;
  ensure(usable>0n,'amount_too_small');
  const {price,L,lowPrice,highPrice}=c,scaled=L*Q;
  const target=down?lowPrice:highPrice;
  const maxIn=down?ceil(scaled*(price-target),target*price):ceil(L*(target-price),Q);
  // Do not even price a swap that reaches an initialized tick. The omitted
  // liquidity net would be needed for an exact subsequent state transition.
  ensure(usable<maxIn,'initialized_boundary_or_larger_input');
  let ending;
  if(down){const product=usable*price;ensure(product<=MAX256&&scaled+product<=MAX256,'sqrt_price_overflow_fallback_unsupported');ending=ceil(scaled*price,scaled+product);}
  else ending=price+usable*Q/L;
  ensure(ending>lowPrice&&ending<highPrice&&ending<=MAX160&&(down?ending<price:ending>price),'rounded_boundary_or_no_progress');
  const actualIn=down?ceil(scaled*(price-ending),ending*price):ceil(L*(ending-price),Q);
  const output=down?L*(price-ending)/Q:scaled*(ending-price)/(ending*price);
  ensure(actualIn<=usable&&output>0n&&output<=MAX255,'invalid_consumption_or_output');
  const endTick=tickAtSqrtPrice(ending);ensure(endTick>=c.lo&&endTick<c.hi,'interval_exit');
  return {status:'quoted',amountOutUnits:String(output),finalSqrtPriceX96:String(ending),finalTick:endTick,initializedTicksCrossed:countInitialized(c,endTick),actualCrossedInitializedTicks:0,consumedInputUnits:String(amount),interval:{word:c.word,lowerTick:c.lo,upperTick:c.hi,maxNetInputExclusive:String(maxIn)},reasonCodes:['historical_interval_arithmetic_only'],executable:false,currentVerified:false};
 }catch(e){
  return {status:'withheld',reasonCodes:[/^[a-z0-9_]+$/.test(e?.message)?e.message:'validation_error'],amountOutUnits:null,finalSqrtPriceX96:null,finalTick:null,initializedTicksCrossed:null,actualCrossedInitializedTicks:null,consumedInputUnits:null,interval:null,executable:false,currentVerified:false};
 }
}
