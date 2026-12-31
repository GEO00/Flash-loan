import {test} from 'node:test';import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../candidate-first-historical-identity-runner.mjs';
const p=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-first-candidate-historical-identity-';
test('actual first candidate historical code and hook-state witnesses match, execution remains withheld',()=>{
 const a=readVerifiedEvidence(new URL(prefix+'result.json.gz',p),'3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb','75adda0cde4363a37e0668fe7f3b237a8032d500c30934916adfdad6782deb20',new URL(prefix+'journal.jsonl.gz',p),'71ec0775d16f3c0dc9e5a7d9d19e6338b22cf75191e52091cafbb5883e3d501c','3703f0d4bdeaea6cc9e2dedb4fc1fc2f402e1a5abdb40f1178bb831d4d0589bc');
 assert.equal(a.requests,25);assert.equal(a.failure,null);assert.equal(a.fixture,false);assert.equal(a.projection.canonicalRecheckMatched,true);const rows=a.projection.projectionRows;
 for(const k of ['v3_pool_code','v3_factory_code','v4_manager_code','v4_hook_code','axis_proxy_code','axis_bound_implementation_code'])assert.equal(rows[k].matchesReviewedStaticOrPriorFactoryWitness,true,k);
 assert.equal(rows.axis_historical_implementation_slot.implementation,'0x24eb5084f83bea9f0eda8d53130bad9b62e08788');assert.equal(rows.usdc_code.identityOrBehaviorNotProven,true);assert.equal(rows.hook_start.decoded,'1792580400');assert.equal(rows.hook_enabled.decoded,true);assert.equal(rows.hook_started.decoded,true);assert.equal(rows.axis_decimals.decoded,'18');assert.equal(rows.usdc_decimals.decoded,'6');assert.equal(rows.pool_fee.decoded,'500');
 assert.equal(rows.pre_header.transactionListMatched,true);assert.equal(rows.post_header.transactionListMatched,true);
 for(const k of ['historicalIdentityVerified','transactionPrestateVerified','transactionBodyRootVerified','receiptSettlementVerified','usdcHistoricalProxyBehaviorVerified','tokenTransferBehaviorVerified','hooklessEligible','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false,k);
});
