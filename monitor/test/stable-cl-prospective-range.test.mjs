import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {buildDeclaration,bytes,createScope,acquire,replayEvidence,normalizedRange,selectStrata} from '../stable-cl-prospective-range.mjs';
import {buildRunnerManifest,privateTransport} from '../stable-cl-prospective-range-runner.mjs';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
const d=buildDeclaration(), manifest=buildRunnerManifest(), root=new URL('../../docs/evidence/',import.meta.url);
const prior=JSON.parse(gunzipSync(fs.readFileSync(new URL('base-2026-12-31-v3-shock-range-parity-result.json.gz',root))));
const template=prior.journal.find(r=>r.method==='eth_getBlockByNumber').result;
const T=Date.parse('2026-12-31T07:24:00.000Z'),L=77600000n,q=n=>'0x'+BigInt(n).toString(16);
const headers=new Map();let parent='0x'+'ab'.repeat(32);
for(let n=L-1011n;n<=L;n++){
 const h={...template,parentHash:parent,number:q(n),timestamp:q(BigInt(T/1000)-(L-n)/5n),logsBloom:'0x'+'ff'.repeat(256)};
 h.hash=reconstructHeaderHash(h);headers.set(String(n),h);parent=h.hash;
}
const standard=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const sender='0x'+'12'.repeat(20),recipient='0x'+'34'.repeat(20);
const pancake=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint128 protocolFeesToken0,uint128 protocolFeesToken1)']);
function log(n,delta,index=0,poolIndex=0,rawAmounts=null){
 const p=d.pools[poolIndex],i=p.venue==='pancakeswap-v3'?pancake:standard,other=delta>0n?-1n:1n;
 const amounts=rawAmounts??(p.token0==='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'?[delta,other]:[other,delta]);
 const e=i.encodeEventLog(i.getEvent('Swap'),[sender,recipient,...amounts,1n<<96n,100n,0,...(i===pancake?[1n,2n]:[])]);
 return {address:p.poolId,blockHash:headers.get(String(n)).hash,blockNumber:q(n),transactionHash:'0x'+String(index+1).padStart(64,'0'),logIndex:q(index),transactionIndex:q(index),removed:false,topics:e.topics,data:e.data};
}
const events=[log(L-1001n,2000000000n),log(L-200n,-2500000000n,0,1),log(L-99n,1500000000n),log(L-50n,-1000000000n,0,1)];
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
test('frozen source and timed range derives exactly 117 requests, retains all 8000 cells and exact anchors',async()=>{
 assert.equal(fs.readFileSync(new URL('base-2026-12-31-stable-cl-prospective-range-declaration.json',root),'utf8'),bytes(d).toString());
 assert.equal(fs.readFileSync(new URL('base-2026-12-31-stable-cl-prospective-range-runner-manifest.json',root),'utf8'),bytes(manifest).toString());
 const f=fixture(),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
 assert.equal(a.status,'observed_historical_range_flow_only');assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.requests,117);
 assert.equal(a.projection.blocks.length,1000);assert.equal(a.projection.blocks.flatMap(x=>x.cells).length,8000);
 assert.equal(a.projection.returnedLogCount,4);assert.equal(a.projection.exactAnchorsReconciled,2);
 assert.deepEqual(a.projection.selection.map(x=>[x.address,x.selected?.blockNumber]),[[d.addresses[0],String(L-1001n)],[d.addresses[1],String(L-200n)]]);
 assert.equal(f.calls.filter(x=>x.params[0]==='latest').length,1);
 assert.equal(a.providerCompletenessProven,false);assert.equal(a.currentRuntimeIdentityVerified,false);assert.equal(a.currentVerified,false);assert.equal(a.executable,false);
 assert.deepEqual(replayEvidence(a,d),a);
});
test('empty and single-pool strata preserve denominator; no replacement or extra requests',async()=>{
 for(const [logs,expected,anchors] of [[[],107,0],[[events[0]],112,1],[[log(L-1001n,2000000000n),log(L-1001n,-3000000000n,1,1)],112,1]]){
  const f=fixture({logs}),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
  assert.equal(a.status,'observed_historical_range_flow_only');assert.equal(a.requests,expected);assert.equal(a.projection.exactAnchorsReconciled,anchors);assert.equal(a.projection.completedRangeBlocks,1000);
 }
});
test('invalid/stale latest, removed log, range hash or exact mismatch fails closed',async()=>{
 const cases=[
  [r=>r.id===2,{...headers.get(String(L)),hash:'0x'+'01'.repeat(32)},2],
  [r=>r.id===2,(()=>{let h={...headers.get(String(L)),timestamp:q(BigInt(T/1000)-31n)};h.hash=reconstructHeaderHash(h);return h;})(),2],
  [r=>r.id===5,[{...events[0],removed:true}],5],
  [r=>r.id===5,[{...events[0],blockNumber:q(L-5n)}],5],
  [r=>r.id===110,[],110]
 ];
 for(const [match,val,count] of cases){const f=fixture({mutate:(r,v)=>match(r)?val:v}),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
  assert.equal(a.status,'partial_or_unavailable');assert.equal(a.requests,count);assert.equal(a.executable,false);
  assert.ok(a.failure);assert.deepEqual(replayEvidence(a,d),a);
  if(count<107){assert.equal(a.projection.rangeEndpointsMatched,false);assert.equal(a.projection.selection,null);assert.equal(a.projection.completedRangeBlocks,0);}
 }
});
test('scope and journal reject tamper; outside start does no calls',async()=>{
 const f=fixture();await assert.rejects(acquire(f.rpc,{d,wait:f.wait,now:()=>Date.parse(d.acquisitionEndUtc),fixture:true}),/window_closed/);
 assert.equal(f.calls.length,0);
 const a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});const b=structuredClone(a);b.journal[3].params[0]='latest';
 assert.throws(()=>replayEvidence(b,d),/archive_scope/);
 assert.throws(()=>normalizedRange([{...events[0],address:'0xe9e25e35aa99a2a60155010802b81a25c45ba185'}],L-1009n,L-10n),/out_of_scope/);
});
test('transport derives next scope from prior validated responses; no retry/extra target',async()=>{
 let now=T,calls=0;const f=fixture();const rpc=await privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture_nonkey',{...manifest},{now:()=>now,fetcher:async(_u,o)=>{
  calls++;const req=JSON.parse(o.body);const r=await f.rpc(req);return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:r}));
 }});
 const a=await acquire(rpc,{d,wait:async m=>{now+=m},now:()=>now,fixture:true});
 assert.equal(a.requests,117);assert.equal(calls,117);assert.equal(a.status,'observed_historical_range_flow_only');
 await assert.rejects(rpc({jsonrpc:'2.0',id:118,method:'eth_call',params:[]}),/fixed_scope/);assert.equal(calls,117);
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

