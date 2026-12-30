import {pathToFileURL} from 'node:url';
import {Interface,getAddress,ZeroAddress} from 'ethers';
import {BASE,createRpc,parseAmount} from './scanner.mjs';
import {TRIANGLE_INTERMEDIATES as INTERMEDIATES} from './triangle-assets.mjs';
import {uniswapVenue,aerodromeVenue} from './venues/core.mjs';
import {slipstreamVenue} from './venues/slipstream.mjs';
import {pancakeVenue} from './venues/pancake.mjs';
import {sushiVenue} from './venues/sushi.mjs';
import {observeLoanAvailability} from './loan-availability.mjs';
import {searchTriangles} from './triangle-search.mjs';
import {classifyTriangleCandidate} from './triangle-candidate-gate.mjs';
import {createBoundedReads} from './bounded-reads.mjs';
import {SIX_FAMILY_PROFILE,SIX_FAMILY_IDS,SIX_FAMILY_SLOTS,triangleProfileLimits} from './triangle-profile.mjs';
import {createUniswapV2Venue,UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from './venues/uniswap-v2.mjs';
const v2FactoryAbi=new Interface(['function factory() pure returns(address)']);


const VENUES=Object.freeze([uniswapVenue,aerodromeVenue,slipstreamVenue,pancakeVenue,sushiVenue]);
const USDC={address:BASE.usdc,decimals:6};
const U256=(1n<<256n)-1n;
const MAX_AGE=120000;
export const MAX_TRIANGLE_RPC=280;
const quantity=/^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const hash=/^0x[0-9a-f]{64}$/i;
const tokenAbi=new Interface(['function decimals() view returns(uint8)']);
const addr=a=>getAddress(a).toLowerCase();
function blockInfo(raw){
 if(!raw||typeof raw.number!=='string'||!quantity.test(raw.number)||typeof raw.timestamp!=='string'||!quantity.test(raw.timestamp)||typeof raw.hash!=='string'||!hash.test(raw.hash)||/^0x0+$/.test(raw.hash))throw Error('Invalid block metadata');
 const n=BigInt(raw.number),s=BigInt(raw.timestamp);if(n<=0n||n>BigInt(Number.MAX_SAFE_INTEGER)||s>8640000000000n)throw Error('Invalid block metadata');
 return {number:n.toString(),tag:'0x'+n.toString(16),hash:raw.hash.toLowerCase(),timestamp:new Date(Number(s)*1000).toISOString()};
}
function clock(now){const n=now();if(!Number.isSafeInteger(n)||n<0||n>8.64e15)throw Error('Invalid clock');return n;}
function current(b,t){const age=t-Date.parse(b.timestamp);if(age< -15000||age>MAX_AGE)throw Error('Live block stale or invalid');}
function sameBlock(a,b){return a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp;}
function blockNumber(value){if(typeof value!=='string'||!/^[1-9]\d{0,15}$/.test(value)||BigInt(value)>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Invalid historical block');return value;}
function precision(raw,n){if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw))throw Error('Malformed token precision');const [x]=tokenAbi.decodeFunctionResult('decimals',raw);if(x!==BigInt(n)||tokenAbi.encodeFunctionResult('decimals',[x]).toLowerCase()!==raw.toLowerCase())throw Error('Unexpected token precision');}
function brief(p){return {address:p.address,venue:p.venue,id:p.id,label:p.label,token0:p.token0,token1:p.token1,status:p.status,...(p.reason?{reason:p.reason}:{})};}

// Test seam only; user-facing CLI binds the fixed reviewed registry below.
export function makeTriangleMarket({venues,loanReader,search,classify,maxRpc=MAX_TRIANGLE_RPC,graphProfile}){
 const {maxPoolsPerPair}=triangleProfileLimits(graphProfile);
 const six=graphProfile===SIX_FAMILY_PROFILE;
 if(!Array.isArray(venues)||venues.length<1||venues.length>(six?6:5)||new Set(venues.map(v=>v.id)).size!==venues.length||typeof loanReader!=='function'||typeof search!=='function'||typeof classify!=='function'||!Number.isInteger(maxRpc)||maxRpc<3||maxRpc>MAX_TRIANGLE_RPC)throw Error('Invalid internal graph registry');
 if(six&&(venues.length!==6||venues.some((v,i)=>v.id!==SIX_FAMILY_IDS[i])))throw Error('Incomplete six-family registry');
 return async function run({intermediates=['WETH','cbBTC'],amount='100',targetBlock=null,gasReserveUsdc=null,rpc=createRpc(process.env.BASE_RPC_URL),paceMs=500,beamWidth=1,parallelism=1,now=Date.now}={}){
  if(six&&(targetBlock===null||parallelism!==1))throw Error('Six-family profile is historical and serial only');
  if(!Array.isArray(intermediates)||intermediates.length!==2||new Set(intermediates).size!==2||!intermediates.every(s=>typeof s==='string'&&Object.hasOwn(INTERMEDIATES,s)))throw Error('Choose two distinct approved intermediates');
  if(!Number.isInteger(beamWidth)||beamWidth<1||beamWidth>2||!Number.isInteger(paceMs)||paceMs<0||paceMs>5000||typeof rpc!=='function')throw Error('Invalid search settings');
  const input=parseAmount(amount),gas=gasReserveUsdc===null?null:parseAmount(gasReserveUsdc,'gas reserve',true);
  if(targetBlock!==null)blockNumber(targetBlock);
  const mode=targetBlock===null?'live':'historical',start=clock(now);
  const scheduler=createBoundedReads({rpc,maxRpc,paceMs,parallelism});
  const {read}=scheduler;
  if(await read('eth_chainId')!=='0x2105')throw Error('Wrong network: Base required');
  const startHead=blockInfo(await read('eth_getBlockByNumber',['latest',false]));current(startHead,clock(now));
  const block=targetBlock===null?startHead:blockInfo(await read('eth_getBlockByNumber',['0x'+BigInt(targetBlock).toString(16),false]));
  if(six&&block.hash===startHead.hash)throw Error('Historical profile target hash aliases current head');
  if(targetBlock!==null&&(block.number!==targetBlock||BigInt(block.number)>=BigInt(startHead.number)||Date.parse(block.timestamp)>Date.parse(startHead.timestamp)))throw Error('Target is not an older verified block');
  const call=(to,data)=>read('eth_call',[{to:getAddress(to),data},block.tag]);
  const tokens=[USDC,...intermediates.map(s=>INTERMEDIATES[s])];
  for(const token of tokens)precision(await call(token.address,tokenAbi.encodeFunctionData('decimals')),token.decimals);
  let venueBindings;
  if(six){
   const raw=await call(UNISWAP_V2_ROUTER,v2FactoryAbi.encodeFunctionData('factory'));
   if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw))throw Error('Malformed V2 router factory reference');
   const [factory]=v2FactoryAbi.decodeFunctionResult('factory',raw);
   if(getAddress(factory)!==UNISWAP_V2_FACTORY||v2FactoryAbi.encodeFunctionResult('factory',[factory]).toLowerCase()!==raw.toLowerCase())throw Error('V2 router factory mismatch');
   venueBindings={uniswapV2:{status:'observed_router_factory_match',router:UNISWAP_V2_ROUTER,factory:UNISWAP_V2_FACTORY,block}};
  }
  let loan;
  try{loan=await loanReader({call,asset:USDC.address});}catch{loan={status:'unknown',supported:null,feeReferenceStatus:'unavailable',availableLiquidityUnits:null};}
  if(!loan||typeof loan!=='object')loan={status:'unknown',supported:null,feeReferenceStatus:'unavailable',availableLiquidityUnits:null};

  // Build every undirected edge on the approved three-token subgraph. The
  // graph's actual pools dictate which paths are possible; no venue sequence
  // is fixed or hardcoded, and unavailable edges never acquire a fake pool.
  const discovered=[],discoveryFailures=[],tasks=[];
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)for(const venue of venues)tasks.push({i,j,venue});
  async function discoverOne({i,j,venue}){
   const [token0,token1]=[addr(tokens[i].address),addr(tokens[j].address)].sort();
   try{
    const records=await venue.discover({call,tokenA:tokens[i].address,tokenB:tokens[j].address});
    if(!Array.isArray(records)||records.length<1||records.length>5||new Set(records.map(x=>x.id)).size!==records.length||(six&&records.length!==SIX_FAMILY_SLOTS[SIX_FAMILY_IDS.indexOf(venue.id)]))throw Error('Invalid venue discovery result');
    const validated=records.map(p=>{
     if(!p||typeof p.id!=='string'||!p.id.startsWith(venue.id+'-')||typeof p.label!=='string'||p.label.length>120||!['registered','unavailable'].includes(p.status))throw Error('Invalid venue pool');
     const address=p.status==='registered'?addr(p.poolAddress):null;
     if(address===ZeroAddress||tokens.some(t=>same(t.address,address))||same(BASE.aavePool,address))throw Error('Invalid registered pool');
     return {address,venue:venue.id,id:p.id,label:p.label,token0,token1,status:p.status,...(p.reason?{reason:String(p.reason).slice(0,120)}:{}),descriptor:p,adapter:venue};
    });
    return {validated};
   }catch{return {failure:{venue:venue.id,token0,token1,status:'unavailable'}};}
  }
  // At most two discovery workers, with deterministic registry order.
  let cursor=0;const results=new Array(tasks.length);
  await Promise.all(Array.from({length:parallelism},async()=>{while(cursor<tasks.length){const k=cursor++;results[k]=await discoverOne(tasks[k]);}}));
  for(const result of results){if(result.validated)discovered.push(...result.validated);else discoveryFailures.push(result.failure);}
  if(discovered.length>3*maxPoolsPerPair)throw Error('Graph exceeds total pool bound');
  const count=new Map();for(const p of discovered.filter(d=>d.status==='registered'))count.set(p.address,(count.get(p.address)||0)+1);
  for(const p of discovered)if(p.address&&count.get(p.address)>1){p.status='unavailable';p.reason='aliased_pool_address';}
  const pools=discovered.filter(p=>p.status==='registered');
  const verifiedPools=pools.map(p=>({poolId:p.address,venue:p.venue,token0:p.token0,token1:p.token1,status:'registered_at_block',block,...(six&&p.venue==='uniswap-v2'?{factory:UNISWAP_V2_FACTORY}:{})}));
  const quoteCache=new Map();
  const quote=async(p,tokenIn,tokenOut,amountIn)=>{
   if(!pools.includes(p)||typeof amountIn!=='bigint'||amountIn<=0n||amountIn>U256)throw Error('Unverified quote request');
   const key=[p.address,addr(tokenIn),addr(tokenOut),String(amountIn)].join(':');
   if(quoteCache.has(key))return quoteCache.get(key);
   const pending=(async()=>{
    try{const out=await p.adapter.quote({call,pool:p.descriptor,tokenIn,tokenOut,amountIn});return typeof out==='bigint'&&out>0n&&out<=U256?out:null;}catch{return null;}
   })();
   quoteCache.set(key,pending);return pending;
  };
  const searchResult=await search({principalToken:addr(USDC.address),intermediateTokens:tokens.slice(1).map(t=>addr(t.address)),principalUnits:input,pools,quote,beamWidth,parallelism,...(six?{graphProfile}:{})});
  // Recheck pinned identity and get an actual new, current observed head. The
  // historical gate uses this real wall clock, not a target-block fake clock.
  const final=blockInfo(await read('eth_getBlockByNumber',[block.tag,false],true));
  if(!sameBlock(block,final))throw Error('Pinned block changed; discard graph');
  const observedHead=blockInfo(await read('eth_getBlockByNumber',['latest',false],true));current(observedHead,clock(now));
  const headLag=BigInt(observedHead.number)-BigInt(block.number);
  if(six&&(BigInt(observedHead.number)<BigInt(startHead.number)||Date.parse(observedHead.timestamp)<Date.parse(startHead.timestamp)||
     (observedHead.number===startHead.number&&!sameBlock(observedHead,startHead))||observedHead.hash===block.hash||startHead.hash===block.hash))
     throw Error('Historical profile head identity regressed or aliased');
  if(mode==='live'){
   current(final,clock(now));
   if(headLag<0n||Date.parse(observedHead.timestamp)<Date.parse(block.timestamp)||
      (headLag===0n&&!sameBlock(block,observedHead))||(headLag>0n&&observedHead.hash===block.hash))throw Error('Invalid observed head');
  }else if(headLag<=0n||Date.parse(observedHead.timestamp)<Date.parse(block.timestamp))throw Error('Invalid observed head');
  const bps=loan.feeReferenceStatus==='observed'&&typeof loan.feeBasisPoints==='string'&&/^\d{1,4}$/.test(loan.feeBasisPoints)?BigInt(loan.feeBasisPoints):null;
  const fee=bps!==null&&bps<=1000n?(input*bps+9999n)/10000n:null;
  const routes=searchResult.routes.map(row=>{
   if(row.status!=='quoted')return {...row,assessment:'withheld',estimatedNetUsdcUnits:null,executable:false};
   const record={mode,source:'pinned_read_only_quotes',chainId:8453,block,observedHead,...(six?{graphProfile,venueBindings}:{}),
    intermediateAssets:row.tokenOrder.slice(1,-1),poolIds:row.legs.map(l=>l.address),
    legs:row.legs.map(l=>({source:'pinned_read_only_quote',block,poolId:l.address,venue:l.venue,tokenIn:l.tokenIn,tokenOut:l.tokenOut,amountInUnits:l.amountInUnits,amountOutUnits:l.amountOutUnits,...(six&&l.venue==='uniswap-v2'?{factory:UNISWAP_V2_FACTORY}:{})})),
    principalUnits:String(input),returnedUnits:row.returnedUnits,feeCeilUnits:fee===null?null:String(fee),gasReserveUnits:gas===null?null:String(gas),
    loanFeeReference:fee===null?null:{status:'observed',provider:'Aave V3',basisPoints:String(bps),block},
    gasBasis:gas===null?null:{kind:'explicit_reserve',block,amountUnits:String(gas)},
    loanAvailability:loan.status==='observed_supported'&&loan.supported===true||loan.status==='blocked'&&loan.supported===false?{status:loan.status==='blocked'?'observed_insufficient':'observed_available',provider:'Aave V3',block,asset:USDC.address,flashLoanEnabled:loan.reserve?.flashLoanEnabled,active:loan.reserve?.active,paused:loan.reserve?.paused,availableLiquidityUnits:loan.availableLiquidityUnits}:null
   };
   const c=classify(record,{nowMs:clock(now),verifiedPools,...(six?{graphProfile,venueBindings}:{})});
   return {...row,assessment:c.status,grossUsdcUnits:c.grossUsdcUnits,estimatedNetUsdcUnits:c.estimatedNetUsdcUnits,reasonCodes:c.reasonCodes,candidateEvidence:record,executable:false};
  });
  const quoted=routes.filter(r=>r.status==='quoted').length;
  const {calls,budgetExhausted,peak}=scheduler.stats();
  const partial=searchResult.status!=='complete'||(mode==='live'&&headLag>0n)||budgetExhausted||discoveryFailures.length>0||discovered.some(p=>p.status==='unavailable'&&p.reason!=='not_registered_at_block');
  return {mode,chainId:8453,...(six?{graphProfile,venueBindings,venueRegistry:SIX_FAMILY_IDS.map((id,i)=>({id,slotsPerPair:SIX_FAMILY_SLOTS[i]}))}:{}),requested:{intermediates,amount,targetBlock,gasReserveUsdc,beamWidth,parallelism},block,observedHead,startedAt:new Date(start).toISOString(),finishedAt:new Date(clock(now)).toISOString(),headLagBlocks:String(headLag),liveAssessment:mode==='historical'?'historical_only':headLag===0n?'same_observed_head_unverified_execution':'withheld_head_advanced',status:quoted===0?'unavailable':partial?'partial':'complete',
   assetRegistry:intermediates.map(symbol=>({symbol,...INTERMEDIATES[symbol]})),rpcCalls:calls,rpcCallLimit:maxRpc,budgetExhausted,rpcScheduling:{parallelism,paceMs,peakInFlight:peak},uniqueQuoteRequests:quoteCache.size,discovery:discovered.map(brief),discoveryFailures,loanAvailability:loan,coverage:searchResult.coverage,routes,executable:false,
   notice:'Bounded dynamic three-leg exact-input graph beam search, not exhaustive or executable. Paths use distinct verified pools and actual chained outputs; skipped prefixes and unavailable quotes remain explicit. Only native USDC principal, explicit loan/gas evidence and a separately qualified local atomic simulation can support further testing. No wallet or trading.'};
 };
}
function same(a,b){return typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();}
export const scanTriangles=makeTriangleMarket({venues:VENUES,loanReader:observeLoanAvailability,search:searchTriangles,classify:classifyTriangleCandidate});
const V2_PROFILE_VENUE=createUniswapV2Venue({approvedTokens:[USDC.address.toLowerCase(),...Object.values(INTERMEDIATES).map(x=>x.address.toLowerCase())]});
export const scanHistoricalSixFamilyTriangles=makeTriangleMarket({venues:Object.freeze([...VENUES,V2_PROFILE_VENUE]),loanReader:observeLoanAvailability,search:searchTriangles,classify:classifyTriangleCandidate,graphProfile:SIX_FAMILY_PROFILE});

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const args=process.argv.slice(2);
  if(args.length<3||args.length>7)throw Error('Usage: triangle <intermediate-A> <intermediate-B> <USDC amount> [block|latest] [gasReserveUsdc] [beamWidth] [parallelism]');
  const [a,b,amount,target='latest',gas,width='1',parallel='1']=args;
  if(!/^[12]$/.test(width))throw Error('Beam width must be 1 or 2');
  if(!/^[12]$/.test(parallel))throw Error('Parallelism must be 1 or 2');
  // Base public endpoint is rate limited and not intended for production.
  // Parallel mode is opt-in only with an explicitly configured endpoint;
  // operators must independently verify its documented limits.
  if(parallel==='2'&&(!process.env.BASE_RPC_URL||new URL(process.env.BASE_RPC_URL).hostname==='mainnet.base.org'))throw Error('Parallel search requires a separately configured provider with verified limits');
  const report=await scanTriangles({intermediates:[a,b],amount,targetBlock:target==='latest'?null:target,gasReserveUsdc:gas??null,beamWidth:Number(width),parallelism:Number(parallel)});
  console.log(JSON.stringify(report,null,2));if(report.status==='unavailable')process.exitCode=1;
 }catch(e){console.error('Triangle unavailable:',e.message);process.exitCode=1;}
}
