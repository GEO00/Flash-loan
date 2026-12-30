import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,id} from 'ethers';
import {createUniswapV2Venue,UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from '../venues/uniswap-v2.mjs';
const USDC='0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const WETH='0x4200000000000000000000000000000000000006';
const EURC='0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42';
const OTHER='0x'+'8'.repeat(40),POOL='0x'+'7'.repeat(40),ZERO='0x'+'0'.repeat(40);
const INPUT=90071992547409931n,OUTPUT=90071992547409933n;
const factory=new Interface(['function getPair(address,address) returns(address)']);
const router=new Interface(['function getAmountsOut(uint256,address[]) returns(uint256[])']);
const getPool=(p=POOL)=>factory.encodeFunctionResult('getPair',[p]);
const getQuote=(a=[INPUT,OUTPUT])=>router.encodeFunctionResult('getAmountsOut',[a]);
function fixture({poolRaw=getPool(),quoteRaw=getQuote(),failure=null}={}){
 const requests=[],approvedTokens=[USDC,WETH,EURC],venue=createUniswapV2Venue({approvedTokens});
 const call=async(to,data)=>{
   requests.push({to,data,pin:'0xf00'});
   if(to===UNISWAP_V2_FACTORY){
     assert.equal(data.slice(0,10),id('getPair(address,address)').slice(0,10));
     assert.deepEqual([...factory.decodeFunctionData('getPair',data)],[WETH,USDC]);
     if(failure==='discover')throw Error('fixture failure');return poolRaw;
   }
   assert.equal(to,UNISWAP_V2_ROUTER);
   assert.equal(data.slice(0,10),id('getAmountsOut(uint256,address[])').slice(0,10));
   const [amount,path]=router.decodeFunctionData('getAmountsOut',data);
   assert.equal(amount,INPUT);assert.ok(path.length===2&&((path[0]===WETH&&path[1]===USDC)||(path[0]===USDC&&path[1]===WETH)));
   if(failure==='quote')throw Error('fixture failure');return quoteRaw;
 };
 const discover=(a=USDC,b=WETH)=>venue.discover({call,tokenA:a,tokenB:b});
 const quote=(pool,a=USDC,b=WETH,amountIn=INPUT)=>venue.quote({call,pool,tokenIn:a,tokenOut:b,amountIn});
 return {venue,requests,approvedTokens,call,discover,quote};
}
test('official Base addresses, exact pair binding, one pinned call per discovery/leg for both directions',async()=>{
 const f=fixture();
 assert.equal(UNISWAP_V2_FACTORY.toLowerCase(),'0x8909dc15e40173ff4699343b6eb8132c65e18ec6');
 assert.equal(UNISWAP_V2_ROUTER.toLowerCase(),'0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24');
 const [p]=await f.discover();
 assert.deepEqual(p,{id:'uniswap-v2-pair',label:'Uniswap V2',params:{token0:WETH,token1:USDC,factory:UNISWAP_V2_FACTORY},status:'registered',poolAddress:POOL});
 assert.equal(await f.quote(p),OUTPUT);assert.equal(await f.quote(p,WETH,USDC),OUTPUT);
 assert.equal(f.requests.length,3);assert.ok(f.requests.every(x=>x.pin==='0xf00'));
});
test('explicit zero absence, malformed ABI and invalid pool identity distinguish unavailable; no quote',async()=>{
 for(const [raw,reason] of [[getPool(ZERO),'not_registered_at_block'],[false,'discovery_unavailable'],[getPool()+'00','discovery_unavailable'],['0x01'+getPool().slice(4),'discovery_unavailable'],[getPool(USDC),'discovery_unavailable'],[getPool(UNISWAP_V2_ROUTER),'discovery_unavailable']]){
   const f=fixture({poolRaw:raw}),[p]=await f.discover();
   assert.equal(p.status,'unavailable');assert.equal(p.poolAddress,null);assert.equal(p.reason,reason);
   await assert.rejects(f.quote(p));assert.equal(f.requests.length,1);
 }
 const f=fixture({failure:'discover'}),[p]=await f.discover();assert.equal(p.reason,'discovery_unavailable');
});
test('approved tokens copied; unrelated pair, forged descriptor, different adapter/caller and invalid amounts refused before reads',async()=>{
 const f=fixture();
 f.approvedTokens.push(OTHER);
 for(const [a,b] of [[USDC,OTHER],[USDC,USDC.toLowerCase()],[ZERO,WETH],['invalid',WETH]])await assert.rejects(f.discover(a,b));
 assert.equal(f.requests.length,0);
 const [p]=await f.discover(),g=fixture();
 await assert.rejects(f.quote({...p}));
 await assert.rejects(g.quote(p));
 await assert.rejects(f.venue.quote({call:g.call,pool:p,tokenIn:USDC,tokenOut:WETH,amountIn:INPUT}));
 await assert.rejects(f.quote(p,USDC,EURC));
 for(const n of [0n,-1n,1,'1',1n<<256n])await assert.rejects(f.quote(p,USDC,WETH,n));
 assert.throws(()=>{p.params.token1=EURC;},TypeError);assert.throws(()=>{p.poolAddress=OTHER;},TypeError);
 assert.equal(f.requests.length,1);assert.equal(g.requests.length,0);
 for(const tokens of [undefined,[USDC],[USDC,USDC.toLowerCase()],[USDC,ZERO],[USDC,UNISWAP_V2_FACTORY]])assert.throws(()=>createUniswapV2Venue({approvedTokens:tokens}));
});
test('noncanonical, false, wrong length, wrong input and zero output quote fail closed',async()=>{
 for(const raw of [false,'0x',getQuote()+'00',getQuote([INPUT]),getQuote([INPUT,OUTPUT,1n]),getQuote([INPUT+1n,OUTPUT]),getQuote([INPUT,0n]),'0x'+(64n).toString(16).padStart(64,'0')+getQuote().slice(66)]){
   const f=fixture({quoteRaw:raw}),[p]=await f.discover();await assert.rejects(f.quote(p));assert.equal(f.requests.length,2);
 }
 const f=fixture({failure:'quote'}),[p]=await f.discover();await assert.rejects(f.quote(p),/fixture failure/);
});
