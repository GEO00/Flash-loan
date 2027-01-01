import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AERO_FIRST_CROSS_POOL_ACTUAL_TRANSPORT_ENABLED,buildAeroFirstCrossPoolStateTransportDraft,createAeroFirstCrossPoolStateTransportFixture,refuseAeroFirstCrossPoolActualRun} from '../aero-first-cross-pool-state-runner.mjs';
import {buildAeroFirstCrossPoolStateManifest,digestAeroFirstCrossPoolStateManifest} from '../aero-first-cross-pool-state-plan.mjs';

// Existing evidence only; no network call, process spawn, actual authorization,
// provider endpoint or live runtime. Fixture input is inert JSON data.
const PLAN=await buildAeroFirstCrossPoolStateTransportDraft(),M=buildAeroFirstCrossPoolStateManifest();
const control=JSON.stringify({fixtureOnly:true,endpoint:'https://aero-transport.invalid/v2/notRealFixtureKey_crossPoolState',manifestDigest:PLAN.manifestDigest});
const at=Date.parse('2099-01-01T00:00:00.000Z');
function row(i,result,override={}){
 const r=M.requests[i-1];return {request:{jsonrpc:'2.0',id:r.id,method:r.method,params:r.params},startedAt:new Date(at+(i-1)*600).toISOString(),finishedAt:new Date(at+(i-1)*600+10).toISOString(),status:200,redirected:false,body:JSON.stringify({jsonrpc:'2.0',id:r.id,result}),...override};
}
const fixture=async fn=>{const f=await createAeroFirstCrossPoolStateTransportFixture(control);try{return await fn(f)}finally{f.dispose()}};
function closed(res,n,reason){
 assert.equal(res.actualTransportEnabled,false);assert.equal(res.actualOriginProven,false);assert.equal(res.actualOriginRequests,0);assert.equal(res.networkAuthorized,false);assert.equal(res.ownerApprovalPresent,false);assert.equal(res.executionAdmitted,false);assert.equal(res.actualScopeWindow,null);assert.equal(res.fixtureAttemptedRows,n);assert.equal(res.fixtureJournalRows,n);assert.equal(res.fixtureAttemptConsumed,true);assert.equal(res.fixtureLockReleased,true);assert.equal(res.fixtureStopReason,reason);assert.equal(res.fixtureProjectionPublished,false);assert.match(res.fixtureJournalSHA256,/^[0-9a-f]{64}$/);assert.doesNotMatch(JSON.stringify(res),/notRealFixtureKey|aero-transport\.invalid|base-mainnet\.g\.alchemy\.com/);
}

