import test from 'node:test';
import assert from 'node:assert/strict';
import {volatileInputArithmetic as calc} from '../aero-volatile-arithmetic.mjs';
const max=(1n<<256n)-1n;
const basic={reserve0:1000n,reserve1:1_000_000n,tokenInIndex:0,grossInput:1n,feeBps:30n};
test('source-specific whole-unit fee flooring is materially different from fractional math for a tiny hypothetical input',()=>{
 const r=calc(basic);
 assert.equal(r.feeUnits,0n);assert.equal(r.netInputUnits,1n);assert.equal(r.formulaOutputUnits,999n);
 assert.equal(r.mathematicalFractionalFeeOutputUnits,996n);assert.equal(r.roundingDeltaUnits,3n);
 assert.equal(r.actualQuote,false);assert.equal(r.executionEligible,false);assert.equal(r.profitDetermined,false);assert.equal(r.feeContextVerified,false);
 assert.equal(calc({...basic,grossInput:334n}).feeUnits,1n);
 assert.equal(calc({...basic,feeBps:0n}).roundingDeltaUnits,0n);
 assert.equal(calc({...basic,tokenInIndex:1}).formulaOutputUnits,0n);
});
test('exhaustive small integer domain matches independent maximal-output invariant search, both orientations',()=>{
 let n=0,delta=0,zero=0;
 for(let a=1n;a<=12n;a++)for(let b=1n;b<=12n;b++)for(let g=1n;g<=20n;g++)for(const f of [0n,30n,300n,1000n,2000n])for(const tokenInIndex of [0,1]){
  const r=calc({reserve0:a,reserve1:b,tokenInIndex,grossInput:g,feeBps:f}),x=tokenInIndex===0?a:b,y=tokenInIndex===0?b:a;
  // Independent brute-force invariant frontier; no copy of output formula.
  let best=0n;const charged=g*f/10000n;
  for(let o=1n;o<y;o++)if((x+g-charged)*(y-o)>=x*y)best=o;
  assert.equal(r.formulaOutputUnits,best);
  assert.ok(r.postFeeInvariant>=r.priorInvariant);
  assert.ok(r.roundingDeltaUnits>=0n);
  assert.equal(r.actualQuote,false);assert.equal(r.reserveStateVerified,false);assert.equal(r.balanceVerified,false);assert.equal(r.executionEligible,false);
  if(r.roundingDeltaUnits>0n)delta++;if(r.formulaOutputUnits===0n)zero++;n++;
 }
 assert.equal(n,28800);assert.equal(delta,2602);assert.equal(zero,3998);
});
test('rejects non-bigint/invalid index/fee and every checked arithmetic overflow lane',()=>{
 for(const options of [
  {reserve0:0n},{reserve1:-1n},{reserve0:1},{grossInput:0n},{grossInput:'1'},{tokenInIndex:'0'},{tokenInIndex:2},
  {feeBps:-1n},{feeBps:2001n},{feeBps:30},{grossInput:max+1n},
  {grossInput:max,feeBps:2n, reserve0:1n,reserve1:1n}, // fee multiplication
  {grossInput:max,reserve0:1n,reserve1:1n,feeBps:0n}, // received balance
  {grossInput:max/2n,reserve0:1n,reserve1:3n,feeBps:0n}, // output product
  {reserve0:max/2n,reserve1:3n,grossInput:1n,feeBps:0n}, // prior invariant
  {reserve0:max/2n,reserve1:2n,grossInput:1n,feeBps:0n} // post invariant overflows (output=0)
 ])assert.throws(()=>calc({...basic,...options}));
});
test('not a market quote, and cannot return an executable or profitable candidate',()=>{
 const r=calc({reserve0:100n,reserve1:100n,grossInput:1n,feeBps:30n,tokenInIndex:0});
 assert.equal(r.arithmeticStatus,'zero_output');
 for(const k of ['actualQuote','feeContextVerified','balanceVerified','reserveStateVerified','executionEligible','profitDetermined'])assert.equal(r[k],false);
 assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));assert.ok(Object.isFrozen(r));
});
