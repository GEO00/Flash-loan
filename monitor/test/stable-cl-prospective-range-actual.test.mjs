import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../stable-cl-prospective-range-runner.mjs';
const root=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-stable-cl-prospective-range-';
test('actual disjoint 1000-block stable census preserves all 8000 returned-zero cells and no selection',()=>{
 const a=readVerifiedEvidence(new URL(prefix+'result.json.gz',root),'de2df875dea9565bd648c23743d71e2feb2ec2336d5377dba305cdc7ffb79476','9fbb8b5efb20a3d2a80e0017779fa0d0d0e0c2b74e6ff53a93250beb80c9aa13',
 new URL(prefix+'journal.jsonl.gz',root),'c9fb6904d8ee6b7bb188243d0c82496ae725dafa88c76211fd0e311e1f905398','aa47f97dcce10303c49537d0b2ba01193efcc3110ecb8b03694fb1a227ca1078');
 assert.equal(a.sourceType,'actual_historical_range_flow_only');assert.equal(a.status,'observed_historical_range_flow_only');assert.equal(a.failure,null);assert.equal(a.requests,107);
 const p=a.projection;
 assert.equal(p.anchor.number,'77557043');assert.deepEqual(p.window,{firstBlock:'77556034',lastBlock:'77557033'});
 assert.equal(p.completedRangeBlocks,1000);assert.equal(p.rawRetainedRangeBlocks,1000);assert.equal(p.plannedPoolBlockCells,8000);assert.equal(p.blocks.flatMap(b=>b.cells).length,8000);
 assert.ok(p.blocks.every(b=>b.cells.every(c=>c.returnedLogCount===0&&c.rawReturnedLogCount===0&&c.status==='returned_log_count_not_state_proof')));
 assert.equal(p.returnedLogCount,0);assert.deepEqual(p.returnedLogs,[]);assert.equal(p.perPool.length,8);
 assert.ok(p.perPool.every(c=>c.returnedLogs===0&&c.returnedSwaps===0&&c.unclassifiedSwaps===0&&c.positiveNativeUsdc===0&&c.negativeNativeUsdc===0&&c.zeroNativeUsdc===0));
 assert.equal(p.selection.length,2);assert.ok(p.selection.every(x=>x.selected===null&&x.maxPositive===null&&x.maxNegative===null&&x.returnedSwapRows===0));
 assert.equal(p.exactAnchorsReconciled,0);assert.deepEqual(p.anchors,[]);
 assert.equal(a.journal.filter(r=>r.method==='eth_chainId').length,1);assert.equal(a.journal.filter(r=>r.method==='eth_getBlockByNumber').length,6);assert.equal(a.journal.filter(r=>r.method==='eth_getLogs').length,100);
 assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),527);
 assert.equal(a.currentRuntimeIdentityVerified,false);assert.equal(a.providerCompletenessProven,false);assert.equal(a.currentVerified,false);assert.equal(a.exactQuoteAttempted,false);assert.equal(a.executable,false);
});
