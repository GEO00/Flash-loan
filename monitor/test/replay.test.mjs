import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface } from 'ethers';
import { BASE } from '../scanner.mjs';
import { MAX_REPLAY_BLOCKS, parseBlockNumbers, replayHistorical } from '../replay.mjs';

const now=Date.parse('2026-12-30T10:00:03Z');
const oldTs=BigInt(Math.floor(Date.parse('2026-12-21T17:00:00Z')/1000));
const head={number:'0x1000',timestamp:'0x'+Math.floor(now/1000-3).toString(16),hash:'0x'+'ab'.repeat(32)};
const uq=new Interface(['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)']);
const aq=new Interface(['function getAmountsOut(uint256,(address,address,bool,address)[]) view returns (uint256[])']);
const ap=new Interface(['function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)']);
const decimals=new Interface(['function decimals() view returns(uint8)']);
function fixture({chain='0x2105',reorg=false,changedTimestamp=false,unavailable=false,missingFee=false,badNumber=false,staleHead=false,badRoute=false}={}){
  const calls=[], reads=new Map();
  const rpc=async(method,params=[])=>{
    calls.push({method,params});
    if(method==='eth_chainId')return chain;
    if(method==='eth_getBlockByNumber'){
      if(params[0]==='latest')return staleHead?{...head,timestamp:'0x1'}:head;
      assert.equal(params[1],false);
      const count=(reads.get(params[0])||0)+1;reads.set(params[0],count);
      if(unavailable)return null;
      const changing=reorg&&count===3;
      const seconds=oldTs+BigInt(params[0]);
      return {number:badNumber?'0x1234':params[0],timestamp:'0x'+(seconds-(changedTimestamp&&count===3?1n:0n)).toString(16),
        hash:'0x'+(changing?'cd':'ef').repeat(32)};
    }
    assert.equal(method,'eth_call');
    const [tx,tag]=params;
    assert.ok(reads.has(tag),'every eth_call must follow a pinned block lookup');
    if(tx.to===BASE.usdc||tx.to===BASE.weth)return decimals.encodeFunctionResult('decimals',[tx.to===BASE.usdc?6:18]);
    if(tx.to===BASE.aavePool){
      if(missingFee)throw Error('not available');
      return ap.encodeFunctionResult('FLASHLOAN_PREMIUM_TOTAL',[5]);
    }
    if(tx.to===BASE.uniswapQuoter){
      const [[from,,amount,fee,limit]]=uq.decodeFunctionData('quoteExactInputSingle',tx.data);
      assert.equal(fee,500n);assert.equal(limit,0n);
      const buy=from.toLowerCase()===BASE.usdc.toLowerCase();
      assert.equal(amount,buy?1_000_000_000n:1n*10n**18n);
      return uq.encodeFunctionResult('quoteExactInputSingle',[buy?2n*10n**18n:995_000_000n,1n,0,100n]);
    }
    if(tx.to===BASE.aerodromeRouter){
      const [amount,routes]=aq.decodeFunctionData('getAmountsOut',tx.data);
      assert.equal(routes.length,1);assert.equal(routes[0][2],false);assert.equal(routes[0][3].toLowerCase(),BASE.aerodromeFactory.toLowerCase());
      const buy=routes[0][0].toLowerCase()===BASE.usdc.toLowerCase();
      assert.equal(amount,buy?1_000_000_000n:2n*10n**18n);
      if(badRoute&&!buy)throw Error('one swap unavailable');
      return aq.encodeFunctionResult('getAmountsOut',[[amount,buy?1n*10n**18n:1010_000_000n]]);
    }
    throw Error('unexpected call');
  };
  return {rpc,calls};
}

