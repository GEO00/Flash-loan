import test from 'node:test';
import assert from 'node:assert/strict';
import {id,AbiCoder,keccak256} from 'ethers';
import {buildManifest,observe,replay,bytes,sha,journalBytes,START,END,LIMITS,nextRequest,reconstructPublishedHeaderHash,classifyLog} from '../base-published-arb-cases.mjs';
const q=n=>'0x'+BigInt(n).toString(16),z=n=>'0x'+'00'.repeat(n),fill=(n,v)=>'0x'+v.repeat(n);
const addr=fill(20,'ab'),other=fill(20,'cd'),topicAddr=a=>z(12)+a.slice(2),coder=AbiCoder.defaultAbiCoder();
const transfer=id('Transfer(address,address,uint256)'),v3=id('Swap(address,address,int256,int256,uint160,uint128,int24)');
function bloom(values){let b=0n;for(const v of values){const x=keccak256(v).slice(2);for(let i=0;i<12;i+=4)b|=1n<<BigInt(parseInt(x.slice(i,i+4),16)&2047)}return '0x'+b.toString(16).padStart(512,'0')}
function fixture(m,{distinct=false}={}){
 const blocks=[],txs=[],receipts=[];
 for(let i=0;i<m.cases.length;i++){
  const g=distinct?i:Math.floor(i/2),ix=distinct?0:i%2,c=m.cases[i],blockNumber=q(15000000+g);
  const logs=i===0?[{address:addr,topics:[transfer,topicAddr(addr),topicAddr(other)],data:coder.encode(['uint256'],[42n])},{address:other,topics:[v3,topicAddr(addr),topicAddr(other)],data:coder.encode(['int256','int256','uint160','uint128','int24'],[-1n,2n,3n,4n,-5])},{address:addr,topics:[id('Unknown(uint256)')],data:coder.encode(['uint256'],[7n])}]:[];
  const rb=bloom(logs.flatMap(l=>[l.address,...l.topics]));
  if(!blocks[g])blocks[g]={number:blockNumber,parentHash:fill(32,'01'),sha3Uncles:fill(32,'02'),miner:addr,stateRoot:fill(32,'03'),transactionsRoot:fill(32,'04'),receiptsRoot:fill(32,'05'),logsBloom:z(256),difficulty:'0x0',gasLimit:q(30000000),gasUsed:q(100000),timestamp:q(1710000000+g),extraData:'0x',mixHash:fill(32,'07'),nonce:z(8),baseFeePerGas:'0x1',withdrawalsRoot:fill(32,'08'),blobGasUsed:'0x0',excessBlobGas:'0x0',parentBeaconBlockRoot:fill(32,'09'),transactions:[]};
  const h=blocks[g];h.transactions.push(c.transactionHash);h.logsBloom='0x'+(BigInt(h.logsBloom)|BigInt(rb)).toString(16).padStart(512,'0');
  txs[i]={hash:c.transactionHash,blockNumber,transactionIndex:q(ix),from:addr,to:other};
  receipts[i]={transactionHash:c.transactionHash,blockNumber,transactionIndex:q(ix),status:i===10?'0x0':'0x1',gasUsed:'0x5208',effectiveGasPrice:'0x7',logsBloom:rb,logs};
 }
 for(const h of blocks)h.hash=reconstructPublishedHeaderHash(h);
 for(let i=0;i<txs.length;i++){
  const h=blocks[distinct?i:Math.floor(i/2)],t=txs[i],r=receipts[i];t.blockHash=r.blockHash=h.hash;
  r.logs=r.logs.map((l,k)=>({...l,blockHash:h.hash,blockNumber:r.blockNumber,transactionHash:r.transactionHash,transactionIndex:r.transactionIndex,logIndex:q(k),removed:false}));
 }
 return {blocks,txs,receipts};
}
function run(m,mutate,{distinct=false}={}){
 const f=fixture(m,{distinct});let time=Date.parse(START)+10,calls=0;const observed=[];
 const rpc=async request=>{
  calls++;const {id,method,params}=request;let x;
  if(method==='eth_chainId')x='0x2105';
  else if(method==='eth_getTransactionByHash')x=f.txs.find(t=>t.hash===params[0]);
  else if(method==='eth_getTransactionReceipt')x=f.receipts.find(r=>r.transactionHash===params[0]);
  else if(method==='eth_getBlockByNumber')x=f.blocks.find(h=>h.number===params[0]);
  else throw Error('unexpected method');
  assert.ok(x);x=structuredClone(x);x=mutate?mutate(request,x,f):x;
  return {kind:'result',result:x};
 };
 return observe(rpc,{m,approvedSHA:sha(bytes(m)),now:()=>time,wait:async ms=>{time+=ms},fixture:true,onJournal:x=>observed.push(x)}).then(a=>({a,calls,observed}));
}
test('independent exact fixture, dynamic six unique blocks, raw logs retained and replay',async()=>{
 const m=buildManifest();assert.equal(m.cases.length,11);assert.equal(m.requests.length,23);
 const {a,calls}=await run(m);assert.equal(calls,35);assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.status,'observed_published_case_receipts_only');assert.equal(a.projection.caseCount,11);assert.equal(a.projection.uniqueBlocks,6);assert.equal(a.projection.caseRows[0].receipt.logs.length,3);assert.deepEqual(a.projection.caseRows[0].rawLogCounts,{transfer_erc20_layout:1,swap_v3_signature_layout:1,unknown_event:1});assert.equal(a.projection.caseRows[0].receipt.logs[1].classification.tick,'-5');assert.equal(a.projection.caseRows[10].receipt.status,'0');assert.equal(a.netProfitDetermined,false);assert.deepEqual(replay(a,m),a);
});
test('maximum 45 calls, all pre then all post, exact case order',async()=>{
 const m=buildManifest(),{a,calls}=await run(m,null,{distinct:true});assert.equal(calls,45);assert.equal(a.projection.uniqueBlocks,11);assert.equal(a.journal.slice(23,34).every(x=>x.role==='header_pre'),true);assert.equal(a.journal.slice(34).every(x=>x.role==='header_post'),true);
});
test('terminal mismatch withholds whole projection; no subsequent read',async()=>{
 const m=buildManifest(),{a,calls}=await run(m,(s,x)=>s.id===30?{...x,hash:fill(32,'aa')}:x);assert.equal(calls,30);assert.equal(a.projection,null);assert.equal(a.failure.reason,'header_mismatch');assert.deepEqual(replay(a,m),a);
});
test('receipt bloom mismatch, wrong tx index, and conflicting same-block hash fail closed',async()=>{
 const m=buildManifest();
 for(const [id,mutate,reason] of [[3,x=>({...x,logsBloom:z(256)}),'receipt_bloom_mismatch'],[3,x=>({...x,transactionIndex:'0xf'}),'receipt_mismatch'],[3,x=>({...x,status:'0x0'}),'receipt_mismatch']]){
  const {a,calls}=await run(m,(s,x)=>s.id===id?mutate(x):x);assert.equal(calls,id);assert.equal(a.projection,null);assert.equal(a.failure.reason,reason);
 }
 const {a,calls}=await run(m,(s,x)=>s.id===4||s.id===5?{...x,blockHash:fill(32,'ff')}:x);assert.equal(calls,5);assert.equal(a.failure.reason,'transaction_block_conflict');
});
test('strict signature only, malformed ABI retained unclassified; old header fork gaps rejected',()=>{
 assert.equal(classifyLog({topics:[transfer,topicAddr(addr),topicAddr(other)],data:'0x'}).kind,'recognized_topic_unclassified_layout');
 assert.equal(classifyLog({topics:[v3,topicAddr(addr),topicAddr(other)],data:coder.encode(['int256','int256','uint160','uint128','int24'],[1n,-2n,3n,4n,-5])}).kind,'swap_v3_signature_layout');
 const f=fixture(buildManifest()),h=structuredClone(f.blocks[0]),hash20=reconstructPublishedHeaderHash(h);h.requestsHash=fill(32,'11');assert.notEqual(reconstructPublishedHeaderHash(h),hash20);delete h.blobGasUsed;assert.throws(()=>reconstructPublishedHeaderHash(h),/header_reconstruction_mismatch/);
});
test('tampered archive, manifest, excessive timing and wrong chain refused',async()=>{
 const m=buildManifest(),{a}=await run(m);const bad=structuredClone(a);bad.projection.caseRows[0].receipt.logs=[];
 assert.throws(()=>replay(bad,m),/archive_replay_mismatch/);
 const j=structuredClone(a.journal.slice(0,2));j[1].startedAt=j[0].finishedAt;assert.throws(()=>nextRequest(j,a.startedAt,a.finishedAt),/journal_timing/);
 const {a:w,calls}=await run(m,(s,x)=>s.id===1?'0x1':x);assert.equal(calls,1);assert.equal(w.failure.reason,'wrong_chain');
 await assert.rejects(observe(async()=>{throw Error('never')},{m:{...m,chainId:1},approvedSHA:sha(bytes(m)),now:()=>Date.parse(START)}),/manifest_scope/);
});
