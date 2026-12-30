import test from 'node:test';
import assert from 'node:assert/strict';
import { AbiCoder, Interface, ZeroAddress, getAddress } from 'ethers';
import { pancakeVenue, PANCAKE_BASE } from '../venues/pancake.mjs';

// Network-free fixtures. No supplied address below is a claimed live pool.
const tokenA = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const tokenB = '0x4200000000000000000000000000000000000006';
const pool1 = '0x0000000000000000000000000000000000000001';
const pool2 = '0x0000000000000000000000000000000000000002';
const pool3 = '0x0000000000000000000000000000000000000003';
const codec = AbiCoder.defaultAbiCoder();
const lookup = new Interface(['function getPool(address,address,uint24) returns (address)']);
const quote = new Interface(['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)']);
const wordAddress = x => codec.encode(['address'], [x]);
const quoteResult = (amount=111n, price=1n<<96n, ticks=0n, gas=100_000n) =>
  codec.encode(['uint256','uint160','uint32','uint256'], [amount,price,ticks,gas]);

function registryCall(values) {
  const calls=[];
  const call=async(to,data)=>{
    calls.push({to,data});
    assert.equal(to, '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865');
    assert.equal(data.slice(0,10), lookup.getFunction('getPool').selector);
    const [a,b,fee] = lookup.decodeFunctionData('getPool',data);
    assert.equal(a, tokenB);
    assert.equal(b, tokenA);
    const value = values[Number(fee)];
    if(value instanceof Error)throw value;
    return value ?? wordAddress(ZeroAddress);
  };
  return {calls,call};
}

test('uses official Base addresses; bounded discovery checks only documented tiers and records zero as unavailable',async()=>{
  assert.deepEqual(PANCAKE_BASE,{
    factory:'0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865',
    quoter:'0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997',
  });
  const {call,calls}=registryCall({100:wordAddress(pool1),2500:wordAddress(pool2),10000:wordAddress(pool3)});
  const records=await pancakeVenue.discover({call,tokenA:tokenA.toLowerCase(),tokenB});
  assert.equal(calls.length,4);
  assert.deepEqual(calls.map(x=>Number(lookup.decodeFunctionData('getPool',x.data)[2])),[100,500,2500,10000]);
  assert.deepEqual(records.map(x=>x.id),['pancakeswap-v3-100','pancakeswap-v3-500','pancakeswap-v3-2500','pancakeswap-v3-10000']);
  assert.deepEqual(records.map(x=>x.status),['registered','unavailable','registered','registered']);
  assert.deepEqual(records.map(x=>x.label),['PancakeSwap V3 · 0.01%','PancakeSwap V3 · 0.05%','PancakeSwap V3 · 0.25%','PancakeSwap V3 · 1%']);
  assert.equal(records[0].poolAddress,getAddress(pool1));
  assert.equal(records[1].poolAddress,null);
  assert.match(records[1].reason,/no registered pool/);
  assert.deepEqual(records[2].params,{fee:2500,token0:tokenB,token1:tokenA});
});

test('call failure, malformed length, noncanonical address padding, and wrong address are unavailable with no retries',async()=>{
  const bigPaddedAddress = '0x01' + '00'.repeat(11) + pool1.slice(2);
  const {call,calls}=registryCall({
    100:new Error('untrusted transport error secret'),
    500:wordAddress(pool1)+'00'.repeat(32),
    2500:bigPaddedAddress,
    10000:wordAddress(PANCAKE_BASE.quoter),
  });
  const records=await pancakeVenue.discover({call,tokenA,tokenB});
  assert.equal(calls.length,4);
  assert.ok(records.every(r=>r.status==='unavailable'&&r.poolAddress===null));
  assert.ok(records.every(r=>!r.reason.includes('secret')));
  assert.match(records[3].reason,/Unexpected factory pool identity/);
});

test('same factory returned pool address across fees is withheld while independent valid tier remains',async()=>{
  const {call,calls}=registryCall({100:wordAddress(pool1),500:wordAddress(pool1),2500:wordAddress(pool2)});
  const records=await pancakeVenue.discover({call,tokenA:tokenB,tokenB:tokenA});
  assert.equal(calls.length,4);
  assert.deepEqual(records.map(r=>r.status),['unavailable','unavailable','registered','unavailable']);
  assert.match(records[0].reason,/same pool/);
  assert.equal(records[1].poolAddress,null);
  assert.equal(records[2].poolAddress,pool2);
});

test('invalid or identical token addresses are rejected before any discovery calls',async()=>{
  let calls=0;
  const call=async()=>{calls++;};
  for(const bad of [ZeroAddress,tokenB,'0x1234',null,'invalid']) {
    await assert.rejects(pancakeVenue.discover({call,tokenA:bad,tokenB}),/Invalid PancakeSwap/);
  }
  assert.equal(calls,0);
});

test('selected registered tier quotes both directions with exact tuple ABI and fixed one-call target',async()=>{
  let calls=0;
  const {call,pool}=await registeredFor(async(to,data)=>{
    calls++;
    assert.equal(to,'0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997');
    assert.equal(data.slice(0,10),quote.getFunction('quoteExactInputSingle').selector);
    const [params]=quote.decodeFunctionData('quoteExactInputSingle',data);
    assert.deepEqual(Array.from(params),calls===1
      ?[tokenA,tokenB,123n,500n,0n]
      :[tokenB,tokenA,555n,500n,0n]);
    return quoteResult(BigInt(calls)*42n);
  });
  assert.equal(await pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn:123n}),42n);
  assert.equal(calls,1);
  assert.equal(await pancakeVenue.quote({call,pool,tokenIn:tokenB,tokenOut:tokenA,amountIn:555n}),84n);
  assert.equal(calls,2);
});

