import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,AbiCoder,getCreate2Address,keccak256} from 'ethers';
import {SUSHI_BASE} from '../venues/sushi.mjs';
import {BASE} from '../scanner.mjs';
import {TRIANGLE_INTERMEDIATES} from '../triangle-assets.mjs';
import {scanTriangles} from '../triangle-market.mjs';
import {scanHistoricalSixFamilyTriangles} from '../triangle-six-family.mjs';
import {classifyTriangleCandidate} from '../triangle-candidate-gate.mjs';
import {UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from '../venues/uniswap-v2.mjs';
const at=Date.parse('2026-12-30T11:38:00Z'),stamp=t=>'0x'+Math.floor(t/1000).toString(16);
const head={number:'0x1000',timestamp:stamp(at-1000),hash:'0x'+'11'.repeat(32)};
const old={number:'0x123',timestamp:stamp(at-3600000),hash:'0x'+'22'.repeat(32)};
const abi=new Interface(['function decimals() returns(uint8)','function factory() returns(address)','function getPair(address,address) returns(address)','function getAmountsOut(uint256,address[]) returns(uint256[])']);
const discovery=new Interface(['function getPool(address,address,uint24) returns(address)','function getPool(address,address,int24) returns(address)','function getPool(address,address,bool) returns(address)']);
const lower=x=>x.toLowerCase(),usdc=lower(BASE.usdc),weth=lower(BASE.weth),btc=lower(TRIANGLE_INTERMEDIATES.cbBTC.address);
const pair=(a,b)=>[lower(a),lower(b)].sort().join('|'), edges=[pair(usdc,weth),pair(usdc,btc),pair(weth,btc)];
const ZERO='0x'+'0'.repeat(40);
function fixture({routerMismatch=false,routerMalformed=false,reorg=false,stale=false,regressed=false,allPools=false,hashAlias=false}={}){
 const calls=[],v2Legs=[],registrations=new Map();let heads=0,oldReads=0;
 const rpc=async(method,params)=>{
  calls.push([method,params]);
  if(method==='eth_chainId')return '0x2105';
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest'){
    heads++;return heads===1?head:regressed?{...head,number:'0xfff'}:stale?{...head,timestamp:stamp(at-121000)}:hashAlias?{...head,hash:old.hash}:head;
   }
   assert.equal(params[0],old.number);oldReads++;return reorg&&oldReads>1?{...old,hash:'0x'+'33'.repeat(32)}:old;
  }
  assert.equal(method,'eth_call');assert.equal(params[1],old.number);
  const {to,data}=params[0],sig=data.slice(0,10);
  if(sig===abi.getFunction('decimals').selector){assert.ok([usdc,weth,btc].includes(lower(to)));return abi.encodeFunctionResult('decimals',[lower(to)===usdc?6:lower(to)===weth?18:8]);}
  if(lower(to)===SUSHI_BASE.quoterV2&&sig===abi.getFunction('factory').selector)return abi.encodeFunctionResult('factory',[SUSHI_BASE.factory]);
  if(lower(to)===lower(UNISWAP_V2_ROUTER)&&sig===abi.getFunction('factory').selector)
   return routerMalformed?'0x':abi.encodeFunctionResult('factory',[routerMismatch?ZERO:UNISWAP_V2_FACTORY]);
  if(lower(to)===lower(UNISWAP_V2_FACTORY)&&sig===abi.getFunction('getPair').selector){
   const [a,b]=abi.decodeFunctionData('getPair',data),edge=edges.indexOf(pair(a,b));assert.ok(edge>=0);
   return abi.encodeFunctionResult('getPair',['0x'+(edge+1).toString(16).padStart(40,'0')]);
  }
  if(lower(to)===lower(UNISWAP_V2_ROUTER)&&sig===abi.getFunction('getAmountsOut').selector){
   const [amount,path]=abi.decodeFunctionData('getAmountsOut',data);assert.equal(path.length,2);
   const input=lower(path[0]),output=lower(path[1]);
   const out=input===usdc?12345678901234567n:output===usdc?99900000n:amount+7n;
   v2Legs.push({input,output,amount,out});return abi.encodeFunctionResult('getAmountsOut',[[amount,out]]);
  }
  for(const signature of ['getPool(address,address,uint24)','getPool(address,address,int24)','getPool(address,address,bool)']){
   const fn=discovery.getFunction(signature);
   if(sig===fn.selector){
    const [a,b,setting]=discovery.decodeFunctionData(fn,data);assert.ok(edges.includes(pair(a,b)));
    if(!allPools)return discovery.encodeFunctionResult(fn,[ZERO]);
    if(lower(to)===SUSHI_BASE.factory){const [t0,t1]=[lower(a),lower(b)].sort();return discovery.encodeFunctionResult(fn,[getCreate2Address(SUSHI_BASE.factory,keccak256(AbiCoder.defaultAbiCoder().encode(['address','address','uint24'],[t0,t1,setting])),SUSHI_BASE.initCodeHash)]);}
    const k=lower(to)+':'+data;
    if(!registrations.has(k))registrations.set(k,'0x'+(100+registrations.size).toString(16).padStart(40,'0'));
    return discovery.encodeFunctionResult(fn,[registrations.get(k)]);
   }
  }
  // Aave reserve and non-V2 venue quotes deliberately unavailable.
  throw Error('Fixture unsupported read');
 };
 return {calls,v2Legs,rpc,run:(opts={})=>scanHistoricalSixFamilyTriangles({intermediates:['WETH','cbBTC'],amount:'100',targetBlock:'291',gasReserveUsdc:'0.05',beamWidth:1,paceMs:0,now:()=>at,rpc,...opts})};
}
test('actual six-family entry with fixture RPC: V2 registered on three edges, exact chained closures and explicit historical version',async()=>{
 const f=fixture(),r=await f.run();
 assert.equal(r.graphProfile,'base-historical-six-family-v1');assert.equal(r.mode,'historical');assert.equal(r.executable,false);
 assert.equal(r.discovery.length,60);assert.equal(r.discovery.filter(x=>x.status==='registered').length,3);assert.equal(r.coverage.quoteAttemptLimit,200);
 assert.equal(r.venueBindings.uniswapV2.factory.toLowerCase(),lower(UNISWAP_V2_FACTORY));
 assert.deepEqual(r.venueBindings.uniswapV2.block,r.block);
 assert.equal(f.calls.filter(([m,p])=>m==='eth_call'&&p[0].data===abi.encodeFunctionData('factory')&&lower(p[0].to)===lower(UNISWAP_V2_ROUTER)).length,1);
 assert.equal(r.coverage.quotedCycles,2);assert.equal(r.coverage.possibleCycles,2);
 for(const row of r.routes){assert.ok(row.legs.every(l=>l.venue==='uniswap-v2'));assert.equal(row.legs[1].amountInUnits,row.legs[0].amountOutUnits);assert.equal(row.legs[2].amountInUnits,row.legs[1].amountOutUnits);assert.equal(row.grossUsdcUnits,'-100000');assert.equal(row.executable,false);
  assert.equal(row.candidateEvidence.graphProfile,r.graphProfile);
  assert.equal(classifyTriangleCandidate(row.candidateEvidence,{nowMs:at,verifiedPools:[]}).status,'withheld');
 }
 assert.equal(r.rpcCalls,f.calls.length);assert.ok(r.rpcCalls<=280);
});
test('all 60 factory slots registered, 20 per edge, width2 budget stays bounded and coverage reconciles',async()=>{
 const f=fixture({allPools:true}),r=await f.run({beamWidth:2});
 assert.equal(r.discovery.length,60);assert.equal(r.coverage.eligiblePools,60);
 assert.equal(r.coverage.possibleCycles,16000);assert.ok(r.coverage.quoteAttempts<=200);assert.ok(r.rpcCalls<=280);
 assert.equal(r.coverage.possibleCycles,r.coverage.unsearchedCycles+r.coverage.blockedBeforeClosingCycles+r.coverage.attemptedClosures);
 assert.equal(r.coverage.quotedCycles,2);
 assert.ok(r.routes.filter(x=>x.status==='quoted').every(x=>x.grossUsdcUnits!==null));
});
test('new profile refuses live input before transport and fails closed on invalid binding, reorg or regressed/future head',async()=>{
 for(const opts of [{targetBlock:null},{targetBlock:'latest'},{targetBlock:'0291'},{parallelism:2}]){
  const f=fixture();await assert.rejects(f.run(opts));assert.equal(f.calls.length,0);
 }
 for(const opts of [{routerMismatch:true},{routerMalformed:true},{reorg:true},{regressed:true},{stale:true},{hashAlias:true}]){
  const f=fixture(opts);await assert.rejects(f.run());if(opts.routerMismatch||opts.routerMalformed)assert.equal(f.v2Legs.length,0);
 }
});
test('legacy entry unchanged: five-family profile shape, 57 slots/190 bound, never probes V2 router',async()=>{
 const f=fixture(),r=await scanTriangles({intermediates:['WETH','cbBTC'],amount:'100',targetBlock:'291',gasReserveUsdc:'0.05',beamWidth:1,paceMs:0,now:()=>at,rpc:f.rpc});
 assert.equal(r.graphProfile,undefined);assert.equal(r.discovery.length,57);assert.equal(r.coverage.quoteAttemptLimit,190);
 assert.ok(f.calls.every(([m,p])=>m!=='eth_call'||lower(p[0].to)!==lower(UNISWAP_V2_ROUTER)));
});

