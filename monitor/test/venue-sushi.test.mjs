import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface, ZeroAddress } from 'ethers';
import { SUSHI_BASE, sushiVenue } from '../venues/sushi.mjs';

const WETH='0x4200000000000000000000000000000000000006';
const USDC='0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const OTHER='0x1111111111111111111111111111111111111111';
// Deterministic values computed offline from the official CREATE2 inputs.
// Fixture existence is synthetic, not a live pool or liquidity assertion.
const P100='0x482fe995c4a52bc79271ab29a53591363ee30a89';
const P500='0x57713f7716e0b0f65ec116912f834e49805480d2';
const P3000='0x41595326aabe6132fc6c7ae71af087a3a9dbc9f6';
const P10000='0x6fa08690355261b5360b2302bbf78f63e2b014f5';
const PRICE = 2n**96n;
const factory = new Interface(['function getPool(address,address,uint24) returns(address)']);
const quoter = new Interface([
  'function factory() returns(address)',
  'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)',
]);
const factoryWord = quoter.encodeFunctionResult('factory',[SUSHI_BASE.factory]);
const returnedAddress = value => factory.encodeFunctionResult('getPool',[value]);
const returnedQuote = (amount=1234567890123456789n,price=PRICE,ticks=0,gas=150000n) =>
  quoter.encodeFunctionResult('quoteExactInputSingle',[amount,price,ticks,gas]);

function fixture({bound=factoryWord,tiers={100:P100,500:P500,3000:P3000,10000:P10000},quote=returnedQuote()}={}) {
  const calls=[];
  const call = async (to,data)=>{
    calls.push({to,data});
    if(to===SUSHI_BASE.quoterV2) {
      if(data===quoter.encodeFunctionData('factory')) return bound;
      if(typeof quote==='function') return quote(data);
      return quote;
    }
    assert.equal(to,SUSHI_BASE.factory);
    const [a,b,fee]=factory.decodeFunctionData('getPool',data);
    assert.equal(a.toLowerCase(),WETH.toLowerCase());
    assert.equal(b.toLowerCase(),USDC.toLowerCase());
    const r=tiers[Number(fee)];
    if(r instanceof Error) throw r;
    if(r===undefined) return returnedAddress(ZeroAddress);
    if(typeof r !== 'string' || r.length !== 42) return r;
    return returnedAddress(r);
  };
  return {calls,call};
}

async function discover(call) {
  return sushiVenue.discover({call,tokenA:USDC,tokenB:WETH});
}

async function quote(call,pool,tokenIn=USDC,tokenOut=WETH,amountIn=1000000n) {
  return sushiVenue.quote({call,pool,tokenIn,tokenOut,amountIn});
}

test('Sushi official factory, quoter binding, canonical pool identity and deterministic discovery budget',async()=>{
  const f=fixture();
  assert.equal(sushiVenue.id,'sushi-v3');
  const pools=await discover(f.call);
  assert.equal(f.calls.length,5);
  assert.deepEqual(pools.map(p=>p.params.fee),[100,500,3000,10000]);
  assert.deepEqual(pools.map(p=>p.poolAddress),[P100,P500,P3000,P10000]);
  assert.deepEqual(pools.map(p=>p.status),Array(4).fill('registered'));
  assert.equal(pools[1].label,'SushiSwap V3 · 0.05%');
  assert.equal(pools[1].params.token0,WETH.toLowerCase());
  assert.equal(pools[1].params.token1,USDC.toLowerCase());
  const reversed=fixture();
  assert.deepEqual(await sushiVenue.discover({call:reversed.call,tokenA:WETH,tokenB:USDC}),pools);
  assert.deepEqual(reversed.calls,f.calls);
});

test('Sushi discovery distinguishes missing, malformed, mismatched and valid pools',async()=>{
  const f=fixture({tiers:{
    100:ZeroAddress,
    500:returnedAddress(P500)+'00',
    3000:OTHER,
    10000:P10000,
  }});
  const pools=await discover(f.call);
  assert.equal(f.calls.length,5);
  assert.deepEqual(pools.map(p=>p.status),['unavailable','unavailable','unavailable','registered']);
  assert.deepEqual(pools.map(p=>p.poolAddress),[null,null,null,P10000]);
  assert.match(pools[0].reason,/No registered pool/);
  assert.match(pools[1].reason,/malformed/);
  assert.match(pools[2].reason,/derivation/);
});

