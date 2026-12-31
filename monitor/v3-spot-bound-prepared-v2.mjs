// Prepared experimental V2 of frozen conditional V1. No live/runtime use.
// Validate scope and initial price once per pool, per search. Cache only
// primitive derived values in a closure, never caller objects or cross-search
// state. The per-call input must bind expected pool, block and receipt IDs.
import {REVIEWED_V3 as P,assessReviewedV3Input,getReviewedPool} from './v3-reviewed-profile-v3.mjs';
import {tickAtSqrtPrice,sqrtPriceAtTick} from './v3-local-quote.mjs';
const Q192=1n<<192n,F=1000000n,MAX255=(1n<<255n)-1n;
const fail=r=>{throw Error(r)},ok=(a,r)=>{if(!a)fail(r)};
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const number=x=>{ok(typeof x==='string'&&/^(?:0|[1-9][0-9]{0,76})$/.test(x),'invalid_amount');const n=BigInt(x);ok(n<=MAX255,'amount_out_of_range');return n;};
const pathKey=p=>[p.principalUnits,...p.poolIds].join('|'),paths=new Map(P.rows.map(r=>[pathKey(r),r]));
const safeReason=e=>/^[a-z_0-9]+$/.test(e?.message)?e.message:'invalid_bound_input';
const withheld=reason=>({status:'withheld',reason,amountOutUpperUnits:null,currentVerified:false,candidateEligible:false,executable:false});
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const sameBlock=(a,b)=>record(b)&&a.number===b.number&&a.hash===lower(b.hash)&&a.parentHash===lower(b.parentHash)&&a.timestampSeconds===b.timestampSeconds;
const keys=new Set(['poolId','block','metadataReceiptSHA256','stateReceiptSHA256','tokenIn','amountInUnits']);
const noBind=reason=>Object.freeze({status:'withheld',poolId:null,block:null,metadataReceiptSHA256:null,stateReceiptSHA256:null,currentVerified:false,candidateEligible:false,executable:false,bound:()=>withheld(reason)});
export function prepareScopedV3SpotBound({snapshot,observation}={}){
 let p,block,metadataReceiptSHA256,stateReceiptSHA256;
 try{
  const r=assessReviewedV3Input(snapshot,observation);ok(r===null,r);
  p=getReviewedPool(snapshot.poolAddress);
  const h=snapshot.block;
  block=Object.freeze({number:h.number,hash:lower(h.hash),parentHash:lower(h.parentHash),timestampSeconds:h.timestampSeconds});
  metadataReceiptSHA256=observation.metadataReceiptSHA256;stateReceiptSHA256=observation.stateReceiptSHA256;
 }catch(e){return noBind(safeReason(e));}
 // Preserve frozen V1 error precedence for valid bound identity: token
 // check, then amount, then price. Validation itself occurs once here.
 let price,fee,ratio,priceError=null;
 try{
  price=number(snapshot.sqrtPriceX96);fee=BigInt(p.feePips);
  const inverse=tickAtSqrtPrice(price);
  ok(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&
    (snapshot.tick===inverse||snapshot.tick===inverse-1&&inverse%snapshot.tickSpacing===0&&sqrtPriceAtTick(inverse)===price),'inconsistent_slot0_tick');
  ratio=price*price;
 }catch(e){priceError=safeReason(e);}
 function bound(args){
  try{
   ok(record(args)&&Object.keys(args).every(k=>keys.has(k)),'unexpected_prepared_bound_input');
   ok(lower(args.poolId)===p.poolId&&sameBlock(block,args.block)&&args.metadataReceiptSHA256===metadataReceiptSHA256&&args.stateReceiptSHA256===stateReceiptSHA256,'prepared_bound_identity_mismatch');
   const t=lower(args.tokenIn);
   ok(t===p.token0||t===p.token1,'token_not_in_pool');
   const n=number(args.amountInUnits);
   ok(priceError===null,priceError);
   // Exact same integer arithmetic and result fields as frozen V1.
   const net=n*(F-fee)/F,down=t===p.token0;
   const out=down?net*ratio/Q192:net*Q192/ratio;
   ok(out<=MAX255,'bound_exceeds_supported_int255');
   return {status:'conditional_upper_bound',poolId:p.poolId,tokenIn:t,tokenOut:down?p.token1:p.token0,feePips:p.feePips,amountInUnits:String(n),netInputUpperUnits:String(net),amountOutUpperUnits:String(out),initialSqrtPriceX96:String(price),condition:'fixed_initial_marginal_price_and_standard_fee_math',currentVerified:false,candidateEligible:false,executable:false};
  }catch(e){return withheld(safeReason(e));}
 }
 return Object.freeze({status:priceError===null?'prepared_historical_bound_only':'withheld_price',poolId:p.poolId,block,metadataReceiptSHA256,stateReceiptSHA256,currentVerified:false,candidateEligible:false,executable:false,bound});
}
export function boundPreparedV3Routes({entries}={}){
 ok(Array.isArray(entries)&&entries.length<=12,'invalid_scope_entries');
 const byPool=new Map();
 for(const f of entries){const p=getReviewedPool(f?.snapshot?.poolAddress);ok(p&&!byPool.has(p.poolId),'invalid_scope_pool');byPool.set(p.poolId,prepareScopedV3SpotBound(f));}
 const rows=[];
 for(const p of P.rows){
  ok(paths.has(pathKey(p))&&new Set(p.poolIds).size===p.poolIds.length,'invalid_fixed_path');
  let input=p.principalUnits;const legs=[],row={principalUnits:p.principalUnits,poolIds:[...p.poolIds],tokenOrder:[...p.tokens],status:'withheld',legs,returnedUpperUnits:null,grossUpperUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
  for(let i=0;i<p.poolIds.length;i++){
   const f=byPool.get(p.poolIds[i]);if(!f){row.reason='missing_snapshot';break;}
   const leg=f.bound({poolId:p.poolIds[i],block:P.targetHead,metadataReceiptSHA256:f.metadataReceiptSHA256,stateReceiptSHA256:f.stateReceiptSHA256,tokenIn:p.tokens[i],amountInUnits:input});legs.push(leg);
   if(leg.status!=='conditional_upper_bound'){row.reason=leg.reason;break;}
   input=leg.amountOutUpperUnits;
  }
  if(legs.length===p.poolIds.length&&legs.every(l=>l.status==='conditional_upper_bound')){
   const gross=BigInt(input)-BigInt(p.principalUnits);
   row.status=gross<=0n?'historical_nonpositive_gross_ceiling':'inconclusive_positive_ceiling';
   row.returnedUpperUnits=input;row.grossUpperUsdcUnits=String(gross);
  }
  rows.push(row);
 }
 return {schemaVersion:1,head:P.targetHead,scopeId:P.scopeId,scopeSourceSHA256:P.scopeSourceSHA256,rows,
  coverage:{plannedRows:P.rows.length,retainedRows:rows.length,nonpositiveCeilings:rows.filter(r=>r.status==='historical_nonpositive_gross_ceiling').length,positiveInconclusiveCeilings:rows.filter(r=>r.status==='inconclusive_positive_ceiling').length,withheld:rows.filter(r=>r.status==='withheld').length},
  currentVerified:false,candidateEligible:false,executable:false,
  notice:'Conditional historical gross upper bound under standard V3 math from independently observed starting prices; no full liquidity curve, actual quote, current price, fee/cost estimate, loan availability or execution evidence. Positive ceiling is inconclusive.'};
}
