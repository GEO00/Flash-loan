import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readActualFixedCohortCostFrontier} from '../actual-fixed-cohort-cost-frontier.mjs';

const a=readActualFixedCohortCostFrontier();
const hashes=[
 '0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891',
 '0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86',
 '0x978bd04bd9da8169c6478f16310fd414aae4d2fbf98f107da851cf4e4330a763',
 '0xc28b82c079ce2c996e77a7d5f36aa689f8b684818ac1b86e06bb384da9f33a96',
 '0xa938c35d239d2b128dbdd491572bf00bea8a66c056668262f30307cedd57a7fe',
 '0x00bcdb591b33f2b8cb5825ffd40f26dd228e3d7e8a876e8411954f865400f20b',
 '0x99b8446bc1119a4213cf61ac265faa380e3133c889fdead6e8300b5bd14b9856'
];
test('exact seven-case denominator preserved; unresolved emitted flows not labeled economic negatives',()=>{
 assert.deepEqual(a.rows.map(r=>r.transactionHash),hashes);
 assert.deepEqual([a.selectedCases,a.conditionalComparedCases,a.withheldCases,a.strictPositiveConditionalArithmeticCases,a.economicallyVerifiedCases,a.economicDenominator],[7,4,3,4,0,null]);
 for(const i of [2,4,5]){
  const r=a.rows[i];assert.equal(r.comparison.comparisonKind,'withheld');assert.equal(r.comparison.frontier,null);assert.equal(r.comparison.feeOracle,null);assert.deepEqual(r.comparison.denominatorRows,[]);
 }
 assert.equal(a.rows[2].actorRows[0].rawNetEmittedUnits,'-101365603858624838');
 assert.deepEqual(a.rows[4].actorRows,[]);
 assert.equal(a.rows[5].actorRows[0].rawNetEmittedUnits,'0');
 assert.equal(a.rows[1].actorRows.every(t=>t.rawNetEmittedUnits==='0'),true);
 assert.match(a.rows[1].comparison.residualAttribution,/forwarded/);
 for(const r of [a,...a.rows])for(const k of ['actualAllInCostVerified','actualBalanceChangesVerified','actualSettlementVerified','ownershipVerified','costPayerAssociationVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(r[k],false,k);
 for(const row of a.rows){assert.equal(row.feeReference.operatorFeeWei,null);assert.equal(row.feeReference.feeMetadataReceiptRootCommitted,false);}
 assert.equal(a.capacityVerified,false);assert.equal(a.marketRecallDetermined,false);assert.equal(a.financingCostVerified,false);assert.equal(a.privateSubmissionCostKnown,false);
});

test('independent integer frontier calculation and adjacent-wei strict boundaries on actual cases 1, 2, 4, 7',()=>{
 const refs=[
  [0,2529n,1055241465482n,159616006408n,99975478n*10n**12n,1685n,844n,1584039029367n,1583412679414n,528171213932n],
  [1,17446n,6092679106681n,159616006408n,99975478n*10n**12n,9728n,7718n,10927301267829n,10926674917877n,4833995811196n],
  [3,9128921607836n,6600405041970n,1n,1n,6600405041970n,2528516565866n,9128921607836n,9128921607835n,2528516565865n],
  [6,5580332309614n,4629539507148n,1n,1n,4629539507148n,950792802466n,5580332309614n,5580332309613n,950792802465n]
 ];
 for(const [i,g,w,n,d,c,r,b,p,h] of refs){
  const compare=a.rows[i].comparison,f=compare.frontier;
  const converted=x=>(x*n+d-1n)/d;
  assert.equal(converted(w),c);assert.equal(g-c,r);
  assert.equal(converted(b)<=g,true);assert.equal(converted(b+1n)>g,true);
  assert.equal(converted(p)<=g-1n,true);assert.equal(converted(p+1n)>g-1n,true);
  assert.equal(p-w,h);
  assert.equal(f.conditionalResidualRaw,String(g));assert.equal(f.convertedObservedFeeSubsetRaw,String(c));assert.equal(f.residualMinusKnownFeeSubsetRaw,String(r));
  assert.deepEqual(f.conversionRawUnitsPerWei,{numerator:String(n),denominator:String(d)});
  assert.equal(f.maxTotalFeeWeiNonnegativeRawArithmetic,String(b));assert.equal(f.maxTotalFeeWeiStrictlyPositiveRawArithmetic,String(p));
  assert.equal(f.signedAdditionalFeeWeiHeadroomNonnegativeRawArithmetic,String(b-w));
  assert.equal(f.signedAdditionalFeeWeiHeadroomStrictlyPositiveRawArithmetic,String(h));
  assert.deepEqual(f.feeSubsetShareOfResidual,{numerator:String(c),denominator:String(g)});
  assert.equal(f.strictPositiveArithmeticAtObservedFeeSubset,true);
  if(i===0||i===1){
   assert.equal(compare.feeOracle.blockHash,a.rows[i].blockHash);
   assert.equal(compare.feeOracle.blockEndNotPrestate,true);
   assert.equal(compare.feeOracle.feedFreshnessVerified,false);
  }else assert.equal(compare.feeOracle,null);
 }
});

test('same-address denominator distinctions: repayment versus distinct swap spend and financing transfer',()=>{
 const [first,second]=a.rows;
 const d1=first.comparison.denominatorRows,d2=second.comparison.denominatorRows;
 assert.deepEqual(d1.map(x=>[x.kind,x.rawDenominator,x.emittedResidualBps,x.afterFeeSubsetArithmeticBps]),
  [['emitted_first_leg_repayment','1499117',{numerator:'25290000',denominator:'1499117'},{numerator:'8440000',denominator:'1499117'}]]);
 assert.deepEqual(d2.map(x=>[x.kind,x.rawDenominator,x.emittedResidualBps,x.afterFeeSubsetArithmeticBps]),[
  ['sum_emitted_swap_spends','458757295',{numerator:'174460000',denominator:'458757295'},{numerator:'77180000',denominator:'458757295'}],
  ['emitted_financing_transfer','700000000000',{numerator:'174460000',denominator:'700000000000'},{numerator:'77180000',denominator:'700000000000'}]
 ]);
 assert.equal(182190850n+276566445n,458757295n);assert.equal(86458727n+372316014n-458757295n,17446n);
 assert.equal(d2[0].rawDenominator!==d2[1].rawDenominator,true);
 for(const i of [2,3,4,5,6])assert.deepEqual(a.rows[i].comparison.denominatorRows,[]);
});
