import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateTwoCoinView as simulate} from '../curve-ng-two-coin-view-experiment.mjs';
const F=10n**10n,Q=10n**12n,abs=x=>x<0n?-x:x;
const fixture=(over={})=>({sourceType:'synthetic_fixture',scope:'standard_two_coin_six_decimals',isMeta:false,decimals:[6,6],assetTypes:[0,0],ratesUnits:[(10n**30n).toString(),(10n**30n).toString()],balancesUnits:['1000000000','1000000000'],amountInUnits:'10000000',inputIndex:0,outputIndex:1,APrecise:'10000',A:'100',feeUnits:'4000000',offpegMultiplierUnits:'20000000000',...over});
// Independent reference: bisection on exact rational invariant polynomial and
// quadratic, no iterative D_P or Newton rounding. It models the continuous
// mathematical roots quantized down; it is not a second deployed-source
// implementation, so allow <=1 raw-unit difference after rounding.
function floorRoot(hi,poly){
 let lo=0n;assert.ok(poly(lo)<=0n&&poly(hi)>=0n);
 while(hi-lo>1n){const m=(hi+lo)/2n;if(poly(m)>0n)hi=m;else lo=m;}
 return poly(hi)===0n?hi:lo;
}
function reference(f){
 const xp=f.balancesUnits.map(v=>BigInt(v)*Q),ann=BigInt(f.A)*200n,S=xp[0]+xp[1],K=4n*xp[0]*xp[1],i=f.inputIndex,j=f.outputIndex;
 const D=floorRoot(S,d=>100n*d**3n+K*(ann-100n)*d-K*ann*S);
 const x=xp[i]+BigInt(f.amountInUnits)*Q;
 const y=floorRoot(D+xp[j],z=>4n*x*(ann*z*z+(ann*x+100n*D-ann*D)*z)-100n*D**3n);
 const a=(xp[i]+x)/2n,b=(xp[j]+y)/2n,fee=BigInt(f.feeUnits),m=BigInt(f.offpegMultiplierUnits);
 const dyn=m<=F?fee:m*fee/(F+(m-F)*4n*a*b/(a+b)**2n);
 const gross=xp[j]-y-1n;return {D,y,dyn,out:(gross-gross*dyn/F)/Q};
}
test('closed-form balanced invariant and independent polynomial reference, both directions and imbalanced fixtures',()=>{
 const cases=[fixture(),fixture({inputIndex:1,outputIndex:0}),fixture({balancesUnits:['400000000','1600000000']}),fixture({balancesUnits:['400000000','1600000000'],inputIndex:1,outputIndex:0}),fixture({feeUnits:'0',offpegMultiplierUnits:'0'}),fixture({APrecise:'499',A:'4',balancesUnits:['1000000','1000000000'],amountInUnits:'100000'}),fixture({APrecise:'25001',A:'250',balancesUnits:['1500000000','700000000'],amountInUnits:'250000000'}),fixture({amountInUnits:'1'})];
 for(const f of cases){const a=simulate(f);assert.equal(a.status,'synthetic_nominal_view_result',JSON.stringify({f,a}));const e=reference(f);assert.ok(abs(BigInt(a.syntheticAmountOutUnits)-e.out)<=1n,JSON.stringify({f,a,expected:e.out.toString()}));assert.ok(abs(BigInt(a.normalizedInvariant)-e.D)<=2n);assert.ok(abs(BigInt(a.normalizedOutputBalance)-e.y)<=2n);assert.ok(!a.executable&&!a.candidateEligible&&a.consumedInputUnits===null);}
 const balanced=simulate(cases[0]);assert.equal(balanced.normalizedInvariant,'2000000000000000000000');
});
test('source-specific deterministic rounding vectors and coarse view amplifier',()=>{
 const a=simulate(fixture()),b=simulate(fixture({APrecise:'10049'}));assert.equal(a.syntheticAmountOutUnits,'9995010');assert.equal(a.dynamicFeeUnits,'4000049');assert.equal(a.normalizedGrossOutput,'9999009901970393118');
 assert.equal(b.syntheticAmountOutUnits,a.syntheticAmountOutUnits);assert.equal(b.effectiveViewsAmpUnits,'10000');assert.equal(b.coarseRampDifference,true);
 const c=simulate(fixture({balancesUnits:['400000000','1600000000']}));assert.equal(c.syntheticAmountOutUnits,'10275189');assert.equal(c.dynamicFeeUnits,'4860241');assert.ok(BigInt(c.dynamicFeeUnits)>4000000n);
 assert.ok(BigInt(simulate(fixture({feeUnits:'0'})).syntheticAmountOutUnits)>=BigInt(a.syntheticAmountOutUnits));
});
test('unreviewed scope, actual-input labels, indices, rates, zero, uint and fee conflicts abstain',()=>{
 for(const over of [{sourceType:'actual'},{isMeta:true},{assetTypes:[0,1]},{decimals:[6,18]},{balancesUnits:['0','10']},{balancesUnits:['1','0']},{inputIndex:1},{outputIndex:2},{ratesUnits:['1','1']},{amountInUnits:'0'},{amountInUnits:'-1'},{amountInUnits:(2n**256n).toString()},{balancesUnits:[((1n<<256n)-1n).toString(),'10']},{A:'101'},{A:'0',APrecise:'99'},{feeUnits:'5000000001'},{offpegMultiplierUnits:'10000000000000000000'}]){
  const a=simulate(fixture(over));assert.equal(a.status,'withheld_synthetic',JSON.stringify({over,a}));assert.equal(a.syntheticAmountOutUnits,null);assert.equal(a.executable,false);
 }
});
