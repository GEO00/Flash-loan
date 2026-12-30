import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {BASE} from '../scanner.mjs';
import {makeTriangleMarket} from '../triangle-market.mjs';
import {TRIANGLE_INTERMEDIATES} from '../triangle-assets.mjs';
import {searchTriangles} from '../triangle-search.mjs';
import {classifyTriangleCandidate} from '../triangle-candidate-gate.mjs';
import {runHistoricalTriangleCampaign} from '../triangle-campaign.mjs';
const at=Date.parse('2026-12-30T11:36:00.000Z');
const head={number:'0x1000',timestamp:'0x'+Math.floor(at/1000-3).toString(16),hash:'0x'+'11'.repeat(32)};
const old={number:'0x123',timestamp:'0x'+Math.floor(at/1000-3600).toString(16),hash:'0x'+'22'.repeat(32)};
const dec=new Interface(['function decimals() view returns(uint8)']);
const addresses=[...Array(6)].map((_,i)=>'0x'+(i+1).toString(16).padStart(40,'0'));
const lower=s=>s.toLowerCase();
const usdc=lower(BASE.usdc),weth=lower(BASE.weth);
const pair=(a,b)=>[lower(a),lower(b)].sort().join('|');

const loan={status:'observed_supported',supported:true,feeReferenceStatus:'observed',feeBasisPoints:'5',availableLiquidityUnits:'1000000000000',reserve:{flashLoanEnabled:true,paused:false,active:true}};
function fixture({reorg=false,badPrecision=false,aliased=false,maxRpc=280,stableHead=false,second="cbBTC",live=false,advanceHead=false}={}){
 const secondary=lower(TRIANGLE_INTERMEDIATES[second].address),edgeSet=[pair(usdc,weth),pair(usdc,secondary),pair(weth,secondary)];
 const calls=[],legCalls=[];let olds=0,heads=0;
 const rpc=async(method,params)=>{
  calls.push([method,params]);
  if(method==='eth_chainId')return '0x2105';
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest'){heads++;if(live)return advanceHead&&heads>1?{...head,number:'0x1001',hash:'0x'+'44'.repeat(32)}:head;if(stableHead)return head;return {...head,timestamp:'0x'+Math.floor(at/1000-3+heads).toString(16)};}
   if(live&&params[0]===head.number)return head;
   if(params[0]===old.number){olds++;return reorg&&olds>1?{...old,hash:'0x'+'33'.repeat(32)}:old;}
  }
  if(method==='eth_call'){
   assert.equal(params[1],live?head.number:old.number);
   if(params[0].data===dec.encodeFunctionData('decimals')){
    const t=lower(params[0].to);return dec.encodeFunctionResult('decimals',[t===usdc?6:t===secondary?(badPrecision?9:TRIANGLE_INTERMEDIATES[second].decimals):18]);
   }
   return '0x'+'0'.repeat(64);
  }
  throw Error('Unexpected RPC');
 };
 const venues=[0,1].map(i=>({id:'fixture-'+i,label:'Fixture '+i,async discover({call,tokenA,tokenB}){
  const n=edgeSet.indexOf(pair(tokenA,tokenB));assert.ok(n>=0);
  await call(addresses[n*2+i],'0x1234');
  return [{id:'fixture-'+i+'-'+n,label:'fixture',status:'registered',poolAddress:aliased?addresses[0]:addresses[n*2+i]}];
 },async quote({call,pool,tokenIn,tokenOut,amountIn}){
  await call(pool.poolAddress,'0x1234');legCalls.push({tokenIn:lower(tokenIn),tokenOut:lower(tokenOut),amountIn});
  // Two different raw intermediate decimal domains; synthetic exact values
  // ensure the next leg uses predecessor output, not a fixed amount.
  if(lower(tokenIn)===usdc)return 3000n+BigInt(i);
  if(lower(tokenOut)===usdc)return 100200000n+BigInt(i);
  assert.ok(amountIn===3000n||amountIn===3001n);return amountIn*2n;
 }}));
 const run=makeTriangleMarket({venues,loanReader:async()=>loan,search:searchTriangles,classify:classifyTriangleCandidate,maxRpc});
 return {calls,legCalls,rpc,run:(opts={})=>run({intermediates:['WETH',second],amount:'100',targetBlock:live?null:'291',gasReserveUsdc:'0.05',beamWidth:1,rpc,now:()=>at,paceMs:0,...opts})};
}
test('pinned triangular integration: all three edges and both permutations, exact source and actual amount continuity through gate',async()=>{
 const f=fixture(),r=await f.run();assert.equal(r.status,'complete');
 assert.equal(r.discovery.length,6);assert.equal(r.observedHead.number,'4096');assert.equal(r.block.number,'291');
 assert.equal(r.routes.length,4);assert.ok(r.routes.every(x=>x.status==='quoted'&&x.assessment==='historical_positive_estimate_only'&&x.executable===false));
 for(const row of r.routes){
  assert.equal(row.legs.length,3);
  assert.equal(row.legs[1].amountInUnits,row.legs[0].amountOutUnits);
  assert.equal(row.legs[2].amountInUnits,row.legs[1].amountOutUnits);
  assert.equal(new Set(row.legs.map(l=>l.address)).size,3);
  assert.ok(BigInt(row.estimatedNetUsdcUnits)>0n);
 }
 assert.equal(f.calls.at(-2)[1][0],old.number);assert.equal(f.calls.at(-1)[1][0],'latest');
 assert.equal(r.rpcCalls,f.calls.length);assert.equal(r.coverage.exhaustive,false);
});
test('reject invalid route roots, repeated assets, unknown precision and reorg; no arbitrary token addresses',async()=>{
 for(const opts of [{intermediates:['WETH','WETH']},{intermediates:['WETH','0x'+'11'.repeat(20)]},{targetBlock:'0291'},{beamWidth:3},{amount:'-1'}]){
  const f=fixture();await assert.rejects(()=>f.run(opts));assert.equal(f.calls.length,0);
 }
 await assert.rejects(()=>fixture({reorg:true}).run());
 await assert.rejects(()=>fixture({badPrecision:true}).run());
});
test('all-pair pool aliases withheld before quotes',async()=>{
 const f=fixture({aliased:true}),r=await f.run();assert.equal(r.status,'unavailable');assert.equal(f.legCalls.length,0);assert.ok(r.discovery.every(x=>x.reason==='aliased_pool_address'));
});
test('limited budget reserves both exact block and fresh head rechecks',async()=>{
 const f=fixture({maxRpc:14}),r=await f.run();
 assert.equal(r.rpcCalls,14);assert.equal(r.budgetExhausted,true);assert.ok(r.status!=='complete');
 assert.equal(f.calls.at(-2)[1][0],old.number);assert.equal(f.calls.at(-1)[1][0],'latest');
});
test('parallel discovery and scheduled reading match serial exact result and order',async()=>{
 const serial=fixture(),parallel=fixture(),a=await serial.run(),b=await parallel.run({parallelism:2});
 for(const key of ['block','coverage','routes','discovery','discoveryFailures','loanAvailability','rpcCalls','uniqueQuoteRequests'])assert.deepEqual(b[key],a[key]);
 assert.equal(b.rpcScheduling.parallelism,2);assert.ok(b.rpcScheduling.peakInFlight<=2);
 const limited=await fixture({maxRpc:14}).run({parallelism:2});
 assert.equal(limited.rpcCalls,14);assert.equal(limited.budgetExhausted,true);
 assert.notEqual(limited.status,'complete');
});

