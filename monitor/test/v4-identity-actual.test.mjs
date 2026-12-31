import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildManifest,bytes,sha,replay,journalBytes} from '../v4-identity-observation.mjs';
import {readVerifiedEvidence} from '../v4-identity-observation-runner.mjs';
const f=n=>new URL('../../docs/evidence/base-2026-12-31-v4-hookless-identity-'+n,import.meta.url);
const manifestSHA='67b11365bcd318d7241941fcad2ca499e21912ad10c04a90039224ddf3b72bf6';
const rg='ba952a3977931d2cdc773c96c1831c2402d05da79f59153f0fa87d0778e7bc9f',rr='df6e647121b38f9237b3aa8d6ec837fb889a686684f2000b3a394b47ed16789a',jg='3d0e716d07be3fe65e4b326572ed41cc300d95fd6147a82b5f9e309651ea2819',jr='0fb0b44718b066e1acb3c6fd7cebd93f2cdf70142f359f807bb0453d6f3722c5';
test('actual historical V4 identity 28/28 exact-hash observations replay from pinned bytes; no quote',()=>{
 const m=buildManifest(),raw=readFileSync(f('manifest.json'));
 assert.equal(sha(raw),manifestSHA);assert.ok(bytes(m).equals(raw));
 const a=readVerifiedEvidence(f('result.json.gz'),rg,rr,f('journal.jsonl.gz'),jg,jr);
 assert.equal(a.status,'historical_identity_observed');assert.equal(a.requests,28);assert.equal(a.failure,null);
 assert.equal(a.startedAt,'2026-12-31T07:53:01.415Z');assert.equal(a.finishedAt,'2026-12-31T07:53:22.214Z');assert.equal(a.projection.canonicalRecheckMatched,true);
 assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),535);
 assert.equal(a.projection.runtime.manager_code.runtimeMatchesPublicVerifierArchive,true);assert.equal(a.projection.runtime.state_view_code.runtimeMatchesPublicVerifierArchive,true);
 assert.deepEqual(a.projection.precisions,{WETH:18,USDC:6,cbBTC:8});assert.equal(a.projection.managerBinding,true);
 assert.deepEqual(a.projection.keys.map(k=>[k.state.sqrtPriceX96,k.state.tick,k.state.liquidity,k.state.lpFeePips,k.state.protocolFeeZeroForOnePips,k.state.protocolFeeOneForZeroPips]),[
 ['4125593611853186161943899',-197268,'0',100,0,0],
 ['3207909389160698345563593',-202300,'23198695787769',500,125,125],
 ['3501082102553641307728026220',-62389,'595939',100,25,25],
 ['3510311390828223577446800288',-62336,'78517965831',500,125,125]]);
 assert.ok(a.projection.keys.every(k=>k.state.storageViewParity&&k.state.mathematicalConsistency&&k.state.independentlyVerifiedInitialized===false&&k.state.candidateEligible===false&&!k.state.executable));
 for(const k of ['sourceBytecodeEquivalence','initializationEventVerified','quoteAttempted','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
});
test('actual evidence replay rejects mutated key status and changed raw state journal, even with recomputed journal hash',()=>{
 const a=JSON.parse(gunzipSync(readFileSync(f('result.json.gz'))));
 const b=structuredClone(a);b.projection.keys[0].state.liquidity='1';assert.throws(()=>replay(b),/archive_replay_mismatch/);
 const c=structuredClone(a);c.journal[11].result='0x'+'00'.repeat(128);c.journalSHA256=sha(journalBytes(c.journal));
 assert.throws(()=>replay(c),/journal_scope|archive_replay_mismatch/);
 assert.throws(()=>readVerifiedEvidence(f('result.json.gz'),'0'.repeat(64),rr,f('journal.jsonl.gz'),jg,jr),/gzip_digest/);
});
