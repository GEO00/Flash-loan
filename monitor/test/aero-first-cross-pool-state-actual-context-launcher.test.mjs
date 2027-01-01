import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ACTUAL_CONTEXT_ENABLED,APPROVED_PRIVATE_MANIFEST_SHA256,APPROVED_PLATFORM_REVIEW_SHA256,ACTUAL_SCOPE_MANIFEST_SHA256,NODE_PIN,CHILD_KEYS,ACTUAL_CLOSED_FLAGS,ACTUAL_NAMES,assertActualContextAdmitted,readApprovedContext,verifyWindow,validateActualChildEnvironment,verifyActualRunnerAdmission,reserveActualMarker,validateAeroCrossPoolFixtureContext,verifyAeroCrossPoolFixtureWindow} from '../aero-first-cross-pool-state-actual-context.mjs';
import {ACTUAL_LAUNCHER_ENABLED,assertActualAeroLauncherAdmitted,buildActualAeroLauncherDraft,validateAeroLauncherSummaryFixture,validateAeroLauncherOriginFixture} from '../aero-first-cross-pool-state-actual-launcher.mjs';
// All data below are invented inert fixtures. No actual env reads, private
// file access, process spawn or actual wire calls in these tests.
const sha=x=>createHash('sha256').update(x).digest('hex'),line=x=>JSON.stringify(x)+'\n';
const environment={BASE_RPC_URL:'https://aero-context.invalid/v2/notRealFixtureKey_crossPool',HTTPS_PROXY:'https://proxy.invalid:443',NODE_EXTRA_CA_CERTS:'/fixture/ca.pem',NODE_USE_ENV_PROXY:'1'};
const ca=Buffer.from('-----BEGIN CERTIFICATE-----\nQUJD\n-----END CERTIFICATE-----\n');
const context={schemaVersion:1,profile:'aero_cross_pool_context_fixture_v1',fixtureOnly:true,authorizedStartUtc:'2099-01-01T00:00:00.000Z',authorizedEndUtc:'2099-01-01T00:03:00.000Z',scopeManifestSHA256:ACTUAL_SCOPE_MANIFEST_SHA256,ownerApprovalReceiptSHA256:'a'.repeat(64),platformReviewSHA256:'b'.repeat(64),endpointCapabilitySHA256:sha(environment.BASE_RPC_URL),proxyCapabilitySHA256:sha(environment.HTTPS_PROXY),caPath:environment.NODE_EXTRA_CA_CERTS,caUid:123,caMode:0o644,caSHA256:sha(ca),caBytes:ca.length,nodePin:NODE_PIN};
const fixture={context,environment,caBase64:ca.toString('base64'),envText:'BASE_RPC_URL='+environment.BASE_RPC_URL+'\nOTHER_FAKE=unused\n'};
const expected={privateManifestSHA256:'c'.repeat(64),attemptDigest:'d'.repeat(64),authorizedStartUtc:context.authorizedStartUtc,authorizedEndUtc:context.authorizedEndUtc,createdAt:'2099-01-01T00:00:00.010Z'};
const baseSummary={schemaVersion:1,sourceType:'actual_read_only_transport_terminal',scopeManifestSHA256:ACTUAL_SCOPE_MANIFEST_SHA256,privateManifestSHA256:expected.privateManifestSHA256,attemptDigest:expected.attemptDigest,startedAt:'2099-01-01T00:00:00.020Z',finishedAt:'2099-01-01T00:00:00.050Z',status:'partial_or_unavailable',stopReason:'transport_time_budget',reservedOrigins:1,dispatchedOrigins:1,validatedRows:1,journalRows:1,originsSHA256:'1'.repeat(64),journalSHA256:'2'.repeat(64),canonicalRecheckMatched:false,...ACTUAL_CLOSED_FLAGS};
function binding(){return {scopeManifestSHA256:ACTUAL_SCOPE_MANIFEST_SHA256,privateManifestSHA256:expected.privateManifestSHA256,attemptDigest:expected.attemptDigest}}
function originFixture({semantic=false}={}){
 const summary={...baseSummary};const startedAt='2099-01-01T00:00:00.030Z',finishedAt='2099-01-01T00:00:00.040Z';const identity={id:1,anchor:null,role:'chain',method:'eth_chainId'};
 const origins=[{schemaVersion:1,phase:'reservation',...identity,startedAt,paramsSHA256:sha('[]'),...binding()},{schemaVersion:1,phase:'response_receipt',...identity,finishedAt,dispatched:true,screenedPublicResultSHA256:sha(JSON.stringify(semantic?'0x1':'0x2105')),safeCategory:semantic?'semantic_replay_refused':null,semanticFailureReason:semantic?'wrong_chain':null,...binding()}];
 const journal=[{...identity,params:[],startedAt,finishedAt,...(semantic?{error:'fixed_scope_refused'}:{result:'0x2105'})}];if(semantic){summary.validatedRows=0;summary.stopReason='semantic_replay_refused'}
 const f={summary,expected,origins,journal};return rehash(f);
}
function rehash(f){f.summary.originsSHA256=sha(f.origins.map(line).join(''));f.summary.journalSHA256=sha(f.journal.map(line).join(''));return f}