const run=(f,blockNumbers=['291'])=>replayHistorical({amount:'1000',blockNumbers,now:()=>now,rpc:f.rpc,paceMs:0});
test('historical replay bounded, strict decimal explicit blocks and no duplicate requests',async()=>{
  for(const invalid of [[],['0'],['-1'],['09'],['1e3'],['0x1'],['1.5'],[1],['9007199254740992'],['1','1'],Array(MAX_REPLAY_BLOCKS+1).fill('1')]){
    assert.throws(()=>parseBlockNumbers(invalid));
    const f=fixture(); await assert.rejects(()=>run(f,invalid));assert.equal(f.calls.length,0);
  }
  assert.deepEqual(parseBlockNumbers(['1','2']),[1n,2n]);
});

test('two older actual-shape snapshots stay pinned to same block, same-block reference and no invented gas or net profit',async()=>{
  const f=fixture();const report=await run(f,['291','292']);
  assert.equal(report.status,'complete');
  assert.equal(report.mode,'historical_read_only');
  assert.equal(report.finishedAt,new Date(now).toISOString());
  assert.equal(report.samples.length,2);
  assert.equal(f.calls.filter(x=>x.method==='eth_getBlockByNumber'&&x.params[0]==='latest').length,1);
  for(const [i,sample] of report.samples.entries()){
    const number=291+i,tag='0x'+number.toString(16);
    assert.equal(sample.block.number,String(number));
    assert.equal(sample.block.timestamp,new Date(Number(oldTs+BigInt(number))*1000).toISOString());
    assert.equal(sample.loanFeeReference.basisPoints,'5');
    assert.equal(sample.routes[0].estimatedLoanFeeUsdc,'0.5');
    assert.equal(sample.routes[0].spreadAfterEstimatedLoanFeeBeforeGasUsdc,'9.5');
    assert.equal(sample.routes[1].spreadAfterEstimatedLoanFeeBeforeGasUsdc,'-5.5');
    assert.equal(sample.routes[0].estimatedNetUsdc,null);
    assert.equal(sample.routes[1].gasUsdc,null);
    assert.equal(f.calls.filter(x=>x.method==='eth_call'&&x.params[1]===tag).length,7);
  }
  assert.ok(f.calls.every(x=>['eth_chainId','eth_call','eth_getBlockByNumber'].includes(x.method)));
  assert.ok(report.notice.includes('net profit are not measured'));
});

test('reorg, changed timestamp, wrong number or absent historical metadata discard snapshot and all quote data',async()=>{
  for(const options of [{reorg:true},{changedTimestamp:true},{badNumber:true},{unavailable:true}]){
    const report=await run(fixture(options));
    assert.equal(report.status,'unavailable');
    assert.deepEqual(report.samples[0].routes,[]);
    assert.ok(!('loanFeeReference' in report.samples[0]));
    assert.ok(!('block' in report.samples[0]));
  }
});

test('wrong chain, stale current head, current or future block refuse historical reads before quoting',async()=>{
  for(const [options,blocks] of [[{chain:'0x1'},['291']],[{staleHead:true},['291']],[{},['4096']],[{},['4097']]]){
    const f=fixture(options); await assert.rejects(()=>run(f,blocks));
    assert.ok(!f.calls.some(x=>x.method==='eth_call'));
  }
});

test('missing Aave fee or partial routes withheld, never presented as zero fee or successful execution',async()=>{
  const missing=await run(fixture({missingFee:true}));
  assert.equal(missing.status,'complete'); // Both independent quotes completed, not execution.
  assert.equal(missing.samples[0].loanFeeReference.status,'unavailable');
  assert.equal(missing.samples[0].routes[0].estimatedLoanFeeUsdc,null);
  assert.equal(missing.samples[0].routes[0].spreadAfterEstimatedLoanFeeBeforeGasUsdc,null);
  const partial=await run(fixture({badRoute:true}));
  assert.equal(partial.status,'partial');
  assert.equal(partial.samples[0].routes[0].status,'unavailable');
  assert.ok(!('grossSpreadUsdc' in partial.samples[0].routes[0]));
  assert.equal(partial.samples[0].routes[1].estimatedNetUsdc,null);
});
