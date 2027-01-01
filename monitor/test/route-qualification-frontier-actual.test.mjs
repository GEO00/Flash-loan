import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRouteQualificationFrontier} from '../route-qualification-frontier.mjs';
import {buildSameAnchorRouteStateEligibility} from '../same-anchor-route-state-eligibility.mjs';

const actual=buildRouteQualificationFrontier(),prior=buildSameAnchorRouteStateEligibility();
const row=(k,m)=>actual.frontier.find(r=>r.maximumPoolCount===k&&r.maximumHistoricalMissingRawPoolCount===m);
const missing=new Set(prior.poolRows.filter(p=>!p.stateArchive).map(p=>p.address));
const active=[...new Set(prior.paths.flatMap(p=>p.legs.map(l=>l.address)))].sort();

test('fixed actual archive frontier is exhaustive over active topology; isolated missing-state identity excluded',()=>{
 assert.equal(actual.anchor.hash,'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e');
 assert.equal(actual.anchor.number,'77557033');
 assert.equal(actual.registeredPools,11);
 assert.equal(actual.activePools,10);
 assert.equal(actual.topologyPaths,62);
 assert.equal(actual.enumeratedPoolBundles,1024);
 assert.deepEqual(actual.excludedIsolatedPoolAddresses,['0x8633de99c8905812921a1dc3c308715bb3dae2e1']);
 assert.deepEqual(actual.frontier.map(r=>r.maximumCompleteTopologyPaths),[
  0,0,0, 0,0,0, 2,2,2, 2,6,6, 6,6,12, 10,12,12, 14,18,20,
  20,24,28, 28,32,36, 28,44,46, 28,44,62
 ]);
 assert.equal(row(10,0).representativeBundle.poolCount,8);
 assert.equal(row(10,1).representativeBundle.poolCount,9);
 assert.equal(row(10,2).representativeBundle.poolCount,10);
 assert.equal(row(10,2).representativeBundle.coveredLegOccurrences,198);
 assert.deepEqual(row(10,2).representativeBundle.perHop,[{hops:2,paths:12},{hops:3,paths:26},{hops:4,paths:24}]);
});

test('independent recursive set enumeration verifies each exact budget ceiling and deterministic representative',()=>{
 const selections=[];
 function enumerate(rest,selection){
  if(rest.length===0){
   const set=new Set(selection);
   const covered=prior.paths.filter(p=>p.legs.every(l=>set.has(l.address)));
   selections.push({selection:[...selection],missingCount:selection.filter(a=>missing.has(a)).length,covered});
   return;
  }
  enumerate(rest.slice(1),selection);
  enumerate(rest.slice(1),[...selection,rest[0]]);
 }
 enumerate(active,[]);
 assert.equal(selections.length,1024);
 for(const r of actual.frontier){
  const candidates=selections.filter(s=>s.selection.length<=r.maximumPoolCount&&s.missingCount<=r.maximumHistoricalMissingRawPoolCount);
  const best=candidates.reduce((n,s)=>Math.max(n,s.covered.length),0);
  const winners=candidates.filter(s=>s.covered.length===best);
  assert.equal(best,r.maximumCompleteTopologyPaths);
  assert.equal(winners.length,r.maximizerCount);
  const chosen=winners.slice().sort((x,y)=>x.selection.length-y.selection.length||x.missingCount-y.missingCount||x.selection.join('|').localeCompare(y.selection.join('|')))[0];
  assert.deepEqual(r.representativeBundle.poolAddresses,chosen.selection);
  assert.equal(r.representativeBundle.missingRawPoolCount,chosen.missingCount);
  const templates=[...new Set(chosen.covered.flatMap(p=>p.legs.map(l=>`${l.address}|${l.tokenIn}>${l.tokenOut}`)))].sort();
  assert.deepEqual(r.representativeBundle.directedPoolTemplates,templates);
  assert.equal(r.representativeBundle.distinctDirectedPoolTemplates,templates.length);
  assert.equal(r.representativeBundle.coveredLegOccurrences,chosen.covered.reduce((n,p)=>n+p.legs.length,0));
  assert.equal(r.uncoveredTopologyPaths,62-best);
 }
});

test('stable reference narrows only source mathematics; all archived pool and route admission gates stayed false',()=>{
 const stable=actual.poolDependencies.filter(p=>p.stableCurveReference!==null);
 assert.equal(stable.length,1);
 assert.equal(stable[0].address,'0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431');
 assert.equal(stable[0].stableCurveReference.sourceMathReferenceAvailable,true);
 assert.equal(stable[0].stableCurveReference.actualStableFeeBps,null);
 assert.equal(stable[0].stableCurveReference.actualStableQuote,null);
 assert.equal(stable[0].stableCurveReference.exactAdapterQualified,false);
 for(const p of actual.poolDependencies){
  const previous=prior.poolRows.find(x=>x.address===p.address);
  assert.deepEqual(p.poolLocalRequirements,previous.remainingRequirements);
  assert.equal(p.historicalRawStateMissing,!previous.stateArchive);
  assert.equal(p.affectedTopologyPaths,prior.paths.filter(r=>r.legs.some(l=>l.address===p.address)).length);
 }
 for(const r of [actual,...actual.frontier,...actual.poolDependencies]){
  for(const flag of ['actualQuoteEligible','exactFullInputQuoteEligible','actualConsumedInputVerified','currentVerified','candidateEligible','executable','profitDetermined','networkAuthorized','quoteAuthorized'])assert.equal(r[flag],false,flag);
 }
 assert.equal(actual.actuallyEligiblePaths,0);
 assert.equal(actual.newRpcRequests,0);
 assert.equal(actual.newQuoteRequests,0);
});
