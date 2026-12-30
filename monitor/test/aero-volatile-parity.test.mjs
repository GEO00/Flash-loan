import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,ZeroAddress,encodeBytes32String,keccak256} from 'ethers';
import {observeVolatileParity} from '../aero-volatile-parity.mjs';
import {minimalProxyRuntime} from '../aero-volatile-fee-reference.mjs';
const root=new URL('../../docs/evidence/',import.meta.url);
const bytes=readFileSync(new URL('base-2026-12-30-aero-volatile-parity-declaration.json',root));
const d=JSON.parse(bytes),c=Object.fromEntries(d.contracts.map(x=>[x.role,x.address]));
const sha=raw=>createHash('sha256').update(raw).digest('hex'),q=x=>'0x'+BigInt(x).toString(16);
const now=Date.parse('2026-12-30T19:15:00Z');
const pinned={number:q(d.block.number),hash:d.block.hash,timestamp:q(d.block.timestampSeconds)};
const head={number:q(77340001),hash:'0x'+'ab'.repeat(32),timestamp:q(now/1000-1)};
const [t0,t1]=d.tokens;
const abi=new Interface([
 'function getPool(address,address) view returns(address)','function isPool(address) view returns(bool)',
 'function factory() view returns(address)','function POOL_TYPE() view returns(bytes32)',
 'function metadata() view returns(uint256,uint256,uint256,uint256,address,address)',
 'function getReserves() view returns(uint256,uint256,uint256)','function decimals() view returns(uint8)',
 'function targetToFactory(address) view returns(address)','function isPaused() view returns(bool)',
 'function implementation() view returns(address)','function feeModule() view returns(address)',
 'function mevTaxModule() view returns(address)','function defaultFee() view returns(uint256)',
 'function feeModuleGasLimit() view returns(uint32)','function customFee(address) view returns(uint24)',
 'function getBaseFee(address,address,uint256,uint256,uint256,uint256) view returns(uint256)',
 'function getFee(address,address,uint256,uint256,uint256,uint256) view returns(uint256,uint256,bool)',
 'function getAmountOut(uint256,address) view returns(uint256)',
 'function getAmountOutWithTotalFee(uint256,address) view returns(uint256)',
 'function quoteExactInputSingleV2(address,address,uint256) view returns(uint256)'
]);
// Constructed reserves; no historical market claim. Test uses fixed inputs.
const r0=2000000000000000000000n,r1=5000000000000n,last=BigInt(d.block.timestampSeconds)-5n;
function fixture({code={},alter={},failAt=-1,reorg=false,chain='0x2105',malformedAt=-1,wrongQuoteAt=-1}={}){
 const calls=[],waits=[];let pins=0;
 const rpc=async(method,params)=>{
  calls.push([method,params]);if(calls.length===failAt)throw Error('provider error');
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest')return head;
   assert.equal(params[0],pinned.number);pins++;return reorg&&pins>1?{...pinned,hash:'0x'+'bb'.repeat(32)}:pinned;
  }
  assert.equal(params[1],pinned.number);
  if(method==='eth_getCode')return code[params[0]]??'0x6000';
  assert.equal(method,'eth_call');const tx=params[0],f=abi.parseTransaction({data:tx.data}),name=f.name,args=f.args;
  const quote=['getAmountOut','getAmountOutWithTotalFee','quoteExactInputSingleV2'].includes(name);
  assert.deepEqual(Object.keys(tx).sort(),quote?['data','from','to']:['data','to']);
  if(quote)assert.equal(tx.from,ZeroAddress);
  const factoryNames=['getPool','isPool','isPaused','implementation','feeModule','mevTaxModule','defaultFee','feeModuleGasLimit','getBaseFee','getFee'];
  if(factoryNames.includes(name))assert.equal(tx.to,c.factory);
  const other={factory:c.pool,POOL_TYPE:c.pool,metadata:c.pool,getReserves:c.pool,targetToFactory:c.registry,customFee:c.feeModule,getAmountOut:c.pool,getAmountOutWithTotalFee:c.pool,quoteExactInputSingleV2:c.metaquoter};
  if(other[name])assert.equal(tx.to,other[name]);
  const defaults={getPool:[c.pool],isPool:[true],factory:[c.factory],POOL_TYPE:[encodeBytes32String('V2_VOLATILE')],metadata:[10n**18n,10n**6n,r0,r1,t0.address,t1.address],getReserves:[r0,r1,last],targetToFactory:[c.factory],isPaused:[false],implementation:[c.implementation],feeModule:[c.feeModule],mevTaxModule:[ZeroAddress],defaultFee:[30n],feeModuleGasLimit:[60000n],customFee:[0n],getBaseFee:[30n],getFee:[30n,0n,false]};
  if(name==='getPool')assert.deepEqual([...args],[t0.address,t1.address]);
  if(['isPool','targetToFactory','customFee'].includes(name))assert.deepEqual([...args],[c.pool]);
  if(['getBaseFee','getFee'].includes(name)){
   assert.equal(args[0],c.pool);assert.ok([ZeroAddress,c.metaquoter].includes(args[1]));
   if(name==='getBaseFee')assert.equal(args[1],ZeroAddress);
   assert.ok(args[2]===50000000000000000n&&args[3]===0n||args[2]===0n&&args[3]===100000000n);
   assert.deepEqual([...args.slice(4)],[r0,r1]);
  }
  let out=alter[name]??defaults[name];
  if(name==='decimals'){assert.ok([t0.address,t1.address].includes(tx.to));out=alter.decimals??[tx.to===t0.address?18n:6n];}
  if(quote){
   if(name==='quoteExactInputSingleV2')assert.equal(args[0],c.pool);
   const [gross,token]=name==='quoteExactInputSingleV2'?[args[2],args[1]]:args;
   assert.ok(token===t0.address&&gross===50000000000000000n||token===t1.address&&gross===100000000n);
   const [ri,ro]=token===t0.address?[r0,r1]:[r1,r0];
   const net=gross-gross*30n/10000n;
   out=[net*ro/(ri+net)+(calls.length===wrongQuoteAt?1n:0n)];
  }
  const raw=abi.encodeFunctionResult(name,out);
  return calls.length===malformedAt?raw+'00':raw;
 };
 return {calls,waits,run:()=>observeVolatileParity({rpc,now:()=>now,wait:async ms=>waits.push(ms)})};
}
test('fixed declaration, exact earlier actual evidence and hard read budget are independently bound',()=>{
 assert.equal(sha(bytes),'67d0d72bfb4a93e618f4fee9a75cc2aa015b0f4b0745f51722d7558a08106ce6');
 for(const [name,hash] of Object.entries(d.archives))assert.equal(sha(readFileSync(new URL(name,root))),hash);
 assert.deepEqual(d.fixedInputs,[{tokenInIndex:1,grossInputUnits:'100000000'},{tokenInIndex:0,grossInputUnits:'50000000000000000'}]);
 assert.equal(d.maxRpcReads,38);assert.equal(d.minimumSerialPostCompletionMs,500);
 for(const k of ['executionEligible','graphAdmission','profitDetermined','balanceVerified'])assert.equal(d[k],false);
});
test('chain, code and provider errors stop before any quote, even without verifier byte preimages',async()=>{
 for(const [opts,n] of [[{chain:'0x1'},1],[{},4],[{failAt:2},2]]){const f=fixture(opts);await assert.rejects(f.run());assert.equal(f.calls.length,n);assert.deepEqual(f.waits,Array(n-1).fill(500));}
});
const paths={
 factory:process.env.FLASH_AERO_VOLATILE_METADATA_JSON,implementation:process.env.FLASH_AERO_IMPL_RUNTIME_JSON,
 feeModule:process.env.FLASH_AERO_FEE_MODULE_RUNTIME_JSON,metaquoter:process.env.FLASH_AERO_METAQUOTER_RUNTIME_JSON};
