// Archived topology set-cover upper bounds only. No fee, quote, or executable
// path inference: qualifying a pool's source does not qualify an input size.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildSameAnchorRouteStateEligibility} from './same-anchor-route-state-eligibility.mjs';
import {readAeroStableHistoricalSourceReference} from './aero-stable-source-reference.mjs';

const check=(v,reason)=>{if(!v)throw Error(reason);};
const sha=b=>createHash('sha256').update(b).digest('hex');
const unavailable='identity_only_no_same_anchor_state';
const flags=Object.freeze({actualQuoteEligible:false,exactFullInputQuoteEligible:false,actualConsumedInputVerified:false,currentVerified:false,candidateEligible:false,executable:false,profitDetermined:false,networkAuthorized:false,quoteAuthorized:false});
const countBits=n=>{let c=0;while(n){n&=n-1;c++;}return c;};

export function buildRouteQualificationFrontier(){
 const m=buildSameAnchorRouteStateEligibility(),stable=readAeroStableHistoricalSourceReference();
 check(m.anchor.hash===stable.anchor.hash&&m.anchor.number===stable.anchor.number&&m.anchor.parentHash===stable.anchor.parentHash&&m.anchor.chainId===8453&&m.anchor.timestampSeconds===stable.anchor.timestampSeconds,'stable_anchor_binding');
 check(m.poolRows.length===11&&m.paths.length===62&&m.counts.fullInputExactQuoteEligiblePaths===0&&m.paths.every(p=>p.exactQuoteStatus==='withheld'&&!p.exactFullInputQuoteEligible&&!p.actualConsumedInputVerified&&!p.executable&&!p.profitDetermined),'frozen_eligibility_scope');
 check(stable.actualStableFeeBps===null&&stable.actualStableQuote===null&&!stable.actualConsumedInputVerified&&!stable.quoteEligible&&!stable.sourceBytecodeEquivalence&&!stable.profitDetermined,'stable_source_only');
 const active=[...new Set(m.paths.flatMap(p=>p.legs.map(l=>l.address)))].sort();
 check(active.length===10,'active_graph_cap');
 const bit=new Map(active.map((a,i)=>[a,1<<i]));
 const sourceRows=new Map(m.poolRows.map(p=>[p.address,p]));
 check(sourceRows.size===11&&active.every(a=>sourceRows.has(a))&&sourceRows.has(stable.address)&&sourceRows.get(stable.address).stateClass==='basic_stable_reserve_views_only'&&sourceRows.get(stable.address).token0===stable.token0&&sourceRows.get(stable.address).token1===stable.token1,'pool_binding');
 const paths=m.paths.map(p=>{
  check([2,3,4].includes(p.hopCount)&&p.hopCount===p.legs.length&&new Set(p.legs.map(l=>l.address)).size===p.hopCount&&p.legs.every(l=>bit.has(l.address)),'path_scope');
  return {hopCount:p.hopCount,mask:p.legs.reduce((m,l)=>m|bit.get(l.address),0),directions:p.legs.map(l=>l.address+'|'+l.tokenIn+'>'+l.tokenOut)};
 });
 const missingRawMask=active.reduce((m,a)=>sourceRows.get(a).stateClass===unavailable?m|bit.get(a):m,0);
 const maxMissing=countBits(missingRawMask);
 check(new Set(m.paths.map(p=>p.pathKey)).size===62&&maxMissing===2,'missing_scope');
 // Exhaustive exact finite optimization over *pool address* bundles, not
 // quote contexts, not an estimate of the number or cost of RPC requests.
 const all=[];
 for(let mask=0;mask<(1<<active.length);mask++){
  const selected=active.filter(a=>(mask&bit.get(a))!==0);
  const covered=paths.filter(p=>(p.mask&mask)===p.mask);
  const directions=[...new Set(covered.flatMap(p=>p.directions))].sort();
  all.push({poolCount:selected.length,missingRawPoolCount:countBits(mask&missingRawMask),poolAddresses:selected,coveredTopologyPaths:covered.length,perHop:[2,3,4].map(hops=>({hops,paths:covered.filter(p=>p.hopCount===hops).length})),distinctDirectedPoolTemplates:directions.length,directedPoolTemplates:directions,coveredLegOccurrences:covered.reduce((s,p)=>s+p.hopCount,0)});
 }
 const frontier=[];
 for(let budget=0;budget<=active.length;budget++){
  for(let missingBudget=0;missingBudget<=maxMissing;missingBudget++){
   const candidates=all.filter(b=>b.poolCount<=budget&&b.missingRawPoolCount<=missingBudget);
   const ceiling=Math.max(...candidates.map(b=>b.coveredTopologyPaths));
   const maximizers=candidates.filter(b=>b.coveredTopologyPaths===ceiling);
   // Smaller representative when capacity is unused; less missing raw state
   // then lexicographic identity to break ties, never quote/profit selection.
   maximizers.sort((a,b)=>a.poolCount-b.poolCount||a.missingRawPoolCount-b.missingRawPoolCount||a.poolAddresses.join('|').localeCompare(b.poolAddresses.join('|')));
   const selected=maximizers[0];
   frontier.push({maximumPoolCount:budget,maximumHistoricalMissingRawPoolCount:missingBudget,maximumCompleteTopologyPaths:ceiling,maximizerCount:maximizers.length,representativeBundle:selected,uncoveredTopologyPaths:paths.length-ceiling,actuallyEligiblePaths:0,...flags});
  }
 }
 const poolDependencies=m.poolRows.map(p=>({
  address:p.address,venue:p.venue,token0:p.token0,token1:p.token1,stateClass:p.stateClass,
  historicalRawStateMissing:p.stateClass===unavailable,
  historicalIdentityArchiveRawSHA256:p.identityArchiveRawSHA256,
  historicalStateArchiveRawSHA256:p.stateArchive,
  poolLocalRequirements:p.remainingRequirements,
  // The new source witness narrows curve arithmetic only; preserve the
  // stronger exact adapter's unresolved requirement and all admission flags.
  stableCurveReference:p.address===stable.address?{sourcePinSHA256:stable.sourcePinSHA256,historicalRawCurveInputWitnessed:true,sourceMathReferenceAvailable:true,sourceBytecodeEquivalence:false,actualStableFeeBps:null,actualStableQuote:null,exactAdapterQualified:false}:null,
  affectedTopologyPaths:paths.filter(r=>bit.has(p.address)&&(r.mask&bit.get(p.address))).length,
  ...flags
 }));
 return {schemaVersion:1,sourceType:'actual_archived_same_anchor_topology_qualification_bundle_frontier',anchor:m.anchor,
  inputModuleSHA256:sha(readFileSync(new URL('./same-anchor-route-state-eligibility.mjs',import.meta.url))),
  stableReferenceModuleSHA256:sha(readFileSync(new URL('./aero-stable-source-reference.mjs',import.meta.url))),
  sourceArchivePins:m.archivePins,sourceGraphSHA256:m.graphSourceSHA256,
  status:'blocked_offline_topology_only',registeredPools:poolDependencies.length,activePools:active.length,topologyPaths:paths.length,
  enumeratedPoolBundles:all.length,poolDependencies,
  excludedIsolatedPoolAddresses:poolDependencies.filter(p=>p.affectedTopologyPaths===0).map(p=>p.address),
  frontier,
  interpretation:'Upper bound if every pool-local blocking dependency in the bundle were someday qualified. Directed templates are not transferable finite quotes: actual input size, caller/origin, fee state, token behavior, exact consumed amount and per-path admission remain unverified. Missing raw state counts historical archived availability only; prospective state at a different anchor must be reacquired independently. No economic selection, RPC cost estimate, authority or completion claim.',
  newRpcRequests:0,newQuoteRequests:0,actuallyEligiblePaths:0,...flags};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildRouteQualificationFrontier(),null,2));
