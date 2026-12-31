import test from 'node:test';import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../v4-historical-fee-reference-runner.mjs';
const p=n=>new URL('../../docs/evidence/base-2026-12-31-v4-historical-fee-reference-'+n,import.meta.url);
test('actual historical fee scenario verifies both source-bound implementations and all seven negative modeled rows',()=>{
 const r=readVerifiedEvidence(p('result.json.gz'),'bfb97aae1e6e587acb92e8a2f46112738979cb43ab40a57340bfec8becb97ed4','533c4d96613604bbc41be232833feb7ab316866164c06efc3f205045b1df8aa8',p('journal.jsonl.gz'),'9b2f39867c3fc58d7ccd6315a0eb727fb4dd72cf70254612d75b71a4bba838a8','830b4fc2dff1a6b6278977477866b0fc75901107e17ad8cfccaaf4113985dbe3');
 assert.equal(r.status,'observed_historical_v4_fee_scenario_only');assert.equal(r.requests,22);assert.equal(r.failure,null);assert.equal(r.projection.canonicalRecheckMatched,true);
 assert.equal(r.projection.headViews.parent.l1UpperBoundWei,'21889136672');assert.equal(r.projection.headViews.event.l1UpperBoundWei,'21422271629');
 for(const h of Object.values(r.projection.headViews)){assert.equal(h.implementationSlotMatched,true);assert.equal(h.fjord,true);assert.equal(h.isthmus,true);assert.ok(Object.values(h.operatorFeesWei).every(x=>x==='0'));}
 assert.deepEqual(r.projection.rows.map(x=>x.historicalBasePlusFeeScenarioDeltaUnits),['-2229','-2066','-1745','-1738','-2348','-2318','-2384']);assert.deepEqual(r.projection.rows.map(x=>x.historicalPriorityPlusFeeScenarioDeltaUnits),['-2258','-2095','-1774','-1767','-2377','-2347','-2413']);
 assert.ok(r.projection.rows.every(x=>x.actualAllInCostWei===null&&x.actualL1FeeWei===null&&x.actualOperatorFeeWei===null));assert.equal(r.executable,false);
});
