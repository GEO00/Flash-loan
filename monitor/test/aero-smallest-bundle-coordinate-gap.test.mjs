import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readAeroSmallestBundleCoordinateGap} from '../aero-smallest-bundle-coordinate-gap.mjs';
const a=readAeroSmallestBundleCoordinateGap();
function exact(r,n,d){assert.equal(BigInt(r.numerator)*d,n*BigInt(r.denominator));assert(BigInt(r.denominator)>0n)}
test('actual anchor and fixed smallest bundle, raw fee markers separate from applicable fees and four finite historical contexts',()=>{
 assert.equal(a.anchor.number,'77557033');assert.equal(a.anchor.hash,'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e');
 assert.deepEqual(a.frozenBundle.poolAddresses,['0x422df9aa896e883c9cdcbad309c0785b7364a1cf','0xf634058dc94e6bf8e828e27621320c423bc8b18e']);
 assert.equal(a.frozenBundle.topologyPaths,2);assert.equal(a.frozenBundle.eligiblePaths,0);
 assert.equal(a.basic.rawReserve0,'21592293736942743138162424');assert.equal(a.basic.rawReserve1,'9395827771791');assert.equal(a.cl.sqrtPriceX96Raw,'52184465154481817999485');
 assert.deepEqual(a.cl.rawDynamicFeeConfig,['153','50000','10800000',false,'0']);assert.equal(a.cl.rawBlockFee,'0');assert.equal(a.cl.effectiveFeeBps,null);
 assert.deepEqual(a.basic.observedContexts.map(c=>[c.rowId,c.inputRaw,c.totalFeeBps]),[['10_usdc_forward','10000000','31'],['10_usdc_reverse','22816064992307058961','31'],['1000_usdc_forward','1000000000','31'],['1000_usdc_reverse','2276644199944686217458','31']]);
 assert.equal(a.basic.contextFeeTransferable,false);
});
test('independent rational cross-product: descriptive gap and conditional friction use different denominators',()=>{
 const q=2n**192n,s=52184465154481817999485n,r0=21592293736942743138162424n,r1=9395827771791n;
 const n=r1*q,d=r0*s*s,o=a.descriptiveCoordinates,h=a.hypotheticalContinuousOrdinaryMarginalModel;
 exact(o.basicReserveRatio,r1*10n**12n,r0);exact(o.clSqrtDerived,s*s*10n**12n,q);
 exact(o.basicOverCL,n,d);exact(o.relativeCoordinateGapBps,(n-d)*10000n,d);
 exact(h.maxCombinedProportionalLossBpsForNonnegativeCoordinateProduct,(n-d)*10000n,n);
 assert(n>d&&30n*n<(n-d)*10000n&&31n*n>(n-d)*10000n);
 const x=n*9969n,y=d*10000n;
 exact(h.coordinateProductAfterHypotheticalBasicFriction,x,y);exact(h.coordinateProductMinusOneBps,(x-y)*10000n,y);
 exact(h.signedFurtherProportionalLossHeadroomBps,(x-y)*10000n,x);assert(x<y);
});
test('no actual quote, fee estimate, route admission or rejection, usable depth or current profit claim',()=>{
 for(const k of ['quoteEligible','exactFullInputQuoteEligible','actualConsumedInputVerified','actualEffectiveCLFeeVerified','actualApplicableBasicFeeVerified','usableDepthVerified','currentVerified','candidateEligible','executable','profitDetermined','routeRejected','routeAdmitted','networkAuthorized'])assert.equal(a[k],false,k);
 for(const k of ['finiteSizeBound','actualCLFeeBps','actualApplicableBasicFeeBps','actualQuote'])assert.equal(a[k],null,k);
 assert.equal(a.hypotheticalContinuousOrdinaryMarginalModel.conditionalOnly,true);assert.equal(a.hypotheticalContinuousOrdinaryMarginalModel.notAppliedToRoute,true);
 assert.equal(a.newRpcRequests,0);assert.equal(a.newQuoteRequests,0);
});
