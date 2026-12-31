import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {decodeWethEvidence,readWethEvidence,wethEvidenceExists} from '../v3-weth-archive-bytes.mjs';
import assert from 'node:assert/strict';
import {readVerifiedEvidence,replayEvidence,validateLogs,transport} from '../v3-weth-event.mjs';
import {reconcile} from '../v3-weth-event-replay.mjs';
test('actual fixed cohort replays all 49 reads, preserves all 16 blocks and first nonempty',async()=>{
 const a=await readVerifiedEvidence();
 assert.equal(a.requests,49);assert.equal(a.blocks.length,16);assert.equal(a.selected,'77457376');
 assert.deepEqual(a.blocks.map(x=>x.logCount),[1,1,4,1,0,1,2,3,2,0,1,1,4,2,0,0]);assert.equal(a.executable,false);
});
test('actual immutable results cannot be altered, scope cannot expand',async()=>{
 const a=await readVerifiedEvidence();
 const wrong=structuredClone(a);wrong.selected='77457377';
 await assert.rejects(()=>replayEvidence(wrong,wrong.journal),/replay_mismatch/);
 const mutated=structuredClone(a);mutated.journal[2].params[0].address.pop();
 await assert.rejects(()=>replayEvidence(mutated,mutated.journal),/replay_mismatch/);
 const {logs,head}=a.blocks[0];assert.throws(()=>validateLogs([...logs,...logs],head),/log_order_invalid/);
 const rpc=transport('https://base-mainnet.g.alchemy.com/v2/synthetic_test_never_used');
 await assert.rejects(()=>rpc({jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:[]}),/fixed_scope_refused/);
});
test('actual first selected transition is reconciled only against frozen independent state',async()=>{
 const a=await reconcile();
 assert.equal(a.selected,'77457376');assert.equal(a.totalLogs,23);assert.equal(a.nonemptyBlocks,12);
 assert.equal(a.preflightRequests,27);assert.equal(a.stateRequests,77);
 assert.equal(a.currentVerified,false);assert.equal(a.executable,false);
 assert.equal(a.sourceBytecodeEquivalence,false);assert.equal(a.providerCompletenessProven,false);
 assert.equal(a.observed.length,2);assert.equal(a.projection.eventCount,1);
 assert.equal(a.coveredAmountStateMatched,true);assert.equal(a.coveredFieldsVerified,false);
 assert.equal(a.preflightStrictReplayPassed,false);assert.equal(a.preflightGetterReconstructionMatched,true);
 assert.deepEqual(a.preflightPaceViolations,[{id:20,gapMs:499,requiredMs:500}]);
 assert.equal(a.comparison.status,'covered_amount_state_matches');
 assert.equal(a.observed[0][0].tick,-202305);assert.equal(a.observed[1][0].tick,-202304);
 assert.equal(a.observed[0][0].liquidity,'193437746128660058');assert.equal(a.observed[1][0].liquidity,'193438527497956757');
});

test('gzip and raw identity pinned; exact compressed-only replay and path refusal',async()=>{
 const name='base-2026-12-31-v3-weth-event-result.json';
 const gzip=readFileSync(new URL('../../docs/evidence/'+name+'.gz',import.meta.url));
 const corrupt=Buffer.from(gzip);corrupt[10]^=1;
 assert.throws(()=>decodeWethEvidence(name,corrupt),/compressed_evidence_digest_mismatch/);
 assert.throws(()=>decodeWethEvidence(name,readWethEvidence(name)),/compressed_evidence_digest_mismatch/);
 assert.throws(()=>readWethEvidence('../unknown'),/unknown_weth_evidence/);
 assert.equal(wethEvidenceExists(name),true);
 assert.deepEqual(JSON.parse(readWethEvidence('base-2026-12-31-v3-weth-reconciliation.json')),await reconcile());
});
