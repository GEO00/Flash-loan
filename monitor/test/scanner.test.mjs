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
function fixture({failure=false,chain='0x2105',reorg=false,stale=false,completionHead=undefined,changedTimestamp=false}={}){
 const calls=[];let n=0;
 const rpc=async(method,params)=>{
  calls.push({method,params});
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   n++;if(n===3&&completionHead!==undefined)return completionHead;return {...block,...(stale?{timestamp:'0x1'}:{}),...(reorg&&n===2?{hash:'0x'+'cd'.repeat(32)}:{}),...(changedTimestamp&&n===2?{timestamp:'0x'+Math.floor(now/1000-2).toString(16)}:{})};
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

const advanced={...block,number:'0x124',hash:'0x'+'ef'.repeat(32)};
test('completed scan distinguishes advancing same-second head from a same-current-head what-if estimate',async()=>{
 const f=fixture({completionHead:advanced});
 const result=await scan({rpc:f.rpc,now:()=>now,amount:'1000',loanFeeBps:'5',gasUsdc:'1'});
 assert.equal(result.freshness,'superseded_by_observed_head');
 assert.equal(result.observedHead.number,'292');
 assert.equal(result.observedHead.hash,advanced.hash);
 assert.equal(result.executable,false);
 assert.deepEqual(result.loanAvailability,{status:'unverified'});
 assert.equal(result.routes[0].grossSpreadUsdc,'10.0');
 assert.equal(result.routes[0].estimatedNetUsdc,'8.5');
 assert.equal(result.routes[0].assessment,'superseded_quote_estimate_only');
 assert.ok(result.routes.every(r=>r.assessment!=='positive_estimate_only'));
 assert.deepEqual(f.calls.slice(-2).map(x=>x.params[0]),[block.number,'latest']);
 const same=await scan({rpc:fixture().rpc,now:()=>now,amount:'1000',loanFeeBps:'5',gasUsdc:'1'});
 assert.equal(same.freshness,'same_latest_observed_head');
 assert.equal(same.observedHead.hash,block.hash);
 assert.equal(same.routes[0].assessment,'what_if_cost_estimate_only');
 assert.equal(same.routes[0].estimatedNetUsdc,'8.5');
});

test('final head unavailable, regressing, aliased, conflicting or stale and pinned time mutation fail closed',async()=>{
 for(const completionHead of [null,{...block,number:'0x122'},{...block,hash:'0x'+'cc'.repeat(32)},
   {...advanced,hash:block.hash},{...advanced,timestamp:'0x1'},{...block,timestamp:'0x'+Math.floor(now/1000-2).toString(16)}]){
  await assert.rejects(()=>scan({rpc:fixture({completionHead}).rpc,now:()=>now}));
 }
 await assert.rejects(()=>scan({rpc:fixture({changedTimestamp:true}).rpc,now:()=>now}));
});

test('loopback scan and persisted history retain supersession rather than resurrecting current opportunity',async(t)=>{
 const {mkdtemp,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {appendScan,readHistory}=await import('../history.mjs');
 const dir=await mkdtemp(join(tmpdir(),'flash-freshness-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'scans.jsonl');
 const s=makeServer({scanFn:opts=>scan({...opts,rpc:fixture({completionHead:advanced}).rpc,now:()=>now}),historyFn:()=>readHistory(file)});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>s.close());
 const url='http://127.0.0.1:'+s.address().port;
 const response=await fetch(url+'/api/scan?amount=1000&loanFeeBps=5&gasUsdc=1');
 assert.equal(response.status,200);const r=await response.json();assert.equal(r.freshness,'superseded_by_observed_head');
 assert.equal(r.routes[0].assessment,'superseded_quote_estimate_only');assert.equal(r.executable,false);
 await appendScan(r,file);const h=await(await fetch(url+'/api/history')).json();
 assert.equal(h.records[0].freshness,'superseded_by_observed_head');assert.equal(h.records[0].observedHead.hash,advanced.hash);
 assert.ok(!('estimatedNetUsdc' in h.records[0].routes[0]));
 await assert.rejects(()=>appendScan({...r,freshness:'same_latest_observed_head'},file),/Invalid history/);
});

test('scanner display renders superseded quotes and unknown lender as what-if, never a current positive signal',async()=>{
 const vm=await import('node:vm');const {readFile}=await import('node:fs/promises');
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this._text='';this.className='';this.attrs={};this.hidden=false;
   this.classList={add:c=>{this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(v=>v!==c).join(' ');}};}
  set textContent(s){this._text=String(s);this.children=[];}get textContent(){return this._text+this.children.map(n=>n.textContent??String(n)).join('');}
  set innerHTML(_){throw Error('HTML injection');}
  append(...items){this.children.push(...items);}replaceChildren(...items){this.children=items;this._text='';}
  addEventListener(){}setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}
  querySelector(){return this.button;}querySelectorAll(){return [];}
 }
 const ids=new Map(),document={querySelector:id=>{if(!ids.has(id)){const e=new Element();e.button=new Element('button');ids.set(id,e);}return ids.get(id);},createElement:tag=>new Element(tag)};
 const queued=[];
 const context={document,fetch:async url=>{queued.push(url);return {ok:true,json:async()=>url==='/api/history'?{records:[],rejected:0}:null};},AbortSignal,URLSearchParams,FormData:class{},console};
 vm.createContext(context);vm.runInContext(await readFile(new URL('../public/app.js',import.meta.url),'utf8'),context);
 await new Promise(r=>setImmediate(r));
 const stale=await scan({rpc:fixture({completionHead:advanced}).rpc,now:()=>now,amount:'1000',loanFeeBps:'5',gasUsdc:'1'});
 const same=await scan({rpc:fixture().rpc,now:()=>now,amount:'1000',loanFeeBps:'5',gasUsdc:'1'});
 const render=data=>{context.input=data;vm.runInContext('display(input,new URLSearchParams())',context);};
 const descendants=(n)=>[n,...n.children.flatMap(x=>x instanceof Element?descendants(x):[])];
 render(stale);
 assert.match(ids.get('#status').textContent,/newer head .*292.*Historical quote only/);
 assert.match(ids.get('#status').textContent,/What-if net uses your cost assumptions/);
 assert.match(ids.get('#status').textContent,/Loan availability and execution are unverified/);
 assert.match(ids.get('#quotes').textContent,/What-if net USDC\+8\.5/);
 assert.ok(!descendants(ids.get('#quotes')).some(n=>n.className.split(' ').includes('positive')));
 assert.match(ids.get('#snapshot-context').textContent,/Completion head hash:/);
 assert.throws(()=>render({...stale,freshness:'same_latest_observed_head'}),/Unrecognized market response/);
 assert.throws(()=>render({...stale,routes:[{...stale.routes[0],assessment:'positive_estimate_only'},stale.routes[1]]}),/Unrecognized market response/);
 render(same);assert.match(ids.get('#status').textContent,/Matched the latest observed head at completion, not a live feed/);
 const legacy=structuredClone(same);delete legacy.freshness;delete legacy.observedHead;delete legacy.loanAvailability;delete legacy.executable;
 render(legacy);assert.match(ids.get('#status').textContent,/Completion head unverified/);
 assert.deepEqual(queued.sort(),['/api/history','/api/triangle-review']);
});
