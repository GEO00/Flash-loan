import test from 'node:test';
import assert from 'node:assert/strict';
import {readSevenTransferObservations} from '../base-seven-candidate-transfer-observations.mjs';
const x=readSevenTransferObservations();
test('all seven actual fixed candidates preserve exact emitted transfer shapes and unknown economics',()=>{
 assert.equal(x.selectedCandidates,7);assert.equal(x.verifiedCandidates,7);assert.equal(x.economicDenominator,null);
 assert.deepEqual(x.rows.map(r=>r.allLogCount),[6,20,12,12,10,12,12]);
 assert.deepEqual(x.rows.map(r=>r.feeReference.sumWei),['1055241465482','6092679106681','5117639845461','6600405041970','1874266544430','1973321061665','4629539507148']);
 for(const r of x.rows){assert.equal(r.transfers.length+r.otherLogs.length,r.allLogCount);for(const k of ['historicalPoolIdentityVerified','tokenIdentityVerified','transactionBodyRootVerified','ownershipVerified','actualSettlementVerified','allInProfitVerified','candidateEligible','executable'])assert.equal(r[k],false)}
});
test('first candidate exact two-leg transfer cycle remains residual comparison not independent profit',()=>{
 const r=x.rows[0],s=r.fixedCycleShape;
 assert.equal(s.intermediateRawAmount,'19709117344370735360');assert.equal(s.actorResidualUSDCAddressRaw,'2529');
 assert.deepEqual(r.actorRows.map(a=>a.rawNetEmittedUnits),['0','2529']);
 assert.equal(s.eventAmountFieldsConsistentWithTransfers,true);assert.equal(s.allInProfitVerified,false);
});
test('conditional WETH-address residual arithmetic does not imply payer, ownership or realized profit',()=>{
 assert.equal(x.rows[3].conditionalWrappedNativeFeeSubsetDifferenceRaw,'2528516565866');
 assert.equal(x.rows[6].conditionalWrappedNativeFeeSubsetDifferenceRaw,'950792802466');
 assert.equal(x.rows[3].costPayerAssociationVerified,false);assert.equal(x.rows[6].tokenIdentityVerified,false);
 assert.equal(x.rows[1].actorRows.every(r=>r.rawNetEmittedUnits==='0'),true);
});
