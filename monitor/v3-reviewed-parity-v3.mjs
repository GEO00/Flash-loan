// Experimental reviewed twelve-pool parity comparator. Pure comparison only.
// Outer exact archive reader must independently verify all inputs. This
// module has no provider, signer, execution, price/freshness authority.
import {REVIEWED_V3 as P,exactReviewedHead,getReviewedPool} from './v3-reviewed-profile-v3.mjs';
import {quoteReviewedV3} from './v3-reviewed-quote-v3.mjs';
import {searchReviewedV3} from './v3-reviewed-graph-v3.mjs';
const ensure=(ok,r)=>{if(!ok)throw Error(r)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const key=(pool,token,amount)=>[lower(pool),lower(token),amount].join('|');
const rowKey=r=>[r.principalUnits,...r.poolIds.map(lower)].join('|');
const canonUInt=x=>typeof x==='string'&&/^[1-9]\d{0,77}$/.test(x);
const directFields=l=>({poolId:lower(l.poolId),venue:l.venue,feePips:l.feePips,tokenIn:lower(l.tokenIn),tokenOut:lower(l.tokenOut),amountInUnits:l.amountInUnits,amountOutUnits:l.amountOutUnits,sqrtPriceX96After:l.sqrtPriceX96After,initializedTicksCrossed:l.initializedTicksCrossed});
const matches=(q,l)=>q?.status==='quoted'&&q.amountOutUnits===l.amountOutUnits&&q.consumedInputUnits===l.amountInUnits&&q.finalSqrtPriceX96===l.sqrtPriceX96After&&q.initializedTicksCrossed===l.initializedTicksCrossed&&q.executable===false;
function validateLeg(l){
 const p=getReviewedPool(l.poolId);
 ensure(p&&l.status==='quoted'&&l.venue===p.venue&&l.feePips===p.feePips&&[p.token0,p.token1].includes(lower(l.tokenIn))&&[p.token0,p.token1].includes(lower(l.tokenOut))&&lower(l.tokenIn)!==lower(l.tokenOut)
  &&canonUInt(l.amountInUnits)&&canonUInt(l.amountOutUnits)&&canonUInt(l.sqrtPriceX96After)&&Number.isSafeInteger(l.initializedTicksCrossed)&&l.initializedTicksCrossed>=0,'direct_leg_scope_mismatch');
 return directFields(l);
}
function statusCounts(rows){return Object.fromEntries(['exact','mismatch','local_withheld','direct_unavailable'].map(status=>[status,rows.filter(r=>r.status===status).length]));}
export function compareReviewedTwelve({archive,entries}={}){
 ensure(archive&&archive.status==='observed'&&archive.currentVerified===false&&archive.executable===false&&exactReviewedHead(archive.head)&&Array.isArray(archive.rows)&&archive.rows.length===304,'direct_scope_not_observed');
 const plan=new Map(P.rows.map(r=>[rowKey(r),r]));ensure(plan.size===304,'planned_scope_invalid');
 const direct=new Map(),directUnavailable=new Map(),orderedRows=[];
 for(const row of archive.rows){
  const k=rowKey(row),p=plan.get(k);ensure(p&&row.executable===false&&!orderedRows.some(x=>x.key===k)&&Array.isArray(row.legs)&&row.legs.length<=p.poolIds.length,'direct_row_scope_mismatch');
  let input=p.principalUnits;const legs=[];
  for(let i=0;i<row.legs.length;i++){
   const leg=row.legs[i];
   // Preserve failed/missing leg without turning it into a zero observation.
   if(!canonUInt(leg?.amountOutUnits)){
    ensure(i===row.legs.length-1&&leg.status==='unavailable'&&typeof leg.reason==='string'&&/^[a-z_]+$/.test(leg.reason)&&lower(leg.poolId)===p.poolIds[i]&&lower(leg.tokenIn)===p.tokens[i]&&lower(leg.tokenOut)===p.tokens[i+1]&&leg.amountInUnits===input,'invalid_failed_leg_position');
    const failed={poolId:lower(leg.poolId),tokenIn:lower(leg.tokenIn),tokenOut:lower(leg.tokenOut),amountInUnits:input,reason:leg.reason};
    const k=key(failed.poolId,failed.tokenIn,input),prior=directUnavailable.get(k);
    ensure(!direct.has(k)&&(!prior||eq(prior,failed)),'direct_unavailable_conflict');directUnavailable.set(k,failed);break;
   }
   const l=validateLeg(leg);
   ensure(l.poolId===p.poolIds[i]&&l.tokenIn===p.tokens[i]&&l.tokenOut===p.tokens[i+1]&&l.amountInUnits===input,'direct_chain_mismatch');
   const id=key(l.poolId,l.tokenIn,l.amountInUnits),prior=direct.get(id);
   ensure(!directUnavailable.has(id)&&(!prior||eq(prior,l)),'direct_duplicate_key_conflict');direct.set(id,l);legs.push(l);input=l.amountOutUnits;
  }
  const complete=row.status==='quoted_historical_only';
  ensure(complete?legs.length===p.poolIds.length&&row.returnedUnits===input&&row.grossUsdcUnits===String(BigInt(input)-BigInt(p.principalUnits)):row.returnedUnits==null,'direct_row_amount_mismatch');
  orderedRows.push({key:k,plan:p,complete,legs,returnedUnits:complete?input:null});
 }
 const actualGraph=searchReviewedV3({entries});ensure(actualGraph.rows.length===304&&actualGraph.executable===false,'local_graph_scope_mismatch');
 const localById=new Map(actualGraph.rows.map(r=>[rowKey(r),r]));
 const snapshotMap=new Map(entries.map(e=>[lower(e.snapshot.poolAddress),e]));
 const independentLegs=[];
 for(const l of direct.values()){
  const e=snapshotMap.get(l.poolId);
  const q=e?quoteReviewedV3({snapshot:e.snapshot,observation:e.observation,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits}):null;
  independentLegs.push({direct:l,local:q,status:!q||q.status!=='quoted'?'local_withheld':matches(q,l)?'exact':'mismatch',executable:false});
 }
 const unavailableLegs=[];
 for(const l of directUnavailable.values()){
  const e=snapshotMap.get(l.poolId);const q=e?quoteReviewedV3({snapshot:e.snapshot,observation:e.observation,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits}):null;
  unavailableLegs.push({direct:l,local:q,status:q?.status==='quoted'?'local_quote_without_direct_reference':'both_withheld',executable:false});
 }
 const rows=[];
 for(const d of orderedRows){
  const q=localById.get(d.key);ensure(q&&q.executable===false,'local_row_missing');
  const status=!d.complete?'direct_unavailable':q.status!=='local_amount_estimate_only'?'local_withheld':q.returnedUnits===d.returnedUnits&&q.legs.length===d.legs.length&&q.legs.every((l,i)=>matches(l,d.legs[i])&&l.amountInUnits===d.legs[i].amountInUnits&&l.poolId===d.legs[i].poolId)?'exact':'mismatch';
  rows.push({principalUnits:d.plan.principalUnits,poolIds:d.plan.poolIds,tokenOrder:d.plan.tokens,status,directReturnedUnits:d.returnedUnits,localReturnedUnits:q.returnedUnits,directGrossUsdcUnits:d.complete?String(BigInt(d.returnedUnits)-BigInt(d.plan.principalUnits)):null,localGrossUsdcUnits:q.grossUsdcUnits,localStatus:q.status,localReasonCodes:q.reasonCodes,executable:false});
 }
 return {schemaVersion:1,source:'fixed_reviewed_twelve_pool_same_head_numeric_comparison_only',head:P.targetHead,coverage:{plannedRows:304,retainedRows:rows.length,rows:statusCounts(rows),directUniqueQuotedLegs:independentLegs.length,directUniqueUnavailableLegs:unavailableLegs.length,uniqueLegs:statusCounts(independentLegs),unavailableLegs:{bothWithheld:unavailableLegs.filter(r=>r.status==='both_withheld').length,localQuoteWithoutDirectReference:unavailableLegs.filter(r=>r.status==='local_quote_without_direct_reference').length},localGraph:actualGraph.coverage},
  rows,independentLegs,unavailableLegs,providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false,
  notice:'Only exact historical route/leg amount comparisons. Caller must independently verify archive origins and state scope. Missing unsupported rows or legs remain withheld; no live admission, loan or cost outcome, execution or profit claim.'};
}
