// Research-only conditional gross upper bound, not an executable quote.
// For V3 exact-input math at one unchanged starting state, each price step
// moves against the input direction. Ignoring price deterioration and using
// the initial marginal exchange ratio gives an upper bound. The fee is
// rounded against the trader; total post-fee input cannot exceed
// floor(input*(1e6-fee)/1e6). Floors at each output preserve an integer bound.
// No liquidity is inferred, including beyond unobserved bitmap words.
// Assumes the reviewed protocol math and distinct pools, no cross-pool
// state changes/hooks/token behavior, no improved price from later blocks.
import {REVIEWED_V3 as P,assessReviewedV3Input,getReviewedPool} from './v3-reviewed-profile-v3.mjs';
import {tickAtSqrtPrice,sqrtPriceAtTick} from './v3-local-quote.mjs';
const Q192=1n<<192n,F=1000000n,MAX255=(1n<<255n)-1n;
const fail=r=>{throw Error(r)},ok=(a,r)=>{if(!a)fail(r)};
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const number=x=>{ok(typeof x==='string'&&/^(?:0|[1-9][0-9]{0,76})$/.test(x),'invalid_amount');const n=BigInt(x);ok(n<=MAX255,'amount_out_of_range');return n;};
const pathKey=p=>[p.principalUnits,...p.poolIds].join('|'),paths=new Map(P.rows.map(r=>[pathKey(r),r]));
// Deliberately no arbitrary exchange-ratio or fee entry point. Use fixed
// profile identity and caller-attested independent state metadata only.
export function boundReviewedV3Leg({snapshot,observation,tokenIn,amountInUnits}={}){
 try{
  const r=assessReviewedV3Input(snapshot,observation);ok(r===null,r);
  const p=getReviewedPool(snapshot.poolAddress),t=lower(tokenIn);
  ok(t===p.token0||t===p.token1,'token_not_in_pool');
  const n=number(amountInUnits),price=number(snapshot.sqrtPriceX96),fee=BigInt(p.feePips);
  const inverse=tickAtSqrtPrice(price);
  ok(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&
    (snapshot.tick===inverse||snapshot.tick===inverse-1&&inverse%snapshot.tickSpacing===0&&sqrtPriceAtTick(inverse)===price),'inconsistent_slot0_tick');
  const net=n*(F-fee)/F,ratio=price*price,down=t===p.token0;
  // No upper result > int255 can be safely used as another supported
  // exact-input leg. Withhold instead of silently narrowing the bound.
  const out=down?net*ratio/Q192:net*Q192/ratio;
  ok(out<=MAX255,'bound_exceeds_supported_int255');
  return {status:'conditional_upper_bound',poolId:p.poolId,tokenIn:t,tokenOut:down?p.token1:p.token0,feePips:p.feePips,amountInUnits:String(n),netInputUpperUnits:String(net),amountOutUpperUnits:String(out),initialSqrtPriceX96:String(price),condition:'fixed_initial_marginal_price_and_standard_fee_math',currentVerified:false,candidateEligible:false,executable:false};
 }catch(e){return {status:'withheld',reason:/^[a-z_0-9]+$/.test(e?.message)?e.message:'invalid_bound_input',amountOutUpperUnits:null,currentVerified:false,candidateEligible:false,executable:false};}
}
export function boundReviewedV3Routes({entries}={}){
 ok(Array.isArray(entries)&&entries.length<=12,'invalid_scope_entries');
 const byPool=new Map();
 for(const f of entries){const p=getReviewedPool(f?.snapshot?.poolAddress);ok(p&&!byPool.has(p.poolId),'invalid_scope_pool');byPool.set(p.poolId,f);}
 const rows=[];
 for(const p of P.rows){
  // Registry topology is predeclared. Explicit check avoids applying an
  // unchanged-price bound to a pool reused by a path.
  ok(paths.has(pathKey(p))&&new Set(p.poolIds).size===p.poolIds.length,'invalid_fixed_path');
  let input=p.principalUnits;const legs=[],row={principalUnits:p.principalUnits,poolIds:[...p.poolIds],tokenOrder:[...p.tokens],status:'withheld',legs,returnedUpperUnits:null,grossUpperUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
  for(let i=0;i<p.poolIds.length;i++){
   const f=byPool.get(p.poolIds[i]);if(!f){row.reason='missing_snapshot';break;}
   const leg=boundReviewedV3Leg({...f,tokenIn:p.tokens[i],amountInUnits:input});legs.push(leg);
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
