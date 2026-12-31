import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface } from 'ethers';
import { V4_MANAGER,V4_KEYS,V4_TOKENS } from '../v4-identity-state.mjs';
import { sqrtPriceAtTick } from '../v3-local-quote.mjs';
import { V4_EVENT_TOPICS,V4_EVENT_POOL_IDS,decodeV4EventLog,decodeV4EventLogs,normalizeV4Range,summarizeV4Events } from '../v4-event-decoder.mjs';

// Mock evidence only; fixtures are not historical event receipts.
const abi = new Interface([
 'event Initialize(bytes32 indexed id,address indexed currency0,address indexed currency1,uint24 fee,int24 tickSpacing,address hooks,uint160 sqrtPriceX96,int24 tick)',
 'event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)',
 'event ModifyLiquidity(bytes32 indexed id,address indexed sender,int24 tickLower,int24 tickUpper,int256 liquidityDelta,bytes32 salt)',
 'event Donate(bytes32 indexed id,address indexed sender,uint256 amount0,uint256 amount1)',
 'event ProtocolFeeUpdated(bytes32 indexed id,uint24 protocolFee)'
]);
const lo=77556034, hi=lo+9, range={fromBlock:lo,toBlock:hi};
const hash=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const q=n=>'0x'+BigInt(n).toString(16);
const sender='0x'+'12'.repeat(20), salt=hash(99);
function raw(event,args,{block=lo,index=0,tx=0,...extra}={}){
 const encoded=abi.encodeEventLog(event,args);
 return {address:V4_MANAGER,removed:false,blockNumber:q(block),blockHash:hash(block),transactionIndex:q(tx),transactionHash:hash(BigInt(block)*1000n+BigInt(tx)),logIndex:q(index),...encoded,...extra};
}
function swap(k=V4_KEYS[0],a0=-100n,a1=200n,options={},tick=0,fee=k.fee,sqrt=sqrtPriceAtTick(0)){
 return raw('Swap',[k.poolId,sender,a0,a1,sqrt,10n,tick,fee],options);
}
function init(k=V4_KEYS[0],overrides=[]){
 const args=[k.poolId,k.currency0,k.currency1,k.fee,k.tickSpacing,k.hooks,sqrtPriceAtTick(0),0];
 for(const [i,value] of overrides)args[i]=value;
 return raw('Initialize',args);
}
function packed(k=V4_KEYS[0],p=1000n+(1000n<<12n)){
 return raw('ProtocolFeeUpdated',[k.poolId,p]);
}
const decode=r=>decodeV4EventLog(r,range);
test('fixed filters match independent ABI and all four keys',()=>{
 assert.deepEqual(V4_EVENT_TOPICS,['Initialize','Swap','ModifyLiquidity','Donate','ProtocolFeeUpdated'].map(n=>abi.getEvent(n).topicHash));
 assert.deepEqual(V4_EVENT_POOL_IDS,V4_KEYS.map(k=>k.poolId));
});
test('all five events decode canonical fields and distinct attribution',()=>{
 const key=V4_KEYS[0];
 assert.equal(decode(init()).fields.currency1,V4_TOKENS.USDC);
 assert.deepEqual(decode(raw('ModifyLiquidity',[key.poolId,sender,-10,10,-123n,salt])).fields,{sender,tickLower:'-10',tickUpper:'10',liquidityDelta:'-123',salt});
 assert.deepEqual(decode(raw('Donate',[key.poolId,sender,123n,456n])).fields,{sender,amount0:'123',amount1:'456'});
 assert.deepEqual(decode(packed()).fields,{protocolFeePacked:'4097000',protocolFeeZeroForOnePips:'1000',protocolFeeOneForZeroPips:'1000'});
 assert.equal(decode(swap()).fields.amount0,'-100');
});
test('caller signs, native amount and USDC currency order retained',()=>{
 for(const k of V4_KEYS){
  const usdc0=k.currency0===V4_TOKENS.USDC;
  for(const [a0,a1] of [[-123n,456n],[123n,-456n]]){
   const row=decode(swap(k,a0,a1));const signed=usdc0?a0:a1;
   assert.equal(row.usdcDeltaUnits,String(signed));
   assert.equal(row.swapClassification,signed<0?'usdc_input':'usdc_output');
  }
 }
 for(const [a0,a1] of [[0n,-100n],[10n,100n],[-10n,-100n],[0n,0n]]){
  const row=decode(swap(V4_KEYS[0],a0,a1));assert.equal(row.swapClassification,'unclassified');assert.equal(row.usdcDeltaUnits,String(a1));
 }
});
test('range bounds, raw identity, topic count and canonical quantities fail closed',()=>{
 const r=swap();
 for(const extra of [{address:sender},{removed:true},{removed:undefined},{blockHash:hash(0)},{transactionHash:'0x1'},{blockNumber:q(lo-1)},{blockNumber:'0x0'+q(lo).slice(2)},{transactionIndex:1},{logIndex:'0x01'},{topics:[...r.topics,hash(4)]},{topics:[hash(1),...r.topics.slice(1)]},{topics:[r.topics[0],hash(2),r.topics[2]]},{data:r.data+'00'}]){
  assert.throws(()=>decode({...r,...extra}));
 }
 assert.throws(()=>decodeV4EventLogs([], {fromBlock:lo,toBlock:hi+1}));
 assert.throws(()=>decodeV4EventLogs([], {fromBlock:lo-1,toBlock:lo}));
 assert.throws(()=>decodeV4EventLogs(new Array(1025).fill(r),range));
});
test('signed and narrow field padding and indexed address malleability fail',()=>{
 const r=swap();
 const badSender=[...r.topics];badSender[2]='0x01'+badSender[2].slice(4);
 assert.throws(()=>decode({...r,topics:badSender}));
 // A negative int128 must sign-extend through all 32 ABI bytes.
 assert.throws(()=>decode({...r,data:'0x00'+r.data.slice(4)}));
 // sqrt uint160 must not carry high bits.
 const pos=2+64*2;assert.throws(()=>decode({...r,data:r.data.slice(0,pos)+'01'+r.data.slice(pos+2)}));
});
test('Initialize key and legal tick/sqrt relation enforced',()=>{
 for(const x of [[1,sender],[2,sender],[3,999],[4,10],[5,sender],[6,0n],[7,-1]])assert.throws(()=>decode(init(V4_KEYS[0],[x])));
 const k=V4_KEYS[1];const exact=sqrtPriceAtTick(-10);
 assert.equal(decode(swap(k,-2n,3n,{},-11,k.fee,exact)).fields.tick,'-11');
 assert.throws(()=>decode(swap(k,2n,-3n,{},-11,k.fee,exact)));
 assert.throws(()=>decode(swap(k,-2n,3n,{},-10,k.fee,sqrtPriceAtTick(-9))));
 assert.throws(()=>decode(swap(k,-2n,3n,{},-9,k.fee,exact)));
 assert.throws(()=>decode(swap(k,-2n,3n,{},-10,k.fee,0n)));
});
test('event-specific fee, spacing, limits and protocol directions enforced',()=>{
 for(const k of V4_KEYS){
  const max=k.fee+1000-Math.floor(k.fee*1000/1000000);
  assert.equal(decode(swap(k,-1n,1n,{},0,max)).fields.feePips,String(max));
  assert.throws(()=>decode(swap(k,-1n,1n,{},0,max+1)));
  assert.throws(()=>decode(swap(k,-1n,1n,{},0,k.fee-1)));
 }
 const k=V4_KEYS[1];
 for(const [l,u] of [[-11,10],[-10,11],[10,10],[20,10],[-887280,10],[-10,887280]])assert.throws(()=>decode(raw('ModifyLiquidity',[k.poolId,sender,l,u,10n,salt])));
 assert.throws(()=>decode(packed(k,1001n)));
 assert.throws(()=>decode(packed(k,1001n<<12n)));
});
test('canonical timeline rejects duplicate identity and conflicting hashes',()=>{
 const a=swap(V4_KEYS[0],-1n,1n,{index:1,tx:1}), b=swap(V4_KEYS[1],-1n,1n,{index:2,tx:1});
 assert.deepEqual(normalizeV4Range([b,a],lo,hi).map(r=>r.logIndex),['1','2']);
 assert.throws(()=>normalizeV4Range([a,a],lo,hi));
 assert.throws(()=>normalizeV4Range([a,{...b,logIndex:a.logIndex}],lo,hi));
 assert.throws(()=>normalizeV4Range([a,{...b,blockHash:hash(123)}],lo,hi));
 assert.throws(()=>normalizeV4Range([a,{...b,transactionHash:hash(123)}],lo,hi));
 assert.throws(()=>normalizeV4Range([a,{...b,transactionIndex:q(0),transactionHash:hash(123)}],lo,hi));
 assert.throws(()=>normalizeV4Range([a,{...b,transactionIndex:q(2)}],lo,hi));
 assert.throws(()=>normalizeV4Range([a,{...b,blockNumber:q(lo+1),blockHash:hash(lo+1)}],lo,hi));
 assert.throws(()=>normalizeV4Range(Array.from({length:257},(_,i)=>swap(V4_KEYS[0],-1n,1n,{index:i})),lo,hi));
});
test('all keys and denominators preserved; absolute signed rank independent of economics',()=>{
 const keys=V4_KEYS;
 const rows=normalizeV4Range([
  swap(keys[0],-1n,100n,{index:0,tx:0}),
  swap(keys[0],1n,-100n,{index:1,tx:1}),
  swap(keys[0],1n,99999999n,{index:2,tx:1}),
  swap(keys[0],1n,-50n,{index:3,tx:2}),
  raw('Donate',[keys[1].poolId,sender,1n,2n],{index:4,tx:2}),
  swap(keys[2],-200n,1n,{index:5,tx:3})
 ],lo,hi);
 const summary=summarizeV4Events([...rows].reverse());
 assert.equal(summary.totalEvents,6);
 assert.equal(summary.pools.length,4);
 const p=summary.pools[0];
 assert.deepEqual(p.eventCounts,{Initialize:0,Swap:4,ModifyLiquidity:0,Donate:0,ProtocolFeeUpdated:0});
 assert.equal(p.classifiedSwapCount,3);assert.equal(p.unclassifiedSwapCount,1);
 assert.equal(p.usdcInputCount,2);assert.equal(p.usdcOutputCount,1);
 assert.equal(p.usdcInputAbsUnits,'150');assert.equal(p.usdcOutputAbsUnits,'100');assert.equal(p.usdcNetClassifiedUnits,'-50');
 assert.equal(p.selectedAnchor.logIndex,'0');assert.equal(p.selectedAnchor.usdcDeltaUnits,'100');
 assert.equal(summary.pools[1].selectedAnchor,null);assert.equal(summary.pools[2].selectedAnchor.usdcDeltaUnits,'-200');assert.equal(summary.pools[3].selectedAnchor,null);
 assert.throws(()=>summarizeV4Events([{...rows[0],usdcDeltaUnits:'888'}]));
 assert.throws(()=>summarizeV4Events([rows[0],rows[0]]));
 assert.throws(()=>summarizeV4Events(normalizeV4Range([init(),{...init(),logIndex:q(1)}],lo,hi)));
 assert.throws(()=>summarizeV4Events(new Array(8193)));
});
