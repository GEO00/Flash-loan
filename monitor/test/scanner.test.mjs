import test from 'node:test';
import assert from 'node:assert/strict';
import { Interface } from 'ethers';
import { BASE, parseAmount, parseFee, calculateEconomics, createRpc, scan } from '../scanner.mjs';
import { makeServer } from '../server.mjs';

const now=Date.parse('2026-12-30T10:00:03Z');
const block={number:'0x123',timestamp:'0x'+Math.floor(now/1000-3).toString(16),hash:'0x'+'ab'.repeat(32)};
const uq=new Interface(['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)']);
const aq=new Interface(['function getAmountsOut(uint256,(address,address,bool,address)[]) view returns (uint256[])']);
const ap=new Interface(['function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)']);
const decimals=new Interface(['function decimals() view returns(uint8)']);
function fixture({failure=false,chain='0x2105',reorg=false,stale=false}={}){
 const calls=[];let n=0;
 const rpc=async(method,params)=>{
  calls.push({method,params});
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   n++;return {...block,...(stale?{timestamp:'0x1'}:{}),...(reorg&&n===2?{hash:'0x'+'cd'.repeat(32)}:{})};
  }
  const [tx,tag]=params; assert.equal(tag,block.number);
  if(tx.to===BASE.usdc||tx.to===BASE.weth)return decimals.encodeFunctionResult('decimals',[tx.to===BASE.usdc?6:18]);
  if(tx.to===BASE.aavePool)return ap.encodeFunctionResult('FLASHLOAN_PREMIUM_TOTAL',[5]);
  if(tx.to===BASE.uniswapQuoter){
   const [[from,,amount,fee,limit]]=uq.decodeFunctionData('quoteExactInputSingle',tx.data);
   assert.equal(fee,500n);assert.equal(limit,0n);
   return uq.encodeFunctionResult('quoteExactInputSingle',[from.toLowerCase()===BASE.usdc.toLowerCase()?2n*10n**18n:995_000_000n,1n,0,100n]);
  }
  if(tx.to===BASE.aerodromeRouter){
   if(failure)throw Error('unavailable');
   const [amount,routes]=aq.decodeFunctionData('getAmountsOut',tx.data);
   assert.equal(routes.length,1);assert.equal(routes[0][2],false);assert.equal(routes[0][3].toLowerCase(),BASE.aerodromeFactory.toLowerCase());
   const out=routes[0][0].toLowerCase()===BASE.usdc.toLowerCase()?1n*10n**18n:1010_000_000n;
   return aq.encodeFunctionResult('getAmountsOut',[[amount,out]]);
  }
  throw Error('unexpected call');
 };
 return {rpc,calls};
}

