import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface } from 'ethers';
import { BASE } from '../scanner.mjs';
import { EXPLORE_TIERS, MAX_EXPLORE_RPC, UNISWAP_FACTORY, exploreRoutes } from '../explore.mjs';
const now=Date.parse('2026-12-30T10:00:03Z');
const block={number:'0x123',timestamp:'0x'+Math.floor(now/1000-3).toString(16),hash:'0x'+'ab'.repeat(32)};
const uq=new Interface(['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)']);
const aq=new Interface(['function getAmountsOut(uint256,(address,address,bool,address)[]) view returns (uint256[])']);
const ap=new Interface(['function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)']);
const decimals=new Interface(['function decimals() view returns(uint8)']);
const factory=new Interface(['function getPool(address,address,uint24) view returns(address)']);
const initial=1_000_000_000n, aeroBuy=1n*10n**18n;
const uniBuy=(tier,equal)=>2n*10n**18n+(equal?0n:BigInt(tier));
function fixture({chain='0x2105',stale=false,reorg=false,timestampChange=false,equal=false,noPool=false,duplicatePool=false,badDiscovery=false,badAero=false,badUni=false,feeMissing=false,badDecimals=false}={}){
  const calls=[];
  const rpc=async(method,params=[])=>{
    calls.push({method,params});
    if(method==='eth_chainId')return chain;
    if(method==='eth_getBlockByNumber'){
      if(params[0]==='latest')return stale?{...block,timestamp:'0x1'}:block;
      assert.deepEqual(params,[block.number,false]);
      return {...block,...(reorg?{hash:'0x'+'cd'.repeat(32)}:{}),
        ...(timestampChange?{timestamp:'0x'+(BigInt(block.timestamp)-1n).toString(16)}:{})};
    }
    assert.equal(method,'eth_call');
    const [tx,tag]=params;assert.equal(tag,block.number);
    if(tx.to===BASE.usdc||tx.to===BASE.weth)return decimals.encodeFunctionResult('decimals',[tx.to===BASE.usdc?(badDecimals?18:6):18]);
    if(tx.to===BASE.aavePool) {
      if(feeMissing)throw Error('fee unavailable');
      return ap.encodeFunctionResult('FLASHLOAN_PREMIUM_TOTAL',[5]);
    }
    if(tx.to===UNISWAP_FACTORY){
      const [from,to,tier]=factory.decodeFunctionData('getPool',tx.data);
      assert.equal(from,BASE.usdc);assert.equal(to,BASE.weth);assert.ok(EXPLORE_TIERS.includes(Number(tier)));
      if(badDiscovery&&tier===3000n)return '0x';
      return factory.encodeFunctionResult('getPool',[
        noPool&&tier===100n?'0x'+'0'.repeat(40):'0x'+(duplicatePool&&tier===100n?'500':tier.toString()).padStart(40,'0')
      ]);
    }
    if(tx.to===BASE.uniswapQuoter){
      const [[from,to,amount,fee,limit]]=uq.decodeFunctionData('quoteExactInputSingle',tx.data);
      assert.ok(EXPLORE_TIERS.includes(Number(fee)));assert.equal(limit,0n);
      const buy=from===BASE.usdc;
      assert.equal(to,buy?BASE.weth:BASE.usdc);
      assert.equal(amount,buy?initial:aeroBuy);
      if(badUni&&fee===500n&&!buy)return uq.encodeFunctionResult('quoteExactInputSingle',[0n,1n,0n,0n]);
      return uq.encodeFunctionResult('quoteExactInputSingle',[buy?uniBuy(fee,equal):995_000_000n-BigInt(fee),1n,0n,1n]);
    }
    if(tx.to===BASE.aerodromeRouter){
      const [amount,routes]=aq.decodeFunctionData('getAmountsOut',tx.data);
      assert.equal(routes.length,1);assert.equal(routes[0][2],false);assert.equal(routes[0][3],BASE.aerodromeFactory);
      const buy=routes[0][0]===BASE.usdc;
      if(buy)assert.equal(amount,initial);else assert.ok(EXPLORE_TIERS.some(t=>amount===uniBuy(t,equal)));
      assert.equal(routes[0][1],buy?BASE.weth:BASE.usdc);
      return aq.encodeFunctionResult('getAmountsOut',[[badAero&&buy?amount+1n:amount,buy?aeroBuy:1010_000_000n]]);
    }
    throw Error('Unexpected RPC call');
  };
  return {rpc,calls};
}
const run=(f,amount='1000')=>exploreRoutes({amount,rpc:f.rpc,now:()=>now,paceMs:0});

