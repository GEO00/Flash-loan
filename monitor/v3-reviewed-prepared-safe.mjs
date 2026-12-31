// Research-only guard for the frozen V4 prepared-state experiment.
// A caller must explicitly bind every quote to the prepared source identity.
// The underlying amount arithmetic and archived benchmark stay untouched.
import {prepareReviewedV4} from './v3-reviewed-quote-v4.mjs';
import {searchPreparedReviewedV4} from './v3-reviewed-graph-v4.mjs';
import {exactReviewedHead,getReviewedPool} from './v3-reviewed-profile-v3.mjs';
const invalid=reason=>({status:'unavailable',amountOutUnits:null,finalSqrtPriceX96:null,finalTick:null,initializedTicksCrossed:null,consumedInputUnits:null,reasonCodes:[reason],executable:false});
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const sameBlock=(a,b)=>record(b)&&a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const allowed=new Set(['tokenIn','amountInUnits','maxSteps','poolId','block']);
const prepareKeys=new Set(['snapshot','observation']);
export function prepareScopedReviewedState(input={}){
  if(!record(input)||Object.keys(input).some(k=>!prepareKeys.has(k)))return rejected('invalid_preparation_input');
  const prepared=prepareReviewedV4(input);
  if(prepared.status!=='prepared_historical_only')return rejected(prepared.quote({}).reasonCodes[0]);
  const pool=getReviewedPool(input.snapshot?.poolAddress),h=input.snapshot?.block;
  if(!pool||!exactReviewedHead(h))return rejected('prepared_identity_missing');
  // Copy all four observed identity primitives; never alias raw mutable input.
  const block=Object.freeze({number:h.number,hash:lower(h.hash),parentHash:lower(h.parentHash),timestampSeconds:h.timestampSeconds});
  return Object.freeze({
    status:'prepared_historical_only',poolId:pool.poolId,block,executable:false,currentVerified:false,
    quote(args){
      if(!record(args)||Object.keys(args).some(k=>!allowed.has(k)))return invalid('unexpected_prepared_quote_input');
      if(lower(args.poolId)!==pool.poolId||!sameBlock(block,args.block))return invalid('prepared_quote_identity_mismatch');
      const {tokenIn,amountInUnits,maxSteps}=args;
      return prepared.quote({tokenIn,amountInUnits,maxSteps});
    }
  });
}
function rejected(reason){return Object.freeze({status:'unavailable',poolId:null,block:null,currentVerified:false,executable:false,quote:()=>invalid(reason)});}
export function searchScopedPreparedV4(args={}){
  const graph=searchPreparedReviewedV4(args);
  // Break cache reason-array aliasing across returned rows. In the frozen
  // V4 graph this is a presentation integrity flaw, not different amounts.
  // Preserve exact values and denominators without duplicating the math.
  return {...graph,rows:graph.rows.map(r=>({...r,legs:r.legs.map(l=>({...l,reasonCodes:[...l.reasonCodes]}))}))};
}
