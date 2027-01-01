import test from 'node:test';import assert from 'node:assert/strict';
import {buildSameAnchorRouteStateEligibility} from '../same-anchor-route-state-eligibility.mjs';
const a=buildSameAnchorRouteStateEligibility();
test('actual same-anchor state matrix accounts for all 11 identities and 62 paths, no economic candidate',()=>{
 assert.deepEqual(a.poolStateClassCounts,{aero_cl_raw_state_configuration_only:2,basic_stable_reserve_views_only:1,basic_volatile_exact_context_views_only:2,hydrex_raw_state_plugin_pointer_only:3,identity_only_no_same_anchor_state:3});
 assert.deepEqual(a.counts,{allPaths:62,allLegsHaveRawState:28,allLegsHaveAnyArchivedDirectionalContext:0,fullInputExactQuoteEligiblePaths:0,withheldPaths:62,perHop:[{hops:2,paths:12,allLegsHaveRawState:2,eligible:0},{hops:3,paths:26,allLegsHaveRawState:14,eligible:0},{hops:4,paths:24,allLegsHaveRawState:12,eligible:0}]});
 assert.equal(a.poolRows.filter(x=>x.stateArchive).length,8);
 assert.ok(a.paths.every(x=>x.exactQuoteStatus==='withheld'&&!x.exactFullInputQuoteEligible&&!x.executable&&x.legs.every(l=>l.remainingRequirements.length>0&&!l.actualConsumedInputVerified)));
});
test('actual archived volatile context is exact-size/direction only, outside frozen graph third leg remains separate',()=>{
 assert.deepEqual(a.separateActualBasicReference,{outsideIndexedPool:'0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2',nominalViewChainRows:4,sourceContextComparisons:12,contextsOnIndexedPools:8,completePathInFrozen62:false,actualFullInputVerified:false,sourceBytecodeEquivalence:false});
 const rows=a.poolRows.filter(x=>x.conditionalHistoricalContexts.length>0);assert.equal(rows.length,2);
 for(const r of rows){assert.equal(r.conditionalHistoricalContexts.length,4);assert.equal(new Set(r.conditionalHistoricalContexts.map(x=>x.tokenIn)).size,2);assert.ok(r.conditionalHistoricalContexts.every(x=>x.receiptIds.length===6&&!x.fullInputVerified));}
});
test('blocked future plan indexes only exact graph dependencies and never treats known field count as total RPC cap',()=>{
 const f=a.futurePlan;assert.equal(f.status,'blocked_not_run');assert.equal(f.anchor,null);assert.equal(f.maximumDependentPools,10);assert.equal(f.maximumKnownStateReads,43);assert.equal(f.networkAuthorized,false);assert.equal(f.quoteAuthorized,false);
 for(const r of f.eventPlans){const paths=a.paths.filter(p=>p.legs.some(l=>l.address===r.eventKey.address)),keys=[...new Set(paths.flatMap(p=>p.legs.map(l=>'contract:'+l.address)))].sort();assert.deepEqual(r.dependentPoolKeys,keys);assert.equal(r.affectedPaths,paths.length);assert.equal(r.maximumKnownStateReads,r.knownStateGetterFields.length);assert.equal(new Set(r.knownStateGetterFields.map(x=>x.pool+'|'+x.field)).size,r.maximumKnownStateReads);assert.ok(r.knownStateGetterFields.every(x=>keys.includes('contract:'+x.pool)&&x.anchor==='unbound_requires_future_freeze'));assert.equal(r.knownStateReadsExcludeIdentityAndHeaders,true);assert.equal(r.networkAuthorized,false);}
 assert.equal(a.newRpcRequests,0);assert.equal(a.newQuoteRequests,0);assert.equal(a.profitDetermined,false);
});