test('all official candidate tiers verified via pinned Base factory; exact second leg and worst-case RPC budget',async()=>{
  const f=fixture(),r=await run(f);
  assert.equal(r.status,'complete');
  assert.equal(r.mode,'read_only_route_exploration');
  assert.deepEqual(r.uniswapPools.map(p=>p.tier),EXPLORE_TIERS);
  assert.ok(r.uniswapPools.every(p=>p.poolStatus==='registered_at_block'));
  assert.equal(r.routes.length,8);
  assert.equal(r.uniqueLegRequests,13); // four buy+sell Uni legs, four Aero sells, one shared Aero buy
  assert.equal(r.rpcCalls,MAX_EXPLORE_RPC);
  assert.equal(f.calls.length,MAX_EXPLORE_RPC);
  assert.equal(f.calls.filter(x=>x.method==='eth_call'&&x.params[0].to===UNISWAP_FACTORY).length,4);
  assert.ok(r.routes.every(route=>route.status==='quoted'&&route.gasUsdc===null&&route.estimatedNetUsdc===null));
  assert.equal(r.loanFeeReference.basisPoints,'5');
  assert.equal(r.routes[0].estimatedLoanFeeUsdc,'0.5');
  assert.equal(r.routes[0].spreadAfterEstimatedLoanFeeBeforeGasUsdc,'9.5');
});

test('identical leg amounts reused without treating different Uniswap fees as equivalent',async()=>{
  const f=fixture({equal:true}),r=await run(f);
  assert.equal(r.status,'complete');assert.equal(r.uniqueLegRequests,10);
  assert.equal(r.rpcCalls,20);
  assert.equal(f.calls.filter(x=>x.method==='eth_call'&&x.params[0].to===BASE.aerodromeRouter).length,2);
  assert.equal(f.calls.filter(x=>x.method==='eth_call'&&x.params[0].to===BASE.uniswapQuoter).length,8);
});

test('no registered pool, failed discovery and impossible duplicate registration never become quotes',async()=>{
  for(const [options,tiers] of [[{noPool:true},[100]],[{badDiscovery:true},[3000]],[{duplicatePool:true},[100,500]]]){
    const f=fixture(options),r=await run(f);
    assert.equal(r.status,'partial');
    for(const tier of tiers){
      const p=r.uniswapPools.find(p=>p.tier===tier);
      assert.notEqual(p.poolStatus,'registered_at_block');
      const routes=r.routes.filter(row=>row.uniswapFeeTier===tier);
      assert.equal(routes.length,2);
      assert.ok(routes.every(row=>row.status==='unavailable'&&!('outputUsdc'in row)));
      assert.ok(!f.calls.some(x=>x.method==='eth_call'&&x.params[0].to===BASE.uniswapQuoter&&Number(uq.decodeFunctionData('quoteExactInputSingle',x.params[0].data)[0][3])===tier));
    }
  }
});

test('failure of shared Aerodrome first leg cached; zero/malformed Uni results and unknown fee stay unavailable',async()=>{
  const f=fixture({badAero:true,feeMissing:true}),r=await run(f);
  assert.equal(r.status,'partial');
  assert.equal(r.loanFeeReference.status,'unavailable');
  const reverse=r.routes.filter(row=>row.buy==='Aerodrome · volatile');
  assert.ok(reverse.every(row=>row.status==='unavailable'&&row.reason==='first_leg_quote_unavailable'));
  assert.equal(f.calls.filter(x=>x.method==='eth_call'&&x.params[0].to===BASE.aerodromeRouter&&aq.decodeFunctionData('getAmountsOut',x.params[0].data)[1][0][0]===BASE.usdc).length,1);
  assert.ok(r.routes.filter(x=>x.status==='quoted').every(x=>x.estimatedLoanFeeUsdc===null&&x.spreadAfterEstimatedLoanFeeBeforeGasUsdc===null));
  const bad=await run(fixture({badUni:true}));
  const route=bad.routes.find(row=>row.uniswapFeeTier===500&&row.buy==='Aerodrome · volatile');
  assert.equal(route.status,'unavailable');assert.equal(route.reason,'second_leg_quote_unavailable');
});

test('wrong chain, stale block, wrong token precision, hash or timestamp change all refuse to return quotes',async()=>{
  for(const options of [{chain:'0x1'},{stale:true},{badDecimals:true},{reorg:true},{timestampChange:true}]){
    const f=fixture(options);await assert.rejects(()=>run(f));
    assert.ok(f.calls.length<=MAX_EXPLORE_RPC);
  }
  const f=fixture();await assert.rejects(()=>run(f,'0'));assert.equal(f.calls.length,0);
});
