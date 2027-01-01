// Actual same-canonical-anchor identity-only topology integration. No network,
// quotes, signatures, execution, or identity promotion after this anchor.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {replay as replayAero} from './aero-token-pool-identity.mjs';
import {replay as replayHydrexRegistry} from './hydrex-registry-identity.mjs';
import {replay as replayHydrexState} from './hydrex-pool-state.mjs';
import {buildManifest as aeroActivityManifest} from './aero-token-pool-activity.mjs';
import {buildManifest as hydrexActivityManifest} from './hydrex-pool-activity.mjs';
import {buildManifest as oldRegistryManifest} from './base-fixed-receipt-census.mjs';
import {discoverBoundedRoutes} from './bounded-route-discovery.mjs';
const dir=new URL('../docs/evidence/',import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)};
const pin=Object.freeze({
 aero:{prefix:'base-2026-12-31-aero-token-pool-identity-',manifest:'335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860',rg:'224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a',rr:'3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e',jg:'513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882',jr:'de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a'},
 hydrexRegistry:{prefix:'base-2026-12-31-hydrex-registry-identity-',manifest:'e9467eed19539e642a5424c90ee51a92f2fa79fb94820ed501307147c68b907a',rg:'febf8141f8494f2f0e4334eaa0b1a8e253c3b4d695db16212b45e44aa697cceb',rr:'39f6e510b60ea1f6e807301b3ac3f0b6d43ad9fb85299c76943a37f9845a1f27',jg:'743c17bb514711e0cb5c9b6d3172383a05db140e321a299992f4c8e98d75b6be',jr:'b7cbf4198c91457c05de038d81f4d76d5e9a3ef96fb2f49b8c89b3b6f232daba'},
 hydrexState:{prefix:'base-2026-12-31-hydrex-pool-state-',manifest:'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c',rg:'fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e',rr:'b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb',jg:'dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3',jr:'420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55'}
});
const anchor=Object.freeze({chainId:8453,number:'77557033',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestampSeconds:1798701782}); // invariant checked against all archives below
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const flags=Object.freeze({currentVerified:false,quoteEligible:false,candidateEligible:false,executable:false,sourceBytecodeEquivalence:false});
const caps=Object.freeze({maxPools:11,maxHops:4,maximumPaths:128,maximumQuoteCalls:0,maximumTraversalSteps:4096,maximumReturnedEventKeys:11});
function archive(p,replay){
 const f=(n,d)=>{const b=readFileSync(new URL(p.prefix+n,dir));ok(b.length<=16*1024*1024&&sha(b)===d,'archive_digest');return b;};
 const z=(n,g,r)=>{const b=gunzipSync(f(n,g),{maxOutputLength:16*1024*1024});ok(sha(b)===r,'archive_raw_digest');return b;};
 const m=JSON.parse(f('manifest.json',p.manifest)),a=JSON.parse(z('result.json.gz',p.rg,p.rr)),j=z('journal.jsonl.gz',p.jg,p.jr).toString().trimEnd().split('\n').map(JSON.parse);
 ok(eq(a.journal,j),'archive_journal_binding');const v=replay(a,m,j);
 ok(v.failure===null&&v.head.number===anchor.number&&v.head.hash===anchor.hash&&v.head.parentHash===anchor.parentHash&&BigInt(v.head.timestamp)===BigInt(anchor.timestampSeconds)&&v.currentVerified===false&&v.candidateEligible===false&&v.executable===false,'archive_scope');return v;
}
function topology(rows){
 const p=rows.map(r=>({identity:{kind:'contract',address:r.address},venue:r.venue,token0:r.token0,token1:r.token1,block:anchor,snapshotDigest:r.identityWitnessDigest,directions:{token0To1:'unknown',token1To0:'unknown'}}));
 // The amount is solely an unquoted topology dimension; no nominal size grid.
 const x=discoverBoundedRoutes({block:anchor,principalToken:USDC,pools:p,amountsUnits:['1'],maxHops:caps.maxHops,maximumPaths:caps.maximumPaths,maximumQuoteCalls:caps.maximumQuoteCalls,maximumTraversalSteps:caps.maximumTraversalSteps});
 ok(x.coverage.topologyEnumerationComplete&&x.coverage.knownUnretainedPaths===0&&x.coverage.quoteCalls===0&&x.rows.every(r=>r.status==='unsupported_or_unknown_direction'&&r.returnedUnits===null&&r.executable===false),'topology_scope');
 return {coverage:x.coverage,paths:x.rows.map(r=>({pathKey:r.pathKey,hopCount:r.hopCount,tokenOrder:r.tokenOrder,poolKeys:r.poolKeys,venueOrder:r.venues,quoteEligible:false,amountRendered:false,...flags}))};
}
export function buildSameAnchorRegistryRouteIndex(){
 const a=archive(pin.aero,replayAero),h=archive(pin.hydrexRegistry,replayHydrexRegistry),s=archive(pin.hydrexState,replayHydrexState);
 // The existing activity manifests independently bind the source ABI, factory
 // identities and archive pins. No event RPC, source-symbol or profit selection.
 const am=aeroActivityManifest(),hm=hydrexActivityManifest(),old=oldRegistryManifest();
 ok(a.requests===68&&a.gates.identityReadsMatched===50&&a.gates.cloneCodesMatched===8&&a.projection.reconciledPools===8&&h.requests===13&&h.gates.factoryRuntimeMatched&&h.projection.nonzeroDefaultMappings===3&&s.requests===30&&s.gates.verifiedIdentityCount===3&&s.gates.matchedPoolRuntimeCount===3,'identity_gates');
 ok(am.pools.length===8&&hm.pools.length===3&&old.keys.length===24,'manifest_scope');
 const row=(v,p,r,topic,venue,blockers)=>({address:r.poolAddress??r.address,venue,token0:r.token0,token1:r.token1,factory:r.factoryAddress??r.factory,eventTopic:topic,identityWitnessDigest:'0x'+sha(Buffer.from(JSON.stringify({archive:p.rr,row:r}))),identityScope:'actual_historical_provider_observed_identity_only',identityArchive:p.prefix+'result.json.gz',identityArchiveRawSHA256:p.rr,identityObservedAt:v.finishedAt,identityAnchor:anchor,blockers,...flags});
 const aero=a.projection.pools.map(r=>{
  const source=am.pools.find(x=>x.poolAddress===r.poolAddress);
  ok(source&&r.isPool===true&&r.poolFactory===r.factoryAddress&&r.observedToken0===r.token0&&r.observedToken1===r.token1&&r.cloneRuntime&&source.token0===r.token0&&source.token1===r.token1,'aero_identity');
  const cl=r.factoryRole==='cl';
  return row(a,pin.aero,r,am.topics[cl?1:0],'aero-new-'+r.factoryRole,['pool_source_equivalence_unknown','token_behavior_unknown','effective_fee_and_hook_context_unknown','fresh_identity_and_state_required']);
 });
 const hydrex=s.projection.rows.map(r=>{
  const reg=h.projection.pairs.find(x=>x.address===r.address),source=hm.pools.find(x=>x.poolAddress===r.address);
  ok(reg&&source&&r.runtime.archivedRuntimeFingerprintMatched&&r.runtime.immutableBindingsMatched&&r.token0===reg.token0&&r.token1===reg.token1&&source.token0===r.token0&&source.token1===r.token1,'hydrex_identity');
  const v=row(s,pin.hydrexState,r,hm.topics[0],'hydrex-algebra',['pool_source_equivalence_unknown','token_behavior_unknown','plugin_runtime_configuration_and_effective_fee_unknown','fresh_identity_and_state_required']);
  return {...v,registryArchive:pin.hydrexRegistry.prefix+'result.json.gz',registryArchiveRawSHA256:pin.hydrexRegistry.rr,registryObservedAt:h.finishedAt};
 });
 const registry=[...aero,...hydrex].sort((x,y)=>x.address.localeCompare(y.address));
 ok(registry.length===caps.maxPools&&new Set(registry.map(r=>r.address)).size===registry.length,'duplicate_pool_identity');
 const base=topology(aero),expanded=topology(registry);
 const index=registry.map(r=>({address:r.address,eventTopic:r.eventTopic,affectedPathKeys:expanded.paths.filter(p=>p.poolKeys.includes('contract:'+r.address)).map(p=>p.pathKey),identityAnchor:anchor,requiresFreshIdentityBeforeProspectiveTrigger:true,quoteEligible:false}));
 const already=registry.filter(r=>old.keys.some(k=>k.address===r.address&&k.key===r.address&&k.swapTopic===r.eventTopic));
 const filters=[...new Set(registry.map(r=>r.eventTopic))].sort().map(topic=>({topic0:topic,addresses:registry.filter(r=>r.eventTopic===topic).map(r=>r.address)}));
 return{schemaVersion:1,sourceType:'actual_historical_identity_topology_with_unqualified_future_proposal',anchor,sourceArchivePins:pin,sourceManifestHashes:{aeroSourceABI:am.source.sourceReferenceSHA256,hydrexSourceABI:hm.source.sourceReferenceSHA256},selection:'All eight prior predeclared Aero identity slots and all three prior predeclared Hydrex default mappings at the same actual canonical anchor; no selection from arbitrage outcomes or publication receipts.',graphSourceSHA256:sha(readFileSync(new URL("./bounded-route-discovery.mjs",import.meta.url))),caps,registry,registryOverlapWithOldFrozen24:already.length,additionalIdentityKeysOutsideOldFrozen24:registry.length-already.length,baselineAeroTopology:base.coverage,expandedTopology:expanded.coverage,paths:expanded.paths,eventToAffectedRoutes:index,prospectiveScopeProposal:{status:'blocked_not_run',canonicalAnchor:null,filters,maximumPoolKeys:caps.maxPools,selectionRule:'Use first separately authorized canonical anchor after manifest freeze, then independently revalidate exact factory, each pool runtime and token binding, direction-specific fee/hook/plugin context, timestamps and state; no route/event selection on quote profit.',requiredEvidence:['same-anchor fresh factory/pool/token identity','source-qualified fee and plugin/hook semantics','fresh state and executable input consumption evidence','independently reviewed bounded immutable acquisition manifest'],networkAuthorized:false,quoteAuthorized:false},newRpcRequests:0,...flags};
}
// A scope lookup identifies dependent topology paths, not a verified swap.
// Exact block scope intentionally refuses any prospective/live event until a
// fresh identity/state archive builds an independent new index.
export function createHistoricalScopeLookup(){
 const x=buildSameAnchorRegistryRouteIndex(),index=new Map(x.eventToAffectedRoutes.map(r=>[r.address+'|'+r.eventTopic,Object.freeze([...r.affectedPathKeys])]));
 return ({address,topic0,blockHash}={})=>{
 const validAddress=typeof address==='string'&&/^0x[0-9a-f]{40}$/.test(address),validTopic=typeof topic0==='string'&&/^0x[0-9a-f]{64}$/.test(topic0),validHash=typeof blockHash==='string'&&/^0x[0-9a-f]{64}$/.test(blockHash);
 const empty=reason=>({reason,affectedPathKeys:[],eventVerified:false,quoteEligible:false,...flags});
 if(!validAddress||!validTopic||!validHash)return empty('malformed_event_identity');
 if(blockHash!==anchor.hash)return empty('fresh_identity_archive_required');
 const k=index.get(address+'|'+topic0);
 if(!k)return empty('unknown_or_mismatched_event_key');
 return{reason:'historical_scope_identity_lookup_only',affectedPathKeys:[...k],eventVerified:false,quoteEligible:false,...flags};
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildSameAnchorRegistryRouteIndex(),null,2));
