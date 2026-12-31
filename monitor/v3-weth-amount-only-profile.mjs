// Offline-only Uni V3 WETH/native USDC amount arithmetic profile.
// The exact integer swap body and tick-counter semantics are derived from the
// frozen reviewed v4 math (SHA256 pinned below). Scope qualification is NEW,
// narrower and never substitutes revised metadata into the historical profile.
// No arbitrary snapshot API: historical rows load pinned exact archives internally;
// shadow values derive only from a privately owned offline coordinator reducer.
// Caller-supplied reducer messages are NOT independently verified RPC evidence.
// No currentVerified, admission, cost inference, signing, transaction or network.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {loadPinnedTwelveInputs} from './v3-reviewed-pinned-parity-v3.mjs';
import {createWethShadowCoordinator,shadowDeclaration} from './v3-weth-shadow-coordinator.mjs';
const frozen={
  'v3-reviewed-quote-v4.mjs':'fe814acae636e55ea43abb9394de05f9e9db2831c8d533c774990bf06715b2de',
  'v3-local-quote.mjs':'8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b',
  'v3-reviewed-pinned-parity-v3.mjs':'674409d2459f8d8c825080b4484f8c6236c398984747a4e50195c6ba2f86c12d',
  'v3-weth-shadow-coordinator.mjs':'a8d17af9db0eee9c495fbcd43a5361e9d7f48e7ca5a3c24018d3f50b77e3562f'
};
const sha=b=>createHash('sha256').update(b).digest('hex');
for (const [name,pin] of Object.entries(frozen)) if(sha(readFileSync(new URL(name,import.meta.url)))!==pin)throw Error('source_pin_mismatch');
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const POOLS=['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0xd0b53d9277642d899df5c87a3966a349a798f224'],FEES=[100,500],SPACING=[1,10];
const PRIORITIES=['10000000','1000000000'];
const DECL=shadowDeclaration();
if(JSON.stringify(DECL.scope.pools)!==JSON.stringify(POOLS)||DECL.scope.token0!==WETH||DECL.scope.token1!==USDC)throw Error('coordinator_scope_mismatch');
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x)&&!/^0x0+$/.test(x);
const validHead=h=>h&&typeof h.number==='string'&&/^[1-9][0-9]{0,19}$/.test(h.number)&&hash(h.hash)&&hash(h.parentHash)&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0;
const sameHead=(a,b)=>validHead(a)&&validHead(b)&&a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
const flags=()=>({currentVerified:false,providerCompletenessProven:false,sourceBytecodeEquivalence:false,actualSettlementVerified:false,transportOriginVerified:false,candidateEligible:false,executable:false,networkAuthorized:false});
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
function validateSnapshot(s,head){
  check(s&&typeof s==='object'&&!Array.isArray(s),'invalid_snapshot');
  check(s.venue==='uniswap-v3','unsupported_venue');
  const pool=address(s.poolAddress), token0=address(s.token0),token1=address(s.token1);
  check(token0<token1&&token0!=='0x'+'0'.repeat(40)&&pool!=='0x'+'0'.repeat(40)&&pool!==token0&&pool!==token1,'invalid_pool_identity');
  const b=s.block;
  check(b&&typeof b==='object'&&typeof b.hash==='string'&&/^0x[0-9a-f]{64}$/i.test(b.hash)&&!/^0x0+$/i.test(b.hash),'invalid_block_reference');
  const bn=uint(b.number,MAX256,'invalid_block_reference');check(bn>0n,'invalid_block_reference');
  const fee=uint(s.feePips,999999n,'invalid_fee');
  const i=POOLS.indexOf(pool);check(i>=0&&token0===WETH&&token1===USDC&&s.feePips===String(FEES[i])&&s.tickSpacing===SPACING[i]&&s.lmPool===null,'scope_identity_mismatch');check(sameHead(s.block,head),'snapshot_head_mismatch');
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
  const active=Math.floor(Math.floor(tick/spacing)/256);check(words.size===3&&[active-1,active,active+1].every(w=>words.has(w)),'unknown_active_bitmap_neighborhood');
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

    return {status:'quoted',amountOutUnits:String(out),finalSqrtPriceX96:String(price),
      finalTick:tick,initializedTicksCrossed:count,consumedInputUnits:String(amount),
      reasonCodes,executable:false};
  }catch(error){return unavailable(error);}
}