test('six-family classification binds record and trusted profile/registry/pinned router evidence',async()=>{
 const f=fixture(),r=await f.run();
 const row=r.routes.find(x=>x.status==='quoted'),c=row.candidateEvidence;
 const verifiedPools=r.discovery.filter(x=>x.status==='registered').map(x=>({poolId:x.address,venue:x.venue,factory:UNISWAP_V2_FACTORY,token0:x.token0,token1:x.token1,status:'registered_at_block',block:r.block}));
 const o={nowMs:at,graphProfile:r.graphProfile,venueBindings:r.venueBindings,verifiedPools};
 assert.equal(classifyTriangleCandidate(c,o).grossUsdcUnits,'-100000');
 for(const mutate of [
  x=>{delete x.graphProfile;},
  x=>{x.mode='live';},
  x=>{x.venueBindings.uniswapV2.factory=ZERO;},
  x=>{x.venueBindings.uniswapV2.block.hash='0x'+'77'.repeat(32);},
  x=>{delete x.legs[0].factory;}
 ]){
  const x=structuredClone(c);mutate(x);assert.equal(classifyTriangleCandidate(x,o).grossUsdcUnits,null);
 }
 assert.equal(classifyTriangleCandidate(c,{...o,venueBindings:undefined}).grossUsdcUnits,null);
 const stripped=structuredClone(c);delete stripped.graphProfile;delete stripped.venueBindings;
 assert.equal(classifyTriangleCandidate(stripped,{nowMs:at,verifiedPools}).grossUsdcUnits,null);
 assert.equal(classifyTriangleCandidate(c,{...o,verifiedPools:[...verifiedPools,{...verifiedPools[0],poolId:'0x'+'aa'.repeat(20)}]}).grossUsdcUnits,null);
});

test('new width-2 graph maximum is exactly 200 attempts, legacy still rejects 20 slots',async()=>{
 const {searchTriangles}=await import('../triangle-search.mjs');
 const pools=[];let n=200;
 for(const [a,b] of [[usdc,weth],[usdc,btc],[weth,btc]])for(let i=0;i<20;i++)pools.push({address:'0x'+(++n).toString(16).padStart(40,'0'),venue:'fixture',id:'fixture-'+i,token0:a,token1:b,descriptor:{}});
 let attempts=0;
 const options={principalToken:usdc,intermediateTokens:[weth,btc],principalUnits:100n,pools,beamWidth:2,quote:async(_pool,_a,_b,input)=>{attempts++;return input+1n;}};
 await assert.rejects(searchTriangles(options));assert.equal(attempts,0);
 const r=await searchTriangles({...options,graphProfile:'base-historical-six-family-v1'});
 assert.equal(attempts,200);assert.equal(r.coverage.quoteAttemptLimit,200);assert.equal(r.coverage.quotedCycles,80);assert.equal(r.coverage.possibleCycles,16000);assert.equal(r.coverage.unsearchedCycles,15920);
});