test('quote rejects unavailable, wrong tier, wrong ID, wrong pair and invalid own pool metadata before transport',async()=>{
  let calls=0;
  const {call,pool}=await registeredFor(async()=>{calls++;return quoteResult();});
  for(const candidate of [
    null,
    {...pool,status:'unavailable'},
    {...pool,id:'pancakeswap-v3-3000',params:{...pool.params,fee:3000}},
    {...pool,id:'different'},
    {...pool,params:{...pool.params,token0:pool3}},
    {...pool,poolAddress:ZeroAddress},
    {...pool,poolAddress:tokenB},
    {...pool,poolAddress:PANCAKE_BASE.factory},
    {...pool,poolAddress:'malformed'},
  ]) {
    await assert.rejects(pancakeVenue.quote({call,pool:candidate,tokenIn:tokenA,tokenOut:tokenB,amountIn:100n}));
  }
  await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:pool3,amountIn:100n}));
  for(const amountIn of [0n,-1n,1n<<255n,1,'1']) {
    await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn}),/Invalid PancakeSwap input/);
  }
  assert.equal(calls,0);
});

test('quote rejects exact-length violations, noncanonical padding, zero outputs and nonsensical zero metadata',async()=>{
  let response;
  let calls=0;
  const {call,pool}=await registeredFor(async()=>{calls++;return response;});
  const valid=quoteResult();
  const noncanonicalPrice='0x'+valid.slice(2,66)+'01'+valid.slice(68);
  const noncanonicalTicks='0x'+valid.slice(2,130)+'01'+valid.slice(132);
  const responses=[
    '0x',null,'garbage',valid.slice(0,-2),valid+'00'.repeat(32),
    noncanonicalPrice,noncanonicalTicks,
    quoteResult(0n),quoteResult(111n,0n),quoteResult(111n,1n<<96n,0n,0n),
  ];
  for(const raw of responses) {
    response=raw;
    await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn:100n}));
  }
  assert.equal(calls,responses.length);
});

test('quote transport failure propagates without retry or alternative destination',async()=>{
  let calls=0;
  const {call,pool}=await registeredFor(async()=>{calls++;throw new Error('RPC unavailable');});
  await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn:100n}),/RPC unavailable/);
  assert.equal(calls,1);
});

async function registeredFor(quoteCall) {
  const registry=registryCall({500:wordAddress(pool1)});
  const call=async(to,data)=>to===PANCAKE_BASE.factory ? registry.call(to,data) : quoteCall(to,data);
  const records=await pancakeVenue.discover({call,tokenA,tokenB});
  assert.equal(registry.calls.length,4);
  return {call,pool:records[1]};
}

test('rejects directional default price clamps where full exact input is unproven; interior prices accepted',async()=>{
  const minClamp=4295128740n;
  const maxClamp=1461446703485210103287273052203988822378723970341n;
  let price;
  let quoteCalls=0;
  const {call,pool}=await registeredFor(async()=>{quoteCalls++;return quoteResult(111n,price);});
  // tokenB=token0; zeroForOne=true uses MIN_SQRT_RATIO+1.
  price=minClamp;
  await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenB,tokenOut:tokenA,amountIn:100n}),/price limit/);
  price=minClamp+1n;
  assert.equal(await pancakeVenue.quote({call,pool,tokenIn:tokenB,tokenOut:tokenA,amountIn:100n}),111n);
  // Reverse direction uses MAX_SQRT_RATIO-1.
  price=maxClamp;
  await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn:100n}),/price limit/);
  price=maxClamp-1n;
  assert.equal(await pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn:100n}),111n);
  for(const impossible of [minClamp-1n,maxClamp+1n]){
    price=impossible;
    await assert.rejects(pancakeVenue.quote({call,pool,tokenIn:tokenA,tokenOut:tokenB,amountIn:100n}));
  }
  assert.equal(quoteCalls,6);
});

test('quotes require the original registered object, original pinned call and unchanged registered fields',async()=>{
  let firstCalls=0, otherCalls=0;
  const {call,pool}=await registeredFor(async()=>{firstCalls++;return quoteResult();});
  const params={tokenIn:tokenA,tokenOut:tokenB,amountIn:100n};
  const other=async()=>{otherCalls++;return quoteResult();};
  await assert.rejects(pancakeVenue.quote({call,pool:{...pool},...params}),/discovered/);
  await assert.rejects(pancakeVenue.quote({call:other,pool,...params}),/discovered/);
  const original=pool.poolAddress;
  pool.poolAddress=pool2;
  await assert.rejects(pancakeVenue.quote({call,pool,...params}),/discovered/);
  pool.poolAddress=original;
  pool.params.fee=2500;
  pool.id='pancakeswap-v3-2500';
  await assert.rejects(pancakeVenue.quote({call,pool,...params}),/discovered/);
  pool.params.fee=500;
  pool.id='pancakeswap-v3-500';
  assert.equal(await pancakeVenue.quote({call,pool,...params}),111n);
  assert.equal(firstCalls,1);assert.equal(otherCalls,0);
});
