import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,encodeBytes32String,ZeroAddress} from 'ethers';
import {observeAeroVolatileConfig} from '../aero-volatile-config-reference.mjs';
import {verifyAeroMetadata} from '../aero-runtime-reference.mjs';
const d=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-volatile-config-declaration.json',import.meta.url)));
const q=n=>'0x'+BigInt(n).toString(16),now=Date.parse('2026-12-30T13:20:00Z');
const pinned={number:q(d.targetBlock),hash:d.targetBlockHash,timestamp:q(now/1000-7200)};
const latest={number:q(77200000),hash:'0x'+'7a'.repeat(32),timestamp:q(now/1000-2)};
const p='0x'+'11'.repeat(20),m='0x'+'22'.repeat(20),abi=new Interface([
 'function factoryRegistry() view returns(address)','function getPool(address,address) view returns(address)','function isPaused() view returns(bool)',
 'function defaultFee() view returns(uint256)','function feeModule() view returns(address)','function feeModuleGasLimit() view returns(uint32)',
 'function discountRegistry() view returns(address)','function mevTaxModule() view returns(address)','function mevTaxModuleGasLimit() view returns(uint32)',
 'function MAX_FEE() view returns(uint256)','function isPool(address) view returns(bool)','function targetToFactory(address) view returns(address)',
 'function POOL_TYPE() view returns(bytes32)','function token0() view returns(address)','function token1() view returns(address)','function factory() view returns(address)'
]);
const fixture=({code='0x6001',absent=false,chain='0x2105',alter={},transportAt=-1,reorg=false}={})=>{
 const calls=[],waits=[];let pinnedReads=0;
 const values={factoryRegistry:d.registry,getPool:absent?ZeroAddress:p,isPaused:false,defaultFee:30n,feeModule:m,feeModuleGasLimit:50_000n,
  discountRegistry:m,mevTaxModule:m,mevTaxModuleGasLimit:50_000n,MAX_FEE:2000n,isPool:true,targetToFactory:d.factory,POOL_TYPE:encodeBytes32String(d.poolType),
  token0:d.token0,token1:d.token1,factory:d.factory,...alter};
 const rpc=async(method,params)=>{
  calls.push([method,params]);if(calls.length===transportAt)throw Error('provider rate limit');
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest')return latest;
   assert.equal(params[0],pinned.number);pinnedReads++;
   return reorg&&pinnedReads>1?{...pinned,hash:'0x'+'13'.repeat(32)}:pinned;
  }
  assert.equal(params[1],pinned.number);
  if(method==='eth_getCode')return params[0]===d.factory?code:'0x6002';
  assert.equal(method,'eth_call');const tx=abi.parseTransaction({data:params[0].data});
  assert.ok(tx&&Object.hasOwn(values,tx.name));
  const to=tx.name==='targetToFactory'?d.registry:['POOL_TYPE','token0','token1','factory'].includes(tx.name)?p:d.factory;
  assert.equal(params[0].to,to);
  if(tx.name==='getPool')assert.deepEqual([...tx.args].map(x=>x.toLowerCase()),[d.token0,d.token1].map(x=>x.toLowerCase()));
  if(['targetToFactory','isPool'].includes(tx.name))assert.equal(tx.args[0].toLowerCase(),p);
  return abi.encodeFunctionResult(tx.name,[values[tx.name]]);
 };
 return {calls,waits,run:()=>observeAeroVolatileConfig({rpc,now:()=>now,wait:async ms=>waits.push(ms)})};
};
test('fixed Aero inventory rejects wrong chain, mismatched factory bytes or provider limit with no later read',async()=>{
 for(const [opts,count] of [[{chain:'0x1'},1],[{},4],[{transportAt:3},3]]){
  const f=fixture(opts);await assert.rejects(f.run());assert.equal(f.calls.length,count);assert.deepEqual(f.waits,Array(count-1).fill(500));
 }
});
if(process.env.FLASH_AERO_VOLATILE_METADATA_JSON){
 const raw=readFileSync(process.env.FLASH_AERO_VOLATILE_METADATA_JSON);
 // Actual archived bytecode, NOT live pool/config results; verify exact
 // historical metadata before using synthetic call responses around it.
 const code=JSON.parse(raw).runtimeBytecode.onchainBytecode;
 test('exact archived factory code, simulated pair/config transport: exposed scope is inventory only',async()=>{
  assert.equal((await verifyAeroMetadata('volatile',raw)).transformedRuntimeEqualsStored,true);
  for(const absent of [false,true]){
   const f=fixture({code,absent}),r=await f.run(),n=absent?17:24;
   assert.equal(r.status,absent?'no_registered_pool_observed':'registered_config_observed');
   assert.equal(r.rpcCalls,n);assert.equal(f.calls.length,n);assert.deepEqual(f.waits,Array(n-1).fill(500));
   assert.equal(r.pool===null,absent);assert.equal(r.quoteAttempted,false);assert.equal(r.feeContextVerified,false);
   assert.equal(r.executionEligible,false);assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));assert.equal(r.config.defaultFeeBps,'30');
  }
 });
 test('exact archived code, simulated transport: rejects registry, membership, identity, fee and canonical mutations',async()=>{
  for(const opts of [
   {alter:{factoryRegistry:m}},{alter:{getPool:d.token0}},{alter:{isPool:false}},{alter:{targetToFactory:m}},
   {alter:{POOL_TYPE:encodeBytes32String('CL')}},{alter:{token0:d.token1}},{alter:{token1:d.token0}},
   {alter:{factory:m}},{alter:{defaultFee:2001n}},{alter:{MAX_FEE:10001n}},{transportAt:9},{reorg:true}
  ]){
   const f=fixture({code,...opts});await assert.rejects(f.run());assert.ok(f.calls.length<=24);
   if(opts.transportAt)assert.equal(f.calls.length,opts.transportAt);
  }
 });
}

