import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,ZeroAddress} from 'ethers';
import {BASE} from '../scanner.mjs';
import {uniswapVenue,aerodromeVenue} from '../venues/core.mjs';
const factory=new Interface(['function getPool(address,address,uint24) view returns(address)']);
const aeroFac=new Interface(['function getPool(address,address,bool) view returns(address)']);
const uni=new Interface(['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns(uint256,uint160,uint32,uint256)']);
const aero=new Interface(['function getAmountsOut(uint256,(address,address,bool,address)[]) returns(uint256[])']);
const addresses=['0x'+'11'.repeat(20),'0x'+'22'.repeat(20),'0x'+'33'.repeat(20),'0x'+'44'.repeat(20)];
test('Uniswap core refuses unknown or forged pool, exact fill price bounds and crossed call identity',async()=>{
 let calls=0,clamp=false;
 const call=async(to,data)=>{
  calls++;
  if(to===BASE.uniswapQuoter){
   const [p]=uni.decodeFunctionData('quoteExactInputSingle',data);
   assert.equal(p[2],1000000n);assert.equal(p[3],100n);
   return uni.encodeFunctionResult('quoteExactInputSingle',[20n,clamp?4295128740n:100000000000000000000n,1,100n]);
  }
  const p=factory.decodeFunctionData('getPool',data);
  return factory.encodeFunctionResult('getPool',[addresses[[100n,500n,3000n,10000n].indexOf(p[2])]]);
 };
 const pools=await uniswapVenue.discover({call,tokenA:BASE.usdc,tokenB:BASE.weth});
 assert.equal(calls,4);assert.equal(pools.length,4);
 const args={call,pool:pools[0],tokenIn:BASE.usdc,tokenOut:BASE.weth,amountIn:1000000n};
 assert.equal(await uniswapVenue.quote(args),20n);
 await assert.rejects(()=>uniswapVenue.quote({...args,pool:{...pools[0]}}),/Unverified/);
 await assert.rejects(()=>uniswapVenue.quote({...args,call:async()=>{throw Error('unexpected');}}),/Unverified/);
 clamp=true;await assert.rejects(()=>uniswapVenue.quote(args),/No complete/);
});
test('classic Aerodrome discovers volatile and stable separately; exact returned input required; duplicate pools unavailable',async()=>{
 let alias=false,bad=false;
 const call=async(to,data)=>{
  if(to===BASE.aerodromeFactory){const p=aeroFac.decodeFunctionData('getPool',data);return aeroFac.encodeFunctionResult('getPool',[alias?addresses[0]:p[2]?addresses[1]:addresses[0]]);}
  const [n,routes]=aero.decodeFunctionData('getAmountsOut',data);
  assert.equal(routes[0][2],true);assert.equal(routes[0][3],BASE.aerodromeFactory);
  return aero.encodeFunctionResult('getAmountsOut',[[bad?n+1n:n,42n]]);
 };
 let pools=await aerodromeVenue.discover({call,tokenA:BASE.usdc,tokenB:BASE.weth});
 assert.deepEqual(pools.map(x=>x.params.stable),[false,true]);
 const args={call,pool:pools[1],tokenIn:BASE.usdc,tokenOut:BASE.weth,amountIn:1000000n};
 assert.equal(await aerodromeVenue.quote(args),42n);
 bad=true;await assert.rejects(()=>aerodromeVenue.quote(args),/No complete/);
 alias=true;pools=await aerodromeVenue.discover({call,tokenA:BASE.usdc,tokenB:BASE.weth});
 assert.ok(pools.every(p=>p.status==='unavailable'));
});
test('zero or malformed factory responses remain unavailable',async()=>{
 let i=0;
 const call=async()=>++i===1?factory.encodeFunctionResult('getPool',[ZeroAddress]):'0x0';
 const rows=await uniswapVenue.discover({call,tokenA:BASE.usdc,tokenB:BASE.weth});
 assert.ok(rows.every(x=>x.status==='unavailable'));assert.equal(rows[0].reason,'not_registered_at_block');
});