function preparePair(snapshots,head){
  check(validHead(head)&&Array.isArray(snapshots)&&snapshots.length===2,'pair_scope_invalid');
  const pair=new Map();
  for (const snapshot of snapshots){
    const id=address(snapshot.poolAddress);
    check(!pair.has(id),'duplicate_pool');
    pair.set(id,validateSnapshot(snapshot,head));
  }
  check(POOLS.every(p=>pair.has(p)),'pair_scope_invalid');
  return pair;
}
// Distinct-pool permutations only, fixed predeclared 10/1000 USDC sizes.
// A single unknown or unavailable leg withholds that entire row.
function amountRows(pair){
  return PRIORITIES.flatMap(principalUnits=>[POOLS,[POOLS[1],POOLS[0]]].map(poolIds=>{
    const legs=[];let input=principalUnits;
    for(let i=0;i<2;i++){
      const tokenIn=i===0?USDC:WETH,tokenOut=i===0?WETH:USDC;
      const out=quotePrepared(pair.get(poolIds[i]),{tokenIn,amountInUnits:input});
      if(out.status!=='quoted')return {principalUnits,poolIds:[...poolIds],status:'unavailable',reasonCodes:[...out.reasonCodes],withheldLeg:i,legs:[],returnedUnits:null,grossUsdcUnits:null,estimatedNetUsdcUnits:null,...flags()};
      legs.push({poolId:poolIds[i],tokenIn,tokenOut,amountInUnits:input,...out});
      input=out.amountOutUnits;
    }
    return {principalUnits,poolIds:[...poolIds],status:'amount_model_only',reasonCodes:['costs_not_observed','not_execution_evidence'],legs,returnedUnits:input,grossUsdcUnits:String(BigInt(input)-BigInt(principalUnits)),estimatedNetUsdcUnits:null,...flags()};
  }));
}
export async function comparePinnedWethAmountRows(){
  const src=await loadPinnedTwelveInputs();
  const entries=POOLS.map(p=>src.entries.find(e=>e.snapshot.poolAddress.toLowerCase()===p));
  check(entries.every((e,i)=>e&&e.observation.metadataRuntimeHash.toLowerCase()===DECL.scope.runtimeReferences[i].hash&&e.observation.stateRuntimeHash.toLowerCase()===DECL.scope.runtimeReferences[i].hash),'historical_runtime_scope');
  const rows=amountRows(preparePair(entries.map(e=>e.snapshot),src.direct.head));
  const expected=src.direct.rows.filter(r=>r.poolIds.length===2&&r.poolIds.every(p=>POOLS.includes(p)));
  check(expected.length===4&&rows.length===4,'historical_denominator');
  for (const row of rows){
    const r=expected.find(x=>x.principalUnits===row.principalUnits&&JSON.stringify(x.poolIds)===JSON.stringify(row.poolIds));
    check(r?.status==='quoted_historical_only'&&row.status==='amount_model_only'&&row.returnedUnits===r.returnedUnits&&row.grossUsdcUnits===r.grossUsdcUnits,'historical_row_parity');
    check(row.legs.every((q,i)=>{const l=r.legs[i];return q.poolId===l.poolId&&q.tokenIn===l.tokenIn&&q.tokenOut===l.tokenOut&&q.amountInUnits===l.amountInUnits&&q.consumedInputUnits===l.amountInUnits&&q.amountOutUnits===l.amountOutUnits&&q.finalSqrtPriceX96===l.sqrtPriceX96After&&q.initializedTicksCrossed===l.initializedTicksCrossed;}),'historical_leg_parity');
  }
  return {schemaVersion:1,sourceType:'actual_pinned_historical_amount_arithmetic_comparison_only',head:structuredClone(src.direct.head),sourcePins:{...frozen},rows,exactRows:4,exactLegs:8,netProfitDetermined:false,settlementVerified:false,...flags()};
}
const withheld=reason=>({status:'withheld',sourceType:'offline_caller_messages_only',reason,rows:[],netProfitDetermined:false,...flags()});
// No public snapshot parameter; input messages must traverse the coordinator's
// exact identity, code/hash, aggregate, full bitmap, and final-header checks.
// A result is ephemeral and never reused across a head, loss, stale age or
// teardown. An eventual transport must supply independently recorded origin,
// provenance, and monotonic elapsed time. This wrapper cannot prove those.
export function createWethAmountShadowCoordinator({startedWallMs}={}){
  const c=createWethShadowCoordinator({startedWallMs});let lastElapsed=0;
  const actions={};
  // Share one caller monotonic clock across all forwarded reducer actions and
  // amount evaluations. A rewind permanently invalidates this offline session.
  for(const [name,fallback] of Object.entries({start:null,controlAck:null,subscriptions:[],ingestHead:null,ingestLog:null,nextReads:[],response:null,unavailable:null,teardown:[],markTransportLost:null})){
    actions[name]=(...args)=>{const ms=args.at(-1);if(!Number.isSafeInteger(ms)||ms<lastElapsed||ms>DECL.bounds.hardWallMs){c.markTransportLost(c.state().elapsedMs);return fallback;}lastElapsed=ms;return c[name](...args);};
  }
  function quoteCurrent(args={}){
    try{
      check(args&&typeof args==='object'&&!Array.isArray(args)&&Object.keys(args).length===3&&['slot','expectedHead','elapsedMs'].every(k=>Object.hasOwn(args,k)),'unexpected_shadow_quote_fields');
      const {slot,expectedHead,elapsedMs}=args;
      check(expectedHead&&Object.keys(expectedHead).length===4&&['number','hash','parentHash','timestampSeconds'].every(k=>Object.hasOwn(expectedHead,k)),'invalid_expected_head_shape');
      const s=c.state();
      if(!Number.isSafeInteger(elapsedMs)||elapsedMs<s.elapsedMs||elapsedMs<lastElapsed||elapsedMs>DECL.bounds.hardWallMs){c.markTransportLost(s.elapsedMs);throw new Unavailable('quote_clock_invalid');}
      lastElapsed=elapsedMs;check(elapsedMs<DECL.bounds.acquisitionMs,'quote_deadline');
      check(s.status==='shadow_observation_only'&&!s.reason&&sameHead(s.latestHead,expectedHead),'unavailable_or_superseded_head');
      check(Number.isSafeInteger(slot)&&slot>=1&&slot<=DECL.bounds.maxSlots,'invalid_slot');
      const a=s.attempts.find(x=>x.slot===slot);
      check(a&&a.status==='same_latest_observed_head_state_only'&&a.sameLatestObservedHeadAtReport&&a.canonicalRecheckMatched===true&&a.origins===8&&a.runtimeMatched===5&&a.completedElapsedMs<=elapsedMs&&sameHead(a.head,expectedHead)&&Array.isArray(a.stateSnapshots),'incomplete_or_stale_observation');
      const age=startedWallMs+elapsedMs-expectedHead.timestampSeconds*1000;
      check(age<=DECL.bounds.maxHeadWallAgeMs&&age>=-DECL.bounds.maxClockAheadMs,'head_wall_age');
      const rows=amountRows(preparePair(a.stateSnapshots,expectedHead));
      return {status:'offline_amount_model_only',sourceType:'offline_caller_messages_only',head:structuredClone(expectedHead),slot,elapsedMs,rows,netProfitDetermined:false,...flags()};
    }catch(e){return withheld(e instanceof Unavailable?e.code:'invalid_shadow_contract');}
  }
  return Object.freeze({...actions,state:c.state,quoteCurrent});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{check(process.argv.length===2,'no_arguments');console.log(JSON.stringify(await comparePinnedWethAmountRows(),null,2));}catch{console.error('Pinned two-pool amount comparison unavailable');process.exitCode=1;}
}
