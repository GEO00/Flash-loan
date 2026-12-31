// Pure fixed-key V4 historical event normalization; no acquisition or trading.
// Exact event references: docs/V4_HISTORICAL_EVENT_CENSUS_PLAN.md and
// docs/V4_HOOKLESS_SOURCE_REFERENCE.md. V4 Swap signs are caller accounting,
// not V3 signs, settled transfers, requested amounts, or realized returns.
import { Interface } from 'ethers';
import { V4_MANAGER, V4_KEYS, V4_TOKENS } from './v4-identity-state.mjs';
import { sqrtPriceAtTick, tickAtSqrtPrice } from './v3-local-quote.mjs';

const ok=(condition,reason)=>{if(!condition)throw Error(reason);};
const events=Object.freeze([
  Object.freeze({name:'Initialize',abi:'event Initialize(bytes32 indexed id,address indexed currency0,address indexed currency1,uint24 fee,int24 tickSpacing,address hooks,uint160 sqrtPriceX96,int24 tick)',topic:'0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438',topics:4,words:5}),
  Object.freeze({name:'Swap',abi:'event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)',topic:'0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f',topics:3,words:6}),
  Object.freeze({name:'ModifyLiquidity',abi:'event ModifyLiquidity(bytes32 indexed id,address indexed sender,int24 tickLower,int24 tickUpper,int256 liquidityDelta,bytes32 salt)',topic:'0xf208f4912782fd25c7f114ca3723a2d5dd6f3bcc3ac8db5af63baa85f711d5ec',topics:3,words:4}),
  Object.freeze({name:'Donate',abi:'event Donate(bytes32 indexed id,address indexed sender,uint256 amount0,uint256 amount1)',topic:'0x29ef05caaff9404b7cb6d1c0e9bbae9eaa7ab2541feba1a9c4248594c08156cb',topics:3,words:2}),
  Object.freeze({name:'ProtocolFeeUpdated',abi:'event ProtocolFeeUpdated(bytes32 indexed id,uint24 protocolFee)',topic:'0xe9c42593e71f84403b84352cd168d693e2c9fcd1fdbcc3feb21d92b43e6696f9',topics:2,words:1})
]);
const eventAbi=new Interface(events.map(e=>e.abi));
for(const e of events)ok(eventAbi.getEvent(e.name).topicHash===e.topic,'v4_event_topic_reference_mismatch');
export const V4_EVENT_TOPICS=Object.freeze(events.map(e=>e.topic));
export const V4_EVENT_POOL_IDS=Object.freeze(V4_KEYS.map(k=>k.poolId));
export const V4_EVENT_LIMITS=Object.freeze({maxEventsPerRange:1024,maxEventsPerBlock:256,maxEventsTotal:8192,maxBlocksPerRange:10,firstBlock:77556034,lastBlock:77557033});
const lower=s=>typeof s==='string'?s.toLowerCase():null;
const isHash=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)&&!/^0x0{64}$/i.test(s);
const quantity=s=>typeof s==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(s);
const decimal=s=>typeof s==='string'&&/^(0|[1-9][0-9]{0,19})$/.test(s);
const toDecimalBound=n=>{ok(typeof n==='bigint'||typeof n==='number'&&Number.isSafeInteger(n)||decimal(n),'v4_event_bounds_invalid');const v=BigInt(n);ok(v>=0n&&v<(1n<<64n),'v4_event_bounds_invalid');return v;};
const abs=n=>n<0n?-n:n;
const bounds=(fromBlock,toBlock,maxBlocks)=>{
  const lo=toDecimalBound(fromBlock),hi=toDecimalBound(toBlock);
  ok(lo>=BigInt(V4_EVENT_LIMITS.firstBlock)&&hi<=BigInt(V4_EVENT_LIMITS.lastBlock)&&hi>=lo&&hi-lo+1n<=BigInt(maxBlocks),'v4_event_range_out_of_scope');
  return [lo,hi];
};
const addressTopic=t=>typeof t==='string'&&/^0x0{24}[0-9a-f]{40}$/i.test(t);
function checkTickPrice(sqrt,tick,key,initialize=false,allowDownwardBoundary=true){
  // V4 and V3 have the same pinned mathematical tick bounds; no V3 swap
  // arithmetic is used. Swap crossing a downward initialized boundary can
  // report derived tick minus one at the exact spacing-aligned boundary.
  ok(tick>=-887272n&&tick<887272n,'v4_event_tick_bounds');
  let derived;
  try{derived=tickAtSqrtPrice(sqrt);}catch{throw Error('v4_event_sqrt_price_bounds');}
  ok(BigInt(derived)===tick||(!initialize&&allowDownwardBoundary&&BigInt(derived)===tick+1n&&derived%key.tickSpacing===0&&sqrtPriceAtTick(derived)===sqrt),'v4_event_tick_price_mismatch');
}
function normalize(raw,lo,hi){
  ok(raw&&typeof raw==='object'&&!Array.isArray(raw)&&lower(raw.address)===V4_MANAGER&&raw.removed===false&&isHash(raw.blockHash)&&isHash(raw.transactionHash)&&quantity(raw.blockNumber)&&quantity(raw.transactionIndex)&&quantity(raw.logIndex),'v4_event_log_identity_invalid');
  const n=BigInt(raw.blockNumber);
  ok(n>=lo&&n<=hi,'v4_event_block_out_of_range');
  ok(Array.isArray(raw.topics)&&raw.topics.length>=2&&raw.topics.length<=4&&raw.topics.every(t=>typeof t==='string'&&/^0x[0-9a-f]{64}$/i.test(t)),'v4_event_topics_invalid');
  const topics=raw.topics.map(lower),e=events.find(x=>x.topic===topics[0]),key=V4_KEYS.find(k=>k.poolId===topics[1]);
  ok(e&&key&&topics.length===e.topics,'v4_event_out_of_scope');
  if(e.name==='Initialize')ok(addressTopic(topics[2])&&addressTopic(topics[3]),'v4_event_indexed_address_invalid');
  else if(e.name!=='ProtocolFeeUpdated')ok(addressTopic(topics[2]),'v4_event_indexed_address_invalid');
  ok(typeof raw.data==='string'&&raw.data.length===2+e.words*64&&/^0x[0-9a-f]+$/i.test(raw.data),'v4_event_data_invalid');
  const data=lower(raw.data);
  let args;
  try{
    const decoded=eventAbi.parseLog({topics,data});
    ok(decoded?.name===e.name,'v4_event_wrong_schema');
    const back=eventAbi.encodeEventLog(decoded.fragment,decoded.args);
    ok(lower(back.data)===data&&back.topics.map(lower).every((v,i)=>v===topics[i])&&back.topics.length===topics.length,'v4_event_noncanonical_abi');
    args=decoded.args;
    // Access every ABI field via re-encoding above (ethers deferred failures).
  }catch{throw Error('v4_event_noncanonical_abi');}
  let fields,swapClassification=null,usdcDeltaUnits=null;
  if(e.name==='Initialize'){
    ok(lower(args.currency0)===key.currency0&&lower(args.currency1)===key.currency1&&lower(args.hooks)===key.hooks&&args.fee===BigInt(key.fee)&&args.tickSpacing===BigInt(key.tickSpacing),'v4_event_initialize_key_mismatch');
    checkTickPrice(args.sqrtPriceX96,args.tick,key,true);
    fields={currency0:lower(args.currency0),currency1:lower(args.currency1),feePips:String(args.fee),tickSpacing:String(args.tickSpacing),hooks:lower(args.hooks),sqrtPriceX96:String(args.sqrtPriceX96),tick:String(args.tick)};
  }else if(e.name==='Swap'){
    const max=BigInt(key.fee)+1000n-(BigInt(key.fee)*1000n/1000000n);
    ok(args.fee>=BigInt(key.fee)&&args.fee<=max,'v4_event_swap_fee_bounds');
    checkTickPrice(args.sqrtPriceX96,args.tick,key,false,!(args.amount0>0n&&args.amount1<0n));
    const a0=args.amount0,a1=args.amount1;
    const signedUsdc=key.currency0===V4_TOKENS.USDC?a0:a1;
    // Preserve raw caller delta also for unclassified swaps, but exclude
    // from aggregates / anchor ranking if signs are not strictly opposite.
    usdcDeltaUnits=String(signedUsdc);
    if((a0<0n&&a1>0n)||(a1<0n&&a0>0n))swapClassification=signedUsdc<0n?'usdc_input':'usdc_output';
    else swapClassification='unclassified';
    fields={sender:lower(args.sender),amount0:String(a0),amount1:String(a1),sqrtPriceX96:String(args.sqrtPriceX96),liquidity:String(args.liquidity),tick:String(args.tick),feePips:String(args.fee)};
  }else if(e.name==='ModifyLiquidity'){
    ok(args.tickLower>=-887272n&&args.tickUpper<=887272n&&args.tickLower<args.tickUpper&&args.tickLower%BigInt(key.tickSpacing)===0n&&args.tickUpper%BigInt(key.tickSpacing)===0n,'v4_event_modify_tick_bounds');
    fields={sender:lower(args.sender),tickLower:String(args.tickLower),tickUpper:String(args.tickUpper),liquidityDelta:String(args.liquidityDelta),salt:lower(args.salt)};
  }else if(e.name==='Donate'){
    fields={sender:lower(args.sender),amount0:String(args.amount0),amount1:String(args.amount1)};
  }else {
    const packed=args.protocolFee,zeroForOne=packed&0xfffn,oneForZero=packed>>12n;
    ok(zeroForOne<=1000n&&oneForZero<=1000n,'v4_event_protocol_fee_bounds');
    fields={protocolFeePacked:String(packed),protocolFeeZeroForOnePips:String(zeroForOne),protocolFeeOneForZeroPips:String(oneForZero)};
  }
  return {event:e.name,poolId:key.poolId,address:V4_MANAGER,blockNumber:String(n),blockHash:lower(raw.blockHash),transactionIndex:String(BigInt(raw.transactionIndex)),transactionHash:lower(raw.transactionHash),logIndex:String(BigInt(raw.logIndex)),topics,data,removed:false,fields,swapClassification,usdcDeltaUnits};
}
const timeline=(a,b)=>{
  for(const k of ['blockNumber','transactionIndex','logIndex']){const av=BigInt(a[k]),bv=BigInt(b[k]);if(av!==bv)return av<bv?-1:1;}
  return 0;
};
function checkedSorted(rows){
  const blocks=new Map(),reverseBlocks=new Map(),txByIndex=new Map(),txByHash=new Map(),seen=new Set();
  // Sort by block and global log index, check monotonic transactions within a block.
  const sorted=[...rows].sort((a,b)=>{
    const an=BigInt(a.blockNumber),bn=BigInt(b.blockNumber);if(an!==bn)return an<bn?-1:1;
    const ai=BigInt(a.logIndex),bi=BigInt(b.logIndex);return ai===bi?0:ai<bi?-1:1;
  });
  let lastBlock=null,lastTx=-1n;
  for(const r of sorted){
    const block=blocks.get(r.blockNumber)??{hash:r.blockHash,count:0};
    ok(block.hash===r.blockHash&&block.count<V4_EVENT_LIMITS.maxEventsPerBlock&&(!reverseBlocks.has(r.blockHash)||reverseBlocks.get(r.blockHash)===r.blockNumber),'v4_event_block_identity_or_cap');
    block.count++;blocks.set(r.blockNumber,block);reverseBlocks.set(r.blockHash,r.blockNumber);
    const logKey=r.blockNumber+'|'+r.logIndex;
    ok(!seen.has(logKey),'v4_event_duplicate_log');seen.add(logKey);
    const txKey=r.blockNumber+'|'+r.transactionIndex;
    ok((!txByIndex.has(txKey)||txByIndex.get(txKey)===r.transactionHash)&&(!txByHash.has(r.transactionHash)||txByHash.get(r.transactionHash)===txKey),'v4_event_transaction_conflict');
    txByIndex.set(txKey,r.transactionHash);txByHash.set(r.transactionHash,txKey);
    if(lastBlock!==r.blockNumber){lastBlock=r.blockNumber;lastTx=-1n;}
    const ti=BigInt(r.transactionIndex);ok(ti>=lastTx,'v4_event_transaction_order');lastTx=ti;
  }
  return sorted;
}
export function decodeV4EventLog(raw,{fromBlock,toBlock}){
  const [lo,hi]=bounds(fromBlock,toBlock,V4_EVENT_LIMITS.maxBlocksPerRange);
  return normalize(raw,lo,hi);
}
export function decodeV4EventLogs(rawArray,{fromBlock,toBlock}){
  const [lo,hi]=bounds(fromBlock,toBlock,V4_EVENT_LIMITS.maxBlocksPerRange);
  ok(Array.isArray(rawArray)&&rawArray.length<=V4_EVENT_LIMITS.maxEventsPerRange,'v4_event_range_cap');
  return checkedSorted(rawArray.map(r=>normalize(r,lo,hi)));
}
export function normalizeV4Range(raw,from,to){return decodeV4EventLogs(raw,{fromBlock:from,toBlock:to});}
export function summarizeV4Events(decodedLogs){
  ok(Array.isArray(decodedLogs)&&decodedLogs.length<=V4_EVENT_LIMITS.maxEventsTotal,'v4_event_total_cap');
  // Revalidate normalized records against exact canonical raw ABI and scoped
  // metadata rather than trusting arbitrary derived fields/selection.
  const lo=BigInt(V4_EVENT_LIMITS.firstBlock),hi=BigInt(V4_EVENT_LIMITS.lastBlock);
  const canonical=decodedLogs.map(r=>{
    ok(r&&decimal(r.blockNumber)&&decimal(r.transactionIndex)&&decimal(r.logIndex),'v4_event_normalized_quantity_invalid');
    const q=x=>'0x'+BigInt(x).toString(16);
    const normalized=normalize({...r,blockNumber:q(r.blockNumber),transactionIndex:q(r.transactionIndex),logIndex:q(r.logIndex)},lo,hi);
    ok(JSON.stringify(normalized)===JSON.stringify(r),'v4_event_normalized_row_mismatch');
    return normalized;
  });
  const sorted=checkedSorted(canonical);
  const pools=V4_KEYS.map(k=>{
    const eventCounts=Object.fromEntries(events.map(e=>[e.name,0]));
    let classifiedSwapCount=0,unclassifiedSwapCount=0,usdcInputCount=0,usdcOutputCount=0,inputs=0n,outputs=0n,selected=null,init=0;
    for(const r of sorted){
      if(r.poolId!==k.poolId)continue;
      eventCounts[r.event]++;
      if(r.event==='Initialize'){init++;ok(init===1,'v4_event_duplicate_initialize');}
      if(r.event!=='Swap')continue;
      if(r.swapClassification==='unclassified'){unclassifiedSwapCount++;continue;}
      classifiedSwapCount++;
      const amount=BigInt(r.usdcDeltaUnits);
      if(r.swapClassification==='usdc_input'){usdcInputCount++;inputs+=-amount;}
      else {usdcOutputCount++;outputs+=amount;}
      if(!selected||abs(amount)>abs(BigInt(selected.usdcDeltaUnits))||(abs(amount)===abs(BigInt(selected.usdcDeltaUnits))&&timeline(r,selected)<0))selected=r;
    }
    const selectedAnchor=selected?Object.fromEntries(['blockNumber','blockHash','transactionIndex','transactionHash','logIndex','poolId','usdcDeltaUnits'].map(name=>[name,selected[name]])):null;
    return {poolId:k.poolId,keyName:k.name,eventCounts,classifiedSwapCount,unclassifiedSwapCount,usdcInputCount,usdcOutputCount,usdcInputAbsUnits:String(inputs),usdcOutputAbsUnits:String(outputs),usdcNetClassifiedUnits:String(outputs-inputs),selectedAnchor};
  });
  const totalEvents=sorted.length;
  return {totalEvents,pools};
}
