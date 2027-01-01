import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeAeroFirstCrossPoolEconomicBound} from '../aero-first-cross-pool-economic-bound.mjs';
const n=x=>BigInt(x.numerator),d=x=>BigInt(x.denominator);
test('actual archived endpoints: conditional ordinary all-size zero-fee ceilings and 28bps integer fee-floor rejection',()=>{
 const r=analyzeAeroFirstCrossPoolEconomicBound();
 assert.equal(r.archivedRows,63);assert.equal(r.newRpcRequests,0);
 for(const k of ['actualFeeVerified','actualQuote','actualOpportunity','profitDetermined','executionEligible'])assert.equal(r[k],false);
 const expected={
  P:['77556266','3113046632','4248629','7152045526363224474337','9760982437590561641','36'],
  E:['77556267','3177364375','4426365','7300594910707564797364','10170410501531247386','142']
 };
 for(const a of ['P','E']){
  const p=r[a], [block,qU,pU,qA,pA,dust]=expected[a],raw=p.observed;
  const X=BigInt(raw.reserve0),Y=BigInt(raw.reserve1),S=BigInt(raw.sqrtPriceX96),L=BigInt(raw.activeLiquidity),Q=2n**96n,B=BigInt(p.firstPossibleUpperSqrtPriceX96);
  assert.equal(p.anchor.number,block);assert.equal(p.firstPossibleUpperTick,-284600);assert.equal(p.firstPossibleUpperSqrtPriceX96,'52381518747141538580330');
  const g=p.rawCoordinateProduct,N=Y*Q*Q,D=X*S*S;
  assert.equal(n(g)*D,d(g)*N);assert(N>D);
  const b=p.marginalProportionalLossCutoffBps;
  assert.equal(n(b)*N,d(b)*10000n*(N-D));assert(n(b)<28n*d(b));
  assert.equal(n(p.unfavorableReverseProduct)*N,d(p.unfavorableReverseProduct)*D);
  assert.equal(p.reverseNoPositiveIntegerGainInOrdinaryModel,true);
  for(const [c,q,gain] of [[p.favorableUSDCStart,qU,pU],[p.favorableAEROStart,qA,pA]]){
   assert.equal(c.optimizerPrincipalFloorUnits,q);assert.equal(c.integerProfitUpperUnits,gain);
   assert.equal(c.continuousProfitCeilUnits,(BigInt(gain)+1n).toString());
   const h=c.curveH,gn=n(g),gd=d(g),hn=n(h),hd=d(h),u=BigInt(q),v=BigInt(c.optimizerPrincipalCeilUnits);
   // Independent integer cross-products of derivative and profit proof.
   assert(gn*hd*hd>=gd*(hd+hn*u)**2n);
   assert(gn*hd*hd<=gd*(hd+hn*v)**2n);
   const bound=c.firstPossibleBoundaryPrincipal;assert(v*d(bound)<n(bound));
   const tail=c.firstPossibleBoundaryTailSlopeUpper;
   assert.equal(n(tail)*X*B*B,d(tail)*Y*Q*Q);assert(n(tail)<d(tail));
   const M=BigInt(c.continuousProfitCeilUnits),disc=z=>4n*hn*z*hd*gd*gd-((gn-gd)*hd-gd*hn*z)**2n;
   assert(disc(M)>0n);assert(disc(M-1n)<0n);assert(c.globalConditionalBound);
  }
  const upper=p.favorableUSDCStart.firstPossibleBoundaryPrincipal;
  assert.equal(n(upper)*Q,d(upper)*L*(B-S));
  const f=p.conditionalBasicFeeFloorAtLeast28Bps,adj=f.feeAdjustedMarginalProduct;
  assert.equal(f.feeActuallyObservedAtThisAnchor,false);assert(n(adj)<d(adj));assert.equal(f.aeroDustThresholdUnits,dust);
  assert.equal(n(adj)*D*10000n,d(adj)*N*9972n);
  const z=BigInt(dust),deficit=10000n*D-9972n*N;
  assert(z*deficit>=10000n*(N-D));assert((z-1n)*deficit<10000n*(N-D));assert(Y*z<X);
  assert.equal(f.noPositiveIntegerReturnBothStartingTokensUnderOrdinaryModel,true);
 }
});
