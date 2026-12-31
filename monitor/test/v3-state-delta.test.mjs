import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
import {projectV3AmountState,compareV3AmountState,v3ReceiptSHA256} from '../v3-state-delta.mjs';
// Entire fixture is synthetic; no chain access or real observation.
const h=x=>'0x'+x.repeat(64),a=x=>'0x'+x.repeat(40);
const anchor={number:'100',hash:h('a'),parentHash:h('b'),timestampSeconds:1700000000},next={number:'101',hash:h('c'),parentHash:h('a'),timestampSeconds:1700000001};
const t0=a('1'),t1=a('2'),pool=a('3'),pancake=a('4'),owner=a('5');
const u=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)','event Mint(address sender,address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)','event Burn(address indexed owner,int24 indexed tickLower,int24 indexed tickUpper,uint128 amount,uint256 amount0,uint256 amount1)']);
const p=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint128 protocolFeesToken0,uint128 protocolFeesToken1)']);
function snapshot(venue='uniswap-v3',id=pool){
 return {poolAddress:id,venue,token0:t0,token1:t1,feePips:'100',tickSpacing:1,sqrtPriceX96:String(sqrtPriceAtTick(0)),tick:0,liquidity:'1000',lmPool:null,block:anchor,bitmapWords:[
 {word:-1,bitmap:'0x'+(1n<<255n).toString(16),ticks:[{tick:-1,liquidityGross:'100',liquidityNet:'100'}]},
 {word:0,bitmap:'0x2',ticks:[{tick:1,liquidityGross:'100',liquidityNet:'-100'}]}
 ]};
}
function log(name,args,i=0,contract=pool,iface=u){
 const e=iface.encodeEventLog(iface.getEvent(name),args);
 return {...e,address:contract,blockHash:next.hash,blockNumber:'0x65',transactionHash:h('d'),transactionIndex:'0x1',logIndex:'0x'+i.toString(16),removed:false};
}
function receipt(logs,addresses=[pool]){
 const r={method:'eth_getLogs',params:[{blockHash:next.hash,address:addresses}],result:logs,callerAttested:true};return {...r,receiptSHA256:v3ReceiptSHA256(r)};
}
function proj(logs,snapshots=[snapshot()],r=receipt(logs,snapshots.map(s=>s.poolAddress)),b=next){return projectV3AmountState({snapshots,anchorHeader:anchor,nextHeader:b,receipt:r})}
const ok=r=>{assert.equal(r.status,'predicted_requires_independent_snapshot_verification',JSON.stringify(r));assert.equal(r.currentVerified,false);assert.equal(r.executable,false);return r.snapshots[0]};
const fail=(r,reason)=>{assert.equal(r.status,'resync_required',JSON.stringify(r));assert.deepEqual(r.snapshots,[]);assert.ok(r.reasonCodes.includes(reason),JSON.stringify(r))};
test('empty attested whole-address receipt yields prediction only; independent normalized fields compare',()=>{
 const r=proj([]),s=ok(r);assert.deepEqual(s.block,next);assert.equal(s.liquidity,'1000');assert.equal(r.eventCount,0);
 const observed={...snapshot(),block:next};
 assert.equal(compareV3AmountState({projection:r,independentSnapshots:[observed]}).status,'covered_amount_state_matches');
 const mismatch=compareV3AmountState({projection:r,independentSnapshots:[{...observed,liquidity:'1001'}]});
 assert.equal(mismatch.status,'resync_required');assert.deepEqual(mismatch.rows[0].differingFields,['liquidity']);
 assert.equal(mismatch.currentVerified,false);
});
test('swap direction and actual liquidity-net crossing, protocol-specific ABIs',()=>{
 const down=log('Swap',[owner,owner,10,-8,sqrtPriceAtTick(-2),900,-2]);
 const s=ok(proj([down]));assert.equal(s.tick,-2);assert.equal(s.liquidity,'900');
 const up=log('Swap',[owner,owner,-8,10,sqrtPriceAtTick(1),900,1,0,1],0,pancake,p);
 const r=proj([up],[snapshot('pancakeswap-v3',pancake)]);assert.equal(ok(r).tick,1);
 fail(proj([down],[snapshot('pancakeswap-v3',pool)]),'unsupported_or_malformed_event');
 fail(proj([log('Swap',[owner,owner,10,-8,sqrtPriceAtTick(-2),901,-2])]),'swap_liquidity_mismatch');
 fail(proj([log('Swap',[owner,owner,-8,10,sqrtPriceAtTick(-2),900,-2])]),'swap_direction_mismatch');
 fail(proj([log('Swap',[owner,owner,10,-8,sqrtPriceAtTick(-300),900,-300])]),'unknown_bitmap_word');
});
test('in-range Mint and Burn initialize/clear signed bitmap rows, update active liquidity, leave original unchanged',()=>{
 const s=snapshot();const mint=log('Mint',[owner,owner,-3,3,200,2,2],0),burn=log('Burn',[owner,-3,3,200,2,2],1);
 const m=ok(proj([mint],[s]));assert.equal(m.liquidity,'1200');
 assert.deepEqual(m.bitmapWords[0].ticks.find(t=>t.tick===-3),{tick:-3,liquidityGross:'200',liquidityNet:'200'});
 assert.equal(BigInt(m.bitmapWords[0].bitmap),(1n<<255n)|(1n<<253n));
 assert.deepEqual(m.bitmapWords[1].ticks.find(t=>t.tick===3),{tick:3,liquidityGross:'200',liquidityNet:'-200'});
 const b=ok(proj([mint,burn],[s]));assert.equal(b.liquidity,'1000');
 assert.equal(b.bitmapWords[0].ticks.length,1);assert.equal(b.bitmapWords[1].ticks.length,1);assert.equal(s.liquidity,'1000');assert.equal(s.bitmapWords[0].ticks.length,1);
 fail(proj([burn],[s]),'invalid_tick_liquidity');
 fail(proj([log('Mint',[owner,owner,-300,3,200,2,2])]),'unknown_bitmap_word');
});
test('out-of-range position keeps active liquidity and independently matched result; boundary downward tick convention',()=>{
 const s=ok(proj([log('Mint',[owner,owner,2,3,200,2,2])]));
 assert.equal(s.liquidity,'1000');assert.equal(s.bitmapWords[1].ticks.length,3);
 assert.equal(ok(proj([log('Swap',[owner,owner,10,-8,sqrtPriceAtTick(-1),900,-2])])).tick,-2);
});
test('reject incomplete, filtered, unbound, out-of-order, duplicate, removed, wrong-block, unknown event and unknown pool receipts',()=>{
 const l=log('Mint',[owner,owner,-3,3,200,2,2]);
 fail(proj([],[snapshot()],{...receipt([]),callerAttested:false}),'receipt_not_attested');
 fail(proj([],[snapshot()],{...receipt([]),receiptSHA256:'0'.repeat(64)}),'receipt_digest_mismatch');
 const filtered=receipt([]);filtered.params[0].topics=[];filtered.receiptSHA256=v3ReceiptSHA256(filtered);fail(proj([],[snapshot()],filtered),'receipt_scope_mismatch');
 fail(proj([],[snapshot()],receipt([],[])),'receipt_scope_mismatch');
 fail(proj([],[snapshot()],receipt([]),{...next,parentHash:h('e')}),'noncontiguous_or_reorg');
 fail(proj([],[snapshot()],receipt([]),{...next,number:'102'}),'noncontiguous_or_reorg');
 fail(proj([l,l]),'unordered_duplicate_or_conflicting_logs');
 fail(proj([{...l,removed:true}]),'log_block_or_removed');
 fail(proj([{...l,blockHash:h('e')}]),'log_block_or_removed');
 fail(proj([{...l,address:pancake}]),'unknown_log_pool');
 fail(proj([{...l,topics:[h('e'),...l.topics.slice(1)]}]),'unsupported_or_malformed_event');
 fail(proj([{...l,data:l.data+'00'.repeat(32)}]),'unsupported_or_malformed_event');
 const bad=structuredClone(snapshot());bad.bitmapWords[0].ticks=[];fail(proj([],[bad]),'incomplete_or_conflicting_bitmap');
});
