import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {BASE,parseAmount} from '../scanner.mjs';
import {INTERMEDIATES} from '../market-matrix.mjs';
import {PANCAKE_BASE} from '../venues/pancake.mjs';
import {SLIPSTREAM_FACTORY,SLIPSTREAM_QUOTER} from '../venues/slipstream.mjs';
import {makeHistoricalSizeHoldout,SIZE_HOLDOUT_DECLARATION as D,HOLDOUT_DECLARATION_SHA256} from '../size-holdout.mjs';

const lower=x=>x.toLowerCase(),usdc=lower(BASE.usdc),oldTag='0x'+BigInt(D.blocks[0]).toString(16),at=Date.parse('2026-12-30T21:00:00Z');
const stamp=t=>'0x'+Math.floor(t/1000).toString(16);
const pin={number:oldTag,hash:'0x'+'aa'.repeat(32),timestamp:stamp(at-3600000)};
const head={number:'0x'+(BigInt(D.blocks[2])+10_000n).toString(16),hash:'0x'+'bb'.repeat(32),timestamp:stamp(at-1000)};
const zero='0x'+'00'.repeat(20),fake='0x'+'ab'.repeat(20),aToken='0x4e65fE4DbA92790696d040ac24Aa414708F5c0AB';
const selectors=new Interface([
 'function decimals() view returns(uint8)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function POOL() view returns(address)',
 'function getFlashLoanEnabled(address asset) view returns(bool)','function getPaused(address asset) view returns(bool)',
 'function getReserveConfigurationData(address) view returns(uint256,uint256,uint256,uint256,uint256,bool,bool,bool,bool,bool)',
 'function getReserveTokensAddresses(address) view returns(address,address,address)',
 'function getVirtualUnderlyingBalance(address) view returns(uint128)','function balanceOf(address) view returns(uint256)','function totalSupply() view returns(uint256)',
 'function getPool(address,address,uint24) view returns(address)','function getPool(address,address,int24) view returns(address)',
 'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)',
 'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,int24 tickSpacing,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)'
]);
const factories={['0x33128a8fc17869897dce68ed026d694621f6fdfd']:'uniswap-v3',[lower(PANCAKE_BASE.factory)]:'pancakeswap-v3',[lower(SLIPSTREAM_FACTORY)]:'aerodrome-slipstream-v1'};
const quoters={[lower(BASE.uniswapQuoter)]:'uniswap-v3',[lower(PANCAKE_BASE.quoter)]:'pancakeswap-v3',[lower(SLIPSTREAM_QUOTER)]:'aerodrome-slipstream-v1'};
const revert=()=>{throw Error('RPC eth_call failed or returned mismatched response');};
function fixture({changed=false,missing=false,alias=false,firstQuoteMissing=false,secondQuoteMissing=false,feeUnknown=false,liquidityUnknown=false,reorg=false,headRegression=false,headAlias=false,headStale=false,positive=false,providerErrorAt=null,providerError='Base RPC HTTP 429'}={}){
 const calls=[],quotes=[],discovery=[],loanCalls=[],priorInputs=new Map();
 let headCount=0,pinCount=0;
 const rpc=async(method,params=[])=>{
  calls.push([method,params]);if(calls.length===providerErrorAt)throw Error(providerError);
  if(method==='eth_chainId')return '0x2105';
  if(method==='eth_getBlockByNumber'){
   assert.equal(params[1],false);
   if(params[0]==='latest'){headCount++;return headCount===2&&headRegression?{...head,number:'0x1'}:headCount===2&&headAlias?{...head,hash:pin.hash}:headCount===2&&headStale?{...head,timestamp:stamp(at-121000)}:head;}
   assert.equal(params[0],oldTag);pinCount++;return pinCount===2&&reorg?{...pin,hash:'0x'+'cc'.repeat(32)}:pin;
  }
  assert.equal(method,'eth_call');assert.equal(params[1],oldTag);
  const {to,data}=params[0],tx=selectors.parseTransaction({data}),dest=lower(to);
  assert.ok(tx,'only reviewed methods');const name=tx.name;let values;
  if(name==='decimals'){
   assert.ok([usdc,...D.assets.map(a=>lower(INTERMEDIATES[a.symbol].address))].includes(dest));
   values=[dest===lower(BASE.weth)?18n:6n];
  }else if(name==='getPool'){
   const [a,b,setting]=tx.args, asset=D.assets.find(x=>[lower(a),lower(b)].includes(lower(INTERMEDIATES[x.symbol].address)));
   assert.ok(asset&&[lower(a),lower(b)].includes(usdc)&&factories[dest]);
   const id=factories[dest]+'-'+String(setting),p=asset.pools.find(x=>x.id===id);discovery.push([asset.symbol,id]);
   const selected=asset.symbol==='USDbC'&&id==='uniswap-v3-100';
   values=[selected&&changed?fake:selected&&missing?zero:alias&&asset.symbol==='USDbC'&&id==='uniswap-v3-500'?asset.pools.find(x=>x.id==='uniswap-v3-100').poolAddress:p?.poolAddress??zero];
  }else if(name==='quoteExactInputSingle'){
   const [a,b,input,setting,limit]=tx.args[0],asset=D.assets.find(x=>[lower(a),lower(b)].includes(lower(INTERMEDIATES[x.symbol].address)));
   assert.ok(asset&&quoters[dest]&&[lower(a),lower(b)].includes(usdc));assert.equal(limit,0n);
   const id=quoters[dest]+'-'+String(setting);assert.ok(asset.pools.some(x=>x.id===id));
   const buy=lower(a)===usdc;quotes.push({asset:asset.symbol,id,buy,input});
   if(asset.symbol==='USDbC'&&id==='uniswap-v3-100'&&(buy?firstQuoteMissing:secondQuoteMissing))return revert();
   // Constructed fixture only; every path returns a fixed relative amount.
   // The exact integer chain must propagate the first-leg amount to the
   // selected sale and not reuse an observation from another principal size.
   if(buy){const out=input*2n+BigInt(asset.pools.findIndex(p=>p.id===id));priorInputs.set(asset.symbol+'|'+out,input);values=[out,2n**96n,0n,100n];}
   else {const principal=priorInputs.get(asset.symbol+'|'+input);assert.ok(principal);values=[principal+(positive?10000000n:-1000n),2n**96n,0n,100n];}
  }else{
   loanCalls.push(name);
   if(name==='FLASHLOAN_PREMIUM_TOTAL'){if(feeUnknown)return revert();values=[5n];}
   else if(name==='POOL')values=[BASE.aavePool];
   else if(name==='getFlashLoanEnabled')values=[true];
   else if(name==='getPaused')values=[false];
   else if(name==='getReserveConfigurationData')values=[6n,0n,0n,0n,0n,true,true,false,true,false];
   else if(name==='getReserveTokensAddresses')values=[aToken,zero,fake];
   else if(name==='getVirtualUnderlyingBalance')values=[100000000000n];
   else if(name==='balanceOf'){if(liquidityUnknown)return revert();values=[100000000000n];}
   else if(name==='totalSupply')values=[100000000001n];
   else assert.fail('unexpected loan call '+name);
  }
  return selectors.encodeFunctionResult(tx.fragment,values);
 };
 const run=(opts={})=>makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:D.blocks[0],rpc,now:()=>at,...opts});
 return {rpc,run,calls,quotes,discovery,loanCalls};
}
test('frozen actual training derived profile, bounded serial historical fixture, 48 exact completed routes with all amounts',async()=>{
 assert.equal(HOLDOUT_DECLARATION_SHA256,'1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06');
 assert.deepEqual(D.blocks,['77194266','77198766','77207766']);assert.deepEqual(D.amountUsdc,['10','100','1000','10000']);assert.ok(Object.isFrozen(D.assets[0].pools));
 const f=fixture(),r=await f.run();
 assert.equal(r.status,'complete');assert.equal(r.mode,'historical_fixed_path_size_holdout');
 assert.equal(r.coverage.declaredRows,48);assert.equal(r.coverage.quotedRows,48);assert.equal(r.coverage.unavailableRows,0);assert.equal(r.coverage.exhaustiveMarketCoverage,false);
 assert.equal(f.discovery.length,26);assert.equal(r.quoteReads,72);assert.equal(f.quotes.length,72);
 assert.equal(r.rpcCalls,f.calls.length);assert.equal(r.rpcCalls,116);assert.ok(r.rpcCalls<=130);
 for(const a of D.assets)for(const size of D.amountUsdc){
  const rows=r.routes.filter(x=>x.asset===a.symbol&&x.amountUsdc===size);
  assert.equal(rows.length,6);assert.equal(new Set(rows.map(x=>x.buyPool.id+'>'+x.sellPool.id)).size,6);
  assert.equal(f.quotes.filter(q=>q.asset===a.symbol&&q.buy&&q.input===parseAmount(size)).length,3);
  for(const x of rows){
   assert.equal(x.status,'quoted');assert.notEqual(x.buyPool.poolAddress,x.sellPool.poolAddress);
   assert.equal(x.firstLeg.amountInUnits,String(parseAmount(size)));
   assert.equal(x.secondLeg.amountInUnits,x.firstLeg.amountOutUnits);
   assert.equal(x.secondLeg.amountOutUnits,x.returnedUnits);
   assert.equal(x.grossUsdcUnits,'-1000');assert.equal(x.assessment,'non_positive_estimate');
   assert.equal(x.counterfactualZeroLoanFeeNetUsdcUnits,'-51000');assert.equal(x.executable,false);
  }
 }
 assert.equal(r.actualExecutionGasUsdcUnits,null);assert.equal(r.actualExecutionVerified,false);assert.equal(r.executable,false);
 assert.ok(f.calls.every(([method])=>['eth_chainId','eth_getBlockByNumber','eth_call'].includes(method)));
});
test('missing, replaced or aliased declared pool cannot be replaced with another pool; retain all affected rows',async()=>{
 for(const mode of ['missing','changed','alias']){
  const f=fixture({[mode]:true}),r=await f.run();
  assert.equal(r.status,'partial');assert.equal(r.coverage.declaredRows,48);assert.equal(r.coverage.unavailableRows,16);assert.equal(r.coverage.quotedRows,32);
  assert.ok(!f.quotes.some(q=>q.asset==='USDbC'&&q.id==='uniswap-v3-100'));
  const rows=r.routes.filter(x=>x.status==='unavailable');
  assert.ok(rows.every(x=>x.returnedUnits===null&&x.grossUsdcUnits===null&&x.estimatedNetUsdcUnits===null&&x.executable===false));
 }
});
test('submitted ordinary quote reverts stay missing without zero/extrapolation and preserve exact denominator',async()=>{
 for(const mode of ['firstQuoteMissing','secondQuoteMissing']){
  const f=fixture({[mode]:true}),r=await f.run();
  assert.equal(r.coverage.declaredRows,48);assert.equal(r.coverage.unavailableRows,8);
  assert.ok(r.routes.filter(x=>x.status==='unavailable').every(x=>x.returnedUnits===null&&x.grossUsdcUnits===null&&x.estimatedNetUsdcUnits===null));
  assert.equal(r.status,'partial');
 }
});
test('constructed gross-positive fixture is historical estimate only; missing fee or liquidity cannot admit it',async()=>{
 const r=await fixture({positive:true}).run(),x=r.routes.find(x=>x.amountUsdc==='100');
 assert.equal(x.assessment,'historical_positive_estimate_only');assert.equal(x.estimatedNetUsdcUnits,'9900000');assert.equal(x.executable,false);
 for(const mode of ['feeUnknown','liquidityUnknown']){
  const x=(await fixture({positive:true,[mode]:true}).run()).routes.find(x=>x.amountUsdc==='100');
  assert.notEqual(x.assessment,'historical_positive_estimate_only');assert.equal(x.executable,false);
  assert.equal(x.grossUsdcUnits,'10000000');if(mode==='feeUnknown')assert.equal(x.estimatedNetUsdcUnits,null);
 }
});
test('invalid target, no transport, unreviewed pacing, and reorg/head regressions refuse capability or report',async()=>{
 for(const targetBlock of ['latest','77189766',null,undefined]){
  const f=fixture();await assert.rejects(f.run({targetBlock}));assert.equal(f.calls.length,0);
 }
 await assert.rejects(makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:D.blocks[0]}));
 assert.throws(()=>makeHistoricalSizeHoldout({fixturePaceMs:499}));
 for(const mode of ['reorg','headRegression','headAlias','headStale'])await assert.rejects(fixture({[mode]:true}).run());
});
test('first provider rate, HTTP or transport failure ends all further origin reads',async()=>{
 for(const i of [1,10,25,70,115])for(const providerError of ['Base RPC HTTP 429','Base RPC HTTP 503','Base RPC HTTP 500','Base RPC unreachable or timed out','Base RPC provider rate or service limit']){
  const f=fixture({providerErrorAt:i,providerError});
  await assert.rejects(f.run());assert.equal(f.calls.length,i);
 }
});