test('actual market search integrates bounded two-size historical campaign without changing exact rows',async()=>{
 const f=fixture({stableHead:true}),r=await runHistoricalTriangleCampaign({intermediates:['WETH','cbBTC'],amounts:['100','1000'],targetBlock:'291',gasReserveUsdc:'0.05',rpc:f.rpc,
  scan:f.run,paceMs:0,now:()=>at});
 assert.ok(r.samples.every(x=>x.status==='observed'),JSON.stringify(r.samples.map(x=>({status:x.status,reason:x.reason,stats:x.readStats}))));assert.ok(r.cacheStats.cacheHits>0);assert.ok(r.originReads<r.cacheStats.logicalReads);
 assert.equal(r.originReads,f.calls.length);
 for(const sample of r.samples){
  const independent=await fixture().run({amount:sample.requested.amount});
  const normalized=x=>x.routes.map(({candidateEvidence,...route})=>route);
  assert.deepEqual(normalized(sample.report),normalized(independent));
  assert.deepEqual(sample.report.coverage,independent.coverage);
  assert.deepEqual(sample.report.discovery,independent.discovery);
 }
});

test('expanded fixed research asset passes actual market-to-gate fixture, not just discovery',async()=>{
 const f=fixture({second:"cbETH"}),r=await f.run();
 assert.equal(r.assetRegistry[1].symbol,"cbETH");
 assert.equal(r.routes.length,4);
 assert.ok(r.routes.every(x=>x.status==="quoted"&&x.assessment==="historical_positive_estimate_only"&&x.executable===false));
});

test('live market detects exact new head with same timestamp and withholds assessments',async()=>{
 const unchanged=await fixture({live:true}).run();
 assert.equal(unchanged.headLagBlocks,'0');assert.equal(unchanged.liveAssessment,'same_observed_head_unverified_execution');
 assert.ok(unchanged.routes.every(x=>x.assessment==='positive_estimate_only'&&x.executable===false));
 const changed=await fixture({live:true,advanceHead:true}).run();
 assert.equal(changed.headLagBlocks,'1');assert.equal(changed.liveAssessment,'withheld_head_advanced');assert.equal(changed.status,'partial');
 assert.ok(changed.routes.every(x=>x.assessment==='withheld'&&x.reasonCodes.includes('live_head_advanced')&&x.estimatedNetUsdcUnits===null));
});
