import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {legCeiling,pathCeiling,allSizeReserveProof} from '../v3-first-boundary-ceiling.mjs';
import {replay} from '../v3-first-boundary-ceiling-replay.mjs';
const Q=2n**96n,ceil=(n,d)=>(n+d-1n)/d,scope='ordinary_fixed_fee_v3_distinct_same_hash',hash='0x'+'a'.repeat(64);
const pool=(tick,price,over={})=>({poolId:'0x'+'1'.repeat(40),block:{hash},venue:'uniswap-v3',feePips:100,tickSpacing:1,tick,sqrtPriceX96:String(price),liquidity:'1000000000000',token0:'a',token1:'b',...over});
test('aligned exact boundary immediate-cross direction and negative spacing selection',()=>{
 const p=pool(0,Q),q=pool(-1,Q);
 const down=legCeiling({pool:p,tokenIn:'a',tokenOut:'b',amountInUnits:'1000000'}),up=legCeiling({pool:p,tokenIn:'b',tokenOut:'a',amountInUnits:'1000000'});
 assert.equal(down.immediateBoundary,true);assert.equal(down.amountOutUpperUnits,down.initialMarginalUpperUnits);assert.equal(up.boundaryTick,1);assert.equal(up.immediateBoundary,false);
 const down2=legCeiling({pool:q,tokenIn:'a',tokenOut:'b',amountInUnits:'1000000'}),up2=legCeiling({pool:q,tokenIn:'b',tokenOut:'a',amountInUnits:'1000000'});
 assert.equal(up2.immediateBoundary,true);assert.equal(down2.boundaryTick,-1);
 const n=pool(-23,sqrtPriceAtTick(-23)+1n,{feePips:500,tickSpacing:10});
 assert.equal(legCeiling({pool:n,tokenIn:'a',tokenOut:'b',amountInUnits:'1'}).boundaryTick,-30);
 assert.equal(legCeiling({pool:n,tokenIn:'b',tokenOut:'a',amountInUnits:'1'}).boundaryTick,-20);
});
test('independent rounded first-range step, then optimistic boundary tail for both directions',()=>{
 // Construct price between ticks. Actual first-range exact-input step
 // independently rounds target input up, output down, and partial price
 // toward initial price. At earliest boundary assume ideal marginal tail.
 for(const tick of [-100,-1,0,137]){
  const start=(sqrtPriceAtTick(tick)+sqrtPriceAtTick(tick+1))/2n,p=pool(tick,start),L=BigInt(p.liquidity);
  for(const down of [true,false]){
   const B=sqrtPriceAtTick(down?tick:tick+1),delta=down?start-B:B-start;
   const need=down?ceil(L*Q*delta,start*B):ceil(L*delta,Q);
   const fullOut=down?L*delta/Q:L*Q*delta/(start*B);
   let prior=0n;
   for(const amount of [0n,1n,10n,10n**5n,10n**7n,10n**9n,10n**12n]){
    const net=amount*999900n/1000000n;
    let rounded;
    if(net>=need){const tail=net-need;rounded=fullOut+(down?tail*B*B/(Q*Q):tail*Q*Q/(B*B));}
    else{
     const end=down?ceil(L*Q*start,L*Q+net*start):start+net*Q/L;
     rounded=down?L*(start-end)/Q:L*Q*(end-start)/(end*start);
    }
    const r=legCeiling({pool:p,tokenIn:down?'a':'b',tokenOut:down?'b':'a',amountInUnits:String(amount)}),upper=BigInt(r.amountOutUpperUnits);
    assert.ok(rounded<=upper&&upper<=BigInt(r.initialMarginalUpperUnits)&&upper>=prior);
    prior=upper;
   }
  }
 }
});
test('invalid identity/tick/liquidity/fee/hash fails closed and no bitmap is consumed',()=>{
 const p=pool(0,Q),q=pool(0,Q,{poolId:'0x'+'2'.repeat(40)});
 for(const over of [{liquidity:'0'},{tick:-3},{feePips:3000},{tickSpacing:10},{venue:'other'},{sqrtPriceX96:'0'}])assert.throws(()=>legCeiling({pool:{...p,...over},tokenIn:'a',tokenOut:'b',amountInUnits:'10'}));
 const base={pools:[p,q],tokenOrder:['a','b','a'],amountInUnits:'100',conditionalScope:scope};
 assert.equal(pathCeiling(base).status,'conditional_boundary_ceiling');
 assert.equal(pathCeiling({...base,pools:[p,p]}).status,'withheld');
 assert.equal(pathCeiling({...base,pools:[p,{...q,block:{hash:'0x'+'b'.repeat(64)}}]}).status,'withheld');
 assert.equal(pathCeiling({...base,conditionalScope:'unknown'}).status,'withheld');
 assert.equal(allSizeReserveProof({...base,tokenOrder:['a','b','b'],reserveUnits:'50000'}).status,'withheld');
 assert.equal(allSizeReserveProof({...base,reserveUnits:'50000'}).status,'withheld');
 const usdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';const huge=allSizeReserveProof({...base,pools:[{...p,token0:usdc},{...q,token0:usdc}],tokenOrder:[usdc,'b',usdc],reserveUnits:'50000'});
 assert.equal(huge.status,'conditional_all_size_zero_funding_fee_reserve_excluded');assert.equal(huge.actualFundingAvailable,null);
});
test('actual fixed archive replay, fresh zero-funding-fee counterfactual only',async()=>{
 const a=await replay();const b=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-first-boundary-ceiling.json.gz',import.meta.url)),raw=gunzipSync(b,{maxOutputLength:717189});assert.equal(createHash('sha256').update(b).digest('hex'),'aa9e1c1c3bf81a2d0469500e9dee56edb877da08b75e9ef4fdd204b7fd3de2d1');assert.equal(createHash('sha256').update(raw).digest('hex'),'580c0ad34fa2d9354c4636383ffcc0166a84679933e99262c5622f026b0b9d9c');assert.deepEqual(a,JSON.parse(raw));
 assert.deepEqual(a.counts,{plannedRows:304,actualRows:288,numeric:288,boundWithheld:0,unavailable:16,violations:0,improved:288,uniqueLegs:341,legViolations:0,legWithheld:0,legImproved:324});
 const fresh=a.fresh.rows.filter(r=>BigInt(r.originalMarginalGrossUpperUnits)>0);
 assert.deepEqual(fresh.map(r=>r.boundaryGrossUpperUnits),['244','-91575']);
 assert.ok(fresh.every(r=>r.allSizeConditionalProof.status==='conditional_all_size_zero_funding_fee_reserve_excluded'));
 assert.ok(fresh.every(r=>r.allSizeConditionalProof.actualFundingAvailable===null&&r.allSizeConditionalProof.actualExecutionGasUsdcUnits===null));
});
