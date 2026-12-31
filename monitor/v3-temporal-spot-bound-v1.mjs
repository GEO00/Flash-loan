// Separate predeclared three-head aggregate-only research adapter. Never
// represent a child aggregate result as a direct eth_call or a live spot.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {REVIEWED_V3 as P,getReviewedPool} from './v3-reviewed-profile-v3.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {AGGREGATE_ABI,readVerifiedEvidence} from './v3-temporal-spot-aggregate.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),digest=x=>sha(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const ok=(p,r)=>{if(!p)throw Error(r)};
export const TEMPORAL_DECLARATION_SHA='7e361cc513c44e07875a2d3c8c2e9d5f721483a3a55a012676d84e404a220434';
export const TEMPORAL_READER_SHA='efbd734287eac9208c468191265cda55a3fd47e50a2039d6e4fca0ef16d2c0a3';
const bytes=readFileSync(new URL('../docs/evidence/base-2026-12-31-v3-temporal-spot-aggregate-declaration.json',import.meta.url));
ok(sha(bytes)===TEMPORAL_DECLARATION_SHA&&sha(readFileSync(new URL('v3-temporal-spot-aggregate.mjs',import.meta.url)))===TEMPORAL_READER_SHA,'temporal_scope_changed');
const D=JSON.parse(bytes);
ok(D.chainId===8453&&D.pools.length===12&&D.heads.length===3&&eq(D.heads.map(h=>h.number),['77457375','77474371','77486951'])&&D.aggregate.subcallsPerHead===88&&D.middleExpectedDirectComparisons===88,'temporal_declaration_scope');
const specMap=new Map(D.pools.map(p=>[p.poolId,p]));
ok(specMap.size===12&&D.pools.every(p=>{const f=getReviewedPool(p.poolId);return f&&f.venue===p.venue&&f.feePips===p.feePips&&f.token0===p.token0&&f.token1===p.token1&&eq(f.precision,p.precision)&&lower(f.factory)===lower(p.factory);}), 'temporal_pool_scope');
const exactHead=h=>D.heads.find(x=>eq(x,h));
const slots={'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])};
const Q192=1n<<192n,F=1000000n,MAX255=(1n<<255n)-1n;
const number=x=>{ok(typeof x==='string'&&/^(?:0|[1-9][0-9]{0,76})$/.test(x),'invalid_amount');const n=BigInt(x);ok(n<=MAX255,'amount_out_of_range');return n;};
const coreBound=(p,price,tokenIn,input)=>{
 const n=number(input),fee=BigInt(p.feePips),ratio=price*price,down=tokenIn===p.token0;ok(down||tokenIn===p.token1,'token_not_in_pool');
 const net=n*(F-fee)/F;const out=down?net*ratio/Q192:net*Q192/ratio;
 ok(out<=MAX255,'bound_exceeds_supported_int255');
 return {status:'conditional_upper_bound',poolId:p.poolId,tokenIn,tokenOut:down?p.token1:p.token0,feePips:p.feePips,amountInUnits:String(n),netInputUpperUnits:String(net),amountOutUpperUnits:String(out),initialSqrtPriceX96:String(price),condition:'fixed_initial_marginal_price_and_standard_fee_math',currentVerified:false,candidateEligible:false,executable:false};
};
// Structural recheck of one exact aggregate child receipt. Exported as a
// testable validator, not authority for accepting arbitrary provider records.
export function validateTemporalSlotChild({head,slot,origin}={}){
 const h=exactHead(head),p=specMap.get(slot?.poolId);ok(h&&p,'not_in_temporal_scope');
 ok(Number.isInteger(slot.chunk)&&slot.chunk>=0&&slot.chunk<4&&Number.isInteger(slot.subcallIndex)&&slot.subcallIndex>=0,'child_index_invalid');
 const spec=D.aggregate.subcalls[slot.chunk]?.[slot.subcallIndex];ok(spec&&spec.poolId===p.poolId&&spec.fn==='slot0'&&slot.fn==='slot0'&&lower(slot.target)===p.poolId&&lower(spec.target)===p.poolId&&slot.callData===spec.callData,'child_target_or_order_mismatch');
 ok(origin?.id===slot.originJournalId&&origin.method==='eth_call'&&origin.params?.length===2&&origin.params[1]===h.hash&&lower(origin.params[0].to)===lower(D.aggregate.address)&&origin.params[0].gas===D.aggregate.outerGas&&Object.keys(origin.params[0]).sort().join(',')==='data,gas,to'&&origin.headNumber===h.number&&origin.role==='aggregate','outer_receipt_scope_mismatch');
 ok(origin.params[0].data===AGGREGATE_ABI.encodeFunctionData('multicall',[D.aggregate.subcalls[slot.chunk].map(({target,gasLimit,callData})=>({target,gasLimit,callData}))]),'outer_calldata_mismatch');
 ok(digest({method:origin.method,params:origin.params,result:origin.result})===slot.originReceiptSHA256,'outer_receipt_digest_mismatch');
 const out=AGGREGATE_ABI.decodeFunctionResult('multicall',origin.result);
 ok(AGGREGATE_ABI.encodeFunctionResult('multicall',out).toLowerCase()===origin.result.toLowerCase()&&out[0]===BigInt(h.number)&&out[1].length===D.aggregate.subcalls[slot.chunk].length,'outer_abi_mismatch');
 const child=out[1][slot.subcallIndex];ok(child.success===true&&String(child.gasUsed)===slot.gasUsed&&lower(child.returnData)===lower(slot.result),'child_abi_mismatch');
 const i=slots[p.venue],so=i.decodeFunctionResult('slot0',child.returnData);
 ok(i.encodeFunctionResult('slot0',so).toLowerCase()===child.returnData.toLowerCase()&&so[6]===true&&eq([...so].map(x=>typeof x==='bigint'?String(x):x),slot.decoded),'slot0_abi_mismatch');
 const price=so[0],tick=Number(so[1]),inverse=tickAtSqrtPrice(price);
 ok(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&Number.isInteger(tick)&&tick>=-887272&&tick<887272&&(inverse===tick||tick===inverse-1&&inverse%p.tickSpacing===0&&sqrtPriceAtTick(inverse)===price),'slot0_consistency_mismatch');
 return {poolId:p.poolId,sqrtPriceX96:String(price),tick,originJournalId:origin.id,originReceiptSHA256:slot.originReceiptSHA256,chunk:slot.chunk,subcallIndex:slot.subcallIndex,sourceType:'aggregate_child_slot0',currentVerified:false,executable:false};
}
function bindBlock(b,archive){
 const h=exactHead(b.head);ok(h&&b.status==='observed_spot_only'&&b.canonicalRecheckMatched===true&&b.entries.length===12&&b.subcalls.length===88&&b.runtimes.length===15&&b.headerReceiptIds.length===2,'block_incomplete');
 const middle=h.number==='77474371';ok(b.middleDirectComparisonCount===(middle?88:0),'direct_comparison_scope');
 const byPool=new Map(),evidence=[];
 for(const {snapshot:s,observation:o} of b.entries){
  const p=specMap.get(o.poolId);ok(p&&!byPool.has(p.poolId)&&o.sourceType==='actual_exact_hash_aggregate_spot'&&o.callerAttested===false&&o.independentRawGetterComparison===middle&&o.currentVerified===false&&o.executable===false&&o.candidateEligible===false,'entry_origin_mismatch');
  ok(eq(s.block,h)&&eq(o.block,h)&&s.poolAddress===p.poolId&&o.registeredPool===p.poolId&&lower(o.factory)===lower(p.factory)&&s.venue===p.venue&&o.venue===p.venue&&s.token0===p.token0&&o.token0===p.token0&&s.token1===p.token1&&o.token1===p.token1&&s.feePips===String(p.feePips)&&o.feePips===p.feePips&&s.tickSpacing===p.tickSpacing&&o.tickSpacing===p.tickSpacing&&eq(o.precision,p.precision)&&o.factoryTickSpacing===null&&!Object.hasOwn(s,'bitmapWords')&&!Object.hasOwn(s,'liquidity'),'entry_identity_mismatch');
  const rows=b.subcalls.filter(x=>x.poolId===p.poolId),slot=rows.find(x=>x.fn==='slot0');ok(rows.length===7&&slot,'state_child_missing');
  const origin=archive.journal.find(r=>r.id===slot.originJournalId);const child=validateTemporalSlotChild({head:h,slot,origin});
  ok(s.sqrtPriceX96===child.sqrtPriceX96&&s.tick===child.tick&&s.unlocked===true,'projected_slot0_mismatch');
  const runtime=b.runtimes.find(r=>r.address===p.poolId),factory=b.runtimes.find(r=>r.address===lower(p.factory));
  ok(runtime?.keccak256===p.priorPoolRuntimeHash&&o.metadataRuntimeHash===runtime.keccak256&&o.stateRuntimeHash===runtime.keccak256&&factory?.keccak256===D.runtimeReferences.expected.find(r=>r.address===lower(p.factory))?.hash,'runtime_identity_mismatch');
  for(const rt of [runtime,factory]){const rr=archive.journal.find(r=>r.id===rt.receiptJournalId);ok(rr?.method==='eth_getCode'&&lower(rr.params[0])===rt.address&&rr.params[1]===h.hash&&keccak256(rr.result)===rt.keccak256&&digest({method:rr.method,params:rr.params,result:rr.result})===rt.receiptSHA256,'runtime_receipt_mismatch');}
  const decimals=[p.token0,p.token1].map(t=>b.subcalls.find(r=>r.fn==='decimals'&&r.target===t));ok(decimals.every((r,i)=>r&&Number(r.decoded[0])===p.precision[i]),'precision_subcall_mismatch');
  ok(digest({head:h,rows:rows.filter(r=>r.fn!=='slot0'),decimals,poolRuntime:runtime,factoryRuntime:factory,headerReceiptIds:b.headerReceiptIds})===o.metadataReceiptSHA256&&digest({head:h,slot0:slot,poolRuntime:runtime,headerReceiptIds:b.headerReceiptIds})===o.stateReceiptSHA256,'spot_provenance_digest_mismatch');
  byPool.set(p.poolId,{p,price:BigInt(child.sqrtPriceX96)});
  evidence.push({...child,metadataReceiptSHA256:o.metadataReceiptSHA256,stateReceiptSHA256:o.stateReceiptSHA256,runtimeHash:runtime.keccak256,directGetterCompared:middle});
 }
 const rows=P.rows.map(r=>{
  ok(new Set(r.poolIds).size===r.poolIds.length,'reused_pool');
  const row={principalUnits:r.principalUnits,poolIds:r.poolIds,tokenOrder:r.tokens,legs:[],status:'withheld',returnedUpperUnits:null,grossUpperUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};let input=r.principalUnits;
  try{
   for(let i=0;i<r.poolIds.length;i++){const s=byPool.get(r.poolIds[i]);ok(s,'spot_missing');const leg=coreBound(s.p,s.price,r.tokens[i],input);row.legs.push(leg);input=leg.amountOutUpperUnits;}
   const gross=BigInt(input)-BigInt(r.principalUnits);row.status=gross<=0n?'historical_nonpositive_gross_ceiling':'inconclusive_positive_ceiling';row.returnedUpperUnits=input;row.grossUpperUsdcUnits=String(gross);
  }catch(e){row.reason=/^[a-z_0-9]+$/.test(e?.message)?e.message:'bound_input_invalid';}
  return row;
 });
 return {head:h,sourceType:middle?'aggregate_raw_getters_independently_matched':'exact_hash_aggregate_only_not_independently_direct_matched',slot0Evidence:evidence,rows,coverage:{plannedRows:304,retainedRows:rows.length,nonpositiveCeilings:rows.filter(r=>r.status==='historical_nonpositive_gross_ceiling').length,positiveInconclusiveCeilings:rows.filter(r=>r.status==='inconclusive_positive_ceiling').length,withheld:rows.filter(r=>r.status==='withheld').length},currentVerified:false,candidateEligible:false,executable:false};
}
// Actual archive entry point will be pinned separately after collection. A
// user-supplied archive object or synthetic transport fixture cannot enter.
export const TEMPORAL_ARCHIVE_GZIP_SHA='5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79';
export async function screenPinnedTemporalSpotArchive(){
 const expectedArchiveSHA256=TEMPORAL_ARCHIVE_GZIP_SHA,path=new URL('../docs/evidence/base-2026-12-31-v3-temporal-spot-aggregate-result.json.gz',import.meta.url);
 const a=await readVerifiedEvidence(path,expectedArchiveSHA256);
 ok(a.sourceType==='historical_exact_hash_aggregate_spot'&&a.status==='observed'&&a.failure===null&&a.declarationSHA256===TEMPORAL_DECLARATION_SHA&&a.currentVerified===false&&a.candidateEligible===false&&a.executable===false&&a.coverage.completeHeads===3&&a.coverage.observedPoolHeadRows===36&&a.coverage.middleIndependentRawMatches===88&&a.requests===64&&a.blocks.length===3,'actual_temporal_archive_scope');
 const blocks=a.blocks.map(b=>bindBlock(b,a));
 return {schemaVersion:1,source:'verified_historical_aggregate_spot_bounds',declarationSHA256:TEMPORAL_DECLARATION_SHA,archiveSHA256:expectedArchiveSHA256,blocks,coverage:{heads:3,plannedRows:912,retainedRows:blocks.reduce((n,b)=>n+b.rows.length,0)},providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false,
  notice:'Conditional fixed-head gross ceilings only. Only middle exact getters independently raw-matched. Other anchors are aggregate-only. No liquidity, bitmap, actual quotes, current or execution evidence.'};
}