test('Aero directions, both signed amounts, zero and invalid signs retained, control events never selected',async()=>{
 const logs=[log(L-1001n,10n,0,0),log(L-1000n,-11n,0,0),log(L-999n,12n,0,1),log(L-998n,0n,0,1,[0n,0n]),log(L-997n,0n,0,1,[0n,1n]),log(L-996n,900000000000n,0,4),log(L-995n,-900000000000n,0,7)];
 const f=fixture({logs}),a=await acquire(f.rpc,{d,wait:f.wait,now:f.now,fixture:true});
 assert.equal(a.requests,117);assert.equal(a.projection.perPool.length,8);
 const [x,y]=a.projection.selection;
 assert.equal(x.selected.signedNativeUsdcDeltaUnits,'-11');assert.equal(x.selected.amount0Raw,'1');assert.equal(x.selected.amount1Raw,'-11');assert.equal(x.positiveRows,1);assert.equal(x.negativeRows,1);
 assert.equal(y.selected.signedNativeUsdcDeltaUnits,'12');assert.equal(y.selected.amount0Raw,'12');assert.equal(y.selected.amount1Raw,'-1');assert.equal(y.unclassifiedSwapRows,1);assert.equal(y.zeroRows,1);
 assert.equal(a.projection.perPool[4].returnedSwaps,1);assert.equal(a.projection.perPool[7].returnedSwaps,1);
 const candidate=selectStrata(a.projection.returnedLogs);assert.deepEqual(candidate,a.projection.selection);
});
test('known event malformed padding fails and same absolute tie chooses earliest, non-Swap raw retained',()=>{
 const a=log(L-1001n,-13n,0,0),b=log(L-1000n,13n,0,0),other={...log(L-999n,2n),topics:['0x'+'aa'.repeat(32)]};
 const rows=[...normalizedRange([a,b,other],L-1009n,L-10n).values()].flatMap(x=>x.logs);
 assert.equal(selectStrata(rows)[0].selected.blockNumber,String(L-1001n));assert.equal(rows[2].kind,'other_pool_event');assert.equal(rows[2].signedNativeUsdcDeltaUnits,null);
 assert.throws(()=>normalizedRange([{...a,data:a.data+'00'.repeat(32)}],L-1009n,L-10n));
});

test('wall budget terminates without issuing another request and retains partial journal',async()=>{
 const f=fixture(),a=await acquire(f.rpc,{d,wait:async ms=>{await f.wait(ms+180000)},now:f.now,fixture:true});
 assert.equal(a.requests,1);assert.equal(f.calls.length,1);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.failure.reason,'incomplete_scope');assert.deepEqual(replayEvidence(a,d),a);
});
