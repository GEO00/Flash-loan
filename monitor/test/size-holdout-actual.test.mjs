import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {makeHistoricalSizeHoldout} from '../size-holdout.mjs';
const root=new URL('../../docs/evidence/',import.meta.url);
const bytes=readFileSync(new URL('base-2026-12-30-size-holdout-0-result.json',root));
const decl=readFileSync(new URL('base-2026-12-30-size-holdout-declaration.json',root));
const a=JSON.parse(bytes),d=JSON.parse(decl);
const sha=b=>createHash('sha256').update(b).digest('hex');
test('first actual size holdout retains all 48 declared rows and read-only provenance',()=>{
 assert.equal(sha(bytes),'b843771ad0553f7705d01fe451749b568b337b07edac841ee196527a335fad7c');
 assert.equal(a.declarationSHA256,sha(decl));
 assert.equal(a.targetBlock,d.blocks[0]); assert.equal(a.sourceTree,'616fd03d514c69de128d9081033269405a58858b');
 assert.equal(a.requestCount,116); assert.equal(a.requests.length,116);
 assert.equal(a.error,null); assert.equal(a.stopped,null); assert.equal(a.retries,0);
 assert.equal(a.report.block.hash,'0xb3ad11069cba1e844f57fee676b07b8ce3508866c5897124d1128e5cd3c3a8d3');
 let last=Date.parse(a.startedAt);
 for(const [i,r] of a.requests.entries()){
  const start=Date.parse(r.startedAt),end=Date.parse(r.completedAt);
  assert.ok(start-last>=(i?500:0));assert.ok(end>=start);last=end;
  assert.equal(r.httpStatus,200);
  assert.ok(['eth_chainId','eth_getBlockByNumber','eth_call'].includes(r.method));
  if(r.method==='eth_call')assert.equal(r.params[1],a.report.block.tag);
 }
 assert.ok(Date.parse(a.finishedAt)>=last);
 assert.deepEqual(a.report.coverage,{declaredRows:48,quotedRows:48,unavailableRows:0,allDeclaredRowsRecorded:true,allDeclaredRowsQuoted:true,exhaustiveMarketCoverage:false});
 const expected=new Set(d.assets.flatMap(asset=>d.amountUsdc.flatMap(size=>asset.pools.flatMap(buy=>asset.pools.filter(sell=>buy!==sell).map(sell=>[asset.symbol,size,buy.poolAddress,sell.poolAddress].join('|'))))));
 let best=null;
 for(const row of a.report.routes){
  assert.ok(expected.delete([row.asset,row.amountUsdc,row.buyPool.poolAddress,row.sellPool.poolAddress].join('|')));
  assert.equal(row.status,'quoted');assert.equal(row.executable,false);
  const gross=BigInt(row.returnedUnits)-BigInt(row.principalUnits);
  assert.equal(BigInt(row.grossUsdcUnits),gross);assert.ok(gross<0n);
  const net=gross-BigInt(row.estimatedLoanFeeUsdcUnits)-50000n;
  assert.equal(BigInt(row.estimatedNetUsdcUnits),net);assert.ok(net<0n);
  assert.equal(BigInt(row.counterfactualZeroLoanFeeNetUsdcUnits),gross-50000n);
  if(best===null||net>best)best=net;
 }
 assert.equal(expected.size,0);assert.equal(best,-55855n);
 assert.equal(a.report.actualExecutionVerified,false);assert.equal(a.report.actualExecutionGasUsdcUnits,null);
 assert.equal(a.report.executable,false);
});
test('all original request and response pairs replay exactly offline',async()=>{
 let cursor=0,time=Date.parse(a.report.startedAt),mismatch=null;
 const replay=await makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:a.targetBlock,now:()=>time,rpc:async(method,params)=>{
  const r=a.requests[cursor++];
  try{assert.ok(r);assert.equal(method,r.method);assert.deepEqual(params,r.params);}catch(e){mismatch=e;throw e;}
  time=Date.parse(r.completedAt);if(r.error)throw Error(r.error);return structuredClone(r.response);
 }});
 assert.equal(mismatch,null);assert.equal(cursor,a.requests.length);
 const normalized=x=>{const y=structuredClone(x);delete y.startedAt;delete y.finishedAt;delete y.requested.paceMs;return y;};
 assert.deepEqual(normalized(replay),normalized(a.report));
});

