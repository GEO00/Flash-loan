import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {loadPinnedTwelveInputs} from './v3-reviewed-pinned-parity-v3.mjs';
import {legCeiling,pathCeiling,allSizeReserveProof} from './v3-first-boundary-ceiling.mjs';
const SHA=x=>createHash('sha256').update(x).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)},scope='ordinary_fixed_fee_v3_distinct_same_hash';
const directPin='c9eb0fe73571e44efafb952ca6e26ff5ccb4ced19b81c5f1908609889f5f0d69',freshPin='949d370210d54d37b5da31efec60ac10bc1b9315eb634df0d141a34bdb6ebeb5',freshRaw='6009308ad6f7722f539f584ac73c4ff3bcf73681604fce2e858b45b3b4cf9787';
const ddir=new URL('../docs/evidence/',import.meta.url),pinned=(name,h,r)=>{const raw=readFileSync(new URL(name,ddir));ok(SHA(raw)===h,'source_pin');const z=gunzipSync(raw,{maxOutputLength:32*1024*1024});if(r)ok(SHA(z)===r,'raw_pin');return JSON.parse(z)};
export async function replay(){
 const {direct,entries,withheld}=await loadPinnedTwelveInputs();ok(direct.rows.length===304&&entries.length===12&&!withheld.length,'state_denominator');
 const map=new Map(entries.map(e=>[e.observation.poolId,e.snapshot]));
 const byLeg=new Map();let numeric=0,improved=0,violations=0,unavailable=0,boundWithheld=0,legViolations=0,legImproved=0,legWithheld=0;
 const rows=[];
 for(const r of direct.rows){
  if(r.status!=='quoted_historical_only'){unavailable++;rows.push({status:'source_quote_unavailable',principalUnits:r.principalUnits,poolIds:r.poolIds});continue;}
  const p=r.poolIds.map(x=>map.get(x)),b=pathCeiling({pools:p,tokenOrder:r.tokens,amountInUnits:r.principalUnits,conditionalScope:scope});let marginal=BigInt(r.principalUnits);
  for(let i=0;i<p.length;i++){
   const l=r.legs[i],key=[l.poolId,l.tokenIn,l.amountInUnits].join('|');
   if(!byLeg.has(key)){
    try{const v=legCeiling({pool:p[i],tokenIn:l.tokenIn,tokenOut:l.tokenOut,amountInUnits:l.amountInUnits});const violated=BigInt(l.amountOutUnits)>BigInt(v.amountOutUpperUnits);if(violated)legViolations++;if(BigInt(v.amountOutUpperUnits)<BigInt(v.initialMarginalUpperUnits))legImproved++;byLeg.set(key,{...v,status:violated?'violated':'within',actualNominalOutput:l.amountOutUnits,poolId:l.poolId,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits});}catch(e){legWithheld++;byLeg.set(key,{status:'withheld',reason:e.message});}
   }
   const pool=p[i],net=marginal*(1000000n-BigInt(pool.feePips))/1000000n,price=BigInt(pool.sqrtPriceX96),ratio=price*price;marginal=l.tokenIn.toLowerCase()===pool.token0.toLowerCase()?net*ratio/(2n**192n):net*(2n**192n)/ratio;
  }
  if(b.status==='withheld'){boundWithheld++;rows.push({...b,principalUnits:r.principalUnits,poolIds:r.poolIds});continue;}
  numeric++;const n=BigInt(b.returnedUpperUnits),violated=n<BigInt(r.returnedUnits);if(violated)violations++;if(n<marginal)improved++;
  rows.push({status:violated?'violated':'within',principalUnits:r.principalUnits,poolIds:r.poolIds,actualNominalReturnedUnits:r.returnedUnits,marginalUpperUnits:marginal.toString(),boundaryUpperUnits:b.returnedUpperUnits});
 }
 // No fresh evaluation if any actual archive counterexample or withheld
 // corresponding direct scope remains. Do not tune after the corpus.
 ok(numeric===288&&unavailable===16,'direct_denominator');
 const counts={plannedRows:304,actualRows:288,numeric,boundWithheld,unavailable,violations,improved,uniqueLegs:byLeg.size,legViolations,legWithheld,legImproved};
 if(violations||legViolations||boundWithheld||legWithheld)return {status:'withheld_archive_validation_failure',counts,rows,legResults:[...byLeg.values()],fresh:null};
 const fresh=pinned('base-2026-12-31-weth-prospective-spot-result.json.gz',freshPin,freshRaw);ok(fresh.status==='observed_aggregate_spot_liquidity_only'&&fresh.requests===23&&fresh.coverage.plannedRows===48&&fresh.coverage.grossNonpositiveCeilings===46,'fresh_scope');
 const out=[];
 for(const block of fresh.blocks){
  ok(block.canonicalRecheckMatched,'fresh_canonical');const pm=new Map(block.observation.pools.map(p=>[p.poolId,p]));
  for(const r of block.rows){
   const p=r.poolIds.map(x=>pm.get(x)),b=pathCeiling({pools:p,tokenOrder:r.tokenOrder,amountInUnits:r.principalUnits,conditionalScope:scope});
   ok(b.status==='conditional_boundary_ceiling','fresh_bound_withheld');
   const n=BigInt(b.returnedUpperUnits),gross=n-BigInt(r.principalUnits);
   ok(n<=BigInt(r.returnedUpperUnits),'fresh_bound_above_marginal');
   const proof=allSizeReserveProof({pools:p,tokenOrder:r.tokenOrder,reserveUnits:'50000',conditionalScope:scope});
   out.push({head:block.head,poolIds:r.poolIds,tokenOrder:r.tokenOrder,principalUnits:r.principalUnits,originalMarginalGrossUpperUnits:r.grossUpperUsdcUnits,boundaryReturnedUpperUnits:b.returnedUpperUnits,boundaryGrossUpperUnits:gross.toString(),zeroFundingFeeAfterAssumedReserveUpperUnits:(gross-50000n).toString(),allSizeConditionalProof:proof,legs:b.legs});
  }
 }
 return {status:'conditional_research_validation_only',sourcePins:{directPin,freshPin,freshRaw},counts,rows,legResults:[...byLeg.values()],fresh:{plannedRows:48,rows:out},actualQuoteAttempted:false,currentVerified:false,sourceBytecodeEquivalent:false,actualConsumedInputVerified:false,executable:false};
}
if(process.argv[1]&&new URL('file:'+process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await replay(),null,2));
