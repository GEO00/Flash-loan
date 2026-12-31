import {test} from 'node:test';
import assert from 'node:assert/strict';
import {computeV4ExactInputStep,quoteLocalV4ExactInput,evaluateLocalV4Sizes,directionalFeePips,V4_CORE_SOURCE} from '../v4-local-exact-step.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
const Q=1n<<96n,P=t=>String(sqrtPriceAtTick(t)),zero='0x'+'0'.repeat(40);
const base={sourceType:'synthetic_fixture',blockHash:'0x'+'ab'.repeat(32),poolId:'0x'+'cd'.repeat(32),hooks:zero,feeMode:'static',sqrtPriceX96:String(Q),tick:0,tickSpacing:1,liquidity:'1000000000000',lpFeePips:500,feeZeroForOnePips:0,feeOneForZeroPips:0,bitmapWords:[{word:0,bitmap:'0',ticks:[]}]};
const query=(state=base,over={})=>quoteLocalV4ExactInput({state,zeroForOne:false,amountInUnits:'1000000',sqrtPriceLimitX96:P(10),...over});
test('source pin and tick indexing bounds known V4 TickMath canonical values',()=>{
 assert.equal(V4_CORE_SOURCE.revision,'e50237c43811bd9b526eff40f26772152a42daba');
 assert.equal(P(-887272),'4295128739');assert.equal(P(887272),'1461446703485210103287273052203988822378723970342');
 assert.equal(P(1),'79232123823359799118286999568');assert.equal(P(0),String(Q));
});
test('partial exact-input V4 uses usable amount directly even if rounded sqrt does not move',()=>{
 const r=computeV4ExactInputStep({sqrtPriceCurrentX96:String(Q),sqrtPriceTargetX96:String(Q+1n),liquidity:String((1n<<128n)-1n),remainingInputUnits:'1',lpFeePips:0,protocolFeePips:0});
 assert.equal(r.sqrtPriceNextX96,String(Q));
 assert.equal(r.amountInExcludingFeeUnits,'1');assert.equal(r.amountOutUnits,'0');assert.equal(r.combinedFeeUnits,'0');
});
test('target-reaching exact step rounds invariant input and combined fee upward, output down',()=>{
 const r=computeV4ExactInputStep({sqrtPriceCurrentX96:String(Q),sqrtPriceTargetX96:String(2n*Q),liquidity:'100',remainingInputUnits:'200',lpFeePips:500,protocolFeePips:100});
 assert.deepEqual(r,{sqrtPriceNextX96:String(2n*Q),amountInExcludingFeeUnits:'100',amountOutUnits:'50',combinedFeeUnits:'1',protocolFeeUnits:'0',lpFeeUnits:'1',combinedFeePips:600,arithmeticOnly:true});
 const d=computeV4ExactInputStep({sqrtPriceCurrentX96:String(2n*Q),sqrtPriceTargetX96:String(Q),liquidity:'100',remainingInputUnits:'100',lpFeePips:0,protocolFeePips:1000});
 assert.equal(d.amountInExcludingFeeUnits,'50');assert.equal(d.amountOutUnits,'100');assert.equal(d.combinedFeeUnits,'1');assert.equal(d.protocolFeeUnits,'1');assert.equal(d.lpFeeUnits,'0');
 assert.equal(directionalFeePips(500,999),1499);
});
test('100% exact-input fee consumes remaining amount without price movement, not an output quote',()=>{
 const r=computeV4ExactInputStep({sqrtPriceCurrentX96:String(Q),sqrtPriceTargetX96:String(Q+1n),liquidity:'1000000000000',remainingInputUnits:'100',lpFeePips:1000000,protocolFeePips:0});
 assert.equal(r.amountInExcludingFeeUnits,'0');assert.equal(r.amountOutUnits,'0');assert.equal(r.combinedFeeUnits,'100');
});
test('full and price-limited partial inputs remain clearly distinct',()=>{
 const full=query();assert.equal(full.status,'model_full_input');assert.equal(full.consumedInputUnits,'1000000');assert.equal(full.remainingInputUnits,'0');assert.ok(BigInt(full.outputUnits)>0n);
 const partial=query(base,{amountInUnits:'10000000000000',sqrtPriceLimitX96:P(1)});
 assert.equal(partial.status,'model_partial_price_limit');assert.equal(partial.completeInput,false);
 assert.equal(BigInt(partial.consumedInputUnits)+BigInt(partial.remainingInputUnits),10000000000000n);
 assert.equal(partial.finalSqrtPriceX96,P(1));assert.equal(partial.candidateEligible,false);
});
test('upward initialized tick crossing adds signed net, down crossing subtracts same net',()=>{
 const ticks=[{tick:1,liquidityGross:'1000000000000',liquidityNet:'1000000000000'}];
 const state={...base,bitmapWords:[{word:0,bitmap:'2',ticks}]};
 const up=query(state,{amountInUnits:'100000000',sqrtPriceLimitX96:P(2)});
 assert.deepEqual(up.initializedTicksCrossed,[1]);assert.equal(up.finalLiquidity,'2000000000000');assert.equal(up.trace[0].endLiquidity,'2000000000000');
 const reverse={...state,sqrtPriceX96:P(2),tick:2,liquidity:'2000000000000'};
 const down=query(reverse,{zeroForOne:true,amountInUnits:'200000000',sqrtPriceLimitX96:P(0)});
 assert.deepEqual(down.initializedTicksCrossed,[1]);assert.equal(down.finalLiquidity,'1000000000000');
});
test('zero-liquidity gaps traverse initialized tick only when bitmap complete',()=>{
 const s={...base,liquidity:'0',bitmapWords:[{word:0,bitmap:'2',ticks:[{tick:1,liquidityGross:'1000000000000',liquidityNet:'1000000000000'}]}]};
 const r=query(s);
 assert.equal(r.status,'model_full_input');assert.equal(r.trace[0].amountInExcludingFeeUnits,'0');assert.deepEqual(r.initializedTicksCrossed,[1]);assert.ok(BigInt(r.outputUnits)>0n);
});
test('fail closed absent/missing/misaligned word evidence or initialized tick row',()=>{
 for(const s of [{...base,bitmapWords:[]},{...base,bitmapWords:[{word:0,bitmap:'2',ticks:[]}]},{...base,bitmapWords:[{word:0,bitmap:'0',ticks:[{tick:1,liquidityGross:'10',liquidityNet:'10'}]}]},{...base,hooks:'0x'+'01'.repeat(20)},{...base,feeMode:'dynamic'}]){
  const r=query(s);assert.equal(r.status,'unavailable');assert.equal(r.outputUnits,null);assert.equal(r.completeTraversedBitmapCoverage,false);
 }
 const missing=query(base,{zeroForOne:true,sqrtPriceLimitX96:P(-2)});
 assert.equal(missing.reason,'unknown_bitmap_word');
 const complete=query({...base,bitmapWords:[...base.bitmapWords,{word:-1,bitmap:'0',ticks:[]}]},{zeroForOne:true,sqrtPriceLimitX96:P(-2)});
 assert.equal(complete.status,'model_full_input');assert.deepEqual(complete.visitedBitmapWords,[0,-1]);
});
test('cap, negative compressed tick floor, source labels and finite size search do not promote',()=>{
 const cap=query(base,{zeroForOne:true,sqrtPriceLimitX96:P(-2),maxSteps:1});
 assert.equal(cap.reason,'step_cap_exceeded');
 const neg={...base,sqrtPriceX96:P(-1),tick:-1,tickSpacing:10,bitmapWords:[{word:-1,bitmap:'0',ticks:[]}]};
 assert.equal(query(neg,{zeroForOne:true,sqrtPriceLimitX96:P(-5)}).status,'model_full_input');
 const non=query({...base,sourceType:'historical_tick_evidence_unverified'});
 assert.equal(non.actualStateVerified,false);assert.equal(non.realQuoteParityVerified,false);assert.equal(non.executable,false);
 const grid=evaluateLocalV4Sizes({sizes:['1','1000000'],state:base,zeroForOne:false,sqrtPriceLimitX96:P(2)});
 assert.equal(grid.rows.length,2);assert.equal(grid.continuousOptimum,null);assert.equal(grid.concavityVerified,false);
 assert.throws(()=>evaluateLocalV4Sizes({sizes:['1','1']}),/invalid_size_grid/);
});
test('four independent numeric expectations from pinned official V4 SwapMath tests',()=>{
 // https://github.com/Uniswap/v4-core/blob/e50237c43811bd9b526eff40f26772152a42daba/test/libraries/SwapMath.t.sol
 // Static expected numeric facts; this does not execute Solidity or a live pool.
 const expected=[
 ['79228162514264337593543950336','79623317895830914510639640423','2000000000000000000','1000000000000000000',600,'9975124224178055','9925619580021728','5988667735148'],
 ['79228162514264337593543950336','250541448375047931186413801569','2000000000000000000','1000000000000000000',600,'999400000000000000','666399946655997866','600000000000000'],
 ['2','1','1','3915081100057732413702495386755767',1,'39614081257132168796771975168','0','39614120871253040049813'],
 ['2413','79887613182836312','1985041575832132834610021537970','10',1872,'9','0','1']
 ];
 for(const [p,t,L,a,f,input,out,fee] of expected){
  const r=computeV4ExactInputStep({sqrtPriceCurrentX96:p,sqrtPriceTargetX96:t,liquidity:L,remainingInputUnits:a,lpFeePips:f,protocolFeePips:0});
  assert.equal(r.amountInExcludingFeeUnits,input);
  assert.equal(r.amountOutUnits,out);
  assert.equal(r.combinedFeeUnits,fee);
 }
});
test('currency0 overflow fallback uses floored denominator term rather than unrestricted precise formula',()=>{
 const p=1n<<159n,L=(1n<<128n)-1n,a=(1n<<127n)-1n;
 const result=computeV4ExactInputStep({sqrtPriceCurrentX96:String(p),sqrtPriceTargetX96:'1',liquidity:String(L),remainingInputUnits:String(a),lpFeePips:0,protocolFeePips:0});
 const numerator=L*Q,den=numerator/p+a;
 assert.ok(a*p>((1n<<256n)-1n));
 assert.equal(result.sqrtPriceNextX96,String((numerator-1n)/den+1n));
 assert.equal(result.amountInExcludingFeeUnits,String(a));
});
test('interval coverage allows unreached initialized bits without inventing their liquidity',()=>{
 const sparse={...base,coverageMode:'traversed_interval',bitmapWords:[{word:0,bitmap:'4',ticks:[]}]};
 const full={...base,bitmapWords:[{word:0,bitmap:'4',ticks:[{tick:2,liquidityGross:'1000000',liquidityNet:'1000000'}]}]};
 const a=query(sparse),b=query(full);
 assert.equal(a.status,'model_full_input');assert.equal(a.outputUnits,b.outputUnits);
 assert.equal(a.finalSqrtPriceX96,b.finalSqrtPriceX96);
 assert.equal(a.completeTraversedBitmapCoverage,true);assert.equal(a.wholeWordLiquidityCoverage,false);
 assert.equal(query({...sparse,coverageMode:'whole_word'}).reason,'incomplete_bitmap_tick_coverage');
});
test('interval mode refuses at an actually crossed bit even if remaining input becomes zero exactly at it',()=>{
 const sparse={...base,coverageMode:'traversed_interval',bitmapWords:[{word:0,bitmap:'2',ticks:[]}]};
 const r=query(sparse,{amountInUnits:'100000000',sqrtPriceLimitX96:P(2)});
 assert.equal(r.reason,'missing_initialized_tick');assert.deepEqual(r.missingCoverage,{tick:1,word:0,direction:'oneForZero'});assert.equal(r.outputUnits,null);assert.equal(r.consumedInputUnits,null);
 const step=computeV4ExactInputStep({sqrtPriceCurrentX96:P(0),sqrtPriceTargetX96:P(1),liquidity:base.liquidity,remainingInputUnits:'100000000',lpFeePips:base.lpFeePips,protocolFeePips:0});
 const amount=String(BigInt(step.amountInExcludingFeeUnits)+BigInt(step.combinedFeeUnits));
 assert.equal(query(sparse,{amountInUnits:amount}).reason,'missing_initialized_tick');
 const supplied={...sparse,bitmapWords:[{word:0,bitmap:'2',ticks:[{tick:1,liquidityGross:'10',liquidityNet:'10'}]}]};
 assert.equal(query(supplied,{amountInUnits:amount}).status,'model_full_input');
});
test('interval coverage still rejects inconsistent rows and unknown adjacent word, no output on either',()=>{
 const sparse={...base,coverageMode:'traversed_interval',bitmapWords:[{word:0,bitmap:'0',ticks:[]}]};
 const r=query(sparse,{zeroForOne:true,sqrtPriceLimitX96:P(-2)});
 assert.equal(r.reason,'unknown_bitmap_word');assert.deepEqual(r.missingCoverage,{word:-1,direction:'zeroForOne'});assert.equal(r.outputUnits,null);
 const inconsistent={...sparse,bitmapWords:[{word:0,bitmap:'0',ticks:[{tick:1,liquidityGross:'10',liquidityNet:'10'}]}]};
 assert.equal(query(inconsistent).reason,'tick_row_not_in_observed_bitmap');
});