test('integer precision, fee rounding, unknown and known cost states',()=>{
 assert.equal(parseAmount('1000.000001'),1000000001n);
 for(const x of ['-1','1e3','0','1.1234567','100001','null'])assert.throws(()=>parseAmount(x));
 assert.equal(parseFee('0'),0n);assert.equal(parseFee(''),null);assert.throws(()=>parseFee('0.1'));
 const result=calculateEconomics(1000000001n,1010000001n,5n,1000000n);
 assert.equal(result.assumedLoanFeeUsdc,'0.500001');assert.equal(result.estimatedNetUsdc,'8.499999');
 assert.equal(calculateEconomics(1n,2n,null,0n).estimatedNetUsdc,null);
});
test('two routes pinned to same block and second leg takes actual first-leg amount',async()=>{
 const f=fixture();const s=await scan({rpc:f.rpc,now:()=>now,amount:'1000'});
 assert.equal(s.status,'complete');assert.equal(s.routes[0].grossSpreadUsdc,'10.0');assert.equal(s.routes[1].grossSpreadUsdc,'-5.0');
 assert.equal(s.routes[0].estimatedNetUsdc,null);
 const calls=f.calls.filter(x=>x.method==='eth_call');
 const [, , ,first,second]=calls;
 assert.deepEqual(s.loanFeeReference,{status:'observed',provider:'Aave V3',basisPoints:'5'});
 assert.equal(uq.decodeFunctionData('quoteExactInputSingle',first.params[0].data)[0][2],1_000_000_000n);
 assert.equal(aq.decodeFunctionData('getAmountsOut',second.params[0].data)[0],2n*10n**18n);
});
test('wrong network, stale blocks and reorg all refuse a scan',async()=>{
 for(const f of [fixture({chain:'0x1'}),fixture({stale:true}),fixture({reorg:true})])await assert.rejects(()=>scan({rpc:f.rpc,now:()=>now}));
});
test('failed quote produces unavailable, never fabricated zero or opportunity',async()=>{
 const f=fixture({failure:true});const r=await scan({rpc:f.rpc,now:()=>now});
 assert.equal(r.status,'unavailable');for(const x of r.routes){assert.equal(x.status,'unavailable');assert.ok(!('estimatedNetUsdc'in x));}
});
test('RPC client refuses signing or transaction methods and mismatched responses',async()=>{
 let calls=0;const rpc=createRpc(BASE.rpc,async(_url,opts)=>{calls++;const p=JSON.parse(opts.body);return new Response(JSON.stringify({jsonrpc:'2.0',id:p.id+1,result:'0x2105'}));});
 await assert.rejects(()=>rpc('eth_sendRawTransaction',['0x']),/refused/);assert.equal(calls,0);
 await assert.rejects(()=>rpc('eth_chainId'),/mismatched/);assert.equal(calls,1);
});
test('actual loopback HTTP rejects mutation, malformed query and cross-origin, serves actual scanner shape',async(t)=>{
 const server=makeServer({scanFn:async({amount,loanFeeBps,gasUsdc})=>scan({amount,loanFeeBps,gasUsdc,now:()=>now,rpc:fixture().rpc})});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 assert.equal((await fetch(url)).status,200);
 assert.equal((await fetch(url+'/api/scan',{method:'POST'})).status,405);
 assert.equal((await fetch(url+'/api/scan?amount=0')).status,400);
 assert.equal((await fetch(url+'/api/scan?amount=1&amount=2')).status,400);
 assert.equal((await fetch(url+'/api/scan',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
 const response=await fetch(url+'/api/scan?amount=1000&loanFeeBps=5&gasUsdc=1');
 assert.equal(response.status,200);const data=await response.json();assert.equal(data.routes[0].estimatedNetUsdc,'8.5');
 assert.equal(data.mode,'read_only');
});

test('recorded public snapshots survive reopen, invalid lines withheld, history HTTP returns historical records',async(t)=>{
 const {mkdtemp,appendFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {appendScan,readHistory,lockHistory}=await import('../history.mjs');
 const dir=await mkdtemp(join(tmpdir(),'flash-history-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'scans.jsonl');
 assert.deepEqual(await readHistory(file),{records:[],rejected:0});
 const release=await lockHistory(file);await assert.rejects(()=>lockHistory(file),/already active/);await release();
 const again=await lockHistory(file);await again();
 const result=await scan({rpc:fixture().rpc,now:()=>now});
 await appendScan(result,file);await appendFile(file,'not-json\n');
 const history=await readHistory(file);assert.equal(history.records.length,1);assert.equal(history.rejected,1);
 assert.equal(history.records[0].block.hash,block.hash);assert.equal(history.records[0].routes[0].grossSpreadUsdc,'10.0');
 await assert.rejects(()=>appendScan({mode:'mock'},file),/Invalid history/);
 const server=makeServer({historyFn:()=>readHistory(file)});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/history');
 assert.equal(response.status,200);assert.deepEqual(await response.json(),history);
});

test('manual dashboard scan click does not silently reset provider circuit after a 429',async t=>{
 let requests=0,factories=0;
 const s=makeServer({endpoint:BASE.rpc,rpcFactory:(endpoint)=>{
  factories++;
  return createRpc(endpoint,async()=>{requests++;return new Response('',{status:429});});
 },scanFn:async({rpc})=>rpc('eth_chainId')});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>s.close());
 const url='http://127.0.0.1:'+s.address().port;
 const first=await fetch(url+'/api/scan');assert.equal(first.status,502);assert.match((await first.json()).error,/429/);
 const second=await fetch(url+'/api/scan');assert.equal(second.status,502);assert.match((await second.json()).error,/stopped/);
 assert.equal(requests,1);assert.equal(factories,1);
 // Offline review stays available without resetting or using the RPC client.
 assert.equal((await fetch(url+'/api/triangle-review')).status,200);assert.equal(requests,1);
});
