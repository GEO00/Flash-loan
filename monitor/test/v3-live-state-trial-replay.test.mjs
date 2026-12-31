import test from 'node:test';
import assert from 'node:assert/strict';
import {readPinnedLiveStateTrial,replayLiveStateTrial} from '../v3-live-state-trial-replay.mjs';
const pinned=await readPinnedLiveStateTrial();
test('actual live aggregate trial preserves each exact state receipt and all six stale local routes',()=>{
 const {archive,summary}=pinned;
 assert.equal(summary.status,'exact_offline_live_trial_replay');assert.deepEqual(summary.durationsMs,[296,414,297]);
 assert.equal(summary.verifiedDataReceipts,9);assert.equal(summary.requests,12);assert.equal(summary.heads,7);
 assert.equal(summary.quotedRows,6);assert.equal(summary.supersededRows,6);assert.equal(summary.sameHeadRows,0);
 assert.equal(summary.positiveCandidates,0);assert.equal(summary.observedCurrentQuoter,false);assert.equal(summary.actualExecutionVerified,false);
 for(const t of archive.attempts){assert.deepEqual(t.rows.map(r=>r.returnedUnits),['9998713','9997275']);assert.ok(t.rows.every(r=>r.decision==='superseded_by_observed_head'&&r.estimatedNetUsdcUnits===null&&r.loanAvailability.status==='unknown'&&!r.candidateEligible&&!r.executable));}
});
test('mutated state, receipt, head, cost, or purported candidate cannot be replayed as verified live evidence',async()=>{
 for(const mutate of [
  x=>x.attempts[0].rows[0].candidateEligible=true,
  x=>x.attempts[0].rows[0].estimatedNetUsdcUnits='1000',
  x=>x.attempts[0].state.snapshots[0].liquidity='1',
  x=>x.attempts[0].latestHeadAtCompletion=x.attempts[0].head.number,
  x=>x.journal[0].result='0x01',
  x=>x.journal[1].params[1]='latest',
  x=>x.heads[1].parentHash='0x'+'ff'.repeat(32)
 ]){
  const a=structuredClone(pinned.archive);mutate(a);await assert.rejects(replayLiveStateTrial(a,pinned.declaration));
 }
});
