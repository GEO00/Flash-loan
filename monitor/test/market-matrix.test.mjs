import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {BASE} from '../scanner.mjs';
import {makeMatrix} from '../market-matrix.mjs';
import {classifyCandidate} from '../candidate-gate.mjs';

const now=Date.parse('2026-12-30T11:20:00.000Z');
const head={number:'0x1000',timestamp:'0x'+Math.floor(now/1000-3).toString(16),hash:'0x'+'11'.repeat(32)};
const old={number:'0x123',timestamp:'0x'+Math.floor(now/1000-3600).toString(16),hash:'0x'+'22'.repeat(32)};
const dec=new Interface(['function decimals() view returns(uint8)']);
const P=['0x'+'a1'.repeat(20),'0x'+'b2'.repeat(20),'0x'+'c3'.repeat(20)];
const loan={status:'observed_supported',supported:true,feeBasisPoints:'5',feeReferenceStatus:'observed',availableLiquidityUnits:'1000000000000',reserve:{flashLoanEnabled:true,paused:false,active:true}};
function setup({reorg=false,wrongChain=false,badDecimals=false,alias=false,badBuy=false,loanReference=loan,maxRpc=130,finalHead=head}={}){
 const calls=[],quotes=[];let final=0,latestReads=0;
 const rpc=async(method,params)=>{
  calls.push([method,params]);
  if(method==='eth_chainId')return wrongChain?'0x1':'0x2105';
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest')return ++latestReads===1?head:finalHead;
   if(params[0]===old.number){final++;return reorg&&final>1?{...old,hash:'0x'+'33'.repeat(32)}:old;}
   if(params[0]===head.number)return reorg?{...head,hash:'0x'+'33'.repeat(32)}:head;
  }
  if(method==='eth_call'){
    assert.ok([head.number,old.number].includes(params[1]));
    if(params[0].data===dec.encodeFunctionData('decimals'))return dec.encodeFunctionResult('decimals',[params[0].to===BASE.usdc?6:badDecimals?17:18]);
    return '0x'+('0'.repeat(64));
  }
  throw Error('nonread method');
 };
 const venues=P.map((address,i)=>({
  id:'fixture-'+i,label:'Fixture '+i,
  async discover({call,tokenA,tokenB}){assert.equal(tokenA,BASE.usdc);assert.equal(tokenB,BASE.weth);await call(address,'0x1234');return [{id:'fixture-'+i+'-pool',label:'p'+i,poolAddress:alias&&i===1?P[0]:address,status:'registered'}];},
  async quote({call,pool,tokenIn,tokenOut,amountIn}){await call(address,'0x1234');quotes.push({i,tokenIn,tokenOut,amountIn,pool:pool.poolAddress});
   if(tokenIn===BASE.usdc){if(badBuy&&i===0)throw Error();return [2000n,1900n,1800n][i];}
   assert.equal(tokenOut,BASE.usdc);
   return i===0?1000_400_000n:i===1?1001_000_000n:999_000_000n;
  }
 }));
 const run=makeMatrix({venueRegistry:venues,loanReader:async()=>loanReference,classifier:classifyCandidate,maxRpc});
 return {calls,quotes,run:(opts={})=>run({pair:'WETH',amounts:['1000'],blockNumber:'291',gasReserveUsdc:'0.1',rpc,now:()=>now,paceMs:0,...opts})};
}
test('historical matrix quotes every buy, selects best distinct buy per sell, preserves exact amount and after-cost evidence',async()=>{
 const f=setup(),r=await f.run();
 assert.equal(r.mode,'historical');assert.equal(r.status,'complete');assert.equal(r.routes.length,3);
 assert.equal(r.observedHead.number,'4096');assert.equal(r.block.number,'291');
 assert.equal(r.coverage[0].quotedBuys,3);assert.equal(r.coverage[0].sellAttempts,3);
 assert.equal(r.routes[0].buyPool.poolAddress,P[1]);assert.equal(r.routes[0].intermediateUnits,'1900');
 assert.equal(r.routes[1].buyPool.poolAddress,P[0]);assert.equal(r.routes[1].intermediateUnits,'2000');
 assert.equal(r.routes[2].buyPool.poolAddress,P[0]);
 assert.equal(r.routes[1].assessment,'historical_positive_estimate_only');
 assert.equal(r.routes[1].estimatedNetUsdcUnits,'400000');
 assert.equal(r.executable,false);assert.ok(r.routes.every(x=>x.executable===false));
 assert.equal(f.quotes.length,6);assert.equal(r.rpcCalls,f.calls.length);
});
test('invalid request and same numeric amount aliases reject before any external read',async()=>{
 for(const opts of [{pair:'fake'},{amounts:['0']},{amounts:['1','1.0']},{amounts:['1','2','3']},{blockNumber:'0291'},{gasReserveUsdc:'-1'}]){
  const f=setup();await assert.rejects(()=>f.run(opts));assert.equal(f.calls.length,0);
 }
});
test('aliases discarded rather than treating same pool as separate venue; no distinct route available',async()=>{
 const f=setup({alias:true}),r=await f.run();
 assert.equal(r.status,'unavailable');assert.equal(r.discovery.filter(x=>x.reason==='aliased_pool_address').length,2);
 assert.equal(r.routes[0].reason,'no_distinct_quoted_buy_pool');
 assert.equal(f.quotes.length,1);
});
test('missing buy remains explicit partial, never invents same-leg amount; missing lender keeps gross positive withheld',async()=>{
 const f=setup({badBuy:true,loanReference:{status:'unknown',feeReferenceStatus:'unavailable'}}),r=await f.run();
 assert.equal(r.status,'partial');assert.equal(r.coverage[0].quotedBuys,2);
 assert.ok(r.routes.every(x=>!['positive_estimate_only','historical_positive_estimate_only'].includes(x.assessment)));
});
test('reorg, wrong chain, foreign block, and wrong token decimals refuse complete matrix',async()=>{
 for(const f of [setup({reorg:true}),setup({wrongChain:true}),setup({badDecimals:true})])await assert.rejects(()=>f.run());
 await assert.rejects(()=>setup().run({blockNumber:'292'}));
});
test('bounded budget with reserved final block validation never exposes unverified quote results',async()=>{
 const f=setup({maxRpc:13}),r=await f.run();
 assert.equal(r.rpcCalls,13);assert.equal(r.status,'partial');
 assert.equal(f.calls.at(-1)[0],'eth_getBlockByNumber');
 assert.ok(r.coverage[0].quotedRoundTrips<3);
});