test('second fixed sample uses dedicated provider and replays all 48 rows exactly',async()=>{
 const bytes=gunzipSync(readFileSync(new URL('base-2026-12-30-size-holdout-1-alchemy-result.json.gz',root)),{maxOutputLength:1024*1024});
 assert.equal(sha(bytes),'e85234310ad9dc0c2b1241164f49dc2294c24dfaf514fd609abed492846ec4fd');
 const a=JSON.parse(bytes);
 assert.equal(a.provider,'alchemy_base_mainnet_api_key');assert.equal(Object.hasOwn(a,'endpoint'),false);
 assert.equal(a.declarationSHA256,sha(decl));assert.equal(a.targetBlock,d.blocks[1]);
 assert.equal(a.requestCount,116);assert.equal(a.requests.length,116);assert.equal(a.retries,0);
 assert.equal(a.error,null);assert.equal(a.stopped,null);
 assert.equal(a.report.block.hash,'0x51667060a167e10a1db35bb80833a31d92b8f51cd1e2233b57155edb7db78847');
 assert.deepEqual(a.report.coverage,{declaredRows:48,quotedRows:48,unavailableRows:0,allDeclaredRowsRecorded:true,allDeclaredRowsQuoted:true,exhaustiveMarketCoverage:false});
 let cursor=0,time=Date.parse(a.report.startedAt),last=Date.parse(a.startedAt),mismatch=null;
 const replay=await makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:a.targetBlock,now:()=>time,rpc:async(method,params)=>{
  try{
   const r=a.requests[cursor++];
   assert.equal(r.method,method);assert.deepEqual(r.params,params);assert.equal(r.httpStatus,200);
   assert.ok(Date.parse(r.startedAt)-last>=(cursor>1?500:0));last=Date.parse(r.completedAt);
   time=last;if(r.error)throw Error(r.error);return structuredClone(r.response);
  }catch(e){mismatch=e;throw e;}
 }});
 assert.equal(mismatch,null);assert.equal(cursor,116);
 const normalized=x=>{const y=structuredClone(x);delete y.startedAt;delete y.finishedAt;delete y.requested.paceMs;return y;};
 assert.deepEqual(normalized(replay),normalized(a.report));
 assert.ok(a.report.routes.every(r=>r.executable===false&&BigInt(r.grossUsdcUnits)<0n&&BigInt(r.estimatedNetUsdcUnits)<0n));
 assert.equal(a.report.routes.reduce((best,r)=>BigInt(r.estimatedNetUsdcUnits)>best?BigInt(r.estimatedNetUsdcUnits):best,-999999999999n),-55851n);
 assert.equal(a.report.actualExecutionVerified,false);assert.equal(a.report.actualExecutionGasUsdcUnits,null);
});

test('third fixed sample uses dedicated provider and replays all 48 rows exactly',async()=>{
 const bytes=gunzipSync(readFileSync(new URL('base-2026-12-30-size-holdout-2-alchemy-result.json.gz',root)),{maxOutputLength:1024*1024});
 assert.equal(sha(bytes),'7a95a544fbcfa6acf3b7795c948207ccc5ef17b732fecf83ead0247c4af0ebb2');
 const a=JSON.parse(bytes);
 assert.equal(a.provider,'alchemy_base_mainnet_api_key');assert.equal(Object.hasOwn(a,'endpoint'),false);
 assert.equal(a.declarationSHA256,sha(decl));assert.equal(a.targetBlock,d.blocks[2]);
 assert.equal(a.requestCount,116);assert.equal(a.requests.length,116);assert.equal(a.retries,0);
 assert.equal(a.error,null);assert.equal(a.stopped,null);
 assert.equal(a.report.block.hash,'0x369021c0eda00418de1b07330de02fec4d2273708ae786fc3f60684fda8893dd');
 assert.deepEqual(a.report.coverage,{declaredRows:48,quotedRows:48,unavailableRows:0,allDeclaredRowsRecorded:true,allDeclaredRowsQuoted:true,exhaustiveMarketCoverage:false});
 let cursor=0,time=Date.parse(a.report.startedAt),last=Date.parse(a.startedAt),mismatch=null;
 const replay=await makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:a.targetBlock,now:()=>time,rpc:async(method,params)=>{
  try{
   const r=a.requests[cursor++];
   assert.equal(r.method,method);assert.deepEqual(r.params,params);assert.equal(r.httpStatus,200);
   assert.ok(Date.parse(r.startedAt)-last>=(cursor>1?500:0));last=Date.parse(r.completedAt);
   time=last;if(r.error)throw Error(r.error);return structuredClone(r.response);
  }catch(e){mismatch=e;throw e;}
 }});
 assert.equal(mismatch,null);assert.equal(cursor,116);
 const normalized=x=>{const y=structuredClone(x);delete y.startedAt;delete y.finishedAt;delete y.requested.paceMs;return y;};
 assert.deepEqual(normalized(replay),normalized(a.report));
 assert.ok(a.report.routes.every(r=>r.executable===false&&BigInt(r.grossUsdcUnits)<0n&&BigInt(r.estimatedNetUsdcUnits)<0n));
 assert.equal(a.report.routes.reduce((best,r)=>BigInt(r.estimatedNetUsdcUnits)>best?BigInt(r.estimatedNetUsdcUnits):best,-999999999999n),-55665n);
 assert.equal(a.report.actualExecutionVerified,false);assert.equal(a.report.actualExecutionGasUsdcUnits,null);
});
