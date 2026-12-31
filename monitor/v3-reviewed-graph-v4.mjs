// Experimental fixed 12-pool, three-token graph with per-search preparation.
// All V3 planned rows, order/coverage, budgets and output semantics retained.
// No cross-search state, live eligibility, or runtime dependency.
import {REVIEWED_V3 as P,getReviewedPool,exactReviewedHead,assessReviewedV3Input} from './v3-reviewed-profile-v3.mjs';
import {prepareReviewedV4} from './v3-reviewed-quote-v4.mjs';
const fail=()=>{throw Error('invalid_reviewed_graph_scope');};
export function searchPreparedReviewedV4({entries,maximumQuoteCalls=P.maximumQuoteCalls}={}){
 if(!Array.isArray(entries)||entries.length>12||!Number.isInteger(maximumQuoteCalls)||maximumQuoteCalls<1||maximumQuoteCalls>P.maximumQuoteCalls)fail();
 const byPool=new Map(),cache=new Map(),rows=[];let uniqueQuoteCalls=0,cacheHits=0;
 for(const f of entries){
  const p=getReviewedPool(f?.snapshot?.poolAddress);if(!p||byPool.has(p.poolId)||!exactReviewedHead(f.snapshot.block))fail();
  const reason=assessReviewedV3Input(f.snapshot,f.observation);
  byPool.set(p.poolId,{reason,prepared:reason===null?prepareReviewedV4(f):null});
 }
 for(const r of P.rows){
  const row={principalUnits:r.principalUnits,poolIds:[...r.poolIds],tokenOrder:[...r.tokens],venues:[...r.venues],fees:[...r.fees],legs:[],status:'withheld',reasonCodes:[],returnedUnits:null,grossUsdcUnits:null,estimatedNetUsdcUnits:null,candidateEligible:false,currentVerified:false,executable:false};
  let input=r.principalUnits;
  // Missing input coverage is recorded even if quote budget also exhausted.
  const unavailable=r.poolIds.filter(id=>!byPool.has(id)||byPool.get(id).reason!==null);
  if(unavailable.length){
   row.missingPools=unavailable.map(id=>({poolId:id,reason:byPool.get(id)?.reason??'missing_snapshot'}));
   row.reasonCodes=['missing_or_unreviewed_pool_state'];rows.push(row);continue;
  }
  for(let i=0;i<r.poolIds.length;i++){
   const poolId=r.poolIds[i],tokenIn=r.tokens[i],tokenOut=r.tokens[i+1],key=[poolId,tokenIn,input].join('|'),f=byPool.get(poolId);
   let q;
   if(cache.has(key)){q=cache.get(key);cacheHits++;}
   else{
    if(uniqueQuoteCalls>=maximumQuoteCalls){row.status=row.legs.length?'withheld_quote_budget':'unsearched_quote_budget';row.reasonCodes=['local_quote_budget_exhausted'];break;}
    uniqueQuoteCalls++;q=f.prepared.quote({tokenIn,amountInUnits:input});cache.set(key,q);
   }
   row.legs.push({poolId,venue:r.venues[i],feePips:r.fees[i],tokenIn,tokenOut,amountInUnits:input,...q});
   if(q.status!=='quoted'||q.consumedInputUnits!==input||q.executable!==false){row.reasonCodes=['local_amount_unavailable',...q.reasonCodes];break;}
   input=q.amountOutUnits;
  }
  if(row.legs.length===r.poolIds.length&&row.legs.every(l=>l.status==='quoted')){
   row.status='local_amount_estimate_only';row.returnedUnits=input;row.grossUsdcUnits=String(BigInt(input)-BigInt(r.principalUnits));
   row.reasonCodes=['actual_quoter_unverified_at_snapshot','loan_availability_unknown','execution_cost_unknown','historical_scope_only'];
  }
  rows.push(row);
 }
 const count=status=>rows.filter(r=>r.status===status).length;
 return {schemaVersion:3,mode:'reviewed_twelve_pool_local_research_only',block:P.targetHead,scopeId:P.scopeId,scopeSourceSHA256:P.scopeSourceSHA256,rows,coverage:{
  plannedRows:P.rows.length,retainedRows:rows.length,distinctPoolPaths:P.paths.length,twoHopPaths:P.coverage.twoHopPaths,threeHopPaths:P.coverage.threeHopPaths,declaredAmounts:P.amountsUsdcUnits.length,quotedRows:count('local_amount_estimate_only'),withheldRows:count('withheld'),withheldBudgetRows:count('withheld_quote_budget'),unsearchedRows:count('unsearched_quote_budget'),uniqueQuoteCalls,cacheHits,maximumQuoteCalls,maximumPlannedLegOccurrences:P.expectedQuoteLegOccurrences,snapshotEntries:entries.length,reviewedMetadataEntries:[...byPool.values()].filter(f=>f.reason===null).length},candidateEligible:false,currentVerified:false,executable:false,
  notice:'Research amounts over exact fixed historical profile, caller-attested metadata and snapshot inputs only; no independent origin, freshness, loan, net-cost, transaction, or candidate inference.'};
}