test('frozen actual public source metadata record distinguishes selected content matches from chain execution',()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-metaquoter-source-reference.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'ffcdd1a6f66ebce6a754133389d1e20e23bae7ac52be8d1053b26a5e3ccc73c1');
 const x=JSON.parse(raw);
 assert.equal(x.matchId,'56641937');assert.equal(x.runtimeMatch,'match');assert.equal(x.sourceFilesMatched,4);
 assert.equal(x.metadataSourceFileCount,33);assert.equal(x.sourceFilesNotCompared,29);
 assert.equal(x.selectedSources.length,4);assert.ok(x.selectedSources.every(a=>a.match&&a.metadataKeccak256===a.locallyComputedKeccak256));
 assert.equal(x.fullCompilerRebuild,false);assert.equal(x.runtimeExactMatch,false);assert.equal(x.quoteOrExecutionEligible,false);
});

test('actual pinned Aero configuration archive records registration, pacing and no quote admission',()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-volatile-config-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'b4bed41490d8613ae7e81b2499caf0cabf228cc5ca2fb9a234cad60bb49d0816');
 const x=JSON.parse(raw),r=x.result;
 assert.equal(x.sourceCommit,'7040b41c42012e26f914a9b8c6ea99fc50ff78d0');
 assert.equal(x.declarationSHA256,r.declarationSHA256);assert.equal(x.error,null);
 assert.equal(x.requestCount,24);assert.equal(x.requests.length,24);assert.equal(r.rpcCalls,24);
 assert.deepEqual(x.requests.map(a=>a.method),[
 'eth_chainId','eth_getBlockByNumber','eth_getBlockByNumber','eth_getCode','eth_call','eth_getCode',
 ...Array(15).fill('eth_call'),'eth_getCode','eth_getBlockByNumber','eth_getBlockByNumber']);
 for(let i=0;i<x.requests.length;i++){
  const a=x.requests[i];assert.equal(a.httpStatus,200);assert.ok(Date.parse(a.completedAt)>=Date.parse(a.startedAt));
  if(i)assert.ok(Date.parse(a.startedAt)-Date.parse(x.requests[i-1].completedAt)>=500);
 }
 assert.equal(r.block.number,d.targetBlock);assert.equal(r.block.hash,d.targetBlockHash);
 assert.equal(r.factory,d.factory);assert.equal(r.factoryRuntime.keccak256,d.factoryRuntimeKeccak256);
 assert.equal(r.registry,d.registry);assert.equal(r.status,'registered_config_observed');
 assert.equal(r.pool.address,'0x800EB395B577B234C5065c8E0cCb0F3A1401B2c2');
 assert.equal(r.pool.poolType,d.poolType);assert.equal(r.pool.registryBindingObserved,true);
 assert.equal(r.pool.token0,d.token0);assert.equal(r.pool.token1,d.token1);
 assert.deepEqual(r.config,{
  paused:false,defaultFeeBps:'30',feeModule:'0x7949DE8d67E4F6b8509Bdbb43FF0503aF1247a7A',
  feeModuleGasLimit:'60000',discountRegistry:'0xaA48AAef655FB7CD7Acc04717f66022a4771a345',
  mevTaxModule:ZeroAddress,mevTaxModuleGasLimit:'15000',maxFeeBps:'2000'
 });
 assert.equal(r.quoteAttempted,false);assert.equal(r.quoteSemanticsVerified,false);
 assert.equal(r.feeContextVerified,false);assert.equal(r.executionEligible,false);
 assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));
});