test('all hard gates false, no private manifest or platform pin; actual calls refuse before data access',()=>{
 assert.equal(ACTUAL_CONTEXT_ENABLED,false);assert.equal(ACTUAL_LAUNCHER_ENABLED,false);assert.equal(APPROVED_PRIVATE_MANIFEST_SHA256,null);assert.equal(APPROVED_PLATFORM_REVIEW_SHA256,null);
 const calls=[()=>assertActualContextAdmitted('a'.repeat(64)),()=>assertActualAeroLauncherAdmitted('a'.repeat(64)),()=>readApprovedContext('/not-a-fixture-private-path','a'.repeat(64)),()=>verifyWindow(context,0),()=>validateActualChildEnvironment(environment,context),()=>verifyActualRunnerAdmission(context,'a'.repeat(64)),()=>reserveActualMarker(ACTUAL_NAMES.result,{},context,'a'.repeat(64))];for(const call of calls)assert.throws(call,/actual_context_not_admitted|actual_launcher_hard_disabled/);
 const draft=buildActualAeroLauncherDraft();assert.equal(draft.actualWindow,null);assert.equal(draft.manifestApproved,false);assert.equal(draft.networkAuthorized,false);assert.deepEqual(draft.childKeys,CHILD_KEYS);assert.notEqual(draft.attemptMarker,'base-2027-01-01-provider-only-actual-diagnostic.permanent-attempt.lock');
});
test('pure fixture accepts only inert fake capability selections and emits no values',()=>{
 const v=validateAeroCrossPoolFixtureContext(JSON.stringify(fixture));assert.deepEqual(v,{fixtureOnly:true,childKeys:CHILD_KEYS,actualOriginProven:false,executionAdmitted:false});assert.doesNotMatch(JSON.stringify(v),/notRealFixtureKey|\.invalid|\/fixture\//);
 let reads=0;const getter={get context(){reads++;return context}},proxy=new Proxy({}, {ownKeys(){reads++;return []}});for(const x of [getter,proxy])assert.throws(()=>validateAeroCrossPoolFixtureContext(x),/fixture_json_required/);assert.equal(reads,0);
});
test('fixture rejects real-looking endpoint, excess keys, proxy/CA pins, duplicate assignment and stale receipt',()=>{
 const badEndpoint='https://base-mainnet.g.alchemy.com/v2/realLookingKey';const bad=[{...fixture,environment:{...environment,BASE_RPC_URL:badEndpoint},context:{...context,endpointCapabilitySHA256:sha(badEndpoint)},envText:'BASE_RPC_URL='+badEndpoint},{...fixture,environment:{...environment,HOME:'/tmp/fake'}},{...fixture,environment:{...environment,HTTPS_PROXY:'https://proxy.invalid:99999'}},{...fixture,context:{...context,caSHA256:'0'.repeat(64)}},{...fixture,envText:fixture.envText+'BASE_RPC_URL='+environment.BASE_RPC_URL+'\n'},{...fixture,context:{...context,ownerApprovalReceiptSHA256:'110fb3af341cc6ba9b74bb486522e0f787eb559efcc0192c082b9d8db3569f61'}}];for(const x of bad)assert.throws(()=>validateAeroCrossPoolFixtureContext(JSON.stringify(x)));
});
test('fixture window exact 180s cap and inclusive start, exclusive end',()=>{
 const a=Date.parse(context.authorizedStartUtc),b=Date.parse(context.authorizedEndUtc),s=JSON.stringify(context);assert.equal(verifyAeroCrossPoolFixtureWindow(s,a),180000);assert.equal(verifyAeroCrossPoolFixtureWindow(s,b-1),1);for(const t of [a-1,b])assert.throws(()=>verifyAeroCrossPoolFixtureWindow(s,t),/window_not_open/);assert.throws(()=>verifyAeroCrossPoolFixtureWindow(JSON.stringify({...context,authorizedEndUtc:'2099-01-01T00:03:00.001Z'}),a),/private_context_scope/);
});
test('canonical compact child stdout exact schema, counts, time, status and no unsupported flags',()=>{
 const out=validateAeroLauncherSummaryFixture(line(baseSummary),JSON.stringify(expected));assert.equal(out.actualOriginProven,false);assert.equal(out.executionAdmitted,false);assert.equal(out.validatedRows,1);
 for(const s of [{...baseSummary,actualOriginProven:true},{...baseSummary,stopReason:'arbitrary provider error'},{...baseSummary,validatedRows:2},{...baseSummary,status:'complete_transport_only'},{...baseSummary,finishedAt:'2099-01-01T00:03:00.001Z'},{...baseSummary,unexpected:'notRealFixtureKey_crossPool'}])assert.throws(()=>validateAeroLauncherSummaryFixture(line(s),JSON.stringify(expected)));
 assert.throws(()=>validateAeroLauncherSummaryFixture(line(baseSummary).replace('"schemaVersion":1','"schemaVersion":2,"schemaVersion":1'),JSON.stringify(expected)),/child_summary_invalid/);
});
test('two-phase first-chain fixture origins/journal shape binds semantic failure and cannot substitute hashes or counts',()=>{
 for(const semantic of [false,true])assert.equal(validateAeroLauncherOriginFixture(JSON.stringify(originFixture({semantic}))).originJournalShapeValid,true);
 for(const mutate of [f=>{delete f.origins[1].semanticFailureReason},f=>{f.origins[0].paramsSHA256='0'.repeat(64)},f=>{f.origins[1].screenedPublicResultSHA256='0'.repeat(64)},f=>{f.origins[1].semanticFailureReason='wrong_chain'}]){const f=originFixture();mutate(f);assert.throws(()=>validateAeroLauncherOriginFixture(JSON.stringify(rehash(f))))}
 const f=originFixture({semantic:true});f.origins[1].semanticFailureReason='arbitrary';assert.throws(()=>validateAeroLauncherOriginFixture(JSON.stringify(rehash(f))),/origin_semantic_failure_binding/);
 const bad=originFixture({semantic:true});bad.summary.stopReason='admission_refused';assert.throws(()=>validateAeroLauncherOriginFixture(JSON.stringify(rehash(bad))),/origin_failure_binding/);
});
