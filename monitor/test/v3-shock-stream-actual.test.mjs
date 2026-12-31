import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {readArchive,buildShockExactPlan} from '../v3-shock-stream.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
test('actual bounded shock subscription preserves earliest two provisional observed pressure anchors, not pricing',()=>{
 const p=new URL('../../docs/evidence/base-2026-12-31-v3-shock-stream-result.json.gz',import.meta.url),gz=readFileSync(p);
 assert.equal(gz.length,660616);assert.equal(sha(gz),'9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c');
 const raw=gunzipSync(gz,{maxOutputLength:4298230});assert.equal(raw.length,4298230);assert.equal(sha(raw),'a6fef8b8750ec31044fb9a896368bbf6a222d1f015f726f27e275b0fcd77c020');
 const a=readArchive(p,sha(gz)),r=a.projection;
 assert.equal(a.sourceType,'actual_dedicated_subscription');assert.equal(a.status,'observed');assert.equal(a.captureDurationMs,117080);
 assert.equal(r.controls,5);assert.equal(r.headers.length,570);assert.equal(r.logs.length,551);assert.equal(r.bothAcknowledged,true);assert.equal(r.bothUnsubscribed,true);assert.equal(r.integrityIssues.length,0);
 assert.deepEqual(r.selection.anchors.map(x=>[x.head.number,x.poolId,x.trigger.signedNativeUsdcDeltaUnits,x.trigger.logIndex,x.status,x.streamLogs.length,x.parent.number]),[['77511951','0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','1223692500','24','provisional_observed_trigger',3,'77511950'],['77511964','0xd0b53d9277642d899df5c87a3966a349a798f224','3055040000','8','provisional_observed_trigger',5,'77511963']]);
 assert.equal(r.providerCompletenessProven,false);assert.equal(r.currentVerified,false);assert.equal(a.executable,false);
 const plan=buildShockExactPlan(a);assert.equal(plan.rows.length,11);assert.equal(plan.networkAuthorized,false);assert.equal(plan.executable,false);
});
