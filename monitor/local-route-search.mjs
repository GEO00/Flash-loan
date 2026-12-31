// Bounded internal graph search over caller-verified, same-block V3 snapshots.
// No RPC, live freshness claim, observed quoter, execution or lender inference.
// The source adapter must independently authenticate the snapshot provenance.
import {quoteLocalV3} from './v3-local-quote.mjs';
import {CANDIDATE_GATE_CONSTANTS as C} from './candidate-gate.mjs';
import {TRIANGLE_INTERMEDIATES} from './triangle-assets.mjs';
const ALLOWED=new Set([C.usdc,...Object.values(TRIANGLE_INTERMEDIATES).map(a=>a.address.toLowerCase())]);
const MAX_PRINCIPAL=100000n*1000000n;
const MODEL_ABSTENTION=new Set(['unknown_bitmap_word','incomplete_or_conflicting_bitmap','step_cap_exceeded','price_limit_reached','partial_input_at_price_limit','zero_active_liquidity','sqrt_price_overflow_fallback_unsupported','liquidity_transition_out_of_range','liquidity_signed_overflow','tick_count_word_cap','invalid_snapshot_or_arithmetic']);
const fail=()=>{throw Error('Invalid local route research scope');};
function ensure(v){if(!v)fail();}
function address(a){ensure(typeof a==='string'&&/^0x[0-9a-f]{40}$/i.test(a)&&!/^0x0+$/i.test(a));return a.toLowerCase();}
function hash(h){ensure(typeof h==='string'&&/^0x[0-9a-f]{64}$/i.test(h)&&!/^0x0+$/i.test(h));return h.toLowerCase();}
function blockRef(b){
 ensure(b&&typeof b.number==='string'&&/^[1-9]\d{0,15}$/.test(b.number)&&BigInt(b.number)<=BigInt(Number.MAX_SAFE_INTEGER)&&Number.isSafeInteger(b.timestampSeconds)&&b.timestampSeconds>0);
 const id={number:b.number,hash:hash(b.hash),parentHash:hash(b.parentHash),timestampSeconds:b.timestampSeconds};
 ensure(id.hash!==id.parentHash);return id;
}
const same=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
function amount(x){ensure(typeof x==='string'&&/^[1-9]\d{0,11}$/.test(x)&&BigInt(x)<=MAX_PRINCIPAL);return x;}
/** The injection is a local test seam, never exposed as a network API. */
export function makeLocalRouteSearch({quote=quoteLocalV3}={}){
 ensure(typeof quote==='function');
 return function search({snapshots,amountsUsdcUnits,maxHops=3,maximumPaths=64,maximumQuoteCalls=128}={}){
  ensure(Array.isArray(snapshots)&&snapshots.length>=1&&snapshots.length<=16&&Array.isArray(amountsUsdcUnits)&&amountsUsdcUnits.length>=1&&amountsUsdcUnits.length<=4&&[2,3].includes(maxHops)&&Number.isInteger(maximumPaths)&&maximumPaths>=1&&maximumPaths<=64&&Number.isInteger(maximumQuoteCalls)&&maximumQuoteCalls>=1&&maximumQuoteCalls<=256);
  const amounts=amountsUsdcUnits.map(amount);ensure(new Set(amounts).size===amounts.length);
  const block=blockRef(snapshots[0].block),poolSeen=new Set(),graph=new Map();
  function add(token,row){if(!graph.has(token))graph.set(token,[]);graph.get(token).push(row);}
  for(const snapshot of snapshots){
   const poolId=address(snapshot.poolAddress),a=address(snapshot.token0),b=address(snapshot.token1);
   ensure(same(block,blockRef(snapshot.block))&&!poolSeen.has(poolId)&&a<b&&poolId!==a&&poolId!==b&&ALLOWED.has(a)&&ALLOWED.has(b)&&['pancakeswap-v3','uniswap-v3'].includes(snapshot.venue)&&snapshot.feePips==='100');
   poolSeen.add(poolId);
   add(a,{poolId,venue:snapshot.venue,tokenIn:a,tokenOut:b,snapshot});
   add(b,{poolId,venue:snapshot.venue,tokenIn:b,tokenOut:a,snapshot});
  }
  for(const edges of graph.values())edges.sort((a,b)=>(a.venue+'|'+a.poolId).localeCompare(b.venue+'|'+b.poolId));
  const paths=[];
  function walk(token,visitedTokens,poolIds,legs){
   for(const e of graph.get(token)??[]){
    if(poolIds.has(e.poolId))continue;
    const next=[...legs,e];
    if(e.tokenOut===C.usdc){if(next.length>=2&&next.length<=maxHops)paths.push(next);continue;}
    if(next.length>=maxHops||visitedTokens.has(e.tokenOut))continue;
    walk(e.tokenOut,new Set([...visitedTokens,e.tokenOut]),new Set([...poolIds,e.poolId]),next);
   }
  }
  walk(C.usdc,new Set([C.usdc]),new Set(),[]);
  const rows=[],cache=new Map();let uniqueQuoteCalls=0,cacheHits=0;
  const potential=paths.length*amounts.length;
  outer:for(const principalUnits of amounts)for(const path of paths){
   if(rows.length>=maximumPaths||uniqueQuoteCalls>=maximumQuoteCalls)break outer;
   const row={tokenOrder:[C.usdc,...path.map(e=>e.tokenOut)],poolIds:path.map(e=>e.poolId),venues:path.map(e=>e.venue),principalUnits,
    status:'unavailable',legs:[],returnedUnits:null,grossUsdcUnits:null,estimatedNetUsdcUnits:null,reasonCodes:[],executable:false};
   let input=principalUnits;
   for(const e of path){
    const key=e.poolId+'|'+e.tokenIn+'|'+input;
    let q;
    if(cache.has(key)){q=cache.get(key);cacheHits++;}
    else{
     if(uniqueQuoteCalls>=maximumQuoteCalls){row.reasonCodes=['local_quote_budget_exhausted'];break;}
     uniqueQuoteCalls++;
     try{q=quote({snapshot:e.snapshot,tokenIn:e.tokenIn,amountInUnits:input});}catch{q=null;}
     cache.set(key,q);
    }
    if(q?.status!=='quoted'||q.executable!==false||q.consumedInputUnits!==input||typeof q.amountOutUnits!=='string'||! /^[1-9]\d{0,77}$/.test(q.amountOutUnits)||BigInt(q.amountOutUnits)>=(1n<<255n)){
     row.reasonCodes=['local_amount_unavailable',...(Array.isArray(q?.reasonCodes)?q.reasonCodes.filter(c=>MODEL_ABSTENTION.has(c)):[])];break;
    }
    // Copy only fixed, bounded model fields, never arbitrary raw errors or data.
    if(typeof q.finalSqrtPriceX96!=='string'||! /^[1-9]\d{0,48}$/.test(q.finalSqrtPriceX96)||!Number.isInteger(q.finalTick)||!Number.isInteger(q.initializedTicksCrossed)||q.initializedTicksCrossed<0){
     row.reasonCodes=['invalid_local_quote_result'];break;
    }
    row.legs.push({poolId:e.poolId,venue:e.venue,tokenIn:e.tokenIn,tokenOut:e.tokenOut,amountInUnits:input,amountOutUnits:q.amountOutUnits,
      finalSqrtPriceX96:q.finalSqrtPriceX96,finalTick:q.finalTick,initializedTicksCrossed:q.initializedTicksCrossed,
      lmPoolHooksUnverified:Array.isArray(q.reasonCodes)&&q.reasonCodes.includes('lm_pool_hooks_not_validated')});
    input=q.amountOutUnits;
   }
   if(row.legs.length===path.length){
    row.status='local_amount_estimate_only';row.returnedUnits=input;row.grossUsdcUnits=String(BigInt(input)-BigInt(principalUnits));
    row.reasonCodes=['actual_quoter_unverified_at_snapshot','loan_availability_unknown','execution_cost_unknown','freshness_not_assessed'];
   }
   rows.push(row);
  }
  const quotedRows=rows.filter(r=>r.status==='local_amount_estimate_only').length;
  return {schemaVersion:1,mode:'bounded_local_route_research',block,rows,
   coverage:{distinctPoolPaths:paths.length,declaredAmounts:amounts.length,possiblePathSizeRows:potential,attemptedRows:rows.length,quotedRows,
    unavailableRows:rows.length-quotedRows,unsearchedRows:potential-rows.length,uniqueQuoteCalls,cacheHits,maximumPaths,maximumQuoteCalls},
   executable:false,notice:'Exact local amount arithmetic over caller-verified same-block snapshot scope only; no observed live quoter, freshness decision, current available loan, measured execution costs, net candidate or trade. Missing, unsupported, and unsearched paths remain distinct from zero.'};
 };
}
export const searchLocalRoutes=makeLocalRouteSearch();
