import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {readVerifiedEvidence} from '../curve-ng-registry-continuation-runner.mjs';
const p='base-2026-12-31-curve-ng-registry-continuation-',dir=new URL('../../docs/evidence/',import.meta.url),f=n=>new URL(p+n,dir);
test('actual sealed continuation exact 18-read archive, 8 distinct new registry addresses, no quote',()=>{
 const a=readVerifiedEvidence(f('result.json.gz'),'32d16f9b680da1ff8c3a275210ef2158371583d84f387c8a440ec2d53609f13b',f('journal.jsonl.gz'),'59f238af1eb37e9fd663f0214a22f1c8a02bcee65923dc41139ba420379b8dcd','8baab75992ac4fb091cc0404ebfa8ddfec784f4a7b0281430d14395087746086','c10fa420c546b0817d0f3247162898d1ed70c95d8502a2043a192a0109c10eef');
 assert.equal(a.sourceType,'historical_exact_hash_registry_continuation');assert.equal(a.status,'observed_registry_continuation_only');assert.equal(a.requests,18);assert.equal(a.stopReason,null);
 assert.equal(Date.parse(a.finishedAt)-Date.parse(a.startedAt),16412);assert.equal(Math.min(...a.journal.slice(1).map((x,i)=>Date.parse(x.startedAt)-Date.parse(a.journal[i].finishedAt))),538);
 assert.deepEqual(a.projection.coverage,{priorSlots:8,newSlots:8,newUniqueNonzero:8,duplicatePrior:0,duplicateContinuation:0,zero:0,unknown:0,notAttempted:0,withheld:0});
 assert.equal(a.projection.canonicalRecheckMatched,true);
 assert.deepEqual(a.projection.newRows.map(x=>[x.index,x.poolAddress]),[[4,'0xee454138083b9b9714cac3c7cf12560248d76d6b'],[5,'0x50842664dfbd876249d0113671d72db168fbe4d0'],[6,'0xd2866ef5a94e741ec8ede5ff8e3a1f9c59c5e298'],[7,'0xe5f61df936d50302962d5b914537ff3cb63b3526'],[8,'0xbc383485068ffd275d7262bef65005ee7a5a1870'],[9,'0xb757fc30bb2d96782188c45b6ebf20defe165ac7'],[10,'0x35f2692ae82a62f432125fc1d46b938442790a7e'],[11,'0xc376585d8bfbf92015d3feebf3e51f8c8b844718']]);
 assert.ok(gunzipSync(readFileSync(f('journal.jsonl.gz'))).equals(Buffer.from(a.journal.map(x=>JSON.stringify(x)+'\n').join(''))));
 for(const k of ['registryMembershipVerified','poolRuntimeVerified','sourceBytecodeEquivalence','quoteAttempted','currentVerified','executable'])assert.equal(a[k],false);
});
