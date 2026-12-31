// Offline research only: a *new* prospective bounded word selection strategy.
// No rebind of archived historical snapshots/pins, no provider transport,
// no admission, no route quote, no actual current or execution proof.
// Dense fee500 TickLens is deliberately absent. A current caller-observed
// phase A spot and a same-head bitmap support a conditional interior bound
// only, not tick state completeness or actual amount settlement.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const HASH_PIN='8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b';
const sha=x=>createHash('sha256').update(x).digest('hex');
if(sha(readFileSync(new URL('./v3-local-quote.mjs',import.meta.url)))!==HASH_PIN)throw Error('tick_math_source_changed');
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',U100='0xb4cb800910b228ed3d0834cf79d697127bbb00e5',U500='0xd0b53d9277642d899df5c87a3966a349a798f224',LENS='0x0cdee061c75d43c82520ed998c23ac2991c9ac6d';
const ABI=new Interface(['function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])']);
const Q96=1n<<96n,Q192=1n<<192n,MAX128=(1n<<128n)-1n,MAX160=(1n<<160n)-1n,MAX255=(1n<<255n)-1n,MAX256=(1n<<256n)-1n,MIN_TICK=-887272,MAX_TICK=887272;
const sizes=Object.freeze(['10000000','1000000000']);
const fail=reason=>({status:'withheld',sourceType:'offline_caller_phase_a_only',reason,rows:[],plan:null,...flags()});
const flags=()=>({currentVerified:false,transportOriginVerified:false,providerCompletenessProven:false,callSuccessVerified:false,tickStateCompleteVerified:false,amountQuoteComputed:false,candidateEligible:false,executable:false,networkAuthorized:false});
const ensure=(v,r)=>{if(!v)throw Error(r);},q=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x)&&!/^0x0+$/.test(x),keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(f=>Object.hasOwn(x,f));
const head=h=>keys(h,['number','hash','parentHash','timestampSeconds'])&&q(h.number)&&BigInt(h.number)>0n&&BigInt(h.number)<=BigInt(Number.MAX_SAFE_INTEGER)&&hash(h.hash)&&hash(h.parentHash)&&h.hash!==h.parentHash&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0;
const sameHead=(a,b)=>head(a)&&head(b)&&a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
const ceil=(n,d)=>(n+d-1n)/d;
const word=t=>Math.floor(t/256); // compressed tick, signed floor
const safeWord=w=>Number.isInteger(w)&&w>=-32768&&w<=32767;
const planHash=p=>sha(JSON.stringify(p));
function parsePhaseA(x){
  ensure(keys(x,['sourceType','head','latestObservedHead','snapshots'])&&x.sourceType==='offline_caller_phase_a_only','unqualified_phase_a_source');
  ensure(sameHead(x.head,x.latestObservedHead),'superseded_or_malformed_head');
  ensure(Array.isArray(x.snapshots)&&x.snapshots.length===2,'phase_a_pair_scope');
  const spots=new Map();
  for(const s of x.snapshots){
    ensure(keys(s,['poolAddress','venue','token0','token1','feePips','tickSpacing','sqrtPriceX96','tick','liquidity','lmPool','block']),'phase_a_snapshot_scope');
    ensure([U100,U500].includes(s.poolAddress)&&!spots.has(s.poolAddress)&&s.venue==='uniswap-v3'&&s.token0===WETH&&s.token1===USDC&&s.lmPool===null,'phase_a_pool_scope');
    const fee=s.poolAddress===U100?100:500,spacing=fee===100?1:10;
    ensure(s.feePips===String(fee)&&s.tickSpacing===spacing&&sameHead(s.block,x.head),'phase_a_identity_or_head');
    ensure(q(s.sqrtPriceX96)&&q(s.liquidity)&&Number.isInteger(s.tick)&&s.tick>=MIN_TICK&&s.tick<MAX_TICK,'phase_a_spot_shape');
    const price=BigInt(s.sqrtPriceX96),L=BigInt(s.liquidity);
    ensure(price>sqrtPriceAtTick(MIN_TICK)+1n&&price<sqrtPriceAtTick(MAX_TICK)-1n&&price<=MAX160&&L>0n&&L<=MAX128,'phase_a_spot_bounds');
    const inverse=tickAtSqrtPrice(price);
    ensure(inverse===s.tick||(inverse===s.tick+1&&inverse%spacing===0&&sqrtPriceAtTick(inverse)===price),'phase_a_tick_mismatch');
    spots.set(s.poolAddress,{poolAddress:s.poolAddress,price,L,tick:s.tick,spacing,fee,word:word(Math.floor(s.tick/spacing))});
  }
  return spots;
}
const sub=(target,fn,args,gasLimit)=>({target,callData:ABI.encodeFunctionData(fn,args),function:fn,word:args.at(-1),gasLimit});
function build(x){
  const spots=parsePhaseA(x),a=spots.get(U100),b=spots.get(U500),small=[a.word-1,a.word,a.word+1];
  ensure([...small,b.word].every(safeWord),'bitmap_word_out_of_range');
  // Sealed before seeing phase B bytes, amounts or future outputs. The fee100
  // lens calls are bounded; a dense fee100 child can still fail -> withhold,
  // never expand the plan, guess empty words, or retry within an observation.
  const children=[...small.flatMap(w=>[
    sub(U100,'tickBitmap',[w],500000),
    sub(LENS,'getPopulatedTicksInWord',[U100,w],2000000)
  ]),sub(U500,'tickBitmap',[b.word],500000)];
  const plan={schemaVersion:1,sourceType:'offline_caller_phase_a_word_plan_only',head:structuredClone(x.head),chainId:8453,sourcePin:HASH_PIN,spots:[a,b].map(s=>({poolAddress:s.poolAddress,tick:s.tick,spacing:s.spacing,feePips:s.fee,sqrtPriceX96:String(s.price),liquidity:String(s.L),activeWord:s.word})),principalsUsdcUnits:[...sizes],fee100CompleteWords:small,fee500BitmapOnlyWord:b.word,children,childrenCount:7,gasCapSum:8000000,policy:'Fixed phase A spot-derived words, no look-ahead, phase B must bind exact head. No fee500 tick-net/lens; strict interior coverage only. No retry or extrapolation.'};
  return {spots,plan,planSHA256:planHash(plan)};
}
export function deriveWethAdaptiveWordPlan(x){
  try{const {plan,planSHA256}=build(x);return {status:'offline_word_plan_only',sourceType:'offline_caller_phase_a_only',plan,planSHA256,rows:[],...flags()};}catch(e){return fail(e.message);}
}
function boundary(b,bitmap,down){
  // Match V3 swap bitmap search compression: signed floor then inclusive
  // downwards or exclusive upwards. An adjacent unknown word cannot be read.
  const compressed=Math.floor(b.tick/b.spacing),cursor=down?compressed:compressed+1;
  if(word(cursor)!==b.word)return {reason:'adjacent_word_required'};
  let bit=cursor-b.word*256,initialized=false;
  for(;bit>=0&&bit<256;bit+=down?-1:1){if(bitmap&(1n<<BigInt(bit))){initialized=true;break;}}
  if(!initialized)bit=down?0:255;
  const tick=(b.word*256+bit)*b.spacing;
  if(tick<=MIN_TICK||tick>=MAX_TICK)return {reason:'extreme_boundary'};
  return {tick,initialized,price:sqrtPriceAtTick(tick)};
}
function interior(b,bitmap,upperInput,down){
  const stop=boundary(b,bitmap,down);
  if(stop.reason)return {status:'withheld',reason:stop.reason};
  const stopPrice=stop.price;
  // No assumption about tick net, including when a round step ends *exactly*
  // at a boundary. Initial equality is also rejected conservatively.
  if(!(down?stopPrice<b.price:stopPrice>b.price))return {status:'withheld',reason:'initial_price_not_strictly_inside_word_segment'};
  if(upperInput<=0n||upperInput>MAX255)return {status:'withheld',reason:'input_bound_out_of_range'};
  const usable=upperInput*BigInt(1000000-b.fee)/1000000n;
  let end;
  if(down){
    const scaled=b.L*Q96,product=usable*b.price;
    if(product>MAX256||scaled+product>MAX256)return {status:'withheld',reason:'overflow_fallback_unknown'};
    end=ceil(scaled*b.price,scaled+product);
  }else end=b.price+usable*Q96/b.L;
  if(end<=0n||end>MAX160||!(down?end>stopPrice&&end<=b.price:end<stopPrice&&end>=b.price))return {status:'withheld',reason:'tick_or_word_boundary_reached_or_crossed',boundaryTick:stop.tick};
  return {status:'conditional_interior_bound_only',reason:'upper_input_bound_cannot_reach_first_known_tick_or_word_edge',boundaryTick:stop.tick,boundaryInitialized:stop.initialized};
}
// Bitmap proof is only caller-supplied structured evidence. Full phase B
// verification for fee100 and actual origin/clock proofs remain external.
// No route output is used to select words or perform the fee500 proof.
export function assessWethAdaptiveFee500Interior({phaseA,bitmapObservation}={}){
  try{
    const {spots,plan,planSHA256}=build(phaseA),b=spots.get(U500),a=spots.get(U100);
    ensure(keys(bitmapObservation,['sourceType','planSHA256','head','poolAddress','word','bitmap'])&&bitmapObservation.sourceType==='offline_caller_phase_b_only'&&bitmapObservation.planSHA256===planSHA256&&sameHead(bitmapObservation.head,plan.head)&&bitmapObservation.poolAddress===U500&&bitmapObservation.word===b.word&&q(bitmapObservation.bitmap),'bitmap_context_or_encoding_invalid');
    const bitmap=BigInt(bitmapObservation.bitmap);
    ensure(bitmap<=MAX256,'bitmap_uint256_out_of_range');
    const rows=sizes.flatMap(s=>{
      const principal=BigInt(s);
      // USDC in -> token0 WETH out for first U100 leg (upwards):
      // marginal raw WETH/USDC cannot exceed starting inverse spot price;
      // ignoring fees and output round-down yields a conservative ceiling.
      // Any path that instead fails exact U100 quote is still withheld.
      const upperWeth=ceil(principal*Q192,a.price*a.price);
      return [
        {poolIds:[U100,U500],principalUsdcUnits:s,fee500Position:2,fee500TokenIn:WETH,inputBoundUnits:String(upperWeth),inputBoundBasis:'upper_bound_from_phase_a_fee100_inverse_spot_no_fees_or_future_output',...interior(b,bitmap,upperWeth,true)},
        {poolIds:[U500,U100],principalUsdcUnits:s,fee500Position:1,fee500TokenIn:USDC,inputBoundUnits:s,inputBoundBasis:'fixed_predeclared_exact_principal',...interior(b,bitmap,principal,false)}
      ].map(r=>({...r,quoteEligible:false,returnedUnits:null,grossUsdcUnits:null,estimatedNetUsdcUnits:null,...flags()}));
    });
    return {status:'offline_conditional_coverage_research_only',sourceType:'offline_caller_phase_ab_only',plan,planSHA256,rows,fee100TickLensResultsVerified:false,fee500TickNetKnown:false,externalRequirements:['independent actual exact-hash phase A and phase B provenance','successful complete fee100 bitmap/lens decoding for all needed words','fresh monotonic head and transport-loss invalidation','separate reviewed exact amount-only interior arithmetic for fee500; no tick crossing','all external economics/execution gates'],...flags()};
  }catch(e){return fail(e.message);}
}
