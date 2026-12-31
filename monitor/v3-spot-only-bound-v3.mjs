// Experimental spot-only historical V3 bound contract. No bitmap, liquidity,
// exact output prediction or execution eligibility. The fixed archive adapter
// independently verifies origin; this module validates shape/receipt identity
// and computes conditional standard-V3 marginal upper bounds.
import {Interface} from 'ethers';
import {REVIEWED_V3 as P,getReviewedPool,exactReviewedHead} from './v3-reviewed-profile-v3.mjs';
import {tickAtSqrtPrice,sqrtPriceAtTick} from './v3-local-quote.mjs';
import {createHash} from 'node:crypto';
const Q192=1n<<192n,F=1000000n,MAX255=(1n<<255n)-1n;
const fail=r=>{throw Error(r)},ok=(a,r)=>{if(!a)fail(r)};
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0+$/i.test(x);
const digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)&&!/^0+$/.test(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const number=x=>{ok(typeof x==='string'&&/^(?:0|[1-9][0-9]{0,76})$/.test(x),'invalid_amount');const n=BigInt(x);ok(n<=MAX255,'amount_out_of_range');return n;};
const safe=e=>/^[a-z_0-9]+$/.test(e?.message)?e.message:'invalid_spot_input';
const withheld=reason=>({status:'withheld',reason,amountOutUpperUnits:null,currentVerified:false,candidateEligible:false,executable:false});
const allowed=new Set(['chainId','poolId','venue','token0','token1','feePips','tickSpacing','sqrtPriceX96','tick','block','precision','registeredPool','factory','metadataRuntimeHash','stateRuntimeHash','metadataReceiptSHA256','stateReceiptSHA256','slot0ReceiptSHA256','slot0Receipt','factoryTickSpacing','sourceType','callerAttested']);
const queryKeys=new Set(['poolId','block','metadataReceiptSHA256','stateReceiptSHA256','slot0ReceiptSHA256','tokenIn','amountInUnits']);
const pathKey=p=>[p.principalUnits,...p.poolIds].join('|'),paths=new Map(P.rows.map(r=>[pathKey(r),r]));
const slots={
 'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),
 'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])
};
export function spotSlot0ReceiptSHA256({id,method,params,result}){return createHash('sha256').update(JSON.stringify({id,method,params,result})).digest('hex');}
function exactBlock(a,b){return exactReviewedHead(b)&&a.number===b.number&&a.hash===lower(b.hash)&&a.parentHash===lower(b.parentHash)&&a.timestampSeconds===b.timestampSeconds;}
// Validate slot0 ABI, canonical encoding, target+exact hash, unlocked flag,
// and observed normalized spot; never use a fabricated bitmap sentinel.
function decodeSpot(r){
 ok(record(r)&&Object.keys(r).every(k=>allowed.has(k))&&r.sourceType==='independent_historical_spot_projection'&&r.callerAttested===true,'spot_record_not_attested_or_unknown_fields');
 ok(r.chainId===8453,'wrong_chain');ok(exactReviewedHead(r.block),'snapshot_block_mismatch');
 const p=getReviewedPool(r.poolId);ok(p,'pool_not_in_reviewed_scope');
 ok(lower(r.registeredPool)===p.poolId&&lower(r.factory)===lower(p.factory)&&r.venue===p.venue&&lower(r.token0)===p.token0&&lower(r.token1)===p.token1&&r.feePips===p.feePips,'metadata_identity_mismatch');
 ok(eq(r.precision,p.precision),'metadata_precision_mismatch');
 ok(hash(r.metadataRuntimeHash)&&hash(r.stateRuntimeHash)&&lower(r.metadataRuntimeHash)===lower(r.stateRuntimeHash),'metadata_runtime_mismatch');
 ok(digest(r.metadataReceiptSHA256)&&digest(r.stateReceiptSHA256)&&digest(r.slot0ReceiptSHA256),'missing_receipt_digest');
 const n=r.tickSpacing;ok(Number.isInteger(n)&&n>0&&n<=16383&&(p.priorTickSpacing===null||p.priorTickSpacing===n),'fee_spacing_unverified_or_mismatch');
 ok(r.factoryTickSpacing===null||r.factoryTickSpacing===n,'factory_spacing_unverified_or_mismatch');
 const row=r.slot0Receipt,i=slots[p.venue],data=i.encodeFunctionData('slot0');
 ok(record(row)&&Object.keys(row).sort().join(',')==='id,method,params,result'&&Number.isInteger(row.id)&&row.id>0&&row.method==='eth_call'&&Array.isArray(row.params)&&row.params.length===2&&row.params[1]===P.targetHead.hash,'slot0_receipt_scope_mismatch');
 ok(record(row.params[0])&&Object.keys(row.params[0]).sort().join(',')==='data,to'&&lower(row.params[0].to)===p.poolId&&row.params[0].data===data,'slot0_receipt_target_mismatch');
 ok(typeof row.result==='string'&&/^0x[0-9a-f]{448}$/i.test(row.result)&&spotSlot0ReceiptSHA256(row)===r.slot0ReceiptSHA256,'slot0_receipt_digest_or_encoding_mismatch');
 let so;try{so=i.decodeFunctionResult('slot0',row.result);ok(i.encodeFunctionResult('slot0',so).toLowerCase()===row.result.toLowerCase(),'slot0_abi_noncanonical');}catch{fail('slot0_abi_noncanonical');}
 ok(so[6]===true&&String(so[0])===r.sqrtPriceX96&&Number(so[1])===r.tick,'slot0_value_or_unlocked_mismatch');
 const price=number(r.sqrtPriceX96),inverse=tickAtSqrtPrice(price);
 ok(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&Number.isInteger(r.tick)&&r.tick>=-887272&&r.tick<887272&&
  (r.tick===inverse||r.tick===inverse-1&&inverse%n===0&&sqrtPriceAtTick(inverse)===price),'inconsistent_slot0_tick');
 return {p,price};
}
const rejected=reason=>Object.freeze({status:'withheld',poolId:null,block:null,metadataReceiptSHA256:null,stateReceiptSHA256:null,slot0ReceiptSHA256:null,currentVerified:false,candidateEligible:false,executable:false,bound:()=>withheld(reason)});
export function prepareSpotOnlyV3(recordInput){
 try{
  const {p,price}=decodeSpot(recordInput),r=recordInput;
  const block=Object.freeze({number:r.block.number,hash:lower(r.block.hash),parentHash:lower(r.block.parentHash),timestampSeconds:r.block.timestampSeconds}),
   metadataReceiptSHA256=r.metadataReceiptSHA256,stateReceiptSHA256=r.stateReceiptSHA256,slot0ReceiptSHA256=r.slot0ReceiptSHA256;
  const fee=BigInt(p.feePips),ratio=price*price;
  function bound(args){
   try{
    ok(record(args)&&Object.keys(args).every(k=>queryKeys.has(k)),'unexpected_spot_bound_input');
    ok(lower(args.poolId)===p.poolId&&exactBlock(block,args.block)&&args.metadataReceiptSHA256===metadataReceiptSHA256&&args.stateReceiptSHA256===stateReceiptSHA256&&args.slot0ReceiptSHA256===slot0ReceiptSHA256,'spot_bound_identity_mismatch');
    const t=lower(args.tokenIn);ok(t===p.token0||t===p.token1,'token_not_in_pool');
    const n=number(args.amountInUnits);
    // Identical integer math/result shape to frozen prepared V2; excludes
    // all bitmap-dependent assumptions and does not synthesize liquidity.
    const net=n*(F-fee)/F,down=t===p.token0;
    const out=down?net*ratio/Q192:net*Q192/ratio;
    ok(out<=MAX255,'bound_exceeds_supported_int255');
    return {status:'conditional_upper_bound',poolId:p.poolId,tokenIn:t,tokenOut:down?p.token1:p.token0,feePips:p.feePips,amountInUnits:String(n),netInputUpperUnits:String(net),amountOutUpperUnits:String(out),initialSqrtPriceX96:String(price),condition:'fixed_initial_marginal_price_and_standard_fee_math',currentVerified:false,candidateEligible:false,executable:false};
   }catch(e){return withheld(safe(e));}
  }
  return Object.freeze({status:'prepared_historical_spot_only',poolId:p.poolId,block,metadataReceiptSHA256,stateReceiptSHA256,slot0ReceiptSHA256,currentVerified:false,candidateEligible:false,executable:false,bound});
 }catch(e){return rejected(safe(e));}
}
export function boundSpotOnlyV3Routes({spots}={}){
 ok(Array.isArray(spots)&&spots.length<=12,'invalid_scope_entries');const byPool=new Map();
 for(const s of spots){const p=getReviewedPool(s?.poolId);ok(p&&!byPool.has(p.poolId),'invalid_scope_pool');byPool.set(p.poolId,prepareSpotOnlyV3(s));}
 const rows=[];
 for(const p of P.rows){
  ok(paths.has(pathKey(p))&&new Set(p.poolIds).size===p.poolIds.length,'invalid_fixed_path');
  let input=p.principalUnits;const legs=[],row={principalUnits:p.principalUnits,poolIds:[...p.poolIds],tokenOrder:[...p.tokens],status:'withheld',legs,returnedUpperUnits:null,grossUpperUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
  for(let i=0;i<p.poolIds.length;i++){
   const f=byPool.get(p.poolIds[i]);if(!f){row.reason='missing_snapshot';break;}
   const leg=f.bound({poolId:p.poolIds[i],block:P.targetHead,metadataReceiptSHA256:f.metadataReceiptSHA256,stateReceiptSHA256:f.stateReceiptSHA256,slot0ReceiptSHA256:f.slot0ReceiptSHA256,tokenIn:p.tokens[i],amountInUnits:input});legs.push(leg);
   if(leg.status!=='conditional_upper_bound'){row.reason=leg.reason;break;}
   input=leg.amountOutUpperUnits;
  }
  if(legs.length===p.poolIds.length&&legs.every(l=>l.status==='conditional_upper_bound')){
   const gross=BigInt(input)-BigInt(p.principalUnits);row.status=gross<=0n?'historical_nonpositive_gross_ceiling':'inconclusive_positive_ceiling';row.returnedUpperUnits=input;row.grossUpperUsdcUnits=String(gross);
  }
  rows.push(row);
 }
 return {schemaVersion:1,head:P.targetHead,scopeId:P.scopeId,scopeSourceSHA256:P.scopeSourceSHA256,rows,
  coverage:{plannedRows:P.rows.length,retainedRows:rows.length,nonpositiveCeilings:rows.filter(r=>r.status==='historical_nonpositive_gross_ceiling').length,positiveInconclusiveCeilings:rows.filter(r=>r.status==='inconclusive_positive_ceiling').length,withheld:rows.filter(r=>r.status==='withheld').length},
  currentVerified:false,candidateEligible:false,executable:false,
  notice:'Conditional historical gross upper bound under standard V3 math from independently observed starting prices; no full liquidity curve, actual quote, current price, fee/cost estimate, loan availability or execution evidence. Positive ceiling is inconclusive.'};
}
