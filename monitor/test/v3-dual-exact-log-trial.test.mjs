import test from 'node:test';import assert from 'node:assert/strict';
import {readPinnedExactComparison,replayScopedCoordinator} from '../v3-dual-exact-log-trial.mjs';
test('actual archived six-head dual subscription matches 12/12 exact historical provider logs',async()=>{
 const {archive,comparison,journal}=await readPinnedExactComparison();
 assert.equal(archive.requests,19);assert.equal(journal.length,19);
 assert.equal(comparison.sampledBlocks,6);assert.equal(comparison.exactObservedAgreementBlocks,6);
 assert.equal(comparison.expectedLogCount,12);assert.equal(comparison.retainedStreamLogCount,12);assert.equal(comparison.matchingLogCount,12);
 assert.deepEqual(comparison.rows.map(r=>r.matched.map(x=>x.logMinusHeadReceiptMs)),[[],[2,2,3],[],[2,3,3],[5,6],[5,5,7,8]]);
 assert.equal(comparison.currentVerified,false);assert.equal(comparison.providerCompletenessProven,false);assert.equal(comparison.executable,false);
});
test('actual notification sequence drives bounded coordinator without inferring complete receipts',async()=>{
 const out=await replayScopedCoordinator();
 assert.equal(out.updates.filter(r=>r.kind==='head').length,5);
 assert.equal(out.updates.filter(r=>r.kind==='log').length,12);
 assert.ok(out.streamOnly.blocks.every(b=>b.receiptCount===null));
 assert.equal(out.afterReceipts.blocks.length,5);assert.ok(out.afterReceipts.blocks.every(b=>b.comparison===null));
 assert.equal(out.afterReceipts.blocks.reduce((n,b)=>n+b.receiptCount,0),12);
 assert.equal(out.afterDisconnect.status,'resync_required');assert.deepEqual(out.afterDisconnect.blocks,[]);
 assert.equal(out.currentVerified,false);assert.equal(out.executable,false);
});
