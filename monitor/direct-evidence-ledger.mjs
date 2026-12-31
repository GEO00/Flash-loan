// Retrospective structural reconciliation. All actual observations originate
// in six existing pinned independently replayed archives, never a caller fixture
// or fetch. This module is isolated from all active pricing/execution paths.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence as four,RESULT_SHA as FOUR_SHA} from './v3-four-pool-quote.mjs';
import {readVerifiedEvidence as twelve,RESULT_SHA as TWELVE_SHA} from './v3-12pool-direct.mjs';
import {readVerifiedEvidence as temporal,RESULT_SHA as TEMPORAL_SHA} from './v3-temporal-direct-followup-replay.mjs';
import {readVerifiedEvidence as eurc} from './eurc-stable-cross-venue.mjs';
import {readVerifiedEvidence as five} from './cross-family-quote.mjs';
import {readVerifiedEvidence as fiveTemporal} from './cross-family-temporal-quote.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(ok,r)=>{if(!ok)throw Error(r);};
const dir=new URL('../docs/evidence/',import.meta.url);
const planBytes=readFileSync(new URL('base-2026-12-31-direct-evidence-ledger-plan.json',dir));
const PLAN_SHA='3e166ab1a2ab5b210ee853f9181189aa496362cbff794121de42ca13a25165b8';ensure(sha(planBytes)===PLAN_SHA,'plan_changed');
const P=JSON.parse(planBytes),USDC=P.principalToken,source=id=>P.sources.find(s=>s.id===id);
const addr=x=>{ensure(typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0+$/i.test(x),'invalid_address');return x.toLowerCase();};
const hash=x=>{ensure(typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0+$/i.test(x),'invalid_hash');return x.toLowerCase();};
const int=x=>{ensure(typeof x==='string'&&/^(?:0|-?[1-9][0-9]{0,76})$/.test(x),'invalid_integer');return BigInt(x);};
const bareHead=h=>{ensure(int(h.number)>0n&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0,'invalid_head');return {number:h.number,hash:hash(h.hash),parentHash:hash(h.parentHash),timestampSeconds:h.timestampSeconds};};
function adapt(row,head,sourceId,{reuse=false,index}={}){
 const status=row.directStatus??row.status,quoted=status==='quoted_historical_only',conditional=status==='conditional_exclusion_no_actual_quote';
 ensure(quoted||conditional||['quote_unavailable','first_leg_unavailable','second_leg_unavailable'].includes(status),'unexpected_source_status');
 ensure(row.executable===false&&row.currentVerified!==true&&row.candidateEligible!==true,'unsafe_source_row');
 const principal=int(row.principalUnits);ensure(principal>0n,'invalid_principal');
 const pools=row.poolIds.map(addr),tokens=(row.tokenOrder??row.tokens??[row.legs[0].tokenIn,...row.legs.map(l=>l.tokenOut)]).map(addr);
 ensure(pools.length>=2&&pools.length<=3&&new Set(pools).size===pools.length&&tokens.length===pools.length+1&&tokens[0]===USDC&&tokens.at(-1)===USDC&&tokens.every((t,i)=>i===0||tokens[i-1]!==t),'invalid_route_topology');
 let amounts=null,gross=null;
 if(quoted){
  ensure(row.legs.length===pools.length,'incomplete_quote');
  amounts=[];let n=principal;
  for(const [i,l] of row.legs.entries()){
   ensure(addr(l.poolId)===pools[i]&&addr(l.tokenIn)===tokens[i]&&addr(l.tokenOut)===tokens[i+1]&&int(l.amountInUnits)===n,'invalid_quote_chain');
   n=int(l.amountOutUnits);ensure(n>0n,'nonpositive_output');amounts.push(String(n));
  }
  gross=int(row.grossUsdcUnits);ensure(n===int(row.returnedUnits)&&n-principal===gross,'quote_economics_mismatch');
 }else{
  ensure(row.returnedUnits==null&&row.grossUsdcUnits==null,'unpriced_row_has_numeric_return');
  if(conditional)ensure(int(row.grossUpperUsdcUnits)<=0n,'nonpositive_bound_mismatch');
 }
 return {chainId:P.chainId,head:bareHead(head),principalUnits:row.principalUnits,poolIds:pools,tokens,
  occurrence:{sourceId,sourceDigest:source(sourceId).sha256,sourceRowIndex:index,sourceStatus:status,evidenceKind:quoted?'direct_numeric':conditional?'conditional_exclusion':'direct_unavailable',reusedArchiveRow:reuse,returnedUnits:quoted?row.returnedUnits:null,grossUsdcUnits:quoted?String(gross):null,legOutputUnits:amounts,conditionalUpperGrossUnits:conditional?row.grossUpperUsdcUnits:null},
  currentVerified:false,executable:false};
}
const key=r=>[r.chainId,r.head.hash,r.principalUnits,r.poolIds.join(','),r.tokens.join(',')].join('|');
// Pure grouping function: callers can exercise hypothetical records; no result
// is source-authenticated unless the no-arguments pinned replay below supplies it.
export function reconcileStructuralRows(rows){
 const groups=new Map(),headers=new Map();
 for(const r of rows){
  ensure(['direct_numeric','direct_unavailable','conditional_exclusion'].includes(r.occurrence?.evidenceKind),'unknown_evidence_kind');
  const priorHead=headers.get(r.head.hash);ensure(!priorHead||eq(priorHead,r.head),'conflicting_head_identity');headers.set(r.head.hash,r.head);
  const k=key(r),g=groups.get(k)??{chainId:r.chainId,head:r.head,principalUnits:r.principalUnits,poolIds:r.poolIds,tokens:r.tokens,occurrences:[],currentVerified:false,executable:false};
  ensure(!g.occurrences.some(o=>o.sourceId===r.occurrence.sourceId&&o.sourceRowIndex===r.occurrence.sourceRowIndex),'duplicate_source_row');
  g.occurrences.push(r.occurrence);groups.set(k,g);
 }
 return [...groups.values()].map(g=>{
  const q=g.occurrences.filter(o=>o.evidenceKind==='direct_numeric'),u=g.occurrences.filter(o=>o.evidenceKind==='direct_unavailable'),c=g.occurrences.filter(o=>o.evidenceKind==='conditional_exclusion');
  const numericConflict=q.length>1&&q.some(o=>!eq(o.legOutputUnits,q[0].legOutputUnits)||o.returnedUnits!==q[0].returnedUnits||o.grossUsdcUnits!==q[0].grossUsdcUnits);
  const availabilityConflict=q.length>0&&u.length>0;
  const conditionalViolation=q.some(o=>c.some(b=>int(o.grossUsdcUnits)>int(b.conditionalUpperGrossUnits)));
  const conflict=numericConflict||availabilityConflict||conditionalViolation;
  const status=conflict?'conflicting_observations':q.length?'direct_numeric_observed':u.length&&c.length?'direct_unavailable_and_conditional_exclusion':u.length?'direct_unavailable_only':'conditional_exclusion_only';
  return {...g,status,directNumericOccurrences:q.length,directUnavailableOccurrences:u.length,conditionalOccurrences:c.length,numericConflict,availabilityConflict,conditionalViolation,
   structuralNumericAgreement:q.length>1&&!numericConflict,returnedUnits:!conflict&&q.length?q[0].returnedUnits:null,grossUsdcUnits:!conflict&&q.length?q[0].grossUsdcUnits:null,
   sourceContextEquivalenceProven:false,currentVerified:false,executable:false};
 });
}
export async function readPinnedDirectEvidenceLedger(){
 ensure(source('four_pool').sha256===FOUR_SHA&&source('twelve_pool').sha256===TWELVE_SHA&&source('temporal_direct').sha256===TEMPORAL_SHA,'source_binding_mismatch');
 const rows=[],seen=new Map();
 const add=(id,a,block,sourceRows,reuse=false,offset=0)=>{
  ensure((a.status==='observed'||id==='eurc_cross_venue'&&a.status==='observed_partial_coverage')&&a.executable===false&&a.currentVerified===false&&block.canonicalRecheckMatched===true,'unverified_source_head');
  for(const [i,r] of sourceRows.entries())rows.push(adapt(r,block.head,id,{reuse,index:offset+i}));
  seen.set(id,(seen.get(id)??0)+sourceRows.length);
 };
 const f=await four();add('four_pool',f,f,f.rows);const t=await twelve();add('twelve_pool',t,t,t.rows);
 const n=await temporal();for(const [i,b] of n.blocks.entries())add('temporal_direct',n,b,b.rows,i===1,i*304);
 const e=await eurc(new URL('base-2026-12-31-eurc-stable-cross-venue-result.json.gz',dir),source('eurc_cross_venue').sha256);add('eurc_cross_venue',e,e,e.rows);
 const c=await five(new URL('base-2026-12-31-cross-family-quote-result.json.gz',dir),source('five_family').sha256);add('five_family',c,c,c.rows);
 const ct=await fiveTemporal(new URL('base-2026-12-31-cross-family-temporal-quote-result.json.gz',dir),source('five_family_temporal').sha256);for(const [i,b] of ct.cohorts.entries())add('five_family_temporal',ct,b,b.rows,false,i*40);
 ensure(P.sources.every(s=>seen.get(s.id)===s.rows),'source_denominator_mismatch');
 const groups=reconcileStructuralRows(rows),count=s=>groups.filter(g=>g.status===s).length;
 const summary={sourceInputOccurrences:rows.length,uniqueStructuralRouteHeadSizeKeys:groups.length,repeatedStructuralOccurrences:rows.length-groups.length,
   distinctBlockHashes:new Set(groups.map(g=>g.head.hash)).size,directNumericObservedKeys:count('direct_numeric_observed'),directUnavailableOnlyKeys:count('direct_unavailable_only'),conditionalExclusionOnlyKeys:count('conditional_exclusion_only'),conflictingKeys:count('conflicting_observations'),
   keysWithDirectPlusConditional:groups.filter(g=>g.directNumericOccurrences&&g.conditionalOccurrences).length,numericAgreementKeysIncludingReusedArchiveRows:groups.filter(g=>g.structuralNumericAgreement).length,
   numericAgreementKeysWithMultipleNonCarriedOccurrences:groups.filter(g=>g.structuralNumericAgreement&&g.occurrences.filter(o=>o.evidenceKind==='direct_numeric'&&!o.reusedArchiveRow).length>1).length,
   explicitReusedArchiveOccurrences:rows.filter(r=>r.occurrence.reusedArchiveRow).length,
   grossPositiveUnconflictedKeys:groups.filter(g=>g.grossUsdcUnits!==null&&int(g.grossUsdcUnits)>0n).length,
   grossNonpositiveUnconflictedKeys:groups.filter(g=>g.grossUsdcUnits!==null&&int(g.grossUsdcUnits)<=0n).length};
 ensure(summary.directNumericObservedKeys+summary.directUnavailableOnlyKeys+summary.conditionalExclusionOnlyKeys+summary.conflictingKeys===groups.length,'coverage_partition_mismatch');
 return {schemaVersion:1,planSHA256:PLAN_SHA,sources:P.sources,summary,groups,
  actualExecutionVerified:false,currentVerified:false,executable:false,notice:'Retrospective structural route-head-size deduplication of six historical archives; repeated keys may use different quote transport/context, numeric agreement is not equivalence of sources, quotes or execution. Reused middle archive rows are not new observations. Conditional exclusions remain without actual returns. This is not a market-wide coverage estimate or hit rate.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{ensure(process.argv.length===2,'unexpected_arguments');console.log(JSON.stringify(await readPinnedDirectEvidenceLedger(),null,2));}catch(e){console.error('Fixed evidence ledger unavailable:',e.message);process.exitCode=1;}
}
