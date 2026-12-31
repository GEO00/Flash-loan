// Experimental read-only historical screen. The bound is NOT an exact
// quote. Every planned route remains visible, with null return on a
// screened or unavailable route; positive/unknown bound never admits it.
import {REVIEWED_V3 as P,getReviewedPool,exactReviewedHead} from './v3-reviewed-profile-v3.mjs';
import {boundPreparedV3Routes} from './v3-spot-bound-prepared-v2.mjs';
import {prepareScopedReviewedState} from './v3-reviewed-prepared-safe.mjs';
const ensure=(ok,why)=>{if(!ok)throw Error(why);};
const key=r=>[r.principalUnits,...r.poolIds].join('|');
export function searchScreenedHistorical({entries,maximumQuoteCalls=P.maximumQuoteCalls}={}){
  ensure(Array.isArray(entries)&&entries.length<=P.pools.length&&Number.isInteger(maximumQuoteCalls)&&maximumQuoteCalls>=1&&maximumQuoteCalls<=P.maximumQuoteCalls,'invalid_screened_scope');
  const byId=new Map();for(const f of entries){
    const p=getReviewedPool(f?.snapshot?.poolAddress);
    ensure(p&&!byId.has(p.poolId)&&exactReviewedHead(f.snapshot.block),'invalid_screened_scope');
    byId.set(p.poolId,f);
  }
  // Bound implementation is fixed, not caller-supplied. An inconclusive
  // or unavailable bound never substitutes a numeric value.
  const bounded=boundPreparedV3Routes({entries});
  ensure(exactReviewedHead(bounded.head)&&bounded.currentVerified===false&&bounded.executable===false&&bounded.rows.length===P.rows.length,'invalid_bound_projection');
  const byPath=new Map(bounded.rows.map(r=>[key(r),r]));ensure(byPath.size===P.rows.length,'invalid_bound_denominator');
  const prepared=new Map(),cache=new Map(),rows=[];
  let uniqueQuoteCalls=0,cacheHits=0;
  function getPrepared(poolId){
    if(!prepared.has(poolId)){
      const f=byId.get(poolId);prepared.set(poolId,f?prepareScopedReviewedState(f):null);
    }
    return prepared.get(poolId);
  }
  for(const path of P.rows){
    const bound=byPath.get(key(path));ensure(bound&&bound.poolIds.every((id,i)=>id===path.poolIds[i])&&bound.tokenOrder.every((t,i)=>t===path.tokens[i]),'invalid_bound_path');
    const row={principalUnits:path.principalUnits,poolIds:[...path.poolIds],tokenOrder:[...path.tokens],boundStatus:bound.status,grossUpperUsdcUnits:bound.grossUpperUsdcUnits,
      status:'withheld',legs:[],returnedUnits:null,grossUsdcUnits:null,reasonCodes:[],candidateEligible:false,currentVerified:false,executable:false};
    if(bound.status==='historical_nonpositive_gross_ceiling'){
      ensure(typeof bound.grossUpperUsdcUnits==='string'&&BigInt(bound.grossUpperUsdcUnits)<=0n,'invalid_nonpositive_bound');
      row.status='historical_conditionally_screened_not_quoted';row.reasonCodes=['standard_math_nonpositive_gross_ceiling','not_an_observed_return'];rows.push(row);continue;
    }
    ensure(['inconclusive_positive_ceiling','withheld'].includes(bound.status),'invalid_bound_status');
    let amount=path.principalUnits;
    for(let i=0;i<path.poolIds.length;i++){
      const id=path.poolIds[i],tokenIn=path.tokens[i],tokenOut=path.tokens[i+1],p=getPrepared(id);
      if(!p||p.status!=='prepared_historical_only'){
        row.reasonCodes=['missing_or_unreviewed_pool_state',p?p.quote({}).reasonCodes[0]:'missing_snapshot'];break;
      }
      const qkey=[id,tokenIn,amount].join('|');let q;
      if(cache.has(qkey)){q=cache.get(qkey);cacheHits++;}
      else{
        if(uniqueQuoteCalls>=maximumQuoteCalls){
          row.status=row.legs.length?'withheld_quote_budget':'unsearched_quote_budget';row.reasonCodes=['local_quote_budget_exhausted'];break;
        }
        uniqueQuoteCalls++;q=p.quote({tokenIn,amountInUnits:amount,poolId:id,block:p.block});cache.set(qkey,q);
      }
      row.legs.push({poolId:id,tokenIn,tokenOut,amountInUnits:amount,...q,reasonCodes:[...q.reasonCodes]});
      if(q.status!=='quoted'||q.consumedInputUnits!==amount||q.executable!==false){
        row.reasonCodes=['local_amount_unavailable',...q.reasonCodes];break;
      }
      amount=q.amountOutUnits;
    }
    if(row.legs.length===path.poolIds.length&&row.legs.every(l=>l.status==='quoted')){
      row.status='local_amount_estimate_only';row.returnedUnits=amount;row.grossUsdcUnits=String(BigInt(amount)-BigInt(path.principalUnits));row.reasonCodes=['actual_quoter_unverified_at_snapshot','loan_availability_unknown','execution_cost_unknown','historical_scope_only'];
      if(bound.grossUpperUsdcUnits!==null)ensure(BigInt(row.grossUsdcUnits)<=BigInt(bound.grossUpperUsdcUnits),'conditional_bound_violation');
    }
    rows.push(row);
  }
  const count=s=>rows.filter(r=>r.status===s).length;
  const coverage={plannedRows:P.rows.length,retainedRows:rows.length,conditionallyScreenedRows:count('historical_conditionally_screened_not_quoted'),boundPositiveInconclusiveRows:bounded.coverage.positiveInconclusiveCeilings,boundWithheldRows:bounded.coverage.withheld,
    nonscreenedRows:rows.length-count('historical_conditionally_screened_not_quoted'),localQuotedRows:count('local_amount_estimate_only'),localWithheldRows:count('withheld'),withheldBudgetRows:count('withheld_quote_budget'),unsearchedBudgetRows:count('unsearched_quote_budget'),preparedPoolCount:prepared.size,uniqueQuoteCalls,maximumQuoteCalls,cacheHits};
  ensure(coverage.conditionallyScreenedRows+coverage.localQuotedRows+coverage.localWithheldRows+coverage.withheldBudgetRows+coverage.unsearchedBudgetRows===coverage.retainedRows,'invalid_screened_denominator');
  return {schemaVersion:1,source:'fixed_historical_conditional_marginal_screen_then_local_exact_research_only',head:P.targetHead,rows,coverage,providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false,notice:'Conditional nonpositive gross bound under reviewed starting-state math only; screened returns are null, positive or unknown bound is inconclusive, no full liquidity, actual loan, measured fee, live price or execution proof.'};
}
