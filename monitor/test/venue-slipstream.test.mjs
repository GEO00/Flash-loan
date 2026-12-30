import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface, id } from 'ethers';
import { slipstreamVenue,SLIPSTREAM_FACTORY,SLIPSTREAM_QUOTER,SLIPSTREAM_TICK_SPACINGS } from '../venues/slipstream.mjs';

const USDC='0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const WETH='0x4200000000000000000000000000000000000006';
const EURC='0x60a3E35Cc302bFA44CB288Bc5a4F316Fdb1adb42';
const fAbi=new Interface(['function getPool(address,address,int24) view returns(address)']);
const qAbi=new Interface(['function quoteExactInputSingle((address,address,uint256,int24,uint160)) returns(uint256,uint160,uint32,uint256)']);
const PRICE=2n**96n;
const INPUT=90071992547409931n;
const OUTPUT=90071992547409933n;
const ZERO='0x'+'0'.repeat(40);
const done=address=>fAbi.encodeFunctionResult('getPool',[address]);
const qr=(output=OUTPUT,price=PRICE)=>qAbi.encodeFunctionResult('quoteExactInputSingle',[output,price,9n,100000n]);

function fixture({unavailable=false,corrupt=false,duplicate=false,quoteRaw=qr(),throwQuote=false}={}){
  const requests=[];
  // A stand-in for root's already block-pinned caller; adapter never accepts
  // block, URL, signer, RPC method or contract override parameters.
  const call=async(to,data)=>{
    requests.push({to,data,pinnedBlock:'0x1234'});
    if(to===SLIPSTREAM_FACTORY){
      assert.equal(data.slice(0,10),id('getPool(address,address,int24)').slice(0,10));
      const [a,b,spacing]=fAbi.decodeFunctionData('getPool',data);
      assert.equal(a,WETH);assert.equal(b,USDC);
      assert.ok(SLIPSTREAM_TICK_SPACINGS.includes(Number(spacing)));
      if(unavailable&&spacing===1n)return done(ZERO);
      if(corrupt&&spacing===50n)return false;
      return done('0x'+(duplicate&&spacing===100n?'50':spacing.toString()).padStart(40,'0'));
    }
    assert.equal(to,SLIPSTREAM_QUOTER);
    assert.equal(data.slice(0,10),id('quoteExactInputSingle((address,address,uint256,int24,uint160))').slice(0,10));
    const [[a,b,amount,spacing,limit]]=qAbi.decodeFunctionData('quoteExactInputSingle',data);
    assert.ok((a===WETH&&b===USDC)||(a===USDC&&b===WETH));
    assert.equal(amount,INPUT);assert.ok(SLIPSTREAM_TICK_SPACINGS.includes(Number(spacing)));assert.equal(limit,0n);
    if(throwQuote)throw Error('fixture quote revert');
    return quoteRaw;
  };
  return {call,requests};
}
const discover=f=>slipstreamVenue.discover({call:f.call,tokenA:USDC,tokenB:WETH});
const quote=(f,p,tokenIn=USDC,tokenOut=WETH,amountIn=INPUT)=>slipstreamVenue.quote({call:f.call,pool:p,tokenIn,tokenOut,amountIn});

test('official Slipstream deployment, five signed tick-spaced factory lookups bind canonical pair; quote uses exact integer and one pinned read',async()=>{
  const f=fixture(),pools=await discover(f);
  assert.equal(slipstreamVenue.id,'aerodrome-slipstream-v1');
  assert.deepEqual(pools.map(p=>p.params.tickSpacing),SLIPSTREAM_TICK_SPACINGS);
  assert.equal(f.requests.length,5);
  for(const p of pools){
    assert.equal(p.status,'registered');
    assert.equal(p.params.token0,WETH);assert.equal(p.params.token1,USDC);
    assert.equal(p.params.factory,SLIPSTREAM_FACTORY);
  }
  const pool=pools[2];assert.equal(await quote(f,pool),OUTPUT);
  assert.equal(await quote(f,pool,WETH,USDC),OUTPUT);
  assert.equal(f.requests.length,7);
  assert.ok(f.requests.every(x=>x.pinnedBlock==='0x1234'));
  assert.equal(qAbi.decodeFunctionData('quoteExactInputSingle',f.requests[5].data)[0][3],100n);
});

test('zero, malformed and impossible duplicate factory responses stay unavailable and never reach quoter',async()=>{
  const f=fixture({unavailable:true,corrupt:true});
  const pools=await discover(f);
  assert.equal(pools[0].status,'unavailable');assert.equal(pools[0].poolAddress,null);
  assert.equal(pools[0].reason,'not_registered_at_block');assert.equal(pools[1].reason,'discovery_unavailable');
  for(const p of pools.slice(0,2))await assert.rejects(()=>quote(f,p));
  assert.equal(f.requests.length,5);
  const another=fixture({duplicate:true}),duplicates=await discover(another);
  for(const p of duplicates.filter(x=>[50,100].includes(x.params.tickSpacing))){
    assert.equal(p.status,'unavailable');assert.equal(p.reason,'inconsistent_factory_response');
    await assert.rejects(()=>quote(another,p));
  }
  assert.equal(another.requests.length,5);
});

test('wrong or zero pair, mismatched pinned caller, forged descriptor and invalid/unsafe amount refused before reads',async()=>{
  const f=fixture();
  for(const [tokenA,tokenB] of [[ZERO,WETH],[USDC,USDC.toLowerCase()],['not-address',WETH],[USDC,null]]){
    await assert.rejects(()=>slipstreamVenue.discover({call:f.call,tokenA,tokenB}));
  }
  assert.equal(f.requests.length,0);
  const [p]=await discover(f);
  const another=fixture();
  await assert.rejects(()=>quote(another,p));
  await assert.rejects(()=>quote(f,{...p}));
  await assert.rejects(()=>quote(f,p,USDC,EURC));
  for(const amount of [0n,-1n,1,'1',1n<<255n])await assert.rejects(()=>quote(f,p,USDC,WETH,amount));
  p.id='forged';await assert.rejects(()=>quote(f,p));
  assert.equal(f.requests.length,5);assert.equal(another.requests.length,0);
});

test('strict ABI/positive output and price bounds reject malformed replies and possible partial fill clamp output',async()=>{
  for(const bad of [false,null,'0x',qr(0n),qr(OUTPUT,0n),qr(OUTPUT,4295128740n),
     qr(OUTPUT,1461446703485210103287273052203988822378723970341n),
     qr()+'00',qr().slice(0,2+32*2)+'1'+qr().slice(2+32*2+1)]){
    const f=fixture({quoteRaw:bad});
    const [p]=await discover(f);
    await assert.rejects(()=>quote(f,p));
    assert.equal(f.requests.length,6);
  }
  const f=fixture({throwQuote:true}),[p]=await discover(f);
  await assert.rejects(()=>quote(f,p),/fixture quote revert/);assert.equal(f.requests.length,6);
});