test('actual path hard-disabled; plan pins exact immutable 63-row graph and no owner/window authority',()=>{
 assert.equal(AERO_FIRST_CROSS_POOL_ACTUAL_TRANSPORT_ENABLED,false);assert.throws(refuseAeroFirstCrossPoolActualRun,/actual_scope_hard_disabled/);assert.equal(PLAN.manifestDigest,digestAeroFirstCrossPoolStateManifest());assert.equal(PLAN.requestCount,63);assert.equal(PLAN.actualOriginRequests,0);assert.equal(PLAN.ownerApprovalPresent,false);assert.equal(PLAN.actualScopeWindow,null);assert.equal(PLAN.limits.maxOriginReads,63);assert.equal(PLAN.limits.minPaceMs,535);assert.equal(PLAN.limits.timeoutMs,12000);assert.equal(PLAN.limits.maxElapsedMs,180000);assert.equal(PLAN.sharedMarketLock,'base-2026-12-31-market-read-exclusive.lock');assert.match(PLAN.permanentAttemptMarker,/aero-first-cross-pool-state\.permanent-attempt\.lock$/);assert.ok(PLAN.requires.includes('fresh_exact_owner_approval'));
});
test('fixture is exact fake control and JSON data only, no getters or real-looking endpoint accepted',async()=>{
 let accessed=0;const getter={get endpoint(){accessed++;return 'fake'}};await assert.rejects(createAeroFirstCrossPoolStateTransportFixture(getter),/fixture_control_required/);assert.equal(accessed,0);
 const c=JSON.parse(control);
 for(const v of [{...c,endpoint:'https://base-mainnet.g.alchemy.com/v2/notRealFixtureKey_crossPoolState'},{...c,endpoint:'https://aero-transport.invalid/v2/realLookingKey'},{...c,fixtureOnly:false},{...c,unknown:true}])await assert.rejects(createAeroFirstCrossPoolStateTransportFixture(JSON.stringify(v)),/fixture_control_required/);
 await assert.rejects(createAeroFirstCrossPoolStateTransportFixture(JSON.stringify({...c,manifestDigest:'0'.repeat(64)})),/fixture_manifest_mismatch/);
});
test('fixture chain prefix persists only one fixture row, marker consumed and lock released; no retry',async()=>fixture(async f=>{
 const res=await f.run(JSON.stringify([row(1,'0x2105')]));closed(res,1,'fixture_transcript_incomplete');await assert.rejects(f.run(JSON.stringify([row(1,'0x2105')])),/fixture_attempt_consumed/);
}));
test('wrong method, id, params or extra fields never advance fixed sequence',async()=>{
 for(const request of [{jsonrpc:'2.0',id:2,method:'eth_chainId',params:[]},{jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:['0x']},{jsonrpc:'2.0',id:1,method:'eth_chainId',params:['latest']},{jsonrpc:'2.0',id:1,method:'eth_chainId',params:[],extra:true}])await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105',{request})])),0,'fixed_scope_refused'));
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105'),row(2,null,{request:{jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['latest',false]}})])),1,'fixed_scope_refused'));
});
test('fictional window, timeout and elapsed/pacing bounds withhold rows before any attempt',async()=>{
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105',{startedAt:'2098-12-31T23:59:59.999Z',finishedAt:'2099-01-01T00:00:00.000Z'})])),0,'transport_time_budget'));
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105',{finishedAt:'2099-01-01T00:00:12.001Z'})])),0,'transport_time_budget'));
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105'),row(2,null,{startedAt:'2099-01-01T00:00:00.544Z',finishedAt:'2099-01-01T00:00:00.545Z'})])),1,'transport_time_budget'));
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105'),row(2,null,{startedAt:'2099-01-01T00:02:59.999Z',finishedAt:'2099-01-01T00:03:00.000Z'})])),1,'transport_time_budget'));
});
test('redirect/HTTP/RPC/JSON failure or credential echo stores only safe categories, stops once',async()=>{
 const cases=[[{redirected:true},'transport_error'],[{status:302},'transport_error'],[{body:'malformed fixture JSON'},'malformed_json'],[{body:'{"jsonrpc":"2.0","id":2,"id":1,"result":"0x2105"}'},'malformed_json'],[{body:'{ "jsonrpc":"2.0","id":1,"result":"0x2105"}'},'malformed_json'],[{body:JSON.stringify({jsonrpc:'2.0',id:1,error:{code:-32000,message:'arbitrary provider message'}})},'provider_rpc_error'],[{body:JSON.stringify({jsonrpc:'2.0',id:2,result:'0x2105'})},'provider_rpc_error'],[{body:'{"jsonrpc":"2.0","id":1,"result":"notRealFixtureKey_crossPoolState"}'},'credential_echo_refused'],[{body:'{"jsonrpc":"2.0","id":1,"result":"\\u006eotRealFixtureKey_crossPoolState"}'},'credential_echo_refused'],[{body:'{"jsonrpc":"2.0","id":1,"result":"https://base-mainnet.g.alchemy.com/v2/realLookingKey"}'},'credential_echo_refused']];
 for(const [override,reason] of cases)await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105',override),row(2,null)])),1,reason));
});
test('response/script count caps cannot expand frozen budget',async()=>{
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105',{body:'x'.repeat(600001)})])),1,'response_too_large'));
 await fixture(async f=>assert.rejects(f.run(JSON.stringify(Array.from({length:64},()=>row(1,'0x2105')))),/fixture_script_required/));
});
test('independent semantic replay stops wrong chain or missing historical header; no fixture valuation published',async()=>{
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x1'),row(2,null)])),1,'semantic_replay_refused'));
 await fixture(async f=>closed(await f.run(JSON.stringify([row(1,'0x2105'),row(2,null),row(3,null)])),2,'semantic_replay_refused'));
});
