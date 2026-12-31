// Offline research ceiling. No bitmap, RPC, quote, execution or eligibility.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const source=new URL('./v3-local-quote.mjs',import.meta.url);
if(createHash('sha256').update(readFileSync(source)).digest('hex')!=='8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b')throw Error('tick_math_source_changed');
const Q=2n**96n,F=10n**6n,MAX=(1n<<255n)-1n,U=(1n<<256n)-1n,ok=(v,r)=>{if(!v)throw Error(r)};
const abs=x=>x<0n?-x:x,gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a||1n};
export function rat(n,d=1n){ok(typeof n==='bigint'&&typeof d==='bigint'&&d!==0n,'invalid_rational');if(d<0n){n=-n;d=-d}const g=gcd(n,d);return {n:n/g,d:d/g}}
const add=(a,b)=>rat(a.n*b.d+b.n*a.d,a.d*b.d),sub=(a,b)=>rat(a.n*b.d-b.n*a.d,a.d*b.d),mul=(a,b)=>rat(a.n*b.n,a.d*b.d),le=(a,b)=>a.n*b.d<=b.n*a.d,floor=a=>{ok(a.n>=0n,'negative_floor');return a.n/a.d};
const fmt=a=>[a.n.toString(),a.d.toString()];
const str=x=>{ok(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),'invalid_raw_integer');let n=BigInt(x);ok(n<=U,'uint_bound');return n};
const zero=rat(0n),one=rat(1n),USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
function model({pool,tokenIn,tokenOut}){
 ok(pool&&['uniswap-v3','pancakeswap-v3'].includes(pool.venue),'venue_scope');
 const fee=Number(pool.feePips),spacing=pool.tickSpacing,tick=pool.tick,S=str(pool.sqrtPriceX96),L=str(pool.activeLiquidity??pool.liquidity);
 ok((fee===100&&spacing===1||fee===500&&spacing===10)&&Number.isInteger(tick)&&L>0n&&L<2n**128n,'fee_spacing_or_liquidity_scope');
 const min=sqrtPriceAtTick(-887272),max=sqrtPriceAtTick(887272);
 ok(S>min&&S<max,'sqrt_range');
 const inverse=tickAtSqrtPrice(S);
 ok(inverse===tick||(inverse===tick+1&&inverse%spacing===0&&sqrtPriceAtTick(inverse)===S),'tick_price_inconsistent');
 const a=pool.token0.toLowerCase(),b=pool.token1.toLowerCase(),t=tokenIn.toLowerCase(),u=tokenOut.toLowerCase(),down=t===a&&u===b;
 ok(down||t===b&&u===a,'token_direction');
 const boundaryTick=(Math.floor(tick/spacing)+(down?0:1))*spacing;
 // This scope requires a possible aligned boundary inside the TickMath range.
 ok(boundaryTick>=-887272&&boundaryTick<=887272,'first_possible_boundary_outside_scope');
 const B=sqrtPriceAtTick(boundaryTick);
 ok(down?B<=S:B>=S,'boundary_direction');
 const alpha=rat(F-BigInt(fee),F),initial=down?rat(S*S,Q*Q):rat(Q*Q,S*S),tail=down?rat(B*B,Q*Q):rat(Q*Q,B*B);
 ok(le(tail,initial),'marginal_not_monotone');
 const inBoundary=down?rat(L*Q*(S-B),S*B):rat(L*(B-S),Q),outBoundary=down?rat(L*(S-B),Q):rat(L*Q*(B-S),B*S);
 const intercept=sub(outBoundary,mul(tail,inBoundary));ok(le(zero,intercept),'negative_intercept');
 // Continuous first-range integral, followed by arbitrarily deep liquidity
 // at the earliest possible initialized boundary marginal. No bitmap.
 function continuous(n){
  if(le(n,inBoundary)){
   return down?rat(L*n.n*S*S,Q*(L*Q*n.d+n.n*S)):rat(L*n.n*Q*Q,S*(L*S*n.d+n.n*Q));
  }
  return add(outBoundary,mul(tail,sub(n,inBoundary)));
 }
 return {S,L,B,boundaryTick,down,alpha,initial,tail,inBoundary,outBoundary,intercept,continuous,lines:[{slope:mul(initial,alpha),intercept:zero},{slope:mul(tail,alpha),intercept}]};
}
export function legCeiling({pool,tokenIn,tokenOut,amountInUnits}){
 const m=model({pool,tokenIn,tokenOut}),input=str(amountInUnits);ok(input<=MAX,'input_int256_scope');
 const net=floor(mul(rat(input),m.alpha));const output=floor(m.continuous(rat(net)));ok(output<=U,'output_uint_scope');const marginal=floor(mul(rat(net),m.initial));ok(output<=marginal,'bound_above_marginal');
 return {amountOutUpperUnits:output.toString(),initialMarginalUpperUnits:marginal.toString(),netInputUpperUnits:net.toString(),boundaryTick:m.boundaryTick,boundarySqrtPriceX96:m.B.toString(),immediateBoundary:m.B===m.S,inputToBoundary:fmt(m.inBoundary),outputToBoundary:fmt(m.outBoundary),beyondFirstPossibleBoundary:!le(rat(net),m.inBoundary),direction:m.down?'token0_down':'token1_up',conditionalOnly:true,currentVerified:false,executable:false};
}
export function pathCeiling({pools,tokenOrder,amountInUnits,conditionalScope}){
 try{
  ok(conditionalScope==='ordinary_fixed_fee_v3_distinct_same_hash','unsupported_scope');ok(Array.isArray(pools)&&[2,3].includes(pools.length)&&tokenOrder.length===pools.length+1,'path_shape');
  const ids=pools.map(p=>(p.poolAddress??p.poolId).toLowerCase()),hashes=pools.map(p=>p.block?.hash);
  ok(new Set(ids).size===ids.length&&new Set(hashes).size===1&&/^0x[0-9a-f]{64}$/.test(hashes[0]),'distinct_same_hash_required');
  let amount=amountInUnits;const legs=[];for(let i=0;i<pools.length;i++){const leg=legCeiling({pool:pools[i],tokenIn:tokenOrder[i],tokenOut:tokenOrder[i+1],amountInUnits:amount});legs.push(leg);amount=leg.amountOutUpperUnits;}
  return {status:'conditional_boundary_ceiling',returnedUpperUnits:amount,legs,currentVerified:false,quoteAttempted:false,sourceBytecodeEquivalent:false,actualConsumedInputVerified:false,executable:false};
 }catch(e){return {status:'withheld',reasonCode:/^[a-z0-9_]+$/.test(e.message)?e.message:'invalid_scope',returnedUpperUnits:null,currentVerified:false,quoteAttempted:false,executable:false};}
}
// Supporting affine lines: concavity within the interval plus saturation
// tail means g(n) <= m_boundary*n+C globally (and <= initial*m*n).
// Composing nonnegative-slope lines gives safe route lines. For any line
// slope<=1 and intercept<=reserve the nominal zero-fee/gas-reserve screen
// excludes all nonnegative q, conditionally. Otherwise not established.
export function allSizeReserveProof({pools,tokenOrder,reserveUnits,conditionalScope}){
 try{
  ok(conditionalScope==='ordinary_fixed_fee_v3_distinct_same_hash','unsupported_scope');
  const ids=pools.map(p=>(p.poolAddress??p.poolId).toLowerCase()),hashes=pools.map(p=>p.block?.hash);ok([2,3].includes(pools.length)&&tokenOrder.length===pools.length+1&&new Set(ids).size===ids.length&&new Set(hashes).size===1&&/^0x[0-9a-f]{64}$/.test(hashes[0]),'distinct_same_hash_required');
  ok(tokenOrder[0].toLowerCase()===USDC&&tokenOrder.at(-1).toLowerCase()===USDC,'closed_native_usdc_required');
  const reserve=rat(str(reserveUnits));let lines=[{slope:one,intercept:zero,choice:[]}];
  for(let i=0;i<pools.length;i++){const m=model({pool:pools[i],tokenIn:tokenOrder[i],tokenOut:tokenOrder[i+1]});lines=lines.flatMap(p=>m.lines.map((q,k)=>({slope:mul(p.slope,q.slope),intercept:add(mul(p.intercept,q.slope),q.intercept),choice:[...p.choice,k?'boundary_tangent':'initial_marginal']})));}
  const witness=lines.find(l=>le(l.slope,one)&&le(l.intercept,reserve));
  return {status:witness?'conditional_all_size_zero_funding_fee_reserve_excluded':'conditional_all_size_exclusion_not_established',lines:lines.map(l=>({slope:fmt(l.slope),intercept:fmt(l.intercept),choice:l.choice})),witness:witness?{slope:fmt(witness.slope),intercept:fmt(witness.intercept),choice:witness.choice}:null,reserveUnits,currentVerified:false,actualFundingAvailable:null,actualExecutionGasUsdcUnits:null,quoteAttempted:false,executable:false};
 }catch(e){return {status:'withheld',reasonCode:e.message,currentVerified:false,quoteAttempted:false,executable:false};}
}
