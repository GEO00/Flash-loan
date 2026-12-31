// Synthetic malformed-transition probes. No actual cohort data or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {projectV3AmountState,v3ReceiptSHA256} from '../v3-state-delta.mjs';
const hash=x=>'0x'+x.repeat(64),address=x=>'0x'+x.repeat(40);
const anchor={number:'100',hash:hash('a'),parentHash:hash('b'),timestampSeconds:1700000000},next={number:'101',hash:hash('c'),parentHash:hash('a'),timestampSeconds:1700000001};
const owner=address('5'),pool=address('3'),second=address('4');
const abi=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)','event Mint(address sender,address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)','event Burn(address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)']);
const snapshots=(rows=[],active='100',tick=0,price=sqrtPriceAtTick(tick),id=pool)=>{
 const words=new Map([[-1,{word:-1,bitmap:0n,ticks:[]}],[0,{word:0,bitmap:0n,ticks:[]}]]);
 for(const [tick,gross,net] of rows){const word=Math.floor(tick/256),bit=tick-word*256,w=words.get(word);w.bitmap|=1n<<BigInt(bit);w.ticks.push({tick,liquidityGross:String(gross),liquidityNet:String(net)});}
 return {poolAddress:id,venue:'uniswap-v3',token0:address('1'),token1:address('2'),feePips:'100',tickSpacing:1,sqrtPriceX96:String(price),tick,liquidity:active,lmPool:null,block:anchor,bitmapWords:[...words.values()].map(w=>({...w,bitmap:'0x'+w.bitmap.toString(16)}))};
};
const log=(name,args,i=0,id=pool)=>({...abi.encodeEventLog(name,args),address:id,blockHash:next.hash,blockNumber:'0x65',transactionHash:hash('d'),transactionIndex:'0x1',logIndex:'0x'+i.toString(16),removed:false});
const swap=(a0,a1,tick,price,L)=>log('Swap',[owner,owner,a0,a1,price,L,tick]);
const project=(ss,result)=>{const receipt={method:'eth_getLogs',params:[{blockHash:next.hash,address:ss.map(s=>s.poolAddress)}],result,callerAttested:true};receipt.receiptSHA256=v3ReceiptSHA256(receipt);return projectV3AmountState({snapshots:ss,anchorHeader:anchor,nextHeader:next,receipt});};
const refuse=(s,logs,reason)=>{const p=project(s,logs);assert.equal(p.status,'resync_required',JSON.stringify(p));assert.ok(p.reasonCodes.includes(reason),JSON.stringify(p));assert.deepEqual(p.snapshots,[]);};
test('negative liquidity at an intermediate crossing cannot be cancelled by a later inverse net',()=>{
 const s=snapshots([[-1,200,200],[-2,200,-200]],'100');
 refuse([s],[swap(100,-10,-3,sqrtPriceAtTick(-3)+1n,100)],'intermediate_liquidity_out_of_range');
});
test('downward resulting tick cannot stop before crossing a reached initialized boundary',()=>{
 const s=snapshots([[-1,20,20]]);
 refuse([s],[swap(100,-10,-1,sqrtPriceAtTick(-1),100)],'swap_boundary_tick_mismatch');
});
test('one-below-inverse tick is not valid at arbitrary uninitialized non-word boundary',()=>{
 const s=snapshots();
 refuse([s],[swap(100,-10,-2,sqrtPriceAtTick(-1),100)],'swap_boundary_tick_mismatch');
});
test('upward price change cannot end on one-below-inverse tick',()=>{
 const s=snapshots([[1,20,-20]]);
 refuse([s],[swap(-10,100,0,sqrtPriceAtTick(1),100)],'swap_boundary_tick_mismatch');
});
test('valid downward exact initialization and arbitrary price-boundary stops stay possible',()=>{
 const s=snapshots([[-1,20,20]]);
 assert.equal(project([s],[swap(100,-10,-2,sqrtPriceAtTick(-1),80)]).status,'predicted_requires_independent_snapshot_verification');
 assert.equal(project([snapshots()],[swap(100,-10,-1,sqrtPriceAtTick(-1),100)]).status,'predicted_requires_independent_snapshot_verification');
});
test('same-tx cross-pool order, Mint/Burn aggregate underflow, malformed receipt all preserve atomicity',()=>{
 const s=snapshots(),other=snapshots([], '400',0,sqrtPriceAtTick(0),second);
 const mint=log('Mint',[owner,owner,-3,3,20,1,1]),burn=log('Burn',[owner,-3,3,20,1,1],1,second);
 refuse([s,other],[mint,burn],'invalid_tick_liquidity');
 const valid=project([s,other],[mint,log('Mint',[owner,owner,-4,4,30,1,1],1,second)]);
 assert.deepEqual(valid.snapshots.map(x=>x.liquidity),['120','430']);
 assert.equal(s.liquidity,'100');assert.equal(other.liquidity,'400');
});
