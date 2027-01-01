import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSameAnchorRegistryRouteIndex,createHistoricalScopeLookup} from '../same-anchor-registry-route-index.mjs';
const x=buildSameAnchorRegistryRouteIndex();
test('actual exact-anchor replays integrate three extra identities and expand 2–4-hop topology',()=>{
 assert.equal(x.registry.length,11);assert.equal(x.registryOverlapWithOldFrozen24,8);assert.equal(x.additionalIdentityKeysOutsideOldFrozen24,3);
 assert.deepEqual(x.baselineAeroTopology.byHop.map(r=>r.enumeratedPaths),[12,0,0]);assert.deepEqual(x.expandedTopology.byHop.map(r=>r.enumeratedPaths),[12,26,24]);
 assert.equal(x.expandedTopology.retainedPaths,62);assert.equal(x.expandedTopology.traversalSteps,350);assert.equal(x.expandedTopology.quoteCalls,0);
 assert.equal(x.expandedTopology.unsupportedOrUnknownDirectionRows,62);assert.ok(x.registry.every(r=>r.identityAnchor.hash===x.anchor.hash&&r.identityArchiveRawSHA256&&r.identityObservedAt&&r.blockers.length>0&&!r.quoteEligible));
 assert.ok(x.paths.every(p=>new Set(p.poolKeys).size===p.hopCount&&new Set(p.tokenOrder.slice(0,-1)).size===p.hopCount&&p.tokenOrder[0]===p.tokenOrder.at(-1)&&!p.executable&&!p.amountRendered));
});
test('inverse event key index selects dependent routes only and blocks unknown key/topic/time',()=>{
 const h=x.eventToAffectedRoutes.find(r=>r.address==='0x82dbe18346a8656dbb5e76f74bf3ae279cc16b29');
 assert.equal(h.affectedPathKeys.length,26);
 assert.deepEqual(h.affectedPathKeys,x.paths.filter(p=>p.poolKeys.includes('contract:'+h.address)).map(p=>p.pathKey));
 const event={address:h.address,topic0:h.eventTopic,blockHash:x.anchor.hash};const lookup=createHistoricalScopeLookup();const v=lookup(event);
 assert.equal(v.affectedPathKeys.length,26);assert.equal(v.eventVerified,false);assert.equal(v.quoteEligible,false);v.affectedPathKeys.length=0;assert.equal(lookup(event).affectedPathKeys.length,26);
 for(const bad of [{...event,address:'0x'+'a'.repeat(40)},{...event,topic0:'0x'+'a'.repeat(64)}])assert.equal(lookup(bad).reason,'unknown_or_mismatched_event_key');
 assert.equal(lookup({...event,blockHash:'0x'+'b'.repeat(64)}).reason,'fresh_identity_archive_required');
});
test('unrun prospective scope filters keep exact family topics separated and no quote admission',()=>{
 const s=x.prospectiveScopeProposal;assert.equal(s.status,'blocked_not_run');assert.equal(s.canonicalAnchor,null);assert.equal(s.networkAuthorized,false);
 assert.equal(s.filters.length,3);assert.deepEqual(s.filters.map(f=>f.addresses.length),[3,3,5]);assert.equal(new Set(s.filters.flatMap(f=>f.addresses)).size,11);
 assert.equal(s.quoteAuthorized,false);assert.equal(x.sourceBytecodeEquivalence,false);assert.equal(x.newRpcRequests,0);
});
