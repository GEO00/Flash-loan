// Pure exact-historical spot-only aggregate scope/provenance planner.
// Never invokes RPC. No arbitrary target, token, head, fee or call selector.
// Full state aggregate collector/decoder remains frozen.
import {createHash} from 'node:crypto';
import {Interface,getAddress} from 'ethers';
import {getV3StateProfile} from './v3-state-profile.mjs';
import {buildV3MarketScope} from './v3-market-scope.mjs';
import {MULTICALL} from './v3-state-aggregate.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(ok,r)=>{if(!ok)throw Error(r)},addr=getAddress;
const sha=b=>createHash('sha256').update(b).digest('hex'),canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v),digest=x=>sha(Buffer.from(canonical(x)));
const low=x=>addr(x).toLowerCase(),hex=/^0x(?:[0-9a-f]{2})+$/i;
const ABI=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const common=new Interface(['function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)']);
const slots={'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])};
const bounds=Object.freeze({subcallGasLimit:500000,outerGasLimit:'0xe4e1c0',maximumSubcallsPerChunk:24,maxResponseBytes:600000,paceMs:520,minimumObservedPaceMs:500,retries:0,timeoutMs:12000});
const stable=getV3StateProfile('stable_historical_v1'),weth=getV3StateProfile('dual_weth_historical_v2'),twelve=buildV3MarketScope('weth-cbbtc-usdc-common-low-fees-v2');
function fromPair(p){return {tokens:p.tokens,pools:p.pools.map(v=>({poolId:low(v.pool),venue:v.venue,token0:low(p.tokens[0].address),token1:low(p.tokens[1].address),feePips:v.feePips,tickSpacing:v.tickSpacing,factory:v.factory,precision:p.tokens.map(t=>t.decimals),knownRuntimeHash:v.poolRuntimeKeccak256})),blocks:p.blocks};}
const profiles={
 stable_two_pool_spot_v1:fromPair(stable),
 weth_two_pool_spot_v1:fromPair(weth),
 twelve_pool_spot_v1:{tokens:twelve.assets.map(t=>({address:t.address,decimals:t.decimals})),pools:twelve.pools.map(p=>({poolId:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,tickSpacing:p.priorTickSpacing,factory:p.factory,precision:p.precision,knownRuntimeHash:null})),blocks:[weth.blocks[1]]}
};
function describe(profileId){
 ensure(typeof profileId==='string'&&Object.hasOwn(profiles,profileId),'unknown_spot_aggregate_profile');
 const p=profiles[profileId],subcalls=[];const add=(target,fn,args,role,id,abi=common)=>subcalls.push({index:subcalls.length,target:addr(target),gasLimit:bounds.subcallGasLimit,callData:abi.encodeFunctionData(fn,args),role,scopeId:id,fn});
 for(const pool of p.pools)add(pool.factory,'getPool',[pool.token0,pool.token1,pool.feePips],'registration',pool.poolId);
 for(const t of p.tokens)add(t.address,'decimals',[],'precision',low(t.address));
 for(const pool of p.pools){
  for(const fn of ['factory','token0','token1','fee','tickSpacing'])add(pool.poolId,fn,[],'identity',pool.poolId);
  add(pool.poolId,'slot0',[],'slot',pool.poolId,slots[pool.venue]);
 }
 const chunks=[];for(let i=0;i<subcalls.length;i+=bounds.maximumSubcallsPerChunk){
  const calls=subcalls.slice(i,i+bounds.maximumSubcallsPerChunk);
  chunks.push({index:chunks.length,startIndex:i,subcallCount:calls.length,nominalSubcallGasLimit:calls.length*bounds.subcallGasLimit,callData:ABI.encodeFunctionData('multicall',[calls.map(({target,gasLimit,callData})=>({target,gasLimit,callData}))])});
 }
 const schedule=[];const addRead=(method,params,role,id)=>schedule.push({id:schedule.length+1,method,params,role,scopeId:id});
 addRead('eth_chainId',[],'chain','global');
 for(const h of p.blocks){
  const head=()=>addRead('eth_getBlockByNumber',['0x'+BigInt(h.number).toString(16),false],'canonical_header',h.number);
  head();
  addRead('eth_getCode',[MULTICALL,h.hash],'multicall_runtime',h.number);
  for(const pool of p.pools)addRead('eth_getCode',[addr(pool.poolId),h.hash],'pool_runtime',h.number+':'+pool.poolId);
  for(const c of chunks)addRead('eth_call',[{to:MULTICALL,data:c.callData,gas:bounds.outerGasLimit},h.hash],'spot_aggregate',h.number+':'+c.index);
  head();
 }
 const plan={schemaVersion:1,profileId,chainId:8453,scope:'fixed_historical_spot_fields_only',blocks:p.blocks,tokens:p.tokens,pools:p.pools,multicall:MULTICALL,bounds,subcalls,chunks,schedule,networkAuthorized:false,currentVerified:false,executable:false};
 return {...structuredClone(plan),planSHA256:digest(plan)};
}
export function buildSpotAggregatePlan(profileId){return describe(profileId);}
function canonicalDecode(i,fn,raw){
 ensure(typeof raw==='string'&&hex.test(raw)&&raw.length<=2+bounds.maxResponseBytes*2,'invalid_abi_bytes');
 const v=i.decodeFunctionResult(fn,raw);ensure(i.encodeFunctionResult(fn,v).toLowerCase()===raw.toLowerCase(),'noncanonical_abi_bytes');return v;
}
// Pure ABI decode only, not independently verified aggregate provenance.
// Exact plan equality, declared head, all chunks in exact order, every subcall
// successful with bounded gas and canonical return bytes; no silent zeros.
export function decodeSpotAggregate(plan,headNumber,chunkResultBytes){
 try{
  const p=describe(plan?.profileId);ensure(eq(p,plan),'plan_scope_mismatch');
  const h=p.blocks.find(h=>h.number===headNumber);ensure(h&&Array.isArray(chunkResultBytes)&&chunkResultBytes.length===p.chunks.length,'chunk_scope_mismatch');
  const returns=[];
  for(const [j,c] of p.chunks.entries()){
   const [n,rows]=canonicalDecode(ABI,'multicall',chunkResultBytes[j]);
   ensure(n===BigInt(headNumber)&&rows.length===c.subcallCount,'aggregate_block_or_count_mismatch');
   for(const [k,r] of rows.entries()){
    const spec=p.subcalls[c.startIndex+k];ensure(r.success===true&&r.gasUsed>0n&&r.gasUsed<=BigInt(spec.gasLimit+100000)&&hex.test(r.returnData),'aggregate_subcall_failure');
    returns.push({index:spec.index,returnData:r.returnData,gasUsed:String(r.gasUsed)});
   }
  }
  return decodeSpotFields(p,h,returns);
 }catch(e){return {status:'withheld',reason:/^[a-z_]+$/.test(e.message)?e.message:'aggregate_decode_failed',spot:[],sourceType:'unverified_aggregate_spot_fields',callerAttested:false,currentVerified:false,executable:false};}
}
// This helper accepts raw selected direct/aggregate subcall bytes after caller
// externally checks scope/identity. Exact shape/count and canonical bytes only.
export function decodeSpotFields(plan,h,returns){
 const p=describe(plan?.profileId);ensure(eq(p,plan)&&p.blocks.some(b=>eq(b,h)),'plan_scope_mismatch');
 ensure(Array.isArray(returns)&&returns.length===p.subcalls.length&&returns.every((r,i)=>r.index===i),'subcall_scope_mismatch');
 const data=new Map();
 for(const s of p.subcalls){
  const i=s.fn==='slot0'?slots[p.pools.find(q=>q.poolId===s.scopeId).venue]:common;
  const v=canonicalDecode(i,s.fn,returns[s.index].returnData);data.set(s.scopeId+'|'+s.fn,v);
 }
 const take=(id,fn)=>data.get(id+'|'+fn)[0],spot=[];
 for(const t of p.tokens)ensure(take(low(t.address),'decimals')===BigInt(t.decimals),'precision_mismatch');
 for(const pool of p.pools){
  const id=pool.poolId;ensure(low(take(id,'getPool'))===id&&low(take(id,'factory'))===low(pool.factory)&&low(take(id,'token0'))===pool.token0&&low(take(id,'token1'))===pool.token1&&take(id,'fee')===BigInt(pool.feePips),'pool_identity_mismatch');
  const spacing=Number(take(id,'tickSpacing'));ensure(Number.isInteger(spacing)&&spacing>0&&spacing<=16383&&(pool.tickSpacing===null||spacing===pool.tickSpacing),'spacing_mismatch');
  const s=data.get(id+'|slot0'),tick=Number(s[1]);ensure(s[6]===true&&s[0]>sqrtPriceAtTick(-887272)&&s[0]<sqrtPriceAtTick(887272)&&tick>=-887272&&tick<887272,'slot_invalid');
  const inferred=tickAtSqrtPrice(s[0]);ensure(inferred===tick||(inferred===tick+1&&inferred%spacing===0&&sqrtPriceAtTick(inferred)===s[0]),'slot_tick_inconsistent');
  spot.push({chainId:8453,poolId:id,venue:pool.venue,token0:pool.token0,token1:pool.token1,feePips:pool.feePips,tickSpacing:spacing,sqrtPriceX96:String(s[0]),tick,block:h,precision:[...pool.precision],registeredPool:id,factory:pool.factory});
 }
 return {status:'decoded_spot_fields_pending_independent_receipts',spot,sourceType:'unverified_aggregate_spot_fields',callerAttested:false,currentVerified:false,executable:false};
}
