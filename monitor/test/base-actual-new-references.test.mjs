// Replay new actual archives, independently from synthetic transport tests.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence as replayFee} from '../published-flash-fee-reference-runner.mjs';
import {readVerifiedEvidence as replayLogs} from '../base-pool-prefix-events-runner.mjs';
const evidence=new URL('../../docs/evidence/',import.meta.url);
const path=(prefix,suffix)=>new URL(prefix+suffix,evidence);
const fee='base-2026-12-31-published-flash-fee-reference-';
const logs='base-2026-12-31-pool-prefix-events-';

test('actual example08 archive: nine scoped reads, historic fee subset conversion, no all-in profit',()=>{
 const a=replayFee(path(fee,'result.json.gz'),'41b849fc9776e5d643d3252ff2068a84e1e6e6138d35698bcc3287461f9299d6','8878abffd17fb3726f066725f9981d3854f3276f2b99c7e1c2a1bb1946946fc6',path(fee,'journal.jsonl.gz'),'1ecba40890c9d3cd47d27f11db1851d13ced586763756dd63e521812e19118e7','c86e0246363a5f3f0b4f1113a37dc8e3a9552de4e8e49f6d37347049fcd522e0');
 assert.equal(a.requests,9); assert.equal(a.failure,null); assert.equal(a.fixture,false);assert.equal(a.projection.canonicalRecheckMatched,true);
 const r=a.projection.rows[0],n=298503261539n*299490674100n,d=99978564n*10n**12n,ceil=(n+d-1n)/d;
 assert.equal(ceil,895n);assert.equal(r.originalReceiptGasSubsetReferenceUsdcUnits,String(ceil));assert.equal(r.emittedResidualMinusFeeSubsetReferenceUsdcUnits,String(63932n-ceil));
 for(const f of ['feedFreshnessVerified','operatorFeeKnown','costPayerAssociationVerified','transactionPrestateVerified','clipperSignedQuoteReproduced','actualAllInCostVerified','settlementVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[f],false,f);
});
test('actual original V4 source block survey: two exact target logs only, no inference of completeness or prestate',()=>{
 const a=replayLogs(path(logs,'result.json.gz'),'450c05c301177f6cfb011f4753d597915e7edf0c9b182012136b8438a8cd0049','a995bc8987919f540a37fdbc1f3269a9499617485f42c5e3d0cb9148a21a4822',path(logs,'journal.jsonl.gz'),'196fbbb28da48356fc3a13a2a5e60a00fe32360e76f2cec098f76e625dc0f273','be1dec84f1a4dbe6284a2fa2fca2ce74df1c9ff5f9afc11192ce53e95c6a3fcc');
 assert.equal(a.requests,4);assert.equal(a.failure,null);assert.equal(a.projection.fixture,false);
 assert.deepEqual(a.projection.rows.map(x=>[x.transactionIndex,x.logIndex,x.event]),[[190,505,'Swap'],[190,506,'Swap']]);assert.equal(a.projection.totalReturned,2);assert.equal(a.projection.beforeCount,0);assert.equal(a.projection.afterCount,0);assert.equal(a.projection.unknownMatchingEvents,0);
 for(const f of ['providerCompletenessProven','transactionTrieInclusionVerified','receiptTrieInclusionVerified','transactionBoundaryStateVerified','fullStateVerified','settlementVerified','profitVerified','currentVerified','candidateEligible','executable'])assert.equal(a[f],false,f);
});