test('campaign accepts genuine matrix discovery/buy partial coverage even when every returned row is quoted',async()=>{
 const {runCampaign}=await import('../campaign.mjs');
 const wanted={pair:'WETH',amounts:['1000'],blockNumber:'291',gasReserveUsdc:'0.1'};
 const f=setup({badBuy:true});
 const campaign=await runCampaign({samples:[wanted],scanFn:()=>f.run(),now:()=>now});
 assert.equal(campaign.coverage.partialSamples,1);
 assert.equal(campaign.coverage.failedSamples,0);
 assert.equal(campaign.samples[0].report.coverage[0].quotedBuys,2);
 assert.equal(campaign.coverage.quotedRows,3);
});

test('live matrix rechecks latest even when a new block shares the pinned timestamp; superseded results never become positive',async()=>{
 const later={...head,number:'0x1001',hash:'0x'+'44'.repeat(32)};
 const f=setup({finalHead:later}),r=await f.run({blockNumber:null});
 assert.equal(f.calls.filter(([method,params])=>method==='eth_getBlockByNumber'&&params[0]==='latest').length,2);
 assert.deepEqual(f.calls.slice(-2),[['eth_getBlockByNumber',[head.number,false]],['eth_getBlockByNumber',['latest',false]]]);
 assert.equal(r.headAtStart.number,'4096');assert.equal(r.observedHead.number,'4097');assert.equal(r.block.number,'4096');
 assert.equal(r.liveAssessment,'superseded_by_observed_head');assert.equal(r.status,'partial');
 assert.equal(r.routes[1].status,'quoted');assert.equal(r.routes[1].assessment,'withheld');
 assert.equal(r.routes[1].estimatedNetUsdcUnits,null);assert.equal(r.routes[1].grossSpreadUsdcUnits,'1000000');
 assert.equal(r.routes[1].candidateEvidence.observedHead.number,'4097');
 assert.ok(r.routes.every(x=>x.executable===false&&!/positive_estimate/.test(x.assessment??'')));
});
test('live matrix same head classifies only at completion; reserve both final rechecks under the read cap',async()=>{
 const f=setup(),r=await f.run({blockNumber:null});
 assert.equal(r.liveAssessment,'same_latest_observed_head');assert.deepEqual(r.observedHead,r.headAtStart);
 assert.equal(r.routes[1].assessment,'positive_estimate_only');assert.equal(r.status,'complete');
 const bounded=setup({maxRpc:13}),b=await bounded.run({blockNumber:null});
 assert.equal(b.rpcCalls,13);assert.equal(b.status,'partial');
 assert.deepEqual(bounded.calls.slice(-2),[['eth_getBlockByNumber',[head.number,false]],['eth_getBlockByNumber',['latest',false]]]);
});
test('live matrix refuses regressed, conflicting, aliased or missing final head identity',async()=>{
 for(const finalHead of [{...head,number:'0xfff'}, {...head,hash:'0x'+'44'.repeat(32)},
   {...head,number:'0x1001'}, {...head,number:'0x1001',hash:'0x'+'44'.repeat(32),timestamp:'0x'+(BigInt(head.timestamp)-1n).toString(16)},null]){
  await assert.rejects(()=>setup({finalHead}).run({blockNumber:null}));
 }
});
