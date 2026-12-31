// Experimental spot-only historical observation projection. No bitmap, amount,
// liquidity or price quote math; terminal Swap event slot0 fields only.
// Source identity and log completeness cannot be proven by caller attestation.
import {Interface} from 'ethers';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
import {v3ReceiptSHA256} from './v3-state-delta.mjs';
const scope=Object.freeze({
 '0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38':'pancakeswap-v3',
 '0xb4cb800910b228ed3d0834cf79d697127bbb00e5':'uniswap-v3'
});
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const A=/^0x[0-9a-f]{40}$/i,H=/^0x[0-9a-f]{64}$/i,D=/^[0-9a-f]{64}$/;
const assert=(ok,code)=>{if(!ok)throw Error(code)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const addr=x=>{assert(typeof x==='string'&&A.test(x)&&!/^0x0+$/i.test(x),'invalid_address');return x.toLowerCase();};
const hash=x=>{assert(typeof x==='string'&&H.test(x)&&!/^0x0+$/i.test(x),'invalid_hash');return x.toLowerCase();};
const uint=x=>{assert(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),'invalid_quantity');return BigInt(x);};
const quantity=x=>{assert(typeof x==='string'&&/^0x(0|[1-9a-f][0-9a-f]{0,15})$/i.test(x),'invalid_log_quantity');return BigInt(x);};
function header(h){
 assert(h&&h.pending!==true&&h.removed!==true&&uint(h.number)>0n&&uint(h.number)<=BigInt(Number.MAX_SAFE_INTEGER)&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0,'pending_or_invalid_header');
 const a={number:h.number,hash:hash(h.hash),parentHash:hash(h.parentHash),timestampSeconds:h.timestampSeconds};assert(a.hash!==a.parentHash,'invalid_header');return a;
}
function spotFields(price,tick){
 const p=uint(price);assert(p>sqrtPriceAtTick(-887272)&&p<sqrtPriceAtTick(887272)&&Number.isInteger(tick)&&tick>=-887272&&tick<887272,'invalid_spot_fields');
 const inferred=tickAtSqrtPrice(p);
 assert(inferred===tick||(inferred===tick+1&&sqrtPriceAtTick(inferred)===p),'inconsistent_spot_tick');
 return {sqrtPriceX96:String(p),tick};
}
function snapshots(rows,h){
 assert(Array.isArray(rows)&&rows.length===2,'snapshot_scope_mismatch');const map=new Map();
 for(const r of rows){
  const p=addr(r.poolAddress);assert(Object.hasOwn(scope,p)&&!map.has(p)&&r.venue===scope[p]&&addr(r.token0)===WETH&&addr(r.token1)===USDC&&r.feePips==='100'&&r.tickSpacing===1,'snapshot_identity_mismatch');
  assert(eq(header(r.block),h)&&r.sourceType==='independent_exact_slot0'&&r.callerAttested===true&&typeof r.stateReceiptSHA256==='string'&&D.test(r.stateReceiptSHA256)&&!/^0+$/.test(r.stateReceiptSHA256),'snapshot_provenance_mismatch');
  map.set(p,{poolAddress:p,venue:r.venue,fields:spotFields(r.sqrtPriceX96,r.tick),stateReceiptSHA256:r.stateReceiptSHA256});
 }
 return map;
}
const common=['event Mint(address sender,address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)','event Burn(address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)'];
const swap='event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick';
const interfaces={'uniswap-v3':new Interface([...common,swap+')']),'pancakeswap-v3':new Interface([...common,swap+',uint128 protocolFeesToken0,uint128 protocolFeesToken1)'])};
function outerLogs(receipt,h){
 assert(receipt?.callerAttested===true&&receipt.sourceType==='historical_exact_hash_logs'&&receipt.pending!==true&&receipt.method==='eth_getLogs'&&Array.isArray(receipt.params)&&receipt.params.length===1&&typeof receipt.receiptSHA256==='string'&&D.test(receipt.receiptSHA256),'receipt_not_attested');
 const f=receipt.params[0];assert(f&&Object.keys(f).sort().join(',')==='address,blockHash'&&hash(f.blockHash)===h.hash&&Array.isArray(f.address)&&f.address.length===2&&new Set(f.address.map(addr)).size===2&&f.address.every(a=>Object.hasOwn(scope,addr(a))),'receipt_scope_mismatch');
 assert(Array.isArray(receipt.result)&&receipt.result.length<=256&&v3ReceiptSHA256(receipt)===receipt.receiptSHA256,'receipt_digest_or_count_mismatch');
 let lastLog=-1n,lastTx=-1n,lastTxHash=null;const txs=new Map();
 for(const l of receipt.result){
  assert(l&&l.removed===false&&hash(l.blockHash)===h.hash&&quantity(l.blockNumber)===BigInt(h.number),'log_removed_or_wrong_block');
  assert(Object.hasOwn(scope,addr(l.address)),'unknown_pool_log');
  const index=quantity(l.logIndex),tx=quantity(l.transactionIndex),txHash=hash(l.transactionHash);
  assert(index>lastLog&&tx>=lastTx&&((tx===lastTx)===(txHash===lastTxHash))&&! (txs.has(txHash)&&txs.get(txHash)!==tx),'unordered_duplicate_or_conflicting_logs');
  txs.set(txHash,tx);lastLog=index;lastTx=tx;lastTxHash=txHash;
 }
 return receipt.result;
}
function parseEvent(l,venue){
 assert(Array.isArray(l.topics)&&l.topics.length>=1&&l.topics.length<=4&&l.topics.every(t=>typeof t==='string'&&H.test(t))&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{64}){1,7}$/i.test(l.data),'event_encoding_invalid');
 const i=interfaces[venue],e=i.parseLog({topics:l.topics,data:l.data});assert(e,'unsupported_event');
 const encoded=i.encodeEventLog(e.fragment,e.args);assert(encoded.data.toLowerCase()===l.data.toLowerCase()&&encoded.topics.length===l.topics.length&&encoded.topics.every((t,j)=>t.toLowerCase()===l.topics[j].toLowerCase()),'event_encoding_invalid');return e;
}
const withheldRows=reason=>Object.entries(scope).map(([poolAddress,venue])=>({poolAddress,venue,status:'withheld',reason,terminal:null,executable:false}));
function projectInternal({anchors,anchorHeader,nextHeader,receipt}){
 const a=header(anchorHeader),b=header(nextHeader);assert(BigInt(b.number)===BigInt(a.number)+1n&&b.parentHash===a.hash&&b.timestampSeconds>=a.timestampSeconds,'gap_or_reorg');
 const states=snapshots(anchors,a),logs=outerLogs(receipt,b);
 const rows=new Map([...states].map(([id,s])=>[id,{poolAddress:id,venue:s.venue,status:'withheld',reason:'no_swap_observed_requires_independent_slot0',terminal:null,swapCount:0,mintBurnCount:0,anchorReceiptSHA256:s.stateReceiptSHA256,executable:false}]));
 const last=new Map([...states].map(([id,s])=>[id,s.fields]));
 for(const l of logs){
  const id=addr(l.address),r=rows.get(id);if(r.reason==='unsupported_or_invalid_pool_event')continue;
  try{
   const event=parseEvent(l,r.venue);
   if(event.name==='Swap'){
    const f=spotFields(String(event.args.sqrtPriceX96),Number(event.args.tick));const prev=last.get(id);
    const down=event.args.amount0>0n&&event.args.amount1<=0n,up=event.args.amount1>0n&&event.args.amount0<=0n;
    assert(down||up,'swap_direction_invalid');
    assert(down?BigInt(f.sqrtPriceX96)<=BigInt(prev.sqrtPriceX96)&&f.tick<=prev.tick:BigInt(f.sqrtPriceX96)>=BigInt(prev.sqrtPriceX96)&&f.tick>=prev.tick,'swap_direction_mismatch');
    last.set(id,f);r.swapCount++;r.terminal={...f,logIndex:l.logIndex,transactionHash:hash(l.transactionHash)};r.status='observed_terminal_swap_requires_independent_slot0';r.reason='receipt_completeness_not_proven';
   }else{
    const lo=Number(event.args.tickLower),hi=Number(event.args.tickUpper);assert(lo>=-887272&&hi<=887272&&lo<hi&&(event.name==='Burn'||event.args.amount>0n),'position_event_invalid');r.mintBurnCount++;
    // Existing pool semantics: Mint/Burn do not update sqrtPrice/tick.
    // No event is not evidence of unchanged price; no numeric carry-forward.
   }
  }catch{r.status='withheld';r.reason='unsupported_or_invalid_pool_event';r.terminal=null;}
 }
 return {status:'historical_spot_projection',anchorHeader:a,nextHeader:b,receiptSHA256:receipt.receiptSHA256,eventCount:logs.length,rows:[...rows.values()],providerCompletenessProven:false,currentVerified:false,executable:false};
}
export function projectV3SpotObservations(args={}){
 try{return projectInternal(args);}catch(e){return {status:'withheld',reason:/^[a-z_]+$/.test(e.message)?e.message:'invalid_projection',rows:withheldRows('invalid_receipt_or_scope'),providerCompletenessProven:false,currentVerified:false,executable:false};}
}
export function reconcileV3SpotObservations(args={}){
 const projected=projectV3SpotObservations(args);
 if(projected.status==='withheld')return {...projected,comparison:null};
 try{
  const observed=snapshots(args.independentSnapshots,projected.nextHeader);
  const rows=projected.rows.map(r=>{
   const ref=observed.get(r.poolAddress);
   if(!r.terminal)return {poolAddress:r.poolAddress,status:'withheld_no_valid_terminal_event',reason:r.reason,independentSlot0ReceiptSHA256:ref.stateReceiptSHA256,matched:false,executable:false};
   const matched=r.terminal.sqrtPriceX96===ref.fields.sqrtPriceX96&&r.terminal.tick===ref.fields.tick;
   return {poolAddress:r.poolAddress,status:matched?'independent_slot0_matches':'independent_slot0_mismatch',matched,independentSlot0:ref.fields,independentSlot0ReceiptSHA256:ref.stateReceiptSHA256,executable:false};
  });
  return {...projected,comparison:{status:rows.every(r=>r.matched)?'all_observed_terminal_spots_match':'withheld_or_mismatch',rows,independentAcquisitionAttested:false,providerCompletenessProven:false,currentVerified:false,executable:false}};
 }catch(e){return {...projected,comparison:{status:'withheld',reason:/^[a-z_]+$/.test(e.message)?e.message:'invalid_independent_snapshot',rows:[],independentAcquisitionAttested:false,providerCompletenessProven:false,currentVerified:false,executable:false}};}
}
