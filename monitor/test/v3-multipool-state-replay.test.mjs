import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readVerifiedMultipoolState} from '../v3-multipool-state-replay.mjs';
import {readMultipoolStateEvidence,decodeMultipoolStateEvidence,readMultipoolStateDeclaration} from '../v3-multipool-state-archive.mjs';
test('actual fixed additional-state journal replay preserves eight-pool denominator and explicit abstentions',async()=>{
 const a=await readVerifiedMultipoolState(),actual=JSON.parse(readMultipoolStateEvidence('base-2026-12-31-v3-multipool-state-reconciliation.json'));
 assert.deepEqual(a,actual);
 assert.equal(a.head.number,'77474371');assert.equal(a.preflight.observed.length,8);assert.equal(a.state.observed.length,8);
 assert.equal(a.state.observed.filter(x=>x.snapshot!==null).length,a.snapshots.length);
 assert.equal(a.snapshots.length+a.unavailable.length,8);
 assert.equal(a.preflight.requests,89);assert.ok(a.state.requests<=137);assert.equal(a.strictPacingPassed,true);
 assert.equal(a.currentVerified,false);assert.equal(a.executable,false);assert.equal(a.sourceBytecodeEquivalence,false);
});
test('compressed state pins refuse modified bytes, decoded substitute, arbitrary names',()=>{
 const name='base-2026-12-31-v3-multipool-state-preflight-result.json';
 const z=readFileSync(new URL('../../docs/evidence/'+name+'.gz',import.meta.url)),bad=Buffer.from(z);bad[15]^=1;
 assert.throws(()=>decodeMultipoolStateEvidence(name,bad),/gzip_digest_mismatch/);
 assert.throws(()=>decodeMultipoolStateEvidence(name,readMultipoolStateEvidence(name)),/gzip_digest_mismatch/);
 assert.throws(()=>readMultipoolStateEvidence('../unknown'),/unknown_evidence/);
 assert.throws(()=>readMultipoolStateDeclaration('../unknown'),/unknown_declaration/);
});
