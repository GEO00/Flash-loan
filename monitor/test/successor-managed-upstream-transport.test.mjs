import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {SUCCESSOR_ENABLED,readSuccessorContinuityEvidence,successorRequirements,selectFixtureTransport,verifySuccessorLoopbackFixture} from '../successor-managed-upstream-transport.mjs';
const fixture=()=>({BASE_RPC_URL:'https://base-mainnet.g.alchemy.com/v2/notRealFixtureKey_test',HTTPS_PROXY:'https://managed.invalid:443',NODE_EXTRA_CA_CERTS:'/fixture/ca.pem',NODE_USE_ENV_PROXY:'1'});
function request(values=fixture()){
 const digest=createHash('sha256').update(JSON.stringify(Object.keys(values).sort().map(k=>[k,values[k]]))).digest('hex');
 return {fixtureOnly:true,values,expectedDigest:digest,heldDigest:digest};
}
test('actual pinned provider success and both consumed attempts remain separate',()=>{
 assert.deepEqual(readSuccessorContinuityEvidence(),{source:'pinned_actual_terminal_and_provider_evidence',priorLocalAttemptConsumed:true,priorProviderReadConsumed:true,providerConnectionVerified:true,providerChainId:8453,actualForkVerified:false,settlementVerified:false,executionAdmitted:false,retryAllowed:false});
 const plan=successorRequirements();assert.equal(SUCCESSOR_ENABLED,false);assert.equal(plan.ready,false);assert.equal(plan.requires.length,6);assert.ok(plan.requires.includes('fresh_specific_owner_approval'));assert.ok(plan.requires.includes('new_disposable_actor_and_scope_markers'));
});
test('fixture passes four exact upstream keys and no local secrets or values',()=>{
 const result=selectFixtureTransport(request());assert.deepEqual(result.upstreamChildKeys,['BASE_RPC_URL','HTTPS_PROXY','NODE_EXTRA_CA_CERTS','NODE_USE_ENV_PROXY']);assert.deepEqual(result.localChildKeys,[]);assert.equal(result.actualTransportVerified,false);assert.equal(result.executionAdmitted,false);assert.doesNotMatch(JSON.stringify(result),/notRealFixtureKey|managed\.invalid|\/fixture\//);
});
test('unknown keys, real-looking URLs or CA paths, and alternate proxy opt-in fail closed',()=>{
 const changes=[{WALLET_SECRET:'fixture-do-not-use'},{BASE_RPC_URL:'https://base-mainnet.g.alchemy.com/v2/realLookingCredential_123'},{HTTPS_PROXY:'https://ordinary.host:443'},{HTTPS_PROXY:'https://managed.invalid:99999'},{NODE_EXTRA_CA_CERTS:'/etc/ssl/certs/ca.pem'},{NODE_USE_ENV_PROXY:'0'},{NODE_EXTRA_CA_CERTS:'/fixture/../outside.pem'}];
 for(const change of changes)assert.throws(()=>selectFixtureTransport(request({...fixture(),...change})),/^Error: fixture_/);
 assert.throws(()=>selectFixtureTransport({...request(),fixtureOnly:false}),/fixture_only/);
});
test('held context digest mismatch never reacquires or mutates context',()=>{
 assert.throws(()=>selectFixtureTransport({...request(),heldDigest:'0'.repeat(64)}),/fixture_context_mismatch/);
 assert.throws(()=>selectFixtureTransport({...request(),expectedDigest:'0'.repeat(64)}),/fixture_context_mismatch/);
});
test('local fixture endpoints are numeric loopback only and reported unverified',()=>{
 for(const [kind,port] of [['anvil',38551],['runner',38552]]){
  assert.deepEqual(verifySuccessorLoopbackFixture(`http://127.0.0.1:${port}`,kind),{fixtureOnly:true,upstreamCapability:false,actualStartupVerified:false});
  for(const endpoint of [`http://localhost:${port}`,`http://127.0.0.1:${port}/`,`http://127.0.0.1:${port+1}`,`https://example.invalid:${port}`])assert.throws(()=>verifySuccessorLoopbackFixture(endpoint,kind),/local_loopback_endpoint/);
 }
});

test('hidden extra keys, symbols and accessor capabilities fail before value reads',()=>{
 const hidden=fixture();Object.defineProperty(hidden,'hidden',{value:'extra'});assert.throws(()=>selectFixtureTransport({...request(),values:hidden}),/fixture_capability_keys/);
 const symbol=fixture();symbol[Symbol('extra')]='extra';assert.throws(()=>selectFixtureTransport({...request(),values:symbol}),/fixture_capability_keys/);
 let reads=0;const accessor=fixture();Object.defineProperty(accessor,'HTTPS_PROXY',{get(){reads++;return 'https://managed.invalid:443'},enumerable:true});assert.throws(()=>selectFixtureTransport({...request(),values:accessor}),/fixture_capability_descriptors/);assert.equal(reads,0);
 const nonEnumerable=fixture();Object.defineProperty(nonEnumerable,'HTTPS_PROXY',{enumerable:false});assert.throws(()=>selectFixtureTransport({...request(),values:nonEnumerable}),/fixture_capability_descriptors/);
});
