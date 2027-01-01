// Offline continuity and fixture contract. No execution, process spawn,
// upstream request, environment read, credential inspection or gate enablement.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const evidence=new URL('../docs/evidence/',import.meta.url);
const need=(condition,reason)=>{if(!condition)throw Error(reason);};
export const SUCCESSOR_ENABLED=false;
const prefix='base-2027-01-01-';
const pins=Object.freeze({
 'first-candidate-local-supervisor-result.json':'4d3d55374016b1632a59fe3ddeadc496051e998db8ebd4be1b05a37bc42ffa55',
 'first-candidate-local-supervisor.permanent-attempt.lock':'5bb7db3b8d67e8a955cbc6ebbbd521657f7ab8d56d3f8ce6f4193262e3703e71',
 'first-candidate-parent-local-settlement-proxy-acquisition.lock':'a836c1216257c7c8c4acc2bf52af2f50167db983b1bb1b942ae3def83164dba8',
 'first-candidate-local-supervisor-proxy-audit.jsonl':'f1b6e8b4aaf3f66c826e15e1a5357cb15aaa5e3c81e8304437ae1b757c13c285',
 'provider-only-actual-diagnostic-result.json':'b816310cc9b4b9636d637b625724d619f24935e07f7c077ceaf1311f301017e4',
 'provider-only-actual-diagnostic-platform-review.json':'cbe677a0f58856c99c5f113040b8d9a02d7f4cc0c9710e4b43f6949051d802f3',
 'provider-only-actual-diagnostic.permanent-attempt.lock':'90d8ae9bbd0523ac7a1cbc80a894d27120c3178066ffc4ae8b337adfb525a3e5',
 'provider-only-actual-diagnostic.permanent-origin.lock':'415246371fe858c6da6fdd08e96ed976428458e24fa97071d709b2026139c465'
});
const oldSources=Object.freeze({
 'first-candidate-parent-read-proxy.mjs':'711a088bce530aad2def879c6529481bba773cda3baaedad4ef389b3c33f1bd2',
 'first-candidate-denim-continuation-settlement-runner.mjs':'dc05fafe2a713fb90b639d1d0b13b518bdb6e211d79c919d0c8d8fec306067d0',
 'first-candidate-local-supervisor.mjs':'72974ffe20816d5d0b02372b0c1cfb65f7a707af4a94a070bcb954bfcbf2e514',
 'provider-only-diagnostic-actual-launcher.mjs':'04888a2fef1ebabd7cb5cb7c984cc5337bb396d09f4e8e655bcc98847400fb97',
 'provider-only-diagnostic-actual-runner.mjs':'a4aa38241e29852f282bbd93eb8d73a80cbd1a930f460c8b95ab8d2e99cd26bf'
});
export function readSuccessorContinuityEvidence(){
 const docs={};
 for(const [name,sha] of Object.entries(pins)){
  const raw=readFileSync(new URL(prefix+name,evidence));need(hash(raw)===sha,'evidence_digest_mismatch');
  if(!name.endsWith('.jsonl'))docs[name]=JSON.parse(raw);
 }
 for(const [name,sha] of Object.entries(oldSources))need(hash(readFileSync(new URL(name,import.meta.url)))===sha,'terminal_source_changed');
 const local=docs['first-candidate-local-supervisor-result.json'];
 const provider=docs['provider-only-actual-diagnostic-result.json'];
 const review=docs['provider-only-actual-diagnostic-platform-review.json'];
 const attempt=docs['provider-only-actual-diagnostic.permanent-attempt.lock'];
 const origin=docs['provider-only-actual-diagnostic.permanent-origin.lock'];
 need(local.failure==='supervisor_child_ended'&&local.runnerStatus===null&&local.runnerResult===null&&local.proxyPostflight===null&&!local.executionAdmitted&&!local.allInProfitVerified&&!local.productionEligible,'terminal_local_outcome_changed');
 need(provider.sourceType==='actual_provider_transport_only'&&provider.attemptedOrigins===1&&provider.actualTransportVerified===true&&provider.chainIdentityMatched===true&&provider.externalTransactionsSent===0&&provider.actualForkVerified===false&&provider.settlementVerified===false&&provider.executionAdmitted===false&&provider.retryAllowed===false,'provider_outcome_changed');
 need(review.approvedMethod==='eth_chainId'&&review.oneReadOnlyAuthorized===true&&review.independentReviewComplete===true,'provider_only_scope_changed');
 need(attempt.privateManifestSHA256===origin.privateManifestSHA256&&Date.parse(attempt.createdAt)>=Date.parse(review.approvedStartUtc)&&Date.parse(origin.createdAt)<Date.parse(review.approvedEndUtc)&&Date.parse(origin.createdAt)>=Date.parse(attempt.createdAt),'provider_marker_mismatch');
 // Public facts only; never export a private manifest or route fingerprint.
 return Object.freeze({source:'pinned_actual_terminal_and_provider_evidence',priorLocalAttemptConsumed:true,priorProviderReadConsumed:true,providerConnectionVerified:true,providerChainId:8453,actualForkVerified:false,settlementVerified:false,executionAdmitted:false,retryAllowed:false});
}
export function successorRequirements(){
 const actual=readSuccessorContinuityEvidence();
 return Object.freeze({...actual,successorEnabled:SUCCESSOR_ENABLED,ready:false,requires:Object.freeze(['fresh_specific_owner_approval','fresh_scope_and_fixed_window','independent_source_and_transport_review','new_same_held_context_private_manifest','new_disposable_actor_and_scope_markers','qualified_local_startup_dependencies'])});
}
// Fixture seam: no real capability strings can be accepted. A future reviewed
// implementation must separately authenticate private held-context metadata and
// select exactly its own approved capability; this mock cannot do that.
const exactFixtureKeys=['BASE_RPC_URL','HTTPS_PROXY','NODE_EXTRA_CA_CERTS','NODE_USE_ENV_PROXY'];
export function selectFixtureTransport({fixtureOnly,values,expectedDigest,heldDigest}={}){
 need(fixtureOnly===true&&values&&Object.getPrototypeOf(values)===Object.prototype,'fixture_only');
 const keys=Reflect.ownKeys(values);
 need(keys.length===exactFixtureKeys.length&&keys.every(key=>typeof key==='string')&&keys.sort().join('|')===exactFixtureKeys.join('|'),'fixture_capability_keys');
 const descriptors=Object.getOwnPropertyDescriptors(values);
 need(exactFixtureKeys.every(key=>Object.hasOwn(descriptors[key]??{},'value')&&descriptors[key].enumerable===true),'fixture_capability_descriptors');
 const selected=Object.fromEntries(exactFixtureKeys.map(key=>[key,descriptors[key].value]));
 const {BASE_RPC_URL,HTTPS_PROXY,NODE_EXTRA_CA_CERTS,NODE_USE_ENV_PROXY}=selected;
 need(typeof BASE_RPC_URL==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/notRealFixtureKey_[A-Za-z0-9_-]{1,30}$/.test(BASE_RPC_URL),'fixture_endpoint');
 const route=typeof HTTPS_PROXY==='string'?/^https?:\/\/[a-z0-9-]+\.invalid:([1-9][0-9]{1,4})$/.exec(HTTPS_PROXY):null;
 need(route&&Number(route[1])<=65535,'fixture_route');
 need(typeof NODE_EXTRA_CA_CERTS==='string'&&/^\/fixture\/[a-zA-Z0-9_-]+\.pem$/.test(NODE_EXTRA_CA_CERTS),'fixture_ca');
 need(NODE_USE_ENV_PROXY==='1','fixture_proxy_opt_in');
 const canonical=JSON.stringify(exactFixtureKeys.map(key=>[key,selected[key]]));
 const digest=hash(canonical);need(typeof expectedDigest==='string'&&expectedDigest===heldDigest&&digest===expectedDigest,'fixture_context_mismatch');
 // Never return the capability values. Prove key separation only.
 return Object.freeze({fixtureOnly:true,upstreamChildKeys:Object.freeze([...exactFixtureKeys]),localChildKeys:Object.freeze([]),actualTransportVerified:false,executionAdmitted:false});
}
export function verifySuccessorLoopbackFixture(url,kind){
 need(kind==='anvil'||kind==='runner','local_child_kind');
 need(url===(kind==='anvil'?'http://127.0.0.1:38551':'http://127.0.0.1:38552'),'local_loopback_endpoint');
 return Object.freeze({fixtureOnly:true,upstreamCapability:false,actualStartupVerified:false});
}
