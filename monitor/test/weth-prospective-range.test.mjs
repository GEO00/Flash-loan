import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {buildDeclaration,bytes,createScope,acquire,replayEvidence,normalizedRange,selectStrata} from '../weth-prospective-range.mjs';
import {buildRunnerManifest,privateTransport} from '../weth-prospective-range-runner.mjs';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
const d=buildDeclaration(), manifest=buildRunnerManifest(), root=new URL('../../docs/evidence/',import.meta.url);
const prior=JSON.parse(gunzipSync(fs.readFileSync(new URL('base-2026-12-31-v3-shock-range-parity-result.json.gz',root))));
const template=prior.journal.find(r=>r.method==='eth_getBlockByNumber').result;
const T=Date.parse('2026-12-31T06:54:00.000Z'),L=77600000n,q=n=>'0x'+BigInt(n).toString(16);
const headers=new Map();let parent='0x'+'ab'.repeat(32);
for(let n=L-311n;n<=L;n++){
 const h={...template,parentHash:parent,number:q(n),timestamp:q(BigInt(T/1000)-(L-n)/5n),logsBloom:'0x'+'ff'.repeat(256)};
 h.hash=reconstructHeaderHash(h);headers.set(String(n),h);parent=h.hash;
}
const standard=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const sender='0x'+'12'.repeat(20),recipient='0x'+'34'.repeat(20);
function log(n,delta,index=0){
 const e=standard.encodeEventLog(standard.getEvent('Swap'),[sender,recipient,delta>0n?-1n:1n,delta,1n<<96n,100n,0]);
 return {address:d.addresses[0],blockHash:headers.get(String(n)).hash,blockNumber:q(n),transactionHash:'0x'+String(index+1).padStart(64,'0'),logIndex:q(index),transactionIndex:q(index),removed:false,topics:e.topics,data:e.data};
}
const events=[log(L-301n,2000000000n),log(L-200n,-2500000000n),log(L-99n,1500000000n),log(L-50n,-1000000000n)];
function fixture({logs=events,mutate}={}){
 let now=T,calls=[];const rpc=async req=>{
  calls.push(req);now+=1;let value;
  if(req.method==='eth_chainId')value='0x2105';
  else if(req.method==='eth_getBlockByNumber')value=structuredClone(headers.get(req.params[0]==='latest'?String(L):String(BigInt(req.params[0]))));
  else if(req.method==='eth_getLogs'){
   const p=req.params[0];value=logs.filter(x=>p.blockHash?x.blockHash===p.blockHash:BigInt(x.blockNumber)>=BigInt(p.fromBlock)&&BigInt(x.blockNumber)<=BigInt(p.toBlock));
   value=structuredClone(value);
  }else throw Error('unexpected');
  return mutate?mutate(req,value,calls):value;
 };
 return {rpc,now:()=>now,wait:async ms=>{now+=ms},calls};
}
test('frozen source and timed range derives exactly 47 requests, retains all 1200 cells and exact anchors',async()=>{
 assert.equal(fs.readFileSync(new URL('base-2026-12-31-weth-prospective-range-declaration.json',root),'utf8'),bytes(d).toString());
 assert.equal(fs.readFileSync(new URL('base-2026-12-31-weth-prospective-range-runner-manifest.json',root),'utf8'),bytes(manifest).toString());
 const f=fixture(),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
 assert.equal(a.status,'observed_historical_range_flow_only');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.requests,47);
 assert.equal(a.projection.blocks.length,300);assert.equal(a.projection.blocks.flatMap(x=>x.cells).length,1200);
 assert.equal(a.projection.returnedLogCount,4);assert.equal(a.projection.exactAnchorsReconciled,2);
 assert.deepEqual(a.projection.selection.map(x=>[x.sign,x.selected?.blockNumber]),[['positive',String(L-301n)],['negative',String(L-200n)]]);
 assert.equal(f.calls.filter(x=>x.params[0]==='latest').length,1);
 assert.equal(a.providerCompletenessProven,false);assert.equal(a.currentVerified,false);assert.equal(a.executable,false);
 assert.deepEqual(replayEvidence(a,d),a);
});
test('empty and one-sign strata preserve denominator; no replacement or extra requests',async()=>{
 for(const [logs,expected,anchors] of [[[],37,0],[[events[0]],42,1],[[log(L-301n,2000000000n),log(L-301n,-3000000000n,1)],42,1]]){
  const f=fixture({logs}),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
  assert.equal(a.status,'observed_historical_range_flow_only');assert.equal(a.requests,expected);assert.equal(a.projection.exactAnchorsReconciled,anchors);assert.equal(a.projection.completedRangeBlocks,300);
 }
});
test('invalid/stale latest, removed log, range hash or exact mismatch fails closed',async()=>{
 const cases=[
  [r=>r.id===2,{...headers.get(String(L)),hash:'0x'+'01'.repeat(32)},2],
  [r=>r.id===2,(()=>{let h={...headers.get(String(L)),timestamp:q(BigInt(T/1000)-31n)};h.hash=reconstructHeaderHash(h);return h;})(),2],
  [r=>r.id===5,[{...events[0],removed:true}],5],
  [r=>r.id===5,[{...events[0],blockNumber:q(L-5n)}],5],
  [r=>r.id===40,[],40]
 ];
 for(const [match,val,count] of cases){const f=fixture({mutate:(r,v)=>match(r)?val:v}),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
  assert.equal(a.status,'partial_or_unavailable');assert.equal(a.requests,count);assert.equal(a.executable,false);
  assert.ok(a.failure);assert.deepEqual(replayEvidence(a,d),a);
  if(count<37){assert.equal(a.projection.rangeEndpointsMatched,false);assert.equal(a.projection.selection,null);assert.equal(a.projection.completedRangeBlocks,0);}
 }
});
test('scope and journal reject tamper; outside start does no calls',async()=>{
 const f=fixture();await assert.rejects(acquire(f.rpc,{d,wait:f.wait,now:()=>Date.parse(d.acquisitionEndUtc),fixture:true}),/window_closed/);
 assert.equal(f.calls.length,0);
 const a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});const b=structuredClone(a);b.journal[3].params[0]='latest';
 assert.throws(()=>replayEvidence(b,d),/archive_scope/);
 assert.throws(()=>normalizedRange([{...events[0],address:'0xe9e25e35aa99a2a60155010802b81a25c45ba185'}],L-309n,L-10n),/out_of_scope/);
});
test('transport derives next scope from prior validated responses; no retry/extra target',async()=>{
 let now=T,calls=0;const f=fixture();const rpc=await privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture_nonkey',{...manifest},{now:()=>now,fetcher:async(_u,o)=>{
  calls++;const req=JSON.parse(o.body);const r=await f.rpc(req);return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:r}));
 }});
 const a=await acquire(rpc,{d,wait:async m=>{now+=m},now:()=>now,fixture:true});
 assert.equal(a.requests,47);assert.equal(calls,47);assert.equal(a.status,'observed_historical_range_flow_only');
 await assert.rejects(rpc({jsonrpc:'2.0',id:48,method:'eth_call',params:[]}),/fixed_scope/);assert.equal(calls,47);
 const x=await privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture_nonkey',manifest,{now:()=>T,fetcher:async()=>{throw Error('unexpected')}});
 await assert.rejects(x({jsonrpc:'2.0',id:1,method:'eth_getBlockByNumber',params:['latest',false]}),/fixed_scope/);
});
test('transport stops on HTTP429, malformed envelope or credential echo without retry',async()=>{
 for(const [payload,code] of [[new Response('rate limited',{status:429}),'http_429'],
 [new Response(JSON.stringify({jsonrpc:'2.0',id:8,result:'0x2105'})),'provider_rpc_error'],
 [new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_nonkey'})),'credential_echo_refused']]){
  let calls=0;const rpc=await privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture_nonkey',manifest,{now:()=>T,fetcher:async()=>{calls++;return payload;}});
  const req={jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]};
  await assert.rejects(rpc(req),new RegExp(code));await assert.rejects(rpc(req),/fixed_scope/);assert.equal(calls,1);
 }
});
