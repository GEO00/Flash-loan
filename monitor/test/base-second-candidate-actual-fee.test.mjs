import {test} from 'node:test';import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../candidate-second-cycle-fee-reference-runner.mjs';
const p=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-candidate-second-cycle-fee-reference-';
test('actual second candidate residual exceeds known conditional fee subset, no net attribution',()=>{
 const a=readVerifiedEvidence(new URL(prefix+'result.json.gz',p),'2ec1013cfdd68445dca250d9d051aae17b3e63ad3ee8271227d1fe3e1d569434','fe98d6b0a93ad93e8b7aff6c0c82261108e8dfd196396834e5de54de2a76fdaa',new URL(prefix+'journal.jsonl.gz',p),'9b640c120ae0e2c2e384020032337313a619879e51a7c5f2f7ebf827b39e0ac1','80c71dc13aec6e7b74ffc433d028a3c7f4f9492580d83222fc766f39075ea6b6');
 assert.equal(a.requests,9);assert.equal(a.failure,null);assert.equal(a.fixture,false);assert.equal(a.projection.canonicalRecheckMatched,true);const r=a.projection.rows[0];assert.deepEqual(r.conversionAssumedTokenDecimals,{weth:18,usdc:6});
 const n=6092679106681n*159616006408n,d=99975478n*10n**12n,ceil=(n+d-1n)/d;assert.equal(ceil,9728n);assert.equal(r.originalReceiptGasSubsetReferenceUsdcUnits,String(ceil));assert.equal(r.emittedResidualMinusFeeSubsetReferenceUsdcUnits,String(17446n-ceil));
 for(const k of ['operatorFeeKnown','costPayerAssociationVerified','transactionPrestateVerified','actualAllInCostVerified','settlementVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false,k);
});
