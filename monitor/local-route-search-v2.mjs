// Fixed historical four-pool graph candidate, not a production route engine.
import {D,snapshotInScope} from './v3-four-pool-scope-v2.mjs';
import {quoteLocalV3V2} from './v3-local-quote-v2.mjs';
const fail=()=>{throw Error('invalid_fixed_four_pool_scope')};
export function searchLocalRoutesV2({snapshots}={}){
 if(!Array.isArray(snapshots)||snapshots.length>4)fail();
 const pools=new Map();
 for(const s of snapshots){if(!snapshotInScope(s))fail();const id=s.poolAddress.toLowerCase();if(pools.has(id))fail();pools.set(id,s);}
 const cache=new Map(),rows=[];let uniqueQuoteCalls=0,cacheHits=0;
 for(const decl of D.rows){
  const {principalUnits,poolIds}=decl;let input=principalUnits;
  const path=D.paths.find(p=>p.poolIds.every((id,i)=>id===poolIds[i]));
  const row={principalUnits,poolIds:[...poolIds],tokenOrder:[...path.tokens],venues:[...path.venues],fees:[...path.fees],
   status:'unavailable',legs:[],returnedUnits:null,grossUsdcUnits:null,estimatedNetUsdcUnits:null,reasonCodes:[],candidateEligible:false,executable:false};
  for(let i=0;i<2;i++){
   const poolId=poolIds[i],snapshot=pools.get(poolId),tokenIn=path.tokens[i],tokenOut=path.tokens[i+1];
   if(!snapshot){row.reasonCodes=['missing_snapshot'];break;}
   const key=[poolId,tokenIn,input].join('|');let quote;
   if(cache.has(key)){quote=cache.get(key);cacheHits++;}
   else{if(uniqueQuoteCalls>=32){row.reasonCodes=['local_quote_budget_exhausted'];break;}uniqueQuoteCalls++;quote=quoteLocalV3V2({snapshot,tokenIn,amountInUnits:input});cache.set(key,quote);}
   const leg={poolId,venue:path.venues[i],feePips:path.fees[i],tokenIn,tokenOut,amountInUnits:input,...quote};row.legs.push(leg);
   if(quote.status!=='quoted'||quote.executable!==false||quote.consumedInputUnits!==input){row.reasonCodes=['local_amount_unavailable',...quote.reasonCodes];break;}
   input=quote.amountOutUnits;
  }
  if(row.legs.length===2&&row.legs.every(l=>l.status==='quoted')){
   row.status='local_amount_estimate_only';row.returnedUnits=input;row.grossUsdcUnits=String(BigInt(input)-BigInt(principalUnits));
   row.reasonCodes=['actual_quoter_unverified_at_snapshot','loan_availability_unknown','execution_cost_unknown','historical_scope_only'];
  }
  rows.push(row);
 }
 return {schemaVersion:2,mode:'fixed_four_pool_local_research_only',block:D.head,rows,coverage:{
  distinctPoolPaths:D.paths.length,declaredAmounts:D.amountsUsdcUnits.length,possiblePathSizeRows:D.rows.length,attemptedRows:rows.length,
  quotedRows:rows.filter(r=>r.status==='local_amount_estimate_only').length,unavailableRows:rows.filter(r=>r.status==='unavailable').length,
  unsearchedRows:0,uniqueQuoteCalls,cacheHits,maximumQuoteCalls:32,snapshotCount:pools.size},currentVerified:false,candidateEligible:false,executable:false,
  notice:'Fixed historical scope amount estimates only. Missing coverage stays unavailable. No lender, net cost, execution, current state or trade evidence.'};
}
