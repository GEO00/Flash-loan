// Pure research-only amount-state projection, no RPC, no execution eligibility.
// Event ABI and transition references (GPL-2.0-or-later, independently implemented):
// https://github.com/Uniswap/v3-core/blob/main/contracts/interfaces/pool/IUniswapV3PoolEvents.sol
// https://github.com/Uniswap/v3-core/blob/main/contracts/UniswapV3Pool.sol
// https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/Tick.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/interfaces/pool/IPancakeV3PoolEvents.sol
// https://github.com/pancakeswap/pancake-v3-contracts/blob/main/projects/v3-core/contracts/PancakeV3Pool.sol
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const Q128=1n<<128n, MAX128=Q128-1n, MAX127=(1n<<127n)-1n, MAX256=(1n<<256n)-1n;
const MIN_TICK=-887272, MAX_TICK=887272, MAX_WORDS=64, MAX_LOGS=256;
const H=/^0x[0-9a-f]{64}$/i,A=/^0x[0-9a-f]{40}$/i,D=/^[0-9a-f]{64}$/;
const assert=(c,r)=>{if(!c)throw Error(r)};
const address=x=>{assert(typeof x==='string'&&A.test(x)&&!/^0x0+$/i.test(x),'invalid_address');return x.toLowerCase()};
const hash=x=>{assert(typeof x==='string'&&H.test(x)&&!/^0x0+$/i.test(x),'invalid_hash');return x.toLowerCase()};
const integer=(x,min,max,r)=>{assert(Number.isInteger(x)&&x>=min&&x<=max,r);return x};
const uint=(x,max,r,hex=false)=>{assert(typeof x==='string'&&x.length<=80&&(/^(0|[1-9][0-9]*)$/.test(x)||(hex&&/^0x[0-9a-f]{1,64}$/i.test(x))),r);const n=BigInt(x);assert(n<=max,r);return n};
const signed=x=>{assert(typeof x==='string'&&x.length<=41&&/^(0|-?[1-9][0-9]*)$/.test(x),'invalid_tick_net');const n=BigInt(x);assert(n>=-MAX127-1n&&n<=MAX127,'invalid_tick_net');return n};
const quantity=(x,r)=>{assert(typeof x==='string'&&/^0x(0|[1-9a-f][0-9a-f]{0,15})$/i.test(x),r);return BigInt(x)};
const wordOf=(t,s)=>Math.floor(t/s/256);
const bitOf=(t,s)=>t/s-wordOf(t,s)*256;
const mask=(t,s)=>1n<<BigInt(bitOf(t,s));
const canonicalHeader=h=>{assert(h&&typeof h==='object','invalid_header');const number=uint(h.number,BigInt(Number.MAX_SAFE_INTEGER),'invalid_header');assert(number>0n,'invalid_header');const hh=hash(h.hash),p=hash(h.parentHash);assert(hh!==p,'invalid_header');return {number:String(number),hash:hh,parentHash:p,timestampSeconds:integer(h.timestampSeconds,1,8640000000000,'invalid_header')}};
const equalHeader=(a,b)=>JSON.stringify(canonicalHeader(a))===JSON.stringify(canonicalHeader(b));
const tickPrice=(t,p,s)=>{
 integer(t,MIN_TICK,MAX_TICK-1,'invalid_slot0_tick');let n;
 try{n=tickAtSqrtPrice(p)}catch{throw Error('invalid_slot0_price')}
 assert(n===t||(n===t+1&&n%s===0&&sqrtPriceAtTick(n)===p),'inconsistent_slot0_tick');
 return n;
};
const minmax=s=>MAX128/BigInt(Math.floor(MAX_TICK/s)-Math.ceil(MIN_TICK/s)+1);
function tickAmounts(g,n,s){assert(g>=0n&&g<=minmax(s)&&n>=-MAX127-1n&&n<=MAX127&&n>=-g&&n<=g&&(g-n)%2n===0n,'invalid_tick_liquidity');}
function parseSnapshot(s,h){
 assert(s&&['uniswap-v3','pancakeswap-v3'].includes(s.venue)&&equalHeader(s.block,h),'invalid_snapshot');
 const pool=address(s.poolAddress),t0=address(s.token0),t1=address(s.token1);
 assert(t0<t1&&pool!==t0&&pool!==t1&&s.feePips==='100','invalid_snapshot_identity');
 const spacing=integer(s.tickSpacing,1,16383,'invalid_spacing');
 const price=uint(s.sqrtPriceX96,(1n<<160n)-1n,'invalid_slot0_price'),L=uint(s.liquidity,MAX128,'invalid_liquidity');
 assert(L>0n,'zero_active_liquidity');tickPrice(s.tick,price,spacing);
 const lm=s.lmPool===null?null:typeof s.lmPool==='string'&&A.test(s.lmPool)?s.lmPool.toLowerCase():undefined;
 assert(lm!==undefined&&(s.venue==='pancakeswap-v3'||lm===null||/^0x0+$/.test(lm)),'invalid_lm_pool');
 assert(Array.isArray(s.bitmapWords)&&s.bitmapWords.length>0&&s.bitmapWords.length<=MAX_WORDS,'invalid_bitmap_words');
 const words=new Map(),ticks=new Map();
 for(const w of s.bitmapWords){
  const word=integer(w?.word,-32768,32767,'invalid_bitmap_word');
  assert(!words.has(word)&&Array.isArray(w.ticks)&&w.ticks.length<=256,'invalid_bitmap_word');
  const bits=uint(w.bitmap,MAX256,'invalid_bitmap',true);let rebuilt=0n;
  for(const t of w.ticks){
   const index=integer(t?.tick,MIN_TICK,MAX_TICK,'invalid_tick');
   assert(index%spacing===0&&wordOf(index,spacing)===word&&!ticks.has(index),'invalid_tick_position');
   const gross=uint(t.liquidityGross,MAX128,'invalid_tick_gross'),net=signed(t.liquidityNet);
   assert(gross>0n,'invalid_tick_gross');tickAmounts(gross,net,spacing);
   rebuilt|=mask(index,spacing);ticks.set(index,{gross,net});
  }
  assert(bits===rebuilt,'incomplete_or_conflicting_bitmap');words.set(word,bits);
 }
 assert(words.has(wordOf(s.tick,spacing)),'unknown_active_bitmap_word');
 return {pool,t0,t1,venue:s.venue,spacing,lm,price,tick:s.tick,L,words,ticks};
}
const common=[
 'event Mint(address sender,address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)',
 'event Burn(address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)'
];
const swap='event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick';
const abi={'uniswap-v3':new Interface([...common,swap+')']),'pancakeswap-v3':new Interface([...common,swap+',uint128 protocolFeesToken0,uint128 protocolFeesToken1)'])};
export function v3ReceiptSHA256({method,params,result}){return createHash('sha256').update(JSON.stringify({method,params,result})).digest('hex')}
function parseReceipt(r,h,pools){
 assert(r?.callerAttested===true&&typeof r.receiptSHA256==='string'&&D.test(r.receiptSHA256)&&r.method==='eth_getLogs'&&Array.isArray(r.params)&&r.params.length===1,'receipt_not_attested');
 const f=r.params[0];assert(f&&Object.keys(f).sort().join(',')==='address,blockHash'&&hash(f.blockHash)===h.hash&&Array.isArray(f.address)&&f.address.length===pools.size,'receipt_scope_mismatch');
 const addrs=f.address.map(address);assert(new Set(addrs).size===pools.size&&addrs.every(a=>pools.has(a)),'receipt_scope_mismatch');
 assert(Array.isArray(r.result)&&r.result.length<=MAX_LOGS,'invalid_log_array');
 assert(v3ReceiptSHA256(r)===r.receiptSHA256,'receipt_digest_mismatch');
 let lastLog=-1n,lastTx=-1n,lastTxHash=null;const txs=new Map(),logs=[];
 for(const l of r.result){
  assert(l&&l.removed===false&&hash(l.blockHash)===h.hash&&quantity(l.blockNumber,'invalid_log_block')===BigInt(h.number),'log_block_or_removed');
  const a=address(l.address),state=pools.get(a);assert(state,'unknown_log_pool');
  const index=quantity(l.logIndex,'invalid_log_index'),tx=quantity(l.transactionIndex,'invalid_transaction_index'),txhash=hash(l.transactionHash);
  assert(index>lastLog&&tx>=lastTx&&((tx===lastTx)===(txhash===lastTxHash)),'unordered_duplicate_or_conflicting_logs');
  assert(!txs.has(txhash)||txs.get(txhash)===tx,'conflicting_tx_hash');txs.set(txhash,tx);lastLog=index;lastTx=tx;lastTxHash=txhash;
  assert(Array.isArray(l.topics)&&l.topics.length>=1&&l.topics.length<=4&&l.topics.every(t=>typeof t==='string'&&H.test(t))&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{64}){1,7}$/i.test(l.data),'invalid_event_encoding');
  let event;
  try{
   const i=abi[state.venue];event=i.parseLog({topics:l.topics,data:l.data});if(!event)throw Error();
   const encoded=i.encodeEventLog(event.fragment,event.args);
   assert(encoded.data.toLowerCase()===l.data.toLowerCase()&&encoded.topics.length===l.topics.length&&encoded.topics.every((t,j)=>t.toLowerCase()===l.topics[j].toLowerCase()),'invalid_event_encoding');
  }catch{throw Error('unsupported_or_malformed_event')}
  logs.push({state,event});
 }
 return logs;
}
function knownWord(s,t){const w=wordOf(t,s.spacing);assert(s.words.has(w),'unknown_bitmap_word');return w}
function changeTick(s,t,grossDelta,netDelta){
 const w=knownWord(s,t),m=mask(t,s.spacing),before=s.ticks.get(t)||{gross:0n,net:0n};
 const gross=before.gross+grossDelta,net=before.net+netDelta;tickAmounts(gross,net,s.spacing);
 if(!gross){s.ticks.delete(t);s.words.set(w,s.words.get(w)&~m);}
 else{s.ticks.set(t,{gross,net});s.words.set(w,s.words.get(w)|m);}
}
function changePosition(s,e){
 const lo=Number(e.args.tickLower),hi=Number(e.args.tickUpper),delta=e.args.amount*(e.name==='Mint'?1n:-1n);
 integer(lo,MIN_TICK,MAX_TICK,'invalid_position_tick');integer(hi,MIN_TICK,MAX_TICK,'invalid_position_tick');
 assert(lo<hi&&lo%s.spacing===0&&hi%s.spacing===0&&delta>=-MAX127&&delta<=MAX127,'invalid_position_range');
 knownWord(s,lo);knownWord(s,hi);
 if(delta===0n){assert(e.name==='Burn','invalid_zero_mint');return;}
 changeTick(s,lo,delta,delta);changeTick(s,hi,delta,-delta);
 if(lo<=s.tick&&s.tick<hi)s.L+=delta;
 assert(s.L>0n&&s.L<=MAX128,'active_liquidity_out_of_range');
}
function changeSwap(s,e){
 const price=e.args.sqrtPriceX96,tick=Number(e.args.tick),L=e.args.liquidity;
 const inverse=tickPrice(tick,price,s.spacing);
 assert(L>0n&&L<=MAX128,'active_liquidity_out_of_range');
 const a0=e.args.amount0,a1=e.args.amount1;
 // Positive input with nonpositive output may occur at very small amounts.
 // Reject ambiguous all-zero swaps rather than inventing direction.
 const down=a0>0n&&a1<=0n,up=a1>0n&&a0<=0n;
 assert(down||up,'ambiguous_swap_direction');
 assert(down?price<=s.price&&tick<=s.tick:price>=s.price&&tick>=s.tick,'swap_direction_mismatch');
 const lo=Math.min(s.tick,tick),hi=Math.max(s.tick,tick);
 const first=knownWord(s,lo),last=knownWord(s,hi);
 assert(last-first<MAX_WORDS,'unknown_bitmap_word');
 for(let w=first;w<=last;w++)assert(s.words.has(w),'unknown_bitmap_word');
 // A changed price that lands on an exact swap step target takes
 // the tick transition even if the remaining input is then zero.
 // In the downward direction targets are initialized ticks or word starts;
 // other aligned ratios are ordinary inverse-TickMath results. A static
 // (price,tick) pair may persist after fee-only swaps or earlier burns.
 if(price!==s.price||tick!==s.tick){
  const boundary=price===sqrtPriceAtTick(inverse);
  const downwardTarget=boundary&&inverse%s.spacing===0&&
    (s.ticks.has(inverse)||bitOf(inverse,s.spacing)===0);
  assert(tick===(down&&downwardTarget?inverse-1:inverse),'swap_boundary_tick_mismatch');
 }
 // Apply liquidity changes in the actual traversal order. A final sum
 // cannot conceal impossible intermediate uint128 under/overflow.
 let expected=s.L;
 const crossed=[...s.ticks].filter(([i])=>lo<i&&i<=hi).sort((a,b)=>down?b[0]-a[0]:a[0]-b[0]);
 for(const [,v] of crossed){
  expected+=down?-v.net:v.net;
  assert(expected>=0n&&expected<=MAX128,'intermediate_liquidity_out_of_range');
 }
 assert(expected===L,'swap_liquidity_mismatch');
 s.price=price;s.tick=tick;s.L=L;
}
function format(s,h){
 const bitmapWords=[...s.words].sort((a,b)=>a[0]-b[0]).map(([word,bitmap])=>({word,bitmap:'0x'+bitmap.toString(16).padStart(64,'0'),ticks:[...s.ticks].filter(([t])=>wordOf(t,s.spacing)===word).sort((a,b)=>a[0]-b[0]).map(([tick,v])=>({tick,liquidityGross:String(v.gross),liquidityNet:String(v.net)}))}));
 return {poolAddress:s.pool,venue:s.venue,token0:s.t0,token1:s.t1,feePips:'100',tickSpacing:s.spacing,sqrtPriceX96:String(s.price),tick:s.tick,liquidity:String(s.L),bitmapWords,lmPool:s.lm,block:h};
}
function normalizedSnapshots(snapshots,h){
 assert(Array.isArray(snapshots)&&snapshots.length>0&&snapshots.length<=16,'invalid_snapshot_scope');const pools=new Map();
 for(const s of snapshots){const parsed=parseSnapshot(s,h);assert(!pools.has(parsed.pool),'duplicate_pool');pools.set(parsed.pool,parsed);}
 return pools;
}
// Receipt attestation is caller responsibility. A digest binds the provided
// bytes, not their provider origin or completeness. Empty logs are not proof.
export function projectV3AmountState({snapshots,anchorHeader,nextHeader,receipt}={}){
 try{
  const a=canonicalHeader(anchorHeader),b=canonicalHeader(nextHeader);
  assert(BigInt(b.number)===BigInt(a.number)+1n&&b.parentHash===a.hash&&b.timestampSeconds>=a.timestampSeconds,'noncontiguous_or_reorg');
  const pools=normalizedSnapshots(snapshots,a);const logs=parseReceipt(receipt,b,pools);
  for(const {state,event} of logs){if(event.name==='Swap')changeSwap(state,event);else changePosition(state,event);}
  const projected=[...pools.values()].map(s=>format(s,b));normalizedSnapshots(projected,b);
  return {status:'predicted_requires_independent_snapshot_verification',snapshots:projected,anchorHeader:a,nextHeader:b,receiptSHA256:receipt.receiptSHA256,eventCount:logs.length,reasonCodes:['provider_log_completeness_not_proven','requires_independent_snapshot_verification'],executable:false,currentVerified:false};
 }catch(e){return {status:'resync_required',snapshots:[],reasonCodes:[/^[a-z_]+$/.test(e.message)?e.message:'invalid_projection_input'],executable:false,currentVerified:false};}
}
// Compare ONLY the covered amount-state fields of two exact-header
// snapshots. Independent acquisition/identity is an external requirement.
export function compareV3AmountState({projection,independentSnapshots}={}){
 try{
  assert(projection?.status==='predicted_requires_independent_snapshot_verification'&&projection.currentVerified===false&&projection.executable===false,'invalid_projection');
  const h=canonicalHeader(projection.nextHeader),pred=normalizedSnapshots(projection.snapshots,h),observed=normalizedSnapshots(independentSnapshots,h);
  assert(pred.size===observed.size&&[...pred.keys()].every(a=>observed.has(a)),'snapshot_scope_mismatch');
  const rows=[...pred].map(([a,s])=>{const p=format(s,h),o=format(observed.get(a),h);const fields=Object.keys(p).filter(k=>JSON.stringify(p[k])!==JSON.stringify(o[k]));return {poolAddress:a,matched:fields.length===0,differingFields:fields};});
  return {status:rows.every(r=>r.matched)?'covered_amount_state_matches':'resync_required',rows,independentAcquisitionAttested:false,currentVerified:false,executable:false};
 }catch(e){return {status:'resync_required',rows:[],reasonCodes:[/^[a-z_]+$/.test(e.message)?e.message:'comparison_invalid'],currentVerified:false,executable:false};}
}
