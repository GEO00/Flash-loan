import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {replayPinnedDelta} from '../v3-state-delta-replay.mjs';
test('actual empty scoped log sample projects five heads and reconciles only independently observed covered snapshot fields',async()=>{
 const b=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-state-delta-reconciliation.json',import.meta.url));
 assert.equal(createHash('sha256').update(b).digest('hex'),'b8325eed13580831cd72b8b38e5630a9f943b54545281d973f5f069b58452f9e');
 const r=await replayPinnedDelta();assert.deepEqual(r,JSON.parse(b));
 assert.equal(r.projectedBlocks,5);assert.equal(r.observedLogCount,0);assert.equal(r.matchedPools,4);assert.equal(r.comparedPools,4);
 assert.deepEqual(r.steps.filter(s=>s.resetToIndependentlyObservedSnapshot).map(s=>s.head.number),['77457372','77457375']);
 assert.ok(r.steps.every(s=>s.status==='predicted_requires_independent_snapshot_verification'&&!s.currentVerified&&!s.executable));
 assert.equal(r.actualNonemptyEventTransitionsVerified,false);assert.equal(r.providerCompletenessProven,false);
 assert.equal(r.currentVerified,false);assert.equal(r.executable,false);
});