if(Object.values(paths).every(Boolean)){
 const code=Object.fromEntries(Object.entries(paths).map(([role,path])=>[c[role],JSON.parse(readFileSync(path)).runtimeBytecode.onchainBytecode]));
 code[c.pool]=minimalProxyRuntime(c.implementation);
 test('archived exact code bytes with constructed reserve/transport fixture exercise all 38 paced reads and both directions',async()=>{
  for(const x of d.contracts.filter(x=>!x.runtimeReusedFromSameBlockArchive))assert.equal(keccak256(code[x.address]),x.keccak256);
  const f=fixture({code}),r=await f.run();
  assert.equal(r.rpcCalls,38);assert.deepEqual(f.waits,Array(37).fill(500));assert.equal(f.calls.length,38);
  assert.deepEqual(r.rows.map(x=>x.tokenInIndex),[1,0]);assert.ok(r.rows.every(x=>x.exactParity&&x.baseFeeBps==='30'&&x.metaquoterContextTotalFeeBps==='30'));
  assert.deepEqual(r.rows.map(x=>[x.baseQuoteUnits,x.directTotalQuoteUnits,x.metaquoterQuoteUnits]),[
   Array(3).fill(String(99700000n*r0/(r1+99700000n))),
   Array(3).fill(String(49850000000000000n*r1/(r0+49850000000000000n)))]);
  assert.equal(r.runtime.find(x=>x.role==='registry').source,'prior_same_block_archive');
  const feeCalls=f.calls.filter(([m,p])=>m==='eth_call'&&abi.parseTransaction({data:p[0].data}).name==='getFee');
  assert.deepEqual(feeCalls.map(([,p])=>abi.parseTransaction({data:p[0].data}).args[1]),[ZeroAddress,c.metaquoter,ZeroAddress,c.metaquoter]);
  for(const k of ['executionEligible','graphAdmission','profitDetermined','actualReceivedBalancesVerified','executionFeeVerified'])assert.equal(r[k],false);
 });
 test('same-block identity, reserve, fee, quote and malformed response mutations fail closed',async()=>{
  for(const opts of [
   {code:{...code,[c.metaquoter]:'0x6000'}},{alter:{getPool:[c.metaquoter]}},{alter:{isPool:[false]}},
   {alter:{metadata:[10n**18n,10n**6n,r0,r1,t1.address,t0.address]}},{alter:{getReserves:[r0,r1+1n,last]}},
   {alter:{getReserves:[r0,r1,BigInt(d.block.timestampSeconds)+1n]}},{alter:{decimals:[9n]}},
   {alter:{targetToFactory:[c.metaquoter]}},{alter:{isPaused:[true]}},{alter:{customFee:[1n]}},
   {alter:{getBaseFee:[31n]}},{alter:{getFee:[30n,1n,false]}},{alter:{getFee:[30n,0n,true]}},
   {wrongQuoteAt:28},{malformedAt:29},{failAt:30},{reorg:true}
  ]){const f=fixture({code,...opts});await assert.rejects(f.run());assert.ok(f.calls.length<=38);}
 });
}

