// V4 prepared-snapshot experiment. V3 is frozen for exact archived parity.
// Same integer swap body, but parse and validate a snapshot once per search.
// A returned closure owns newly allocated primitive maps; no external
// mutation of raw snapshots or metadata can silently change its state.
// Never cache across observations/heads. Historical-only profile.
// Read-only exact-input V3 amount arithmetic for verified historical snapshots.
// Mathematical reference (not contract bytecode equivalence):
// https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/SwapMath.sol
// https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/SqrtPriceMath.sol
// https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/TickMath.sol
// https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/TickBitmap.sol
// https://github.com/Uniswap/v3-periphery/blob/main/contracts/libraries/PoolTicksCounter.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/libraries/SwapMath.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-periphery/contracts/libraries/PoolTicksCounter.sol
// This independently written arithmetic models amounts, not successful swaps,
// gas, callbacks, token behavior, fee transfers, or Pancake LM hooks. No RPC.

import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {assessReviewedV3Input} from './v3-reviewed-profile-v3.mjs';
const Q96=1n<<96n, MAX256=(1n<<256n)-1n;
const MAX160=(1n<<160n)-1n, MAX128=(1n<<128n)-1n, MAX127=(1n<<127n)-1n;
const MAX255=(1n<<255n)-1n;
const MIN_TICK=-887272, MAX_TICK=887272;
const FEE_DENOMINATOR=1000000n;
const MAX_WORDS=64, MAX_STEPS=256;
class Unavailable extends Error { constructor(code){super(code);this.code=code;} }
function check(ok,code){if(!ok)throw new Unavailable(code);}
function uint(text,max,code,hex=false){
  check(typeof text==='string'&&text.length<=80&&(/^(?:0|[1-9][0-9]*)$/.test(text)||(hex&&/^0x[0-9a-f]{1,64}$/i.test(text))),code);
  const x=BigInt(text);check(x<=max,code);return x;
}
function signed128(text){
  check(typeof text==='string'&&text.length<=41&&/^(?:0|-?[1-9][0-9]*)$/.test(text),'invalid_tick_liquidity');
  const x=BigInt(text);check(x>=-(1n<<127n)&&x<=MAX127,'invalid_tick_liquidity');return x;
}
function address(a){check(typeof a==='string'&&/^0x[0-9a-f]{40}$/i.test(a),'invalid_address');return a.toLowerCase();}
function boundedInt(x,min,max,code){check(Number.isInteger(x)&&x>=min&&x<=max,code);return x;}
function ceilDiv(n,d){check(d>0n&&n>=0n,'arithmetic_domain');return n===0n?0n:(n-1n)/d+1n;}
const MIN_SQRT=sqrtPriceAtTick(MIN_TICK), MAX_SQRT=sqrtPriceAtTick(MAX_TICK);
function wordPosition(compressed){
  const word=Math.floor(compressed/256);
  boundedInt(word,-32768,32767,'bitmap_word_out_of_range');
  return {word,bit:compressed-word*256};
}
function validateSnapshot(s,observation){
  check(s&&typeof s==='object'&&!Array.isArray(s),'invalid_snapshot');
  check(['uniswap-v3','pancakeswap-v3'].includes(s.venue),'unsupported_venue');
  const pool=address(s.poolAddress), token0=address(s.token0),token1=address(s.token1);
  check(token0<token1&&token0!=='0x'+'0'.repeat(40)&&pool!=='0x'+'0'.repeat(40)&&pool!==token0&&pool!==token1,'invalid_pool_identity');
  const b=s.block;
  check(b&&typeof b==='object'&&typeof b.hash==='string'&&/^0x[0-9a-f]{64}$/i.test(b.hash)&&!/^0x0+$/i.test(b.hash),'invalid_block_reference');
  const bn=uint(b.number,MAX256,'invalid_block_reference');check(bn>0n,'invalid_block_reference');
  const fee=uint(s.feePips,999999n,'invalid_fee');
  const scopeError=assessReviewedV3Input(s,observation);check(scopeError===null,scopeError);
  const spacing=boundedInt(s.tickSpacing,1,16383,'invalid_tick_spacing');
  const allowedTicks=(Math.floor(MAX_TICK/spacing)-Math.ceil(MIN_TICK/spacing)+1);
  const maxPerTick=MAX128/BigInt(allowedTicks);
  const tick=boundedInt(s.tick,MIN_TICK,MAX_TICK-1,'tick_out_of_range');
  const price=uint(s.sqrtPriceX96,MAX160,'invalid_sqrt_price');
  check(price>MIN_SQRT+1n&&price<MAX_SQRT-1n,'sqrt_price_out_of_range');
  const inferred=tickAtSqrtPrice(price);
  // On a downward move that stops at an exact boundary, slot0.tick
  // can be one less than the inverse ratio tick (including empty word boundaries).
  check(inferred===tick||(inferred===tick+1&&inferred%spacing===0&&sqrtPriceAtTick(inferred)===price),'inconsistent_slot0_tick');
  const liquidity=uint(s.liquidity,MAX128,'invalid_liquidity');
  check(liquidity>0n,'zero_active_liquidity');
  const lmPool=s.lmPool===null?null:address(s.lmPool);
  check(s.venue==='pancakeswap-v3'||lmPool===null||lmPool==='0x'+'0'.repeat(40),'invalid_lm_pool');
  check(Array.isArray(s.bitmapWords)&&s.bitmapWords.length>0&&s.bitmapWords.length<=MAX_WORDS,'invalid_bitmap_words');
  const words=new Map(), ticks=new Map();
  for(const w of s.bitmapWords){
    check(w&&typeof w==='object','invalid_bitmap_word');
    const word=boundedInt(w.word,-32768,32767,'bitmap_word_out_of_range');
    check(!words.has(word),'duplicate_bitmap_word');
    const bitmap=uint(w.bitmap,MAX256,'invalid_bitmap',true);
    check(Array.isArray(w.ticks)&&w.ticks.length<=256,'invalid_tick_rows');
    let reproduced=0n;
    for(const t of w.ticks){
      check(t&&typeof t==='object','invalid_tick_row');
      const index=boundedInt(t.tick,MIN_TICK,MAX_TICK,'tick_out_of_range');
      check(index%spacing===0,'unaligned_initialized_tick');
      const pos=wordPosition(index/spacing);
      check(pos.word===word,'tick_in_wrong_word');
      check(!ticks.has(index),'duplicate_initialized_tick');
      const gross=uint(t.liquidityGross,MAX128,'invalid_tick_liquidity'), net=signed128(t.liquidityNet);
      check(gross>0n&&gross<=maxPerTick&&net>=-gross&&net<=gross&&(gross-net)%2n===0n,'invalid_tick_liquidity');
      reproduced|=1n<<BigInt(pos.bit);ticks.set(index,{gross,net});
    }
    check(reproduced===bitmap,'incomplete_or_conflicting_bitmap');
    words.set(word,bitmap);
  }
  return {price,tick,liquidity,spacing,fee,words,ticks,token0,token1,lmPool};
}
function bitmapAt(words,word){
  check(words.has(word),'unknown_bitmap_word');return words.get(word);
}
function nextTick(state,tick,down){
  const compressed=Math.floor(tick/state.spacing);
  const cursor=down?compressed:compressed+1;
  const {word,bit}=wordPosition(cursor);
  const bitmap=bitmapAt(state.words,word);
  // Scan only one word (including boundary in downwards direction), like
  // the pool's loop. An empty word is not a missing/unknown word.
  for(let k=bit;k>=0&&k<=255;k+=down?-1:1){
    if(bitmap&(1n<<BigInt(k)))return {index:(word*256+k)*state.spacing,initialized:true};
  }
  return {index:(word*256+(down?0:255))*state.spacing,initialized:false};
}
function delta0(a,b,L,up){
  const low=a<b?a:b, high=a<b?b:a;
  const n=(L*Q96)*(high-low),d=high*low;
  return up?ceilDiv(n,d):n/d;
}
function delta1(a,b,L,up){
  const diff=a>b?a-b:b-a,n=L*diff;
  return up?ceilDiv(n,Q96):n/Q96;
}
function nextPrice(price,L,available,down){
  check(L>0n,'zero_active_liquidity');
  if(available===0n)return price;
  if(down){
    // Conservatively abstain on the overflow fallback branch rather than
    // assuming the unrestricted BigInt result equals the uint256 fallback.
    const scaled=L*Q96, product=available*price;
    check(product<=MAX256&&scaled+product<=MAX256,'sqrt_price_overflow_fallback_unsupported');
    return ceilDiv(scaled*price,scaled+product);
  }
  const result=price+available*Q96/L;
  check(result<=MAX160,'sqrt_price_overflow');
  return result;
}
// Periphery tick-counter endpoints intentionally use signed division
// truncating toward zero here, unlike the floor used in swap bitmap search.
// Count the inclusive bounded bitmap range, then adjust strictly directed
// initialized endpoints exactly as the documented Quoter counter does.
function countInitialized(state,before,after){
  const a=wordPosition(Math.trunc(before/state.spacing)), b=wordPosition(Math.trunc(after/state.spacing));
  const aBit=(bitmapAt(state.words,a.word)&(1n<<BigInt(a.bit)))!==0n;
  const bBit=(bitmapAt(state.words,b.word)&(1n<<BigInt(b.bit)))!==0n;
  const ac=a.word*256+a.bit,bc=b.word*256+b.bit;
  const low=Math.min(ac,bc),high=Math.max(ac,bc);
  const start=Math.floor(low/256),end=Math.floor(high/256);
  check(end-start+1<=MAX_WORDS,'tick_count_word_cap');
  let number=0;
  for(let word=start;word<=end;word++){
    const bitmap=bitmapAt(state.words,word);
    const from=word===start?low-word*256:0, to=word===end?high-word*256:255;
    for(let bit=from;bit<=to;bit++)if(bitmap&(1n<<BigInt(bit)))number++;
  }
  if(before>after&&after%state.spacing===0&&bBit)number--;
  if(before<after&&before%state.spacing===0&&aBit)number--;
  check(number>=0&&number<=0xffffffff,'tick_count_inconsistent');
  return number;
}
function unavailable(error){
  return {status:'unavailable',amountOutUnits:null,finalSqrtPriceX96:null,finalTick:null,initializedTicksCrossed:null,consumedInputUnits:null,
    reasonCodes:[error instanceof Unavailable?error.code:'invalid_snapshot_or_arithmetic'],executable:false};
}
function quotePrepared(state,args={}){
  try{
    check(args&&typeof args==='object'&&!Array.isArray(args),'invalid_quote_input');
    const {tokenIn,amountInUnits,maxSteps=64}=args;
    const inputToken=address(tokenIn);
    check(inputToken===state.token0||inputToken===state.token1,'token_not_in_pool');
    const amount=uint(amountInUnits,MAX255,'invalid_input_amount');
    check(amount>0n,'invalid_input_amount');
    boundedInt(maxSteps,1,MAX_STEPS,'invalid_step_cap');
    const down=inputToken===state.token0;
    const limit=down?MIN_SQRT+1n:MAX_SQRT-1n;
    let price=state.price,tick=state.tick,L=state.liquidity,left=amount,out=0n,steps=0;
    while(left>0n){
      check(price!==limit,'partial_input_at_price_limit');
      check(steps<maxSteps,'step_cap_exceeded');steps++;
      check(L>0n,'zero_active_liquidity');
      const next=nextTick(state,tick,down);
      const idx=Math.min(MAX_TICK,Math.max(MIN_TICK,next.index));
      const boundary=sqrtPriceAtTick(idx);
      const target=down?(boundary<limit?limit:boundary):(boundary>limit?limit:boundary);
      check(down?target<=price:target>=price,'inconsistent_price_direction');
      const usable=left*(FEE_DENOMINATOR-state.fee)/FEE_DENOMINATOR;
      const maxIn=down?delta0(price,target,L,true):delta1(price,target,L,true);
      const ending=usable>=maxIn?target:nextPrice(price,L,usable,down);
      check(down?(ending<=price&&ending>=target):(ending>=price&&ending<=target),'price_step_out_of_range');
      const reached=ending===target;
      const input=reached?maxIn:(down?delta0(price,ending,L,true):delta1(price,ending,L,true));
      const output=down?delta1(price,ending,L,false):delta0(price,ending,L,false);
      check(input<=left&&input<=MAX256&&output<=MAX255&&out+output<=MAX255,'step_amount_out_of_range');
      const fee=reached?ceilDiv(input*state.fee,FEE_DENOMINATOR-state.fee):left-input;
      check(input+fee<=left,'fee_exceeds_input');
      const oldPrice=price,oldTick=tick;
      left-=input+fee;out+=output;price=ending;
      if(price===boundary){
        if(next.initialized){
          check(idx===next.index&&state.ticks.has(idx),'unknown_initialized_tick');
          const net=state.ticks.get(idx).net;
          // Negating minimum int128 can wrap in old EVM implementations;
          // decline rather than assume which deployed behavior applies.
          check(!down||net!==-(1n<<127n),'liquidity_signed_overflow');
          L+=down?-net:net;
          check(L>=0n&&L<=MAX128,'liquidity_transition_out_of_range');
        }
        tick=down?idx-1:idx;
      }else if(price!==oldPrice)tick=tickAtSqrtPrice(price);
      check(input+fee>0n||price!==oldPrice||tick!==oldTick,'no_step_progress');
      check(tick>=MIN_TICK&&tick<MAX_TICK,'tick_out_of_range');
    }
    check(left===0n&&out>0n,'incomplete_or_zero_output');
    // The original reviewed quoter guard rejects even a fully consumed
    // result ending exactly at one of the extreme clamp prices.
    check(price>MIN_SQRT+1n&&price<MAX_SQRT-1n,'price_limit_reached');
    const count=countInitialized(state,state.tick,tick);
    const reasonCodes=['amount_arithmetic_only'];
    if(state.lmPool&&state.lmPool!=='0x'+'0'.repeat(40))reasonCodes.push('lm_pool_hooks_not_validated');
    return {status:'quoted',amountOutUnits:String(out),finalSqrtPriceX96:String(price),
      finalTick:tick,initializedTicksCrossed:count,consumedInputUnits:String(amount),
      reasonCodes,executable:false};
  }catch(error){return unavailable(error);}
}


// Compile only the reviewed fixed block, with the same validation as V3.
// The quote function captures a private snapshot copy; there is deliberately
// no API for rebinding a stale prepared state to a newer block.
export function prepareReviewedV4(args={}){
  let state;
  try{
    check(args&&typeof args==='object'&&!Array.isArray(args),'invalid_quote_input');
    const {snapshot,observation}=args;
    state=validateSnapshot(snapshot,observation);
  }
  catch(error){return Object.freeze({status:'unavailable',quote:()=>unavailable(error),executable:false});}
  return Object.freeze({status:'prepared_historical_only',quote:(args)=>quotePrepared(state,args),executable:false});
}
