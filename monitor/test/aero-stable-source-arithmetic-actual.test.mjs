import test from 'node:test';
import assert from 'node:assert/strict';
import {readAeroStableHistoricalSourceReference} from '../aero-stable-source-reference.mjs';
import {stableCurveInvariant,stableExactInputArithmetic,stableNetInputForOutputArithmetic,solveStableY} from '../aero-stable-source-arithmetic.mjs';

const W=10n**18n,MAX=(1n<<256n)-1n;
const source=readAeroStableHistoricalSourceReference(),actual={reserve0:BigInt(source.reserve0),reserve1:BigInt(source.reserve1),scale0:BigInt(source.scale0),scale1:BigInt(source.scale1)};
// Separate unlimited-integer bisection oracle, deliberately not the source
// Newton algorithm. Used only on positive, well-bounded arithmetic fixtures.
const oracleK=(x,y)=>((x*y/W)*(x*x/W+y*y/W))/W;
function minY(x,k,hi){let lo=0n;assert.ok(oracleK(x,hi)>=k);while(lo<hi){const mid=(lo+hi)/2n;if(oracleK(x,mid)>=k)hi=mid;else lo=mid+1n;}return lo;}
function oracleInput(state,idx,input,fee){const {reserve0:r0,reserve1:r1,scale0:s0,scale1:s1}=state;
 const a=r0*W/s0,b=r1*W/s1,k=oracleK(a,b),f=input*fee/10000n,net=input-f;
 const x=(idx===0?a:b)+net*W/(idx===0?s0:s1), y=idx===0?b:a;
 return {k,fee:f,net,y:minY(x,k,y),out:(y-minY(x,k,y))*(idx===0?s1:s0)/W};
}
test('actual same-anchor stable raw state is independently replayed, fee and quote remain absent',()=>{
 assert.equal(source.address,'0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431');
 assert.equal(source.anchor.number,'77557033');assert.equal(source.reserve0,'1157185219440635111406');assert.equal(source.reserve1,'102436941222045982');
 assert.equal(source.balance0,source.reserve0);assert.equal(source.balance1,source.reserve1);
 assert.equal(source.scale0,W.toString());assert.equal(source.scale1,W.toString());assert.equal(source.actualStableFeeBps,null);assert.equal(source.actualStableQuote,null);
 for(const k of ['quoteEligible','candidateEligible','executable','actualConsumedInputVerified','profitDetermined','currentVerified'])assert.equal(source[k],false);
 assert.equal(source.newRpcRequests,0);assert.equal(source.newQuoteRequests,0);
});
test('actual reserves with explicit hypothetical fee only: two directions match independent bisection',()=>{
 // 37 is a test assumption, not a measured or default stable fee.
 for(const [idx,input] of [[0,W],[1,10n**15n]]){
  const r=stableExactInputArithmetic({...actual,tokenInIndex:idx,grossInput:input,assumedFeeBps:37n}),o=oracleInput(actual,idx,input,37n);
  assert.equal(r.formulaOutputUnits,o.out);assert.equal(r.solver.y,o.y);assert.equal(r.targetK,o.k);assert.equal(r.feeUnits,o.fee);assert.equal(r.netInputUnits,o.net);
  assert.ok(r.solver.iterations>=1&&r.solver.iterations<=255);assert.equal(r.conditionalSwapInvariantPass,true);
  for(const k of ['actualQuote','feeContextVerified','actualConsumedInputVerified','tokenBehaviorVerified','executionEligible','quoteEligible','profitDetermined'])assert.equal(r[k],false);
 }
});
test('mixed decimal normalization and whole raw-unit fee floor, independent bisection parity',()=>{
 const s={reserve0:1234567n*10n**6n+123n,reserve1:1234567n*W+321n,scale0:10n**6n,scale1:W};
 for(const [i,input,fee] of [[0,1234567n,37n],[1,W+123n,29n],[0,1n,37n],[1,999n,37n]]){
  const r=stableExactInputArithmetic({...s,tokenInIndex:i,grossInput:input,assumedFeeBps:fee}),o=oracleInput(s,i,input,fee);
  assert.equal(r.feeUnits,o.fee);assert.equal(r.formulaOutputUnits,o.out);assert.equal(r.targetK,o.k);
 }
 const subfee=stableExactInputArithmetic({...actual,tokenInIndex:0,grossInput:1n,assumedFeeBps:37n});assert.equal(subfee.feeUnits,0n);assert.equal(subfee.formulaOutputUnits,0n);assert.equal(subfee.conditionalSwapArithmeticStatus,'zero_output_would_not_swap');
});
test('exact-output net curve inverse excludes fee quoter, respects upward raw-unit rounding',()=>{
 for(const [idx,input] of [[0,W],[1,10n**15n]]){
  const forward=stableExactInputArithmetic({...actual,tokenInIndex:idx,grossInput:input,assumedFeeBps:37n});
  const r=stableNetInputForOutputArithmetic({...actual,tokenOutIndex:1-idx,outputUnits:forward.formulaOutputUnits});
  const outReserve=idx===0?actual.reserve1:actual.reserve0,inReserve=idx===0?actual.reserve0:actual.reserve1;
  let lo=0n,hi=inReserve*2n; while(oracleK(outReserve-r.normalizedOutput,hi)<r.targetK)hi*=2n;
  const expected=minY(outReserve-r.normalizedOutput,r.targetK,hi);
  assert.equal(r.solver.y,expected);assert.equal(r.netInputRequiredUnits,expected-inReserve);
  assert.ok(r.netInputRequiredUnits<=forward.netInputUnits);assert.equal(r.grossInputRequiredUnits,null);assert.equal(r.actualQuote,false);
 }
 assert.throws(()=>stableNetInputForOutputArithmetic({...actual,tokenOutIndex:1,outputUnits:actual.reserve1}),/insufficient_liquidity/);
});
test('checked arithmetic preserves full precision mulDiv, rejects ordinary multiplication/quotient overflow',()=>{
 const s={reserve0:10n**30n,reserve1:10n**30n,scale0:W,scale1:W};
 assert.equal(stableCurveInvariant(s),oracleK(s.reserve0,s.reserve1)); // product stages exceed uint256 but divided result fits
 assert.throws(()=>stableCurveInvariant({...s,reserve0:MAX}),/checked_multiplication/);
 assert.throws(()=>stableCurveInvariant({...s,reserve0:10n**40n,reserve1:10n**40n}),/muldiv_quotient/);
 assert.throws(()=>stableExactInputArithmetic({...actual,tokenInIndex:0,grossInput:MAX,assumedFeeBps:2n}),/checked_multiplication/);
 assert.throws(()=>solveStableY({x:0n,targetK:1n,initialY:0n}),/division_by_zero/);
 assert.throws(()=>stableExactInputArithmetic({...actual,tokenInIndex:0,grossInput:1n}),/explicit_assumed_fee_bps/);
 assert.throws(()=>stableExactInputArithmetic({...actual,tokenInIndex:0,grossInput:1n,assumedFeeBps:2001n}),/outside_reviewed_fee_bound/);
 assert.throws(()=>stableExactInputArithmetic({...actual,tokenInIndex:0,grossInput:1n,assumedFeeBps:0n,scale0:3n}),/invalid_decimal_scale/);
 assert.throws(()=>stableExactInputArithmetic({...actual,tokenInIndex:0,grossInput:1n,assumedFeeBps:0n,reserve0:0n}),/reserve0/);
});
test('Newton boundary exits retain exact target or adjacent invariant, no fallback',()=>{
 const exact=solveStableY({x:W,targetK:oracleK(W,W),initialY:W});assert.equal(exact.termination,'exact_target');assert.equal(exact.y,W);
 const cases=[[0,W],[1,10n**15n],[1,1n]];
 const rows=cases.map(([idx,input])=>stableExactInputArithmetic({...actual,tokenInIndex:idx,grossInput:input,assumedFeeBps:37n}));
 assert.ok(rows.some(r=>r.solver.termination==='minimum_y_above_target'));
 assert.ok(rows.some(r=>r.solver.termination==='next_unit_above_target'));
 assert.ok(rows.some(r=>r.solver.unitUpSteps>0));
 for(const r of rows)assert.ok(r.solver.iterations<=255);
});
