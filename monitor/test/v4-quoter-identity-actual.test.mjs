import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildManifest,bytes,sha,replay,journalBytes,RUNTIME} from '../v4-quoter-identity.mjs';
import {readVerifiedEvidence} from '../v4-quoter-identity-runner.mjs';
const path=n=>new URL('../../docs/evidence/base-2026-12-31-v4-quoter-identity-'+n,import.meta.url);
const mf='6ea27621fadc6644186152891b8a82479dacac1e7aed07db8eed30ff3cbd2839';
const rg='097f218e1fabdeed3aa67bd5acb281c41637e34436744a1ecd544bca96592e19',rr='470abbf176b8d1f8d590e4418fccad077c71125565899a88d8f6b2055793c335',jg='f25be10aec1b544edc674902482f70dc5e62126d799b70eb3962a5992f21179d',jr='59f25b039bbbc593bcdddd55b19a4bc8d06d803e2c30c82cb08204c69cd4af0b';
test('actual six read Quoter identity archive and separate journal independently replay exact runtime and historical anchor',()=>{
 const m=buildManifest(),raw=readFileSync(path('manifest.json'));assert.equal(sha(raw),mf);assert.ok(bytes(m).equals(raw));
 const a=readVerifiedEvidence(path('result.json.gz'),rg,rr,path('journal.jsonl.gz'),jg,jr);
 assert.equal(a.requests,6);assert.equal(a.status,'historical_quoter_identity_observed');assert.equal(a.failure,null);
 assert.equal(a.startedAt,'2026-12-31T08:23:01.447Z');assert.equal(a.finishedAt,'2026-12-31T08:23:08.237Z');
 assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),535);
 for(const role of ['manager_code','quoter_code']){assert.deepEqual(a.projection.runtime[role],{...RUNTIME[role],runtimeMatchesPublicVerifierArchive:true,sourceBytecodeEquivalence:false});}
 for(const k of ['chainMatched','preHeaderMatched','managerBinding','canonicalRecheckMatched','identityComplete'])assert.equal(a.projection[k],true);
 for(const k of ['sourceBytecodeEquivalence','initializationEventVerified','quoteAttempted','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 assert.equal(a.journal.filter(x=>x.method==='eth_call').length,1);
 assert.equal(a.journal[4].params[0].data,'0xdc4c90d3');
});
test('actual identity replay refuses mutated projection, raw result and source digest',()=>{
 const a=readVerifiedEvidence(path('result.json.gz'),rg,rr,path('journal.jsonl.gz'),jg,jr);
 const b=structuredClone(a);b.projection.runtime.quoter_code.bytes++;assert.throws(()=>replay(b),/archive_replay_mismatch/);
 const c=structuredClone(a);c.journal[3].result='0x6000';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,buildManifest(),c.journal),/journal_scope|archive_replay_mismatch/);
 assert.throws(()=>readVerifiedEvidence(path('result.json.gz'),'0'.repeat(64),rr,path('journal.jsonl.gz'),jg,jr),/gzip_digest/);
});
