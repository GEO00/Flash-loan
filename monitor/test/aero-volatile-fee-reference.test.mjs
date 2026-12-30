import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,keccak256,ZeroAddress} from 'ethers';
import {minimalProxyRuntime,verifyVolatileFeeMetadata,observeVolatileFeeReference} from '../aero-volatile-fee-reference.mjs';
import {verifyAeroMetadata} from '../aero-runtime-reference.mjs';

const d=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-volatile-fee-reference-declaration.json',import.meta.url)));
const [impl,module]=d.contracts;
const now=Date.parse('2026-12-30T17:20:11Z'),q=n=>'0x'+BigInt(n).toString(16);
const pinned={number:q(d.targetBlock),hash:d.targetBlockHash,timestamp:q(1798628328)};
const latest={number:q(77304178),hash:'0x'+'54'.repeat(32),timestamp:q(now/1000-1|0)};
const abi=new Interface([
 'function implementation() view returns(address)','function feeModule() view returns(address)',
 'function defaultFee() view returns(uint256)','function feeModuleGasLimit() view returns(uint32)',
 'function mevTaxModule() view returns(address)','function isPaused() view returns(bool)',
 'function factory() view returns(address)','function customFee(address) view returns(uint24)',
 'function MAX_FEE() view returns(uint256)','function ZERO_FEE_INDICATOR() view returns(uint256)'
]);
function fixture({code={},alter={},failAt=-1,reorg=false,chain='0x2105',malformedAt=-1}={}){
 const calls=[],waits=[];let pin=0;
 const values={implementation:impl.address,feeModule:module.address,defaultFee:30n,feeModuleGasLimit:60000n,mevTaxModule:ZeroAddress,isPaused:false,factory:d.factory,customFee:0n,MAX_FEE:300n,ZERO_FEE_INDICATOR:420n,...alter};
 const rpc=async(method,params)=>{
  calls.push([method,params]);if(calls.length===failAt)throw Error('provider limit');
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest')return latest;
   assert.equal(params[0],pinned.number);pin++;
   return reorg&&pin>1?{...pinned,hash:'0x'+'12'.repeat(32)}:pinned;
  }
  assert.equal(params[1],pinned.number);
  if(method==='eth_getCode')return code[params[0]]??'0x6000';
  assert.equal(method,'eth_call');const tx=abi.parseTransaction({data:params[0].data});assert.ok(tx&&Object.hasOwn(values,tx.name));
  const to=['factory','customFee','MAX_FEE','ZERO_FEE_INDICATOR'].includes(tx.name)?module.address:d.factory;assert.equal(params[0].to,to);
  if(tx.name==='customFee')assert.equal(tx.args[0],d.pool);else assert.equal(tx.args.length,0);
  const raw=abi.encodeFunctionResult(tx.name,[values[tx.name]]);
  return calls.length===malformedAt?raw+'00':raw;
 };
 return{calls,waits,run:()=>observeVolatileFeeReference({rpc,now:()=>now,wait:async ms=>waits.push(ms)})};
}
test('public pool preimage equals prior historical fingerprint; records are source identity only',()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-volatile-fee-source-reference.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'40b3a3988b9103dc9b425edcfd4250323a91c6779cfb9ccd13278225bc5e8130');
 const x=JSON.parse(raw);assert.equal(x.poolVerifierLookup.httpStatus,404);
 const proxy=minimalProxyRuntime(impl.address);assert.equal((proxy.length-2)/2,45);assert.equal(keccak256(proxy),d.poolRuntimeKeccak256);
 assert.equal(x.proxyPreimage.runtimeKeccak256,d.poolRuntimeKeccak256);assert.equal(x.proxyPreimage.equalsPreviouslyObservedFingerprint,true);
 for(const [role,n,total] of [['factory',6,25],['implementation',8,23],['fee-module',5,5],['discount-registry',1,13]]){
  const r=x.records[role];assert.equal(r.matches.length,n);assert.equal(r.metadataSourceFileCount,total);assert.equal(r.notCompared,total-n);assert.ok(r.matches.every(e=>e.match&&e.metadataKeccak256===e.localKeccak256));assert.equal(r.runtimeMatch,'match');
 }
 assert.equal(x.historicalImplementationRuntimeObserved,false);assert.equal(x.historicalFeeModuleRuntimeObserved,false);assert.equal(x.effectiveFeeVerified,false);assert.equal(x.quoteAttempted,false);assert.equal(x.executionEligible,false);
 assert.throws(()=>minimalProxyRuntime(ZeroAddress));
});
test('wrong chain or runtime fails before any quote or further reads',async()=>{
 for(const [opts,n] of [[{chain:'0x1'},1],[{},4],[{failAt:2},2]]){
  const f=fixture(opts);await assert.rejects(f.run());assert.equal(f.calls.length,n);assert.deepEqual(f.waits,Array(n-1).fill(500));
 }
});
if(process.env.FLASH_AERO_VOLATILE_METADATA_JSON&&process.env.FLASH_AERO_IMPL_RUNTIME_JSON&&process.env.FLASH_AERO_FEE_MODULE_RUNTIME_JSON){
 const byRole={implementation:readFileSync(process.env.FLASH_AERO_IMPL_RUNTIME_JSON),'fee-module':readFileSync(process.env.FLASH_AERO_FEE_MODULE_RUNTIME_JSON)};
 const factoryRaw=readFileSync(process.env.FLASH_AERO_VOLATILE_METADATA_JSON);
 const code={[d.factory]:JSON.parse(factoryRaw).runtimeBytecode.onchainBytecode,[d.pool]:minimalProxyRuntime(impl.address),[impl.address]:JSON.parse(byRole.implementation).runtimeBytecode.onchainBytecode,[module.address]:JSON.parse(byRole['fee-module']).runtimeBytecode.onchainBytecode};
 test('actual archived verifier references and synthetic pinned transport: raw fee cases only',async()=>{
  assert.equal((await verifyAeroMetadata('volatile',factoryRaw)).transformedRuntimeEqualsStored,true);
  for(const [role,raw] of Object.entries(byRole)){
   const r=await verifyVolatileFeeMetadata(role,raw);assert.equal(r.transformedEqualsStored,true);assert.equal(r.historicalRuntimeObserved,false);
   const mutated=Buffer.from(raw);mutated[0]^=1;await assert.rejects(verifyVolatileFeeMetadata(role,mutated));
  }
  for(const [v,expected] of [[0n,'no_custom_override'],[30n,'custom_override_bps'],[300n,'custom_override_bps'],[420n,'explicit_zero_override_sentinel']]){
   const f=fixture({code,alter:{customFee:v}}),r=await f.run();
   assert.equal(r.rpcCalls,19);assert.equal(f.calls.length,19);assert.deepEqual(f.waits,Array(18).fill(500));
   assert.equal(r.rawPoolFeeOverride,String(v));assert.equal(r.rawOverrideInterpretation,expected);
   assert.equal(r.proxyBytesMatched,true);assert.equal(r.factoryBindingsVerified,true);assert.equal(r.effectiveFeeVerified,false);assert.equal(r.quoteAttempted,false);assert.equal(r.executionEligible,false);assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));
  }
 });
 test('actual verifier bytes and synthetic transport reject code, configuration, override, reorg, and provider mutations',async()=>{
  for(const opts of [
   {code:{...code,[d.pool]:'0x6000'}},{code:{...code,[impl.address]:'0x6000'}},{code:{...code,[module.address]:'0x6000'}},
   {alter:{implementation:module.address}},{alter:{feeModule:impl.address}},{alter:{defaultFee:31n}},{alter:{feeModuleGasLimit:60001n}},
   {alter:{mevTaxModule:impl.address}},{alter:{isPaused:true}},{alter:{factory:impl.address}},{alter:{customFee:301n}},{alter:{customFee:421n}},
   {alter:{MAX_FEE:301n}},{alter:{ZERO_FEE_INDICATOR:421n}},{failAt:15},{malformedAt:9},{reorg:true}
  ]){
   const f=fixture({code,...opts});await assert.rejects(f.run());assert.ok(f.calls.length<=19);
   if(opts.failAt)assert.equal(f.calls.length,opts.failAt);
  }
 });
}

