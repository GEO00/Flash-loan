// Actual archive-backed adapter eligibility, separate from the frozen topology
// graph and prior quote cohorts. No network or hypothetical profit reporting.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {buildSameAnchorRegistryRouteIndex} from './same-anchor-registry-route-index.mjs';
import {replay as replayBasic} from './aero-token-basic-fee-aware.mjs';
import {replay as replayCL} from './aero-active-cl-state.mjs';
import {replay as replayHydrex} from './hydrex-pool-state.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)};
const pins=Object.freeze({
 basic:{prefix:'base-2026-12-31-aero-token-basic-fee-aware-',manifest:'8e34b4820d803a1d18a029f12206298b15824b3f868cacf562b81057739d1272',rg:'37ba3589a98732e380dad2efb2b96b4b08311372c5bccdb3b3ee61de265bb515',rr:'9a1b254b5d952be3e2d916cfabb20ab0f2e376a3838f5b0e186ef73bd2a4058f',jg:'aabba5dea22950bbdf33975df57cf9eac3c2e6ac642697b6433b223c4871d145',jr:'59e3129e9e0f073c08ac6c3ae7b893bb446da68ca3a065955b17ca9aa4e1c14b'},
 cl:{prefix:'base-2026-12-31-aero-active-cl-state-',manifest:'7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85',rg:'48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7',rr:'f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447',jg:'f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f',jr:'0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4'},
 hydrex:{prefix:'base-2026-12-31-hydrex-pool-state-',manifest:'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c',rg:'fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e',rr:'b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb',jg:'dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3',jr:'420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55'}
});
const flags=Object.freeze({exactFullInputQuoteEligible:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false,profitDetermined:false});
function readArchive(pin,replay,anchor){
 const read=(n,d)=>{const b=readFileSync(new URL(pin.prefix+n,dir));ok(b.length<=16*1024*1024&&sha(b)===d,'archive_hash');return b};
 const gz=(n,g,r)=>{const b=gunzipSync(read(n,g),{maxOutputLength:16*1024*1024});ok(sha(b)===r,'archive_raw_hash');return b};
 const m=JSON.parse(read('manifest.json',pin.manifest)),a=JSON.parse(gz('result.json.gz',pin.rg,pin.rr)),j=gz('journal.jsonl.gz',pin.jg,pin.jr).toString().trimEnd().split('\n').map(JSON.parse);
 ok(eq(a.journal,j),'journal_binding');const v=replay(a,m,j);
 ok(v.failure===null&&v.head.hash===anchor.hash&&v.head.number===anchor.number&&v.head.parentHash===anchor.parentHash&&BigInt(v.head.timestamp)===BigInt(anchor.timestampSeconds)&&v.currentVerified===false&&v.executable===false,'same_anchor');return v;
}
const counts=(items,key)=>Object.fromEntries([...new Set(items.map(x=>x[key]))].sort().map(v=>[v,items.filter(x=>x[key]===v).length]));
export function buildSameAnchorRouteStateEligibility(){
 const index=buildSameAnchorRegistryRouteIndex(),anchor=index.anchor;
 const b=readArchive(pins.basic,replayBasic,anchor),c=readArchive(pins.cl,replayCL,anchor),h=readArchive(pins.hydrex,replayHydrex,anchor);
 ok(b.requests===119&&b.projection.canonicalRecheckMatched&&b.projection.quotedRows===4&&b.projection.reconciledContexts===12&&b.actualConsumedInputVerified===false&&c.requests===25&&c.canonicalRecheckMatched&&c.projection.selectedPools.length===2&&h.requests===30&&h.projection.canonicalRecheckMatched&&h.projection.rows.length===3,'source_scope');
 const bp=b.projection.pools,cp=c.projection.selectedPools,hp=h.projection.rows;
 const poolRows=index.registry.map(r=>{
  const base={address:r.address,venue:r.venue,token0:r.token0,token1:r.token1,identityArchiveRawSHA256:r.identityArchiveRawSHA256,stateArchive:null,stateObservedAt:null,conditionalHistoricalContexts:[],...flags};
  const basic=bp.find(x=>x.address===r.address),cl=cp.find(x=>x.poolAddress===r.address),hydrex=hp.find(x=>x.address===r.address);
  if(basic){
   ok(r.token0===basic.token0&&r.token1===basic.token1,'basic_binding');
   const contexts=b.projection.rows.flatMap(x=>x.legs.filter(l=>l.poolId===basic.poolId).map(l=>({rowId:x.rowId,tokenIn:l.tokenIn,tokenOut:l.tokenOut,inputRaw:l.inputUnits,receiptIds:l.receiptIds,nominalViewParity:true,fullInputVerified:false})));
   if(basic.quoteEligible)ok(contexts.length===4&&contexts.every(x=>x.receiptIds.length===6)&&new Set(contexts.map(x=>x.tokenIn)).size===2,'basic_context_scope');
   else ok(contexts.length===0,'stable_context_scope');
   return {...base,stateArchive:pins.basic.rr,stateObservedAt:b.finishedAt,stateClass:basic.quoteEligible?'basic_volatile_exact_context_views_only':'basic_stable_reserve_views_only',conditionalHistoricalContexts:contexts,remainingRequirements:basic.quoteEligible?['exact_amount_direction_sender_origin_fee_context_not_transferable','actual_full_input_consumption_and_token_behavior_unverified']:['stable_curve_source_exact_adapter_unqualified','effective_directional_fee_and_actual_full_input_unverified']};
  }
  if(cl){
   ok(r.token0===cl.token0&&r.token1===cl.token1&&c.projection.values.some(x=>x.poolAddress===cl.poolAddress&&x.role==='slot0')&&c.projection.values.some(x=>x.poolAddress===cl.poolAddress&&x.role==='liquidity'),'cl_binding');
   return {...base,stateArchive:pins.cl.rr,stateObservedAt:c.finishedAt,stateClass:'aero_cl_raw_state_configuration_only',remainingRequirements:['source_qualified_hook_dispatch_and_mev_discount_context','exact_tick_bitmap_liquidity_net_and_oracle_state_for_bounded_path','actual_effective_fee_and_amount_consumption_unverified']};
  }
  if(hydrex){
   ok(r.token0===hydrex.token0&&r.token1===hydrex.token1&&hydrex.runtime.archivedRuntimeFingerprintMatched&&hydrex.runtime.immutableBindingsMatched,'hydrex_binding');
   return {...base,stateArchive:pins.hydrex.rr,stateObservedAt:h.finishedAt,stateClass:'hydrex_raw_state_plugin_pointer_only',remainingRequirements:['plugin_runtime_source_configuration_and_dispatch_unqualified','last_fee_is_not_current_effective_directional_fee','exact_tick_table_liquidity_net_and_holdings_for_bounded_path','actual_amount_consumption_unverified']};
  }
  ok(r.venue==='aero-new-cl','unexplained_missing_state');
  return {...base,stateClass:'identity_only_no_same_anchor_state',remainingRequirements:['same_anchor_slot0_liquidity_holdings_hook_configuration_missing','source_qualified_hook_dispatch_and_effective_fee_missing','exact_tick_bitmap_liquidity_net_oracle_state_missing','actual_amount_consumption_unverified']};
 });
 const map=new Map(poolRows.map(r=>['contract:'+r.address,r]));
 const paths=index.paths.map(p=>{
  const legs=p.poolKeys.map((key,i)=>{const r=map.get(key);ok(r,'path_identity');return{address:r.address,tokenIn:p.tokenOrder[i],tokenOut:p.tokenOrder[i+1],stateClass:r.stateClass,remainingRequirements:r.remainingRequirements,compatibleArchivedDirectionalContextCount:r.conditionalHistoricalContexts.filter(c=>c.tokenIn===p.tokenOrder[i]&&c.tokenOut===p.tokenOrder[i+1]).length,...flags};});
  return{pathKey:p.pathKey,hopCount:p.hopCount,tokenOrder:p.tokenOrder,legs,allLegsHaveRawState:legs.every(l=>l.stateClass!=='identity_only_no_same_anchor_state'),allLegsHaveAnyArchivedDirectionalContext:legs.every(l=>l.compatibleArchivedDirectionalContextCount>0),exactQuoteStatus:'withheld',...flags};
 });
 // Future planning only: dependencies from exact same-anchor identity keys,
 // never provider-returned addresses. These are already reviewed state getter
 // names, not executable wire calls or new source-qualified fee/bitmap claims.
 const recipe={
  'aero-new-stable':['metadata()','getReserves()','token0.balanceOf(pool)','token1.balanceOf(pool)'],
  'aero-new-volatile':['metadata()','getReserves()','token0.balanceOf(pool)','token1.balanceOf(pool)'],
  'aero-new-cl':['slot0()','liquidity()','token0.balanceOf(pool)','token1.balanceOf(pool)'],
  'hydrex-algebra':['globalState()','liquidity()','tickSpacing()','plugin()','getReserves()']
 };
 const eventPlan=index.eventToAffectedRoutes.map(e=>{
  const routes=index.paths.filter(p=>e.affectedPathKeys.includes(p.pathKey)),dep=[...new Set(routes.flatMap(p=>p.poolKeys))].sort(),deps=dep.map(k=>map.get(k));
  const stateRequests=deps.flatMap(r=>recipe[r.venue].map(field=>({pool:r.address,field,anchor:'unbound_requires_future_freeze'})));
  return {eventKey:{address:e.address,topic0:e.eventTopic},affectedPaths:routes.length,dependentPoolKeys:dep,knownStateGetterFields:stateRequests,maximumKnownStateReads:stateRequests.length,knownStateReadsExcludeIdentityAndHeaders:true,disposition:routes.length?'blocked_fresh_identity_source_and_exact_anchor_required':'no_closed_route_in_predeclared_graph',networkAuthorized:false};
 });
 const maximumKnownStateReads=Math.max(...eventPlan.map(x=>x.maximumKnownStateReads)),maximumDependentPools=Math.max(...eventPlan.map(x=>x.dependentPoolKeys.length));
 ok(maximumDependentPools<=11&&maximumKnownStateReads<=55&&paths.length===62&&paths.every(p=>!p.allLegsHaveAnyArchivedDirectionalContext),'plan_bound');
 const control=bp.find(p=>!poolRows.some(x=>x.address===p.address));
 ok(control?.poolId==='weth_usdc_volatile'&&b.projection.rows.every(r=>r.legs.some(l=>l.poolId===control.poolId)),'separate_reference_scope');
 return{schemaVersion:1,sourceType:'actual_same_anchor_route_adapter_eligibility_and_blocked_future_acquisition_plan',anchor,graphSourceSHA256:sha(readFileSync(new URL('./same-anchor-registry-route-index.mjs',import.meta.url))),archivePins:pins,poolRows,poolStateClassCounts:counts(poolRows,'stateClass'),paths,counts:{allPaths:paths.length,allLegsHaveRawState:paths.filter(x=>x.allLegsHaveRawState).length,allLegsHaveAnyArchivedDirectionalContext:paths.filter(x=>x.allLegsHaveAnyArchivedDirectionalContext).length,fullInputExactQuoteEligiblePaths:0,withheldPaths:paths.length,perHop:[2,3,4].map(n=>({hops:n,paths:paths.filter(p=>p.hopCount===n).length,allLegsHaveRawState:paths.filter(p=>p.hopCount===n&&p.allLegsHaveRawState).length,eligible:0}))},separateActualBasicReference:{outsideIndexedPool:control.address,nominalViewChainRows:b.projection.quotedRows,sourceContextComparisons:b.projection.reconciledContexts,contextsOnIndexedPools:poolRows.reduce((n,r)=>n+r.conditionalHistoricalContexts.length,0),completePathInFrozen62:false,actualFullInputVerified:false,sourceBytecodeEquivalence:false},futurePlan:{status:'blocked_not_run',anchor:null,maximumDependentPools,maximumKnownStateReads,oneEarliestCanonicalEventOnly:true,selectionRule:'First independently authorized consecutive canonical head after a frozen selection schedule; chronological exact source key with eligible canonical event shape, independent of economics. If no event, no state reads. One trigger, no replacements or retries. Reject stale/superseded head before any stage; never treat a historical index as current.',proposedFreshnessPolicy:'Every identity/state request at exact triggering canonical hash, pre/post reconstructed header, recheck latest processed canonical head before dispatch and after completion; if advanced or disconnected withhold. Use absolute deadline only after independent immutable transport freeze.',eventPlans:eventPlan,outstandingBeforeAnyDispatch:['new separately authorized immutable anchor and chronological event window','fresh factory code, membership, both token bindings and pool runtime per dependency','source-qualified current fee/hook/plugin and direction-specific token context','exact bounded bitmap/tick/observation scope and adapter admission where needed; no dynamic pointer following','independent transport review and exact total request count including identity/header overhead'],networkAuthorized:false,quoteAuthorized:false},newRpcRequests:0,newQuoteRequests:0,...flags};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildSameAnchorRouteStateEligibility(),null,2));
