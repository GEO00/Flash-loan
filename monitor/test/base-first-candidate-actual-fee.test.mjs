import {test} from 'node:test';import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../candidate-first-cycle-fee-reference-runner.mjs';
const p=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-candidate-first-cycle-fee-reference-';
test('actual first broad-census candidate fee-subset comparison is positive conditional arithmetic, not profit',()=>{
 const a=readVerifiedEvidence(new URL(prefix+'result.json.gz',p),'230ac0abef1f7f590b1e7aeaf6418e6263b9738bb96f5499b282298b02242cb3','543d353469ca943c5779d81797d8b025e3e1bf53c0a928d3c76b96b86bff5c8a',new URL(prefix+'journal.jsonl.gz',p),'4bfa9621f8e1d3ba4f664e73218b9051692284a1ef90f99b18de88e27c3e8766','2506bf17407b7d9fc4d56d9da320ea5a7905142139d83b0d100e7d731f7b54f9');
 assert.equal(a.requests,9);assert.equal(a.failure,null);assert.equal(a.fixture,false);assert.equal(a.projection.canonicalRecheckMatched,true);const r=a.projection.rows[0];assert.deepEqual(r.conversionAssumedTokenDecimals,{weth:18,usdc:6});
 const n=1055241465482n*159616006408n,d=99975478n*10n**12n;const ceil=(n+d-1n)/d;assert.equal(ceil,1685n);assert.equal(r.originalReceiptGasSubsetReferenceUsdcUnits,String(ceil));assert.equal(r.emittedResidualMinusFeeSubsetReferenceUsdcUnits,String(2529n-ceil));
 for(const k of ['operatorFeeKnown','costPayerAssociationVerified','transactionPrestateVerified','actualAllInCostVerified','settlementVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false,k);
});