test('Sushi bad RPC and malformed address padding never create pools',async()=>{
  const f=fixture({tiers:{
    100:new Error('fixture transport error'),
    500:'0x01'+'00'.repeat(11)+P500.slice(2),
    3000:'0x',
    10000:'0x'+'zz'.repeat(32),
  }});
  const pools=await discover(f.call);
  assert.equal(f.calls.length,5);
  assert(pools.every(p=>p.status==='unavailable'&&p.poolAddress===null));
  assert(pools.every(p=>!p.reason.includes('transport error')));
});

test('Sushi absent or mismatched quoter factory short-circuits all pool calls',async()=>{
  for(const bound of [quoter.encodeFunctionResult('factory',[OTHER]), '0x',factoryWord+'00',
    '0x01'+'00'.repeat(11)+SUSHI_BASE.factory.slice(2)]) {
    const f=fixture({bound});
    const pools=await discover(f.call);
    assert.equal(f.calls.length,1);
    assert.equal(pools.length,4);
    assert(pools.every(p=>p.status==='unavailable'&&p.poolAddress===null));
  }
});

test('Sushi rejects malformed or same/zero tokens before any RPC',async()=>{
  const f=fixture();
  for(const tokenA of ['not-address',ZeroAddress,WETH]) {
    await assert.rejects(()=>sushiVenue.discover({call:f.call,tokenA,tokenB:WETH}));
  }
  assert.equal(f.calls.length,0);
});

test('Sushi encodes exact input for the discovered fee and direction without provider/signing',async()=>{
  const f=fixture();
  const pools=await discover(f.call);
  assert.equal(await quote(f.call,pools[1],USDC,WETH,1000n*10n**6n),1234567890123456789n);
  assert.equal(await quote(f.call,pools[1],WETH,USDC,1234567890123456789n),1234567890123456789n);
  assert.equal(f.calls.length,7);
  for(const [i,expected] of [[5,[USDC,WETH,1000n*10n**6n]],[6,[WETH,USDC,1234567890123456789n]]]) {
    const {to,data}=f.calls[i];
    assert.equal(to,SUSHI_BASE.quoterV2);
    const [decoded]=quoter.decodeFunctionData('quoteExactInputSingle',data);
    assert.deepEqual([...decoded].map(x=>typeof x==='string'?x.toLowerCase():x),
      [expected[0].toLowerCase(),expected[1].toLowerCase(),expected[2],500n,0n]);
  }
});

test('Sushi rejects unknown/tampered/unavailable/mismatched pool and amount before quote',async()=>{
  const f=fixture();
  const [pool]=await discover(f.call);
  for(const bad of [{...pool,id:'sushi-v3-500'},
    {...pool,params:{...pool.params,fee:20000}},
    {...pool,params:{...pool.params,token0:OTHER}},
    {...pool,status:'unavailable'},
    {...pool,poolAddress:P500},
    {...pool,poolAddress:null},{}]) {
    await assert.rejects(()=>quote(f.call,bad));
  }
  await assert.rejects(()=>quote(f.call,pool,OTHER,WETH));
  for(const value of [0n,-1n,2n**255n,1,'100']) await assert.rejects(()=>quote(f.call,pool,USDC,WETH,value));
  assert.equal(f.calls.length,5);
});

test('Sushi rejects malformed quote, zero/invalid output, noncanonical padding or price limit',async()=>{
  // Inject a high bit above uint160 in word two and uint32 in word three.
  const good=returnedQuote();
  const noncanonicalSqrt=good.slice(0,66)+'f'+good.slice(67);
  const noncanonicalTicks=good.slice(0,130)+'f'+good.slice(131);
  for(const raw of ['0x',good+'00',good.slice(0,-2),noncanonicalSqrt,noncanonicalTicks,
    returnedQuote(0n),returnedQuote(2n**255n),returnedQuote(1n,PRICE,0,0n),
    returnedQuote(1n,4295128740n),returnedQuote(1n,1461446703485210103287273052203988822378723970341n)]) {
    const f=fixture({quote:raw});
    const [pool]=await discover(f.call);
    await assert.rejects(()=>quote(f.call,pool));
    assert.equal(f.calls.length,6);
  }
});

test('Sushi never fabricates an output after quoter failure',async()=>{
  const f=fixture({quote:()=>{throw new Error('quoter reverted');}});
  const [pool]=await discover(f.call);
  await assert.rejects(()=>quote(f.call,pool),/quoter reverted/);
  assert.equal(f.calls.length,6);
});
