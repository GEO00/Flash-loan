// Frozen actual 12-pool comparison. Every planned row and independent
// quoted leg retained, including local-model abstentions.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {verifyPinnedTwelveParity,PARITY_RAW_SHA} from './v3-reviewed-pinned-parity-v3.mjs';
import {readVerifiedEvidence as readDirect,RESULT_SHA as DIRECT_SHA} from './v3-12pool-direct.mjs';
import {reconcileDualState} from './v3-dual-state-replay.mjs';
import {readDualStateEvidence} from './v3-dual-state-archive.mjs';
import {readVerifiedFee500State} from './v3-fee500-state-replay.mjs';
import {readFee500StateEvidence} from './v3-fee500-state-archive.mjs';
import {readVerifiedMultipoolState} from './v3-multipool-state-replay.mjs';
import {REVIEWED_V3 as P,getReviewedPool,exactReviewedHead,assessReviewedV3Input} from './v3-reviewed-profile-v3.mjs';
import {boundReviewedV3Routes,boundReviewedV3Leg} from './v3-spot-bound.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)};
const frozen={'v3-spot-bound.mjs':'5cf79e382295ce3d5745254daa8acd0b1051ac621cd35a49c027689a0e898058','test/v3-spot-bound.test.mjs':'57d765a26812fe156e5385899b509e0b97e7ccf066aad37f014e42b117eaedc6'};
for(const [f,h]of Object.entries(frozen))ensure(sha(readFileSync(new URL(f,import.meta.url)))===h,'bound_source_changed_after_synthetic_freeze');
const key=r=>[r.principalUnits,...r.poolIds].join('|');
function compare(actual,upper){return actual===null||actual===undefined?'direct_unavailable':upper===null||upper===undefined?'bound_withheld':BigInt(actual)<=BigInt(upper)?'within_conditional_bound':'bound_violation';}
export async function comparePinnedSpotBounds(){
 const parity=await verifyPinnedTwelveParity(),direct=await readDirect(),dual=await reconcileDualState(),fee500=await readVerifiedFee500State(),extra=await readVerifiedMultipoolState();
 ensure(parity.statePoolCoverage===12&&parity.directArchiveSHA256===DIRECT_SHA&&parity.parity.rows.length===304&&parity.currentVerified===false&&parity.executable===false,'parity_scope');
 ensure(direct.rows.length===304&&direct.status==='observed'&&direct.canonicalRecheckMatched===true&&direct.currentVerified===false&&direct.executable===false&&exactReviewedHead(direct.head),'direct_scope');
 ensure(dual.coveredFieldsVerified===true&&fee500.strictPacingPassed===true&&extra.strictPacingPassed===true&&extra.quoteSourceSHA256===DIRECT_SHA&&exactReviewedHead(extra.head),'state_scope');
 const raw100=readDualStateEvidence('base-2026-12-31-v3-dual-state-state-result.json'),raw500=readFee500StateEvidence('base-2026-12-31-v3-fee500-state-state-result.json');
 ensure(sha(raw100)===parity.state100RawSHA256&&sha(raw500)===parity.state500RawSHA256&&extra.state.journalSHA256===parity.additionalStateJournalSHA256,'state_provenance_mismatch');
 const hundred=JSON.parse(raw100).snapshots.find(s=>exactReviewedHead(s.head)),five=JSON.parse(raw500).snapshots.find(s=>exactReviewedHead(s.head));
 ensure(hundred&&five,'missing_state_head');
 const sources=[
  ...dual.observed[1].map(snapshot=>({snapshot,runtime:hundred.codeHashes[snapshot.poolAddress],digest:sha(raw100),factorySpacing:null})),
  ...fee500.snapshots.map(snapshot=>({snapshot,runtime:five.codeHashes[snapshot.poolAddress],digest:sha(raw500),factorySpacing:null})),
  ...extra.state.observed.filter(r=>r.status==='state_observed'&&r.snapshot).map(r=>({snapshot:r.snapshot,runtime:r.poolRuntimeKeccak256,digest:extra.state.journalSHA256,factorySpacing:r.factoryFeeSpacing}))
 ];
 ensure(sources.length===12,'state_pool_count');
 const entries=sources.map(r=>{
  const s=r.snapshot,p=getReviewedPool(s.poolAddress),meta=direct.poolMeta[p?.poolId];
  ensure(p&&meta&&meta.venue===p.venue&&meta.feePips===p.feePips&&meta.tickSpacing===s.tickSpacing&&meta.runtimeKeccak256===r.runtime&&meta.token0.toLowerCase()===p.token0&&meta.token1.toLowerCase()===p.token1,'metadata_binding_mismatch');
  const observation={callerAttested:true,metadataReceiptSHA256:DIRECT_SHA,stateReceiptSHA256:r.digest,block:s.block,poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:meta.runtimeKeccak256,stateRuntimeHash:r.runtime,precision:p.precision,tickSpacing:s.tickSpacing,factoryTickSpacing:r.factorySpacing};
  ensure(assessReviewedV3Input(s,observation)===null,'state_profile_invalid');return {snapshot:s,observation};
 });
 const byPool=new Map(entries.map(e=>[e.observation.poolId,e]));ensure(byPool.size===12,'duplicate_pool');
 const result=boundReviewedV3Routes({entries}),byKey=new Map(result.rows.map(r=>[key(r),r]));ensure(byKey.size===304,'planned_rows');
 const rows=parity.parity.rows.map(r=>{
  const bound=byKey.get(key(r));ensure(bound,'bound_path_missing');
  return {principalUnits:r.principalUnits,poolIds:r.poolIds,directRouteStatus:r.status,directReturnedUnits:r.directReturnedUnits,directGrossUsdcUnits:r.directGrossUsdcUnits,localReturnedUnits:r.localReturnedUnits,localStatus:r.localStatus,bound,
   directComparison:compare(r.directReturnedUnits,bound.returnedUpperUnits),localComparison:compare(r.localReturnedUnits,bound.returnedUpperUnits),candidateEligible:false,currentVerified:false,executable:false};
 });
 const legs=parity.parity.independentLegs.map(r=>{
  const l=r.direct,bound=boundReviewedV3Leg({...byPool.get(l.poolId),tokenIn:l.tokenIn,amountInUnits:l.amountInUnits});
  return {direct:l,localStatus:r.status,localReasonCodes:r.local?.reasonCodes??[],bound,directComparison:compare(l.amountOutUnits,bound.amountOutUpperUnits),candidateEligible:false,currentVerified:false,executable:false};
 });
 const missing=parity.parity.unavailableLegs.map(r=>({direct:r.direct,localStatus:r.status,bound:boundReviewedV3Leg({...byPool.get(r.direct.poolId),tokenIn:r.direct.tokenIn,amountInUnits:r.direct.amountInUnits}),directComparison:'direct_unavailable',executable:false}));
 const group=arr=>({rows:arr.length,nonpositiveCeilings:arr.filter(r=>r.bound.status==='historical_nonpositive_gross_ceiling').length,positiveInconclusiveCeilings:arr.filter(r=>r.bound.status==='inconclusive_positive_ceiling').length,withheldCeilings:arr.filter(r=>r.bound.status==='withheld').length,boundViolations:arr.filter(r=>r.directComparison==='bound_violation').length});
 const localWithheld=legs.filter(l=>l.localStatus==='local_withheld'),localWithheldRoute=rows.filter(r=>r.directRouteStatus==='local_withheld');
 const summary={...result.coverage,directQuotedRows:rows.filter(r=>r.directReturnedUnits!==null).length,directUnavailableRows:rows.filter(r=>r.directReturnedUnits===null).length,directQuotedRowsByCeiling:group(rows.filter(r=>r.directReturnedUnits!==null)),directUnavailableRowsByCeiling:group(rows.filter(r=>r.directReturnedUnits===null)),localWithheldDirectQuotedRows:group(localWithheldRoute),directUniqueQuotedLegs:legs.length,directUniqueUnavailableLegs:missing.length,uniqueLocalWithheldLegs:localWithheld.length,uniqueLocalWithheldLegsWithConditionalCeiling:localWithheld.filter(l=>l.bound.status==='conditional_upper_bound').length,directLegBoundViolations:legs.filter(l=>l.directComparison==='bound_violation').length,directRouteBoundViolations:rows.filter(r=>r.directComparison==='bound_violation').length,localRouteBoundViolations:rows.filter(r=>r.localComparison==='bound_violation').length};
 return {schemaVersion:1,source:'fixed_reviewed_twelve_pool_conditional_marginal_gross_ceiling',head:P.targetHead,sourceParityRawSHA256:PARITY_RAW_SHA,sourceDirectRawSHA256:DIRECT_SHA,frozenSources:frozen,summary,rows,independentQuotedLegs:legs,directUnavailableLegs:missing,sourceBytecodeEquivalence:false,providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false,notice:result.notice+' Historical ceilings are not proof of attainable returns and any gross bound violation blocks the research hypothesis.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ensure(process.argv.length===2,'no_arguments');console.log(JSON.stringify(await comparePinnedSpotBounds(),null,2));}catch{console.error('Pinned historical spot-bound comparison unavailable');process.exitCode=1;}}
