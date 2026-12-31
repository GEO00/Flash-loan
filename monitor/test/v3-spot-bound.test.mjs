// Synthetic counterexamples under fixed scope identity; no real observations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {REVIEWED_V3 as P} from '../v3-reviewed-profile-v3.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {quoteReviewedV3} from '../v3-reviewed-quote-v3.mjs';
import {boundReviewedV3Leg,boundReviewedV3Routes} from '../v3-spot-bound.mjs';
const Q=1n<<96n;
const fixture=(p,{tick=0,liquidity='1000000',words=[{word:-1,bitmap:'0',ticks:[]},{word:0,bitmap:'0',ticks:[]}]}={})=>{
 const spacing=p.feePips===100?1:10;
 return {snapshot:{poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,tick,sqrtPriceX96:String(sqrtPriceAtTick(tick)),liquidity,lmPool:null,block:P.targetHead,bitmapWords:words},observation:{callerAttested:true,metadataReceiptSHA256:'a'.repeat(64),stateReceiptSHA256:'b'.repeat(64),block:P.targetHead,poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:'0x'+'c'.repeat(64),stateRuntimeHash:'0x'+'c'.repeat(64),precision:p.precision,tickSpacing:spacing,factoryTickSpacing:null}};
};
const weth=P.pools.filter(p=>p.precision.join(',')==='18,6'&&p.feePips===100);
test('synthetic exact fee floors, both directions and raw unit ratios, no decimal rescale',()=>{
 for(const p of P.pools){
  const f=fixture(p),n='10000',expected=10000n*(1000000n-BigInt(p.feePips))/1000000n;
  for(const t of [p.token0,p.token1]){
   const b=boundReviewedV3Leg({...f,tokenIn:t,amountInUnits:n}),q=quoteReviewedV3({...f,tokenIn:t,amountInUnits:n});
   assert.equal(b.status,'conditional_upper_bound');assert.equal(b.amountOutUpperUnits,String(expected));assert.equal(q.status,'quoted');assert.ok(BigInt(q.amountOutUnits)<BigInt(b.amountOutUpperUnits));
  }
 }
 const f=fixture(weth[0],{tick:10}),p=BigInt(f.snapshot.sqrtPriceX96),n=9999n;
 assert.equal(boundReviewedV3Leg({...f,tokenIn:f.snapshot.token0,amountInUnits:'10000'}).amountOutUpperUnits,String(n*p*p/(Q*Q)));
 assert.equal(boundReviewedV3Leg({...f,tokenIn:f.snapshot.token1,amountInUnits:'10000'}).amountOutUpperUnits,String(n*Q*Q/(p*p)));
});
test('synthetic positive gross spot ceiling can still have a gross loss: no candidate admission',()=>{
 const a=fixture(weth[0]),b=fixture(weth[1],{tick:10});
 const input='5000',first=boundReviewedV3Leg({...a,tokenIn:a.snapshot.token1,amountInUnits:input});
 const second=boundReviewedV3Leg({...b,tokenIn:b.snapshot.token0,amountInUnits:first.amountOutUpperUnits});
 assert.ok(BigInt(second.amountOutUpperUnits)>BigInt(input));
 const q=quoteReviewedV3({...a,tokenIn:a.snapshot.token1,amountInUnits:input}),r=quoteReviewedV3({...b,tokenIn:b.snapshot.token0,amountInUnits:q.amountOutUnits});
 assert.equal(q.status,'quoted');assert.equal(r.status,'quoted');assert.ok(BigInt(r.amountOutUnits)<BigInt(input));assert.equal(second.candidateEligible,false);
});
test('synthetic missing adjacent bitmap or zero active liquidity may deny exact amount, never proves tradability',()=>{
 const p=weth[0],f=fixture(p,{words:[{word:0,bitmap:'0',ticks:[]}]});
 const q=quoteReviewedV3({...f,tokenIn:p.token0,amountInUnits:'5000'}),b=boundReviewedV3Leg({...f,tokenIn:p.token0,amountInUnits:'5000'});
 assert.equal(q.status,'unavailable');assert.ok(q.reasonCodes.includes('unknown_bitmap_word'));assert.equal(b.status,'conditional_upper_bound');
 const empty=fixture(p,{liquidity:'0'});assert.equal(quoteReviewedV3({...empty,tokenIn:p.token1,amountInUnits:'5000'}).status,'unavailable');assert.equal(boundReviewedV3Leg({...empty,tokenIn:p.token1,amountInUnits:'5000'}).status,'conditional_upper_bound');
 assert.equal(b.executable,false);
});
test('synthetic crossed position with changed liquidity never breaks initial marginal bound',()=>{
 const p=weth[0],f=fixture(p,{words:[{word:-1,bitmap:String(1n<<255n),ticks:[{tick:-1,liquidityGross:'200000',liquidityNet:'200000'}]},{word:0,bitmap:'2',ticks:[{tick:1,liquidityGross:'200000',liquidityNet:'200000'}]}]});
 for(const t of [p.token0,p.token1]){
  const args={...f,tokenIn:t,amountInUnits:'100'},q=quoteReviewedV3(args),b=boundReviewedV3Leg(args);assert.equal(q.status,'quoted');assert.equal(q.initializedTicksCrossed,1);assert.ok(BigInt(q.amountOutUnits)<=BigInt(b.amountOutUpperUnits));
 }
});
test('scope mismatch and missing evidence abstain; full denominator retained',()=>{
 const f=fixture(weth[0]);
 for(const args of [{...f,observation:null},{...f,snapshot:{...f.snapshot,block:{...P.targetHead,number:'77474372'}}},{...f,snapshot:{...f.snapshot,tick:8}},{...f,snapshot:{...f.snapshot,feePips:'500'}}]){
  assert.equal(boundReviewedV3Leg({...args,tokenIn:f.snapshot.token0,amountInUnits:'10000'}).status,'withheld');
 }
 assert.equal(boundReviewedV3Leg({...f,tokenIn:f.snapshot.token0,amountInUnits:'0'}).amountOutUpperUnits,'0');
 const all=boundReviewedV3Routes({entries:P.pools.map(p=>fixture(p))});assert.equal(all.rows.length,304);assert.equal(all.coverage.nonpositiveCeilings,304);
 const none=boundReviewedV3Routes({entries:[]});assert.equal(none.rows.length,304);assert.equal(none.coverage.withheld,304);
});