const actualRaw=readFileSync(new URL('base-2026-12-30-aero-volatile-parity-result.json',root));
const actual=JSON.parse(actualRaw);
test('actual historical quote receipt binds exact calldata, raw responses, time and independently computed outputs',()=>{
 assert.equal(sha(actualRaw),'516332b4a98e4fa81c246b1365b319f60a52193d56233b198f4746c0f25219eb');
 assert.equal(actual.sourceCommit,'bddbb2ccf88703b11ffd204ce67c908558dd8110');
 assert.equal(actual.sourceTree,'fa3159bcaf757e8c7f6ea5cb032c1b6aa09068aa');
 assert.equal(actual.probeSHA256,'71b498b0a9a050cb0ea102b734daa8ed6655fa8998585fc9d674c9e685423359');
 assert.equal(actual.declarationSHA256,sha(bytes));assert.equal(actual.endpoint,'https://mainnet.base.org');assert.equal(actual.retries,0);assert.equal(actual.error,null);
 assert.equal(actual.requestCount,38);assert.equal(actual.requests.length,38);
 const result=actual.result;assert.deepEqual(result.block,d.block);assert.equal(result.rpcCalls,38);
 let lastTime=Date.parse(actual.startedAt);
 for(const [i,row] of actual.requests.entries()){
  const start=Date.parse(row.startedAt),end=Date.parse(row.completedAt);
  assert.ok(start-lastTime>=(i?500:0));assert.ok(end>=start);lastTime=end;
  assert.equal(row.httpStatus,200);assert.ok(!Object.hasOwn(row,'error'));
  if(row.method==='eth_call'||row.method==='eth_getCode')assert.equal(row.params[1],q(d.block.number));
 }
 assert.ok(Date.parse(actual.finishedAt)>=lastTime);assert.equal(result.observedAt,actual.finishedAt);
 assert.deepEqual(actual.requests.map(x=>x.method),['eth_chainId','eth_getBlockByNumber','eth_getBlockByNumber',...Array(5).fill('eth_getCode'),...Array(28).fill('eth_call'),'eth_getBlockByNumber','eth_getBlockByNumber']);
 assert.equal(actual.requests[0].response,'0x2105');
 for(const [i,x] of d.contracts.filter(x=>!x.runtimeReusedFromSameBlockArchive).entries()){
  const a=actual.requests[i+3];assert.equal(a.params[0],x.address);assert.deepEqual(a.response,{bytes:x.bytes,keccak256:x.keccak256});
 }
 const calls=actual.requests.filter(x=>x.method==='eth_call').map(x=>({row:x,f:abi.parseTransaction({data:x.params[0].data})}));
 assert.deepEqual(calls.map(x=>x.f.name),[
  'getPool','isPool','factory','POOL_TYPE','metadata','getReserves','decimals','decimals','targetToFactory','isPaused','implementation','feeModule','mevTaxModule','defaultFee','feeModuleGasLimit','customFee',
  ...Array.from({length:2},()=>['getBaseFee','getFee','getFee','getAmountOut','getAmountOutWithTotalFee','quoteExactInputSingleV2']).flat()
 ]);
 const reserves=abi.decodeFunctionResult('getReserves',calls[5].row.response);
 const [reserve0,reserve1,updated]=reserves;
 assert.deepEqual([reserve0,reserve1,updated],[1627236099964689881407n,2562334667827n,1798628078n]);
 assert.deepEqual(result.storedReserves,{reserve0Units:String(reserve0),reserve1Units:String(reserve1),lastUpdatedTimestampSeconds:String(updated)});
 for(const [i,t] of d.fixedInputs.entries()){
  const {tokenInIndex:n,grossInputUnits}=t,gross=BigInt(grossInputUnits),token=d.tokens[n].address;
  const entries=calls.slice(16+6*i,22+6*i),[base,total,meta,baseQ,totalQ,metaQ]=entries;
  const fees=[base,total,meta];
  for(const [idx,{row,f}] of fees.entries()){
   assert.equal(row.params[0].to,c.factory);assert.equal(f.args[0],c.pool);assert.equal(f.args[1],idx===2?c.metaquoter:ZeroAddress);
   assert.deepEqual([...f.args.slice(2)],n===0?[gross,0n,reserve0,reserve1]:[0n,gross,reserve0,reserve1]);
   assert.ok(!Object.hasOwn(row.params[0],'from'));
   const val=abi.decodeFunctionResult(f.name,row.response);assert.deepEqual([...val],idx?[30n,0n,false]:[30n]);
  }
  const fee=gross*30n/10000n, net=gross-fee;
  const [rin,rout]=n===0?[reserve0,reserve1]:[reserve1,reserve0];
  const expected=(net*rout)/(rin+net);
  assert.equal(expected,i===0?63313012502270939n:78494122n);
  for(const [idx,{row,f}] of [baseQ,totalQ,metaQ].entries()){
   assert.equal(row.params[0].to,idx===2?c.metaquoter:c.pool);assert.equal(row.params[0].from,ZeroAddress);
   assert.deepEqual([...f.args],idx===2?[c.pool,token,gross]:[gross,token]);
   assert.equal(abi.decodeFunctionResult(f.name,row.response)[0],expected);
  }
  const a=result.rows[i];assert.equal(a.tokenIn,token);assert.equal(a.grossInputUnits,grossInputUnits);
  assert.deepEqual([a.baseQuoteUnits,a.directTotalQuoteUnits,a.metaquoterQuoteUnits],Array(3).fill(String(expected)));
  assert.deepEqual(a.feeUnits,Array(3).fill(String(fee)));assert.equal(a.exactParity,true);
 }
 assert.equal(result.readOnlyQuoteParityVerified,true);
 for(const k of ['actualReceivedBalancesVerified','executionFeeVerified','graphAdmission','executionEligible','profitDetermined'])assert.equal(result[k],false);
});
if(Object.values(paths).every(Boolean)){
 test('replay actual raw read receipts offline through unchanged pinned probe and exact known code preimages',async()=>{
  const code=Object.fromEntries(Object.entries(paths).map(([role,path])=>[c[role],JSON.parse(readFileSync(path)).runtimeBytecode.onchainBytecode]));
  code[c.pool]=minimalProxyRuntime(c.implementation);
  let index=0;const waits=[];
  const rpc=async(method,params)=>{
   const row=actual.requests[index++];assert.ok(row);assert.equal(method,row.method);assert.deepEqual(params,row.params);
   if(method==='eth_getCode'){const raw=code[params[0]];assert.deepEqual(row.response,{bytes:(raw.length-2)/2,keccak256:keccak256(raw)});return raw;}
   return row.response;
  };
  const replay=await observeVolatileParity({rpc,now:()=>Date.parse(actual.finishedAt),wait:async ms=>waits.push(ms)});
  assert.equal(index,38);assert.deepEqual(waits,Array(37).fill(500));assert.deepEqual(replay,actual.result);
 });
}
