import test from 'node:test';
import assert from 'node:assert/strict';
import {runHistoricalTriangleCampaign} from '../triangle-campaign.mjs';
const at=Date.parse('2026-12-30T11:50:00Z'),qt=n=>'0x'+BigInt(n).toString(16);
const head={number:'0x1000',timestamp:qt(at/1000-2),hash:'0x'+'11'.repeat(32)};
const old={number:'0x123',timestamp:qt(at/1000-3600),hash:'0x'+'22'.repeat(32)};
const call=[{to:'0x'+'12'.repeat(20),data:'0x1234'},old.number];
const opts={intermediates:['WETH','cbETH'],amounts:['100','1000'],targetBlock:'291',gasReserveUsdc:'0.05',now:()=>at,paceMs:0};
function fixture({fail=false,reorg=false}={}){
 let calls=0,reads=0,blocks=0;
 const rpc=async(method,params)=>{
  calls++;
  if(method==='eth_chainId')return '0x2105';
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest')return head;
   blocks++;
   return reorg&&blocks>=3?{...old,hash:'0x'+'33'.repeat(32)}:old;
  }
  reads++;if(fail)throw Error('Base RPC HTTP 429');return '0x'+'ab'.repeat(32);
 };
 const scan=async({rpc,amount,targetBlock})=>{
  await rpc('eth_chainId',[]);await rpc('eth_getBlockByNumber',['latest',false]);await rpc('eth_getBlockByNumber',[old.number,false]);
  const value=await rpc('eth_call',call);
  await rpc('eth_getBlockByNumber',[old.number,false]);await rpc('eth_getBlockByNumber',['latest',false]);
  return {mode:'historical',block:{number:targetBlock},requested:{amount},value,executable:false};
 };
 return {rpc,scan,counts:()=>({calls,reads})};
}
test('two predeclared sizes share one validated pinned cache but re-read all metadata',async()=>{
 const f=fixture(),r=await runHistoricalTriangleCampaign({...opts,...f});
 assert.equal(r.samples.length,2);assert.ok(r.samples.every(x=>x.status==='observed'));
 assert.equal(r.originReads,11);assert.deepEqual(f.counts(),{calls:11,reads:1});
 assert.equal(r.cacheStats.cacheHits,1);assert.equal(r.samples[1].readStats.originReads,5);
 assert.equal(r.executable,false);
});
test('provider failure retains second declared sample as unattempted; no retry or fake report',async()=>{
 const f=fixture({fail:true}),r=await runHistoricalTriangleCampaign({...opts,...f});
 assert.deepEqual(r.samples.map(x=>x.status),['failed','not_attempted']);assert.equal(r.originReads,4);assert.equal(f.counts().reads,1);
});
test('later target reorg does not return second report or reuse cached bytes',async()=>{
 const f=fixture({reorg:true}),r=await runHistoricalTriangleCampaign({...opts,...f});
 assert.deepEqual(r.samples.map(x=>x.status),['invalidated','failed']);assert.equal(r.samples[0].report,null);assert.equal(r.cacheStats.poisoned,true);assert.equal(f.counts().reads,1);
});
test('global origin budget refuses excess calls and withholds unverified sample',async()=>{
 const f=fixture(),r=await runHistoricalTriangleCampaign({...opts,...f,maxOriginReads:5});
 assert.equal(r.originReads,5);assert.deepEqual(r.samples.map(x=>x.status),['failed','not_attempted']);
});
test('invalid declarations reject before transport',async()=>{
 const f=fixture();
 for(const bad of [{amounts:['1','1.0']},{targetBlock:'latest'},{intermediates:['WETH','unknown']},{gasReserveUsdc:null},{amounts:['1']}])await assert.rejects(runHistoricalTriangleCampaign({...opts,...f,...bad}));
 assert.equal(f.counts().calls,0);
});
