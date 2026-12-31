// Fixed archive trust boundary for experimental reviewed twelve-pool model.
// No RPC. All source readers must replay independently retained exact bytes.
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence as readDirect,RESULT_SHA as DIRECT_SHA} from './v3-12pool-direct.mjs';
import {reconcileDualState} from './v3-dual-state-replay.mjs';
import {readDualStateEvidence} from './v3-dual-state-archive.mjs';
import {readVerifiedFee500State} from './v3-fee500-state-replay.mjs';
import {readFee500StateEvidence} from './v3-fee500-state-archive.mjs';
import {readVerifiedMultipoolState} from './v3-multipool-state-replay.mjs';
import {REVIEWED_V3 as P,getReviewedPool,exactReviewedHead} from './v3-reviewed-profile-v3.mjs';
import {compareReviewedTwelve} from './v3-reviewed-parity-v3.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(ok,r)=>{if(!ok)throw Error(r)};
const frozen={
 'v3-reviewed-profile-v3.mjs':'97fb059d40f3e623938e531b597081c6b715162bd80318240fca9997d309af2c',
 'v3-reviewed-quote-v3.mjs':'6f3cbcfcb1f5dbfb467ccf376927462a1d0f4a7e7741d24149dd38779fe5b518',
 'v3-reviewed-graph-v3.mjs':'926510990c0e97640e94a40becd9c169a50a51d34816f66c59b8b4f2996eafed',
 'test/v3-reviewed-profile-v3.test.mjs':'f82bf25866cdba78e397ff4431ca2b1e28852d3ce0b9b74e496772920f646e2d'
};
for(const [f,h]of Object.entries(frozen))ensure(sha(readFileSync(new URL(f,import.meta.url)))===h,'candidate_source_changed_after_freeze');
export async function loadPinnedTwelveInputs(){
 const direct=await readDirect(),dual=await reconcileDualState(),fee500=await readVerifiedFee500State(),extra=await readVerifiedMultipoolState();
 ensure(direct.status==='observed'&&direct.canonicalRecheckMatched===true&&direct.currentVerified===false&&direct.executable===false&&exactReviewedHead(direct.head)&&direct.rows.length===304,'direct_source_scope');
 ensure(dual.coveredFieldsVerified===true&&fee500.strictPacingPassed===true&&extra.strictPacingPassed===true&&extra.quoteSourceSHA256===DIRECT_SHA&&exactReviewedHead(extra.head)&&extra.currentVerified===false&&extra.executable===false&&extra.state.observed.length===8,'independent_state_scope');
 const raw100=readDualStateEvidence('base-2026-12-31-v3-dual-state-state-result.json'),raw500=readFee500StateEvidence('base-2026-12-31-v3-fee500-state-state-result.json');
 const hundred=JSON.parse(raw100).snapshots.find(s=>exactReviewedHead(s.head)),five=JSON.parse(raw500).snapshots.find(s=>exactReviewedHead(s.head));
 ensure(hundred&&five,'prior_state_head_missing');
 const entries=[],withheld=[];
 const records=[
  ...dual.observed[1].map(snapshot=>({snapshot,runtime:hundred.codeHashes[snapshot.poolAddress],stateSourceSHA256:sha(raw100),factorySpacing:null})),
  ...fee500.snapshots.map(snapshot=>({snapshot,runtime:five.codeHashes[snapshot.poolAddress],stateSourceSHA256:sha(raw500),factorySpacing:null})),
  ...extra.state.observed.filter(r=>r.snapshot!==null&&r.status==='state_observed').map(r=>({snapshot:r.snapshot,runtime:r.poolRuntimeKeccak256,stateSourceSHA256:extra.state.journalSHA256,factorySpacing:r.factoryFeeSpacing}))
 ];
 for(const r of records){
  const s=r.snapshot,p=getReviewedPool(s.poolAddress),meta=direct.poolMeta[p?.poolId];
  ensure(p&&exactReviewedHead(s.block)&&meta&&meta.venue===p.venue&&meta.feePips===p.feePips&&String(meta.token0).toLowerCase()===p.token0&&String(meta.token1).toLowerCase()===p.token1,'metadata_scope');
  if(r.runtime!==meta.runtimeKeccak256||s.tickSpacing!==meta.tickSpacing||(r.factorySpacing!==null&&r.factorySpacing!==s.tickSpacing)){
   withheld.push({poolId:p.poolId,reason:'independent_runtime_or_spacing_mismatch'});continue;
  }
  entries.push({snapshot:s,observation:{callerAttested:true,metadataReceiptSHA256:DIRECT_SHA,stateReceiptSHA256:r.stateSourceSHA256,block:s.block,poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,metadataRuntimeHash:meta.runtimeKeccak256,stateRuntimeHash:r.runtime,precision:p.precision,tickSpacing:s.tickSpacing,factoryTickSpacing:r.factorySpacing}});
 }
 for(const r of extra.state.observed.filter(r=>r.snapshot===null||r.status!=='state_observed'))withheld.push({poolId:r.poolId,reason:r.reason??'additional_state_unavailable'});
 ensure(entries.length+withheld.length===12&&new Set([...entries.map(e=>e.observation.poolId),...withheld.map(r=>r.poolId)]).size===12,'combined_state_denominator');
 return {direct,entries,withheld,raw100,raw500,extra};
}
export async function comparePinnedTwelve(){
 const {direct,entries,withheld,raw100,raw500,extra}=await loadPinnedTwelveInputs();
 const parity=compareReviewedTwelve({archive:direct,entries});
 ensure(parity.coverage.directUniqueQuotedLegs+parity.coverage.directUniqueUnavailableLegs===direct.coverage.priorUniqueSeedsUsed+direct.coverage.newQuoteReads&&parity.coverage.retainedRows===304,'direct_uniqueness_coverage_mismatch');
 return {schemaVersion:1,source:'fixed_historical_twelve_pool_direct_quotes_and_independent_state',directArchiveSHA256:DIRECT_SHA,state100RawSHA256:sha(raw100),state500RawSHA256:sha(raw500),additionalStateJournalSHA256:extra.state.journalSHA256,additionalPreflightJournalSHA256:extra.preflight.journalSHA256,statePoolCoverage:entries.length,withheldPools:withheld,modelFrozenSources:frozen,directCoverage:direct.coverage,parity,
  currentVerified:false,providerCompletenessProven:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ensure(process.argv.length===2,'no_arguments');console.log(JSON.stringify(await comparePinnedTwelve(),null,2));}catch{console.error('Fixed independently verified twelve-pool parity unavailable');process.exitCode=1;}}

import {gunzipSync} from 'node:zlib';
export const PARITY_RAW_SHA='644400164c793132e0495c96c0a7b101d768f2cf82c9d614d15bdd9339c6a56c';
export const PARITY_GZIP_SHA='fe629839e678adf61220d2c752f288c4a3a0df39236fcfce4654b0c2baaf0c7c';
export async function verifyPinnedTwelveParity(){
 const z=readFileSync(new URL('../docs/evidence/base-2026-12-31-v3-12pool-local-v3-parity.json.gz',import.meta.url));
 ensure(z.length===24425&&sha(z)===PARITY_GZIP_SHA,'parity_gzip_digest_mismatch');
 const raw=gunzipSync(z,{maxOutputLength:617144});ensure(raw.length===617144&&sha(raw)===PARITY_RAW_SHA,'parity_raw_digest_mismatch');
 const computed=await comparePinnedTwelve();ensure(eq(computed,JSON.parse(raw)),'parity_replay_mismatch');return computed;
}
