import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {BASE,createRpc} from '../scanner.mjs';
import {createBoundedReads} from '../bounded-reads.mjs';
import {scanTriangles} from '../triangle-market.mjs';

const endpoint='https://example.invalid';
function reply(req,payload){return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,...payload}));}
const error={code:-32005,message:'limit exceeded — private provider detail'};
test('matching JSON-RPC limit envelope trips transport circuit without exposing provider message',async()=>{
 let calls=0;
 const rpc=createRpc(endpoint,async(_url,opts)=>{calls++;return reply(JSON.parse(opts.body),{error});});
 await assert.rejects(rpc('eth_chainId'),e=>/Base RPC provider rate or service limit/.test(e.message)&&!e.message.includes('private'));
 await assert.rejects(rpc('eth_chainId'),/stopped/);
 assert.equal(calls,1);
});
test('ordinary JSON-RPC quote reversion and mismatched IDs do not masquerade as provider limits',async()=>{
 let calls=0;
 const rpc=createRpc(endpoint,async(_url,opts)=>{const req=JSON.parse(opts.body);calls++;
  return calls===1?reply(req,{error:{code:3,message:'execution reverted'}}):calls===2?reply({...req,id:req.id+1},{error}):reply(req,{result:'0x2105'});
 });
 await assert.rejects(rpc('eth_chainId'),/failed or returned mismatched/);
 await assert.rejects(rpc('eth_chainId'),/failed or returned mismatched/);
 assert.equal(await rpc('eth_chainId'),'0x2105');
 assert.equal(calls,3);
});
test('bounded scheduler drains queued jobs on JSON-RPC limit, not just HTTP status',async()=>{
 const calls=[];
 const rpc=createRpc(endpoint,async(_url,opts)=>{calls.push(JSON.parse(opts.body));return reply(calls.at(-1),{error});});
 const {read,stats}=createBoundedReads({rpc,maxRpc:20,paceMs:10,parallelism:1});
 const callParams=[{to:BASE.usdc,data:'0x1234'},'0x1'];
 const result=await Promise.allSettled(Array.from({length:10},()=>read('eth_call',callParams)));
 assert.ok(result.every(v=>v.status==='rejected'));
 assert.equal(calls.length,1);
 assert.equal(stats().started,1);
 assert.equal(stats().circuit,'provider_rate_or_service_limit');
 await assert.rejects(read('eth_getBlockByNumber',['latest',false],true),/scan stopped/);
});
test('parallel limit permits only already-started work and rejects all queued/final jobs',async()=>{
 let calls=0,releaseFirst,releaseSecond,secondStarted;
 const firstGate=new Promise(r=>releaseFirst=r),secondGate=new Promise(r=>releaseSecond=r),twoStarted=new Promise(r=>secondStarted=r);
 const rpc=createRpc(endpoint,async(_url,opts)=>{
  const req=JSON.parse(opts.body),n=++calls;
  if(n===1){await firstGate;return reply(req,{error});}
  if(n===2){secondStarted();await secondGate;return reply(req,{result:'0x01'});}
  throw Error('Unexpected post-limit network request');
 });
 const {read,stats}=createBoundedReads({rpc,maxRpc:20,paceMs:0,parallelism:2});
 const callParams=[{to:BASE.usdc,data:'0x1234'},'0x1'];
 const jobs=Array.from({length:10},()=>read('eth_call',callParams));
 const settled=Promise.allSettled(jobs);
 await twoStarted;releaseFirst();await assert.rejects(jobs[0],/provider rate or service limit/);
 assert.equal(stats().circuit,'provider_rate_or_service_limit');
 releaseSecond();const result=await settled;
 assert.equal(calls,2);assert.equal(stats().started,2);
 assert.equal(result.filter(x=>x.status==='rejected').length,9);
 await assert.rejects(read('eth_getBlockByNumber',['latest',false],true),/scan stopped/);
 assert.equal(calls,2);
});
test('actual fixed triangle entry stops in discovery after an in-band limit, with no report or final read',async()=>{
 const calls=[],now=Date.parse('2026-12-30T11:36:00Z');
 const head={number:'0x1000',hash:'0x'+'11'.repeat(32),timestamp:'0x'+Math.floor(now/1000).toString(16)};
 const dec=new Interface(['function decimals() view returns(uint8)']);
 let limited=false;
 const rpc=createRpc(endpoint,async(_url,opts)=>{
  const req=JSON.parse(opts.body);calls.push(req);
  if(req.method==='eth_chainId')return reply(req,{result:'0x2105'});
  if(req.method==='eth_getBlockByNumber')return reply(req,{result:head});
  if(req.params[0].data===dec.encodeFunctionData('decimals')){
   const t=req.params[0].to.toLowerCase();
   return reply(req,{result:dec.encodeFunctionResult('decimals',[t===BASE.usdc.toLowerCase()?6:t===BASE.weth.toLowerCase()?18:8])});
  }
  limited=true;return reply(req,{error});
 });
 await assert.rejects(scanTriangles({rpc,now:()=>now,paceMs:0}),/scan stopped: provider_rate_or_service_limit/);
 assert.equal(limited,true);
 assert.equal(calls.length,6);
});
test('historical campaign origin stops after in-band provider limit even if a scanner catches the error',async()=>{
 const {runHistoricalTriangleCampaign}=await import('../triangle-campaign.mjs');
 const now=Date.parse('2026-12-30T11:36:00Z');
 const qt=n=>'0x'+BigInt(n).toString(16);
 const head={number:'0x1000',hash:'0x'+'11'.repeat(32),timestamp:qt(now/1000)};
 const block={number:'0x123',hash:'0x'+'22'.repeat(32),timestamp:qt(now/1000-3600)};
 let calls=0;
 const rpc=createRpc(endpoint,async(_url,opts)=>{
  calls++;const req=JSON.parse(opts.body);
  if(req.method==='eth_chainId')return reply(req,{result:'0x2105'});
  if(req.method==='eth_getBlockByNumber')return reply(req,{result:req.params[0]==='latest'?head:block});
  return reply(req,{error});
 });
 const scan=async({rpc})=>{
  await rpc('eth_chainId',[]);
  await rpc('eth_getBlockByNumber',['latest',false]);
  await rpc('eth_getBlockByNumber',[block.number,false]);
  await assert.rejects(rpc('eth_call',[{to:BASE.usdc,data:'0x1234'},block.number]),/provider rate or service limit/);
  await rpc('eth_getBlockByNumber',[block.number,false]);
 };
 const report=await runHistoricalTriangleCampaign({intermediates:['WETH','cbBTC'],amounts:['100','1000'],targetBlock:'291',gasReserveUsdc:'0.05',rpc,scan,now:()=>now,paceMs:0});
 assert.deepEqual(report.samples.map(s=>s.status),['failed','not_attempted']);
 assert.equal(report.originReads,4);
 assert.equal(calls,4);
 assert.equal(report.samples[0].report,null);
 assert.match(report.samples[0].reason,/Campaign origin read budget or transport stop/);
});