test('actual fixed historical fee observation retains 19 paced receipts and no quote or execution admission',()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-volatile-fee-reference-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'da999e74e8ba0c7ef9a0a6fb518e0d01f8ae4dc546d83c14bb87a156477e8e13');
 const a=JSON.parse(raw),r=a.result;
 assert.equal(a.sourceCommit,'cd6fdc5f5f98a2478af0d571b0a24b0ac184def1');
 assert.equal(a.endpoint,'https://mainnet.base.org');assert.equal(a.error,null);assert.equal(a.retries,0);
 assert.equal(a.requestCount,19);assert.equal(r.rpcCalls,19);
 assert.deepEqual(a.requests.map(x=>x.method),['eth_chainId','eth_getBlockByNumber','eth_getBlockByNumber',...Array(4).fill('eth_getCode'),...Array(10).fill('eth_call'),'eth_getBlockByNumber','eth_getBlockByNumber']);
 let last=Date.parse(a.startedAt);
 for(const [i,x] of a.requests.entries()){
  const start=Date.parse(x.startedAt),end=Date.parse(x.completedAt);
  assert.equal(x.httpStatus,200);assert.ok(start-last>=(i?500:0));assert.ok(end>=start);last=end;
  assert.ok(!Object.hasOwn(x,'error'));
 }
 assert.equal(Date.parse(a.finishedAt),last);assert.equal(r.observedAt,a.finishedAt);
 assert.equal(a.declarationSHA256,r.declarationSHA256);
 assert.equal(r.chainId,8453);assert.equal(r.block.number,d.targetBlock);assert.equal(r.block.hash,d.targetBlockHash);assert.equal(r.block.timestampSeconds,1798628328);
 assert.equal(r.factory,d.factory);assert.equal(r.pool,d.pool);assert.equal(r.implementation,impl.address);assert.equal(r.feeModule,module.address);
 assert.deepEqual(r.factoryRuntime,{bytes:d.factoryRuntimeBytes,keccak256:d.factoryRuntimeKeccak256});
 assert.deepEqual(r.poolRuntime,{bytes:d.poolRuntimeBytes,keccak256:d.poolRuntimeKeccak256});
 for(const [role,x] of [['implementationRuntime',impl],['feeModuleRuntime',module]])assert.deepEqual(r[role],{bytes:x.runtimeBytes,keccak256:x.storedRuntimeKeccak256});
 assert.equal(r.factoryBindingsVerified,true);assert.equal(r.proxyBytesMatched,true);
 assert.equal(r.rawPoolFeeOverride,'0');assert.equal(r.rawOverrideInterpretation,'no_custom_override');
 assert.equal(r.defaultFeeBps,d.defaultFeeBps);assert.equal(r.feeModuleGasLimit,d.feeModuleGasLimit);assert.equal(r.mevTaxModule,d.expectedMevTaxModule);
 for(const k of ['effectiveFeeVerified','quoteAttempted','quoteSemanticsVerified','executionEligible'])assert.equal(r[k],false);
 assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));
});
