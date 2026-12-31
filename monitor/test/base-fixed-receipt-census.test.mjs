import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {Interface,toBeHex} from 'ethers';
import {buildManifest,bytes,sha,START,observe,replay,projectReceiptBlockFixture} from '../base-fixed-receipt-census.mjs';
import {bloomForLogs,receiptTrieRoot} from '../base-receipt-root.mjs';
let m;
before(()=>{m=buildManifest()});
test('fixed first ten contiguous archived WSS hashes, 31 requests and 24 exact later-identified keys',()=>{
 assert.equal(m.heads.length,10);assert.equal(m.heads[0].number,'77428676');assert.equal(m.heads[9].number,'77428685');assert.equal(m.requests.length,31);assert.equal(m.limits.paceMs,1200);assert.equal(m.limits.minPaceMs,1190);
 for(let i=0;i<10;i++){
  const h=m.heads[i];if(i)assert.equal(h.parentHash,m.heads[i-1].hash);
  const [pre,r,post]=m.requests.slice(1+3*i,4+3*i);
  assert.deepEqual([pre.role,r.role,post.role],['pre_header','receipts','post_header']);
  assert.deepEqual(r.params,[h.hash]);
  assert.deepEqual(pre.params,post.params);
 }
 assert.equal(m.keys.length,24);assert.equal(m.scopeAddresses.length,21);
 assert.deepEqual(['weth_registry','stable_registry','aero_registry','v4_registry'].map(f=>m.keys.filter(k=>k.scopeFamily===f).length),[4,8,8,4]);
 assert.equal(m.historicalPoolIdentityVerified,false);assert.equal(m.wholeMarketCoverage,false);
});
const from='0x'+'12'.repeat(20),to='0x'+'34'.repeat(20),blockHash='0x'+'ab'.repeat(32),txHash='0x'+'cd'.repeat(32);
const event=(signature,args)=>{const abi=new Interface([signature]);return abi.encodeEventLog('Swap',args)};
function fixture(){
 const v3=m.keys.find(k=>k.swapKind==='v3'),basic=m.keys.find(k=>k.swapKind==='basic'),v4=m.keys.find(k=>k.swapKind==='v4'),cake=m.keys.find(k=>k.swapKind==='pancake');
 const rows=[
  [v3.address,event('event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)',[from,to,100n,-90n,1n,1n,-1])],
  [basic.address,event('event Swap(address indexed sender,address indexed to,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out)',[from,to,7n,0n,0n,6n])],
  [v4.address,event('event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)',[v4.key,from,-100n,90n,1n,1n,-1,100])],
  [cake.address,event('event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint128 protocolFeesToken0,uint128 protocolFeesToken1)',[from,to,100n,-90n,1n,1n,-1,0n,0n])],
  [v3.address,{topics:[v3.swapTopic],data:'0x00'}],
  [v3.address,{topics:['0x'+'44'.repeat(32)],data:'0x'}],
  [v4.address,event('event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)',['0x'+'99'.repeat(32),from,-100n,90n,1n,1n,-1,100])],
  ['0x'+'66'.repeat(20),{topics:['0x'+'55'.repeat(32)],data:'0x'}]
 ];
 const logs=rows.map(([address,e],i)=>({address,...e,blockHash,blockNumber:'0x1',transactionHash:txHash,transactionIndex:'0x0',logIndex:'0x'+i.toString(16),removed:false}));
 const r={type:'0x7e',status:'0x1',cumulativeGasUsed:'0x100',gasUsed:'0x100',depositNonce:'0x1',depositReceiptVersion:'0x1',blockHash,blockNumber:'0x1',transactionHash:txHash,transactionIndex:'0x0',logs,logsBloom:bloomForLogs(logs)};
 const receipts=[r],header={hash:blockHash,number:'0x1',transactions:[txHash],gasUsed:'0x100',logsBloom:r.logsBloom,receiptsRoot:receiptTrieRoot(receipts)};
 return {header,receipts};
}
test('fixture receipt content root, bloom, order and scope classify only canonical event shapes',()=>{
 const r=projectReceiptBlockFixture(fixture());assert.equal(r.fixture,true);assert.equal(r.receiptContentsCommitted,true);assert.equal(r.verifiedReceiptCount,1);assert.equal(r.verifiedLogCount,8);assert.equal(r.verifiedWatchedAddressLogCount,7);assert.equal(r.scopedEvents.length,6);assert.equal(r.canonicalSwapShapeCount,4);assert.equal(r.directionalSwapShapeCount,4);assert.equal(r.managerUnselectedLogs,1);
 assert.equal(r.scopedEvents.filter(x=>x.classification==='swap_topic_shape_unrecognized').length,1);assert.equal(r.scopedEvents.filter(x=>x.classification==='other_scoped_log').length,1);
 assert.equal(r.transactionBodyRootVerified,false);assert.equal(r.independentPriorScopedLogsMatched,false);
});
test('mutated receipt root, ordered indices, bloom and cumulative gas all fail closed',()=>{
 const cases=[x=>{x.header.receiptsRoot='0x'+'ff'.repeat(32)},x=>{x.receipts[0].logs[0].logIndex='0x5'},x=>{x.receipts[0].logsBloom=toBeHex(0,256)},x=>{x.header.gasUsed='0x101'}];
 for(const mutate of cases){const x=fixture();mutate(x);assert.throws(()=>projectReceiptBlockFixture(x))}
});
test('production observer cannot substitute synthetic headers or return a partial public census',async()=>{
 let t=Date.parse(START);
 const r=await observe(async q=>{t+=1;return {kind:'result',result:q.id===1?'0x2105':{hash:m.heads[0].hash,parentHash:m.heads[0].parentHash,number:'0x'+BigInt(m.heads[0].number).toString(16),timestamp:'0x'+m.heads[0].timestampSeconds.toString(16)}}},{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>t,wait:async ms=>{t+=ms}});
 assert.equal(r.requests,2);assert.equal(r.failure.reason,'header_reconstruction_mismatch');assert.equal(r.projection.rows,null);assert.equal(r.projection.completeReceiptCensus,false);assert.equal(r.projection.perKey,null);assert.deepEqual(replay(r,m,r.journal),r);
});

test('minimum observed inter-response pace stops before next origin when under 1190ms',async()=>{
 let t=Date.parse(START),calls=0;
 const r=await observe(async q=>{calls++;t+=1;return {kind:'result',result:'0x2105'}},{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>t,wait:async()=>{t+=1189}});
 assert.equal(calls,1);assert.equal(r.requests,1);assert.equal(r.failure.reason,'fixed_acquisition_incomplete');assert.equal(r.projection.rows,null);
});
