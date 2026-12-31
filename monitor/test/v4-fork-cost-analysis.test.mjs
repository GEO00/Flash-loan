import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyzeFixedForkCosts,ceilUsdc} from '../v4-fork-cost-analysis.mjs';
test('actual seven historical local settlements and exact fee reference remain negative',()=>{
 const x=analyzeFixedForkCosts();assert.equal(x.localSuccessfulRows,7);assert.equal(x.quoteRows,12);assert.equal(x.negativeNominalNotAttemptedRows,5);
 assert.deepEqual(x.rows.map(r=>r.historicalBaseOnlyDeltaUnits),['-2171','-2008','-1687','-1680','-2291','-2261','-2327']);
 assert.deepEqual(x.rows.map(r=>r.historicalBaseOnlyUsdcUnits),['2360','2360','2360','2360','2346','2346','2346']);
 assert.deepEqual(x.rows.map(r=>r.historicalPublishedPriorityScenarioUsdcUnits),['2389','2389','2389','2389','2375','2375','2375']);
 assert.equal(x.rows[3].breakEvenGasAtHistoricalBaseOnlyMaxUnits,'106035');assert.equal(x.actualLiveProfitDetermined,false);assert.equal(x.externalTransactionsSent,0);
 assert.equal(x.rows.every(r=>r.localMorphoFeeUnits==='0'&&r.localActualL1FeeWei===null&&r.localActualOperatorFeeWei===null),true);
 assert.equal(x.deployments.every(r=>r.localGasUsedUnits==='1988259'&&!r.includedInPerRowCosts),true);
});
test('exact integer ceil of nonzero cost and reject malformed ratio',()=>{
 assert.equal(ceilUsdc('1','265433000000','99980000'),1n);assert.equal(ceilUsdc('0','265433000000','99980000'),0n);
 assert.throws(()=>ceilUsdc('1','0','99980000'),/invalid_oracle_ratio/);
 assert.throws(()=>ceilUsdc('01','1','1'),/invalid_uint/);
});
test('changed archive refused before any projection',()=>{
 const read=n=>{const b=readFileSync(new URL('../../docs/evidence/'+n,import.meta.url));if(n.endsWith('recovery-v1-parent-result.json'))b[10]^=1;return b};
 assert.throws(()=>analyzeFixedForkCosts(read),/archive_digest_mismatch/);
});
