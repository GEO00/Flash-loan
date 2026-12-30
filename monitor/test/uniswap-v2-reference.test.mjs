import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,ZeroAddress} from 'ethers';
import {BASE} from '../scanner.mjs';
import {UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from '../venues/uniswap-v2.mjs';
import {observeV2Reference} from '../uniswap-v2-reference.mjs';
const now=Date.parse('2026-12-30T12:50:00Z'),q=n=>'0x'+BigInt(n).toString(16);
const old={number:q(77189766),hash:'0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0',timestamp:q(1798628328)};
const head={number:q(77200000),hash:'0x'+'34'.repeat(32),timestamp:q(now/1000-2)};
const pool='0x'+'56'.repeat(20),abi=new Interface(['function decimals() view returns(uint8)','function factory() pure returns(address)','function getPair(address,address) view returns(address)','function getAmountsOut(uint256,address[]) view returns(uint256[])']);
function fixture({absent=false,warn=false,reorg=false,wrongFactory=false}={}){
 let calls=[],targetReads=0;
 const rpc=async(m,p)=>{
  calls.push([m,p]);
  if(m==='eth_chainId')return '0x2105';
  if(m==='eth_getBlockByNumber'){
   if(p[0]==='latest')return head;
   targetReads++;return reorg&&targetReads>1?{...old,hash:'0x'+'55'.repeat(32)}:old;
  }
  assert.equal(m,'eth_call');assert.equal(p[1],old.number);
  const {to,data}=p[0],f=abi.parseTransaction({data});
  if(f.name==='decimals')return abi.encodeFunctionResult(f.name,[to.toLowerCase()===BASE.usdc.toLowerCase()?6:18]);
  if(f.name==='factory'){assert.equal(to,UNISWAP_V2_ROUTER);return abi.encodeFunctionResult(f.name,[wrongFactory?pool:UNISWAP_V2_FACTORY]);}
  if(f.name==='getPair'){assert.equal(to,UNISWAP_V2_FACTORY);if(warn)throw Error(warn===true?'Base RPC HTTP 429':warn);return abi.encodeFunctionResult(f.name,[absent?ZeroAddress:pool]);}
  assert.equal(to,UNISWAP_V2_ROUTER);assert.equal(f.args[0],1000000000n);
  assert.deepEqual([...f.args[1]].map(x=>x.toLowerCase()),[BASE.usdc,BASE.weth].map(x=>x.toLowerCase()));
  return abi.encodeFunctionResult(f.name,[[1000000000n,123456789n]]);
 };
 return {calls,run:()=>observeV2Reference({rpc,now:()=>now,wait:async()=>{}})};
}
test('fixed pinned V2 quote proves exact input/precision/factory metadata, no profit or execution',async()=>{
 const f=fixture(),r=await f.run();assert.equal(r.status,'quoted');assert.equal(r.inputUnits,'1000000000');assert.equal(r.outputUnits,'123456789');
 assert.equal(r.rpcCalls,10);assert.equal(r.executable,false);assert.equal(r.poolAddress,pool);assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));
});
test('pair absent stays unavailable, no quote, final canonical checks still made',async()=>{
 const f=fixture({absent:true}),r=await f.run();assert.equal(r.status,'unavailable');assert.equal(r.outputUnits,null);assert.equal(r.poolAddress,null);assert.equal(r.rpcCalls,9);
});
test('provider error, wrong router factory or reorg stops without fabricated result',async()=>{
 for(const opts of [{warn:true},{warn:'Base RPC provider rate or service limit'},{reorg:true},{wrongFactory:true}]){
  const f=fixture(opts);await assert.rejects(f.run());assert.ok(f.calls.length<=10);
  if(opts.warn)assert.equal(f.calls.length,7);
 }
});
