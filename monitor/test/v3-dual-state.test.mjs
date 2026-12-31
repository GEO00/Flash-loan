import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reconcileDualState} from '../v3-dual-state-replay.mjs';
import {readDualStateEvidence,decodeDualStateEvidence} from '../v3-dual-state-archive.mjs';
test('fixed first nonempty dual exact historical block: all three receipts and independent state replay',async()=>{
 const r=await reconcileDualState();assert.equal(r.selected,'77474371');assert.equal(r.receiptLogCount,3);
 assert.equal(r.preflight.requests,27);assert.equal(r.state.requests,77);assert.equal(r.preflight.strictPacingPassed,true);assert.equal(r.state.strictPacingPassed,true);
 assert.equal(r.currentVerified,false);assert.equal(r.executable,false);assert.equal(r.providerCompletenessProven,false);assert.equal(r.sourceBytecodeEquivalence,false);
 assert.deepEqual(r,JSON.parse(readDualStateEvidence('base-2026-12-31-v3-dual-state-reconciliation.json')));
});
test('compressed source pins reject substitutions and arbitrary file paths',()=>{
 const name='base-2026-12-31-v3-dual-state-preflight-result.json';
 const gzip=readFileSync(new URL('../../docs/evidence/'+name+'.gz',import.meta.url)),bad=Buffer.from(gzip);bad[20]^=1;
 assert.throws(()=>decodeDualStateEvidence(name,bad),/gzip_digest_mismatch/);
 assert.throws(()=>decodeDualStateEvidence(name,readDualStateEvidence(name)),/gzip_digest_mismatch/);
 assert.throws(()=>readDualStateEvidence('../unknown'),/unknown_evidence/);
});
