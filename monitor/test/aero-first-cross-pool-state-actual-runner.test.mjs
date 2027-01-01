import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {ACTUAL_WIRE_RUNNER_ENABLED,ACTUAL_WIRE_SCOPE_SHA256,ACTUAL_WIRE_STOP_REASONS,assertActualWireRunnerEnabled,inspectActualWireRequestForReview,inspectActualWirePrefixFixture,inspectActualWireRetentionFixture} from '../aero-first-cross-pool-state-actual-runner.mjs';
import {buildAeroFirstCrossPoolStateManifest} from '../aero-first-cross-pool-state-plan.mjs';
const m=buildAeroFirstCrossPoolStateManifest();
const row=(i,result)=>{
 const {id,anchor,role,method,params}=m.requests[i-1],time=new Date(Date.UTC(2026,0,1,0,0,0,(i-1)*545)).toISOString();
 return {id,anchor,role,method,params,startedAt:time,finishedAt:time,result};
};
const inertReview=rows=>inspectActualWirePrefixFixture(JSON.stringify(rows));
test('actual branch remains hard-disabled before private context; fixed schedule inspection only',async()=>{
 assert.equal(ACTUAL_WIRE_RUNNER_ENABLED,false);
 assert.throws(()=>assertActualWireRunnerEnabled(),/actual_wire_runner_hard_disabled/);
 assert.equal(ACTUAL_WIRE_SCOPE_SHA256,'dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0');
 const hashes=new Set();
 for(let i=1;i<=63;i++){
  const p=await inspectActualWireRequestForReview(i),r=m.requests[i-1];
  assert.equal(p.fixtureInspectionOnly,true);assert.equal(p.actualOriginProven,false);assert.equal(p.networkAuthorized,false);
  assert.deepEqual(p.request,{jsonrpc:'2.0',id:r.id,method:r.method,params:r.params});
  assert.equal(p.paramsSHA256,createHash('sha256').update(Buffer.from(JSON.stringify(r.params))).digest('hex'));
  hashes.add(p.paramsSHA256);
 }
 assert.equal(hashes.size,61); // preread and postread headers repeat exactly
 await assert.rejects(inspectActualWireRequestForReview(64),/fixed_row_id/);
});
test('inert canonical prefix inspection distinguishes valid incomplete chain row and safe semantic failure, never origin evidence',async()=>{
 const yes=await inertReview([row(1,'0x2105')]);
 assert.equal(yes.accepted,true);assert.equal(yes.semanticFailureReason,null);assert.equal(yes.actualOriginProven,false);
 const no=await inertReview([row(1,'0x1')]);
 assert.equal(no.accepted,false);assert.equal(no.stopReason,'semantic_replay_refused');assert.equal(no.semanticFailureReason,'wrong_chain');
 const dirty=row(1,'0x2105');dirty.params=['latest'];
 const bad=await inertReview([dirty]);assert.equal(bad.accepted,false);assert.equal(bad.semanticFailureReason,'journal_scope');
 let called=false;const object={get val(){called=true;return '[]'}};
 await assert.rejects(inspectActualWirePrefixFixture(object),/fixture_prefix_shape/);assert.equal(called,false);
 await assert.rejects(inspectActualWirePrefixFixture('[ ]'),/fixture_prefix_shape/);
});
test('actual header public-field guard rejects arbitrary metadata and previous header cannot become P state',async()=>{
 const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-token-pool-identity-result.json.gz',import.meta.url))));
 const header=prior.journal.find(j=>j.method==='eth_getBlockByNumber').result;
 const q=await inertReview([row(1,'0x2105'),row(2,header)]);
 assert.equal(q.accepted,false);assert.equal(q.semanticFailureReason,'header_binding');
 const relabeled={...header,hash:m.anchors.P.hash,number:m.anchors.P.numberHex};
 const r=await inertReview([row(1,'0x2105'),row(2,relabeled)]);
 assert.equal(r.accepted,false);assert.equal(r.semanticFailureReason,'header_reconstruction');
 const extra=await inertReview([row(1,'0x2105'),row(2,{...header,arbitrary:'provider text must not retain'})]);
 assert.equal(extra.accepted,false);assert.equal(extra.semanticFailureReason,'public_header_shape');assert.ok(!JSON.stringify(extra).includes('provider text'));
 const body=await inertReview([row(1,'0x2105'),row(2,{...header,transactions:[{hash:header.hash}]})]);
 assert.equal(body.semanticFailureReason,'public_header_shape');
 assert.ok(ACTUAL_WIRE_STOP_REASONS.includes('semantic_replay_refused'));assert.ok(!ACTUAL_WIRE_STOP_REASONS.includes('provider text'));
});

test('post-await parent and market-lock continuity gates outrank timeout; inert decision cannot publish actual evidence',()=>{
 const inspect=(admissionBound,withinBudget)=>inspectActualWireRetentionFixture(JSON.stringify({fixtureOnly:true,admissionBound,withinBudget}));
 const lost=inspect(false,true);assert.deepEqual(lost.decision,{error:'fixed_scope_refused',stopReason:'admission_refused'});
 assert.deepEqual(inspect(false,false).decision,lost.decision);
 assert.deepEqual(inspect(true,false).decision,{error:'transport_time_budget',stopReason:'transport_time_budget'});
 assert.equal(inspect(true,true).decision,null);
 const expected= createHash('sha256').update(Buffer.from(JSON.stringify('0x2105'))).digest('hex');
 assert.deepEqual(inspect(true,false).screenedFailureFixture,{error:'transport_time_budget',dispatched:true,screenedPublicResultSHA256:expected});
 assert.deepEqual(lost.screenedFailureFixture,{error:'fixed_scope_refused',dispatched:true,screenedPublicResultSHA256:expected});
 assert.equal(inspect(true,true).screenedFailureFixture,null);
 for(const r of [lost,inspect(true,false),inspect(true,true)]){assert.equal(r.actualOriginProven,false);assert.equal(r.actualNewStateObserved,false);assert.equal(r.networkAuthorized,false);}
 assert.throws(()=>inspectActualWireRetentionFixture(JSON.stringify({fixtureOnly:false,admissionBound:true,withinBudget:true})),/fixture_retention_shape/);
});
