import {pathToFileURL} from 'node:url';
import {Interface,formatUnits,getAddress,ZeroAddress} from 'ethers';
import {BASE,createRpc,parseAmount} from './scanner.mjs';
import {uniswapVenue,aerodromeVenue} from './venues/core.mjs';
import {slipstreamVenue} from './venues/slipstream.mjs';
import {pancakeVenue} from './venues/pancake.mjs';
import {sushiVenue} from './venues/sushi.mjs';
import {observeLoanAvailability} from './loan-availability.mjs';
import {classifyCandidate} from './candidate-gate.mjs';
import {candidateHeadRejection} from './candidate-head-policy.mjs';

const USDC={address:BASE.usdc,decimals:6};
// Official Base and issuer-specific asset identities; no user-supplied token addresses.
// https://docs.base.org/specifications/reference/base-contracts
// https://docs.base.org/base-chain/network-information/ecosystem-bridges
// https://developers.circle.com/wallets/tokens
// https://www.coinbase.com/cbbtc
export const INTERMEDIATES=Object.freeze({
  WETH:Object.freeze({address:BASE.weth,decimals:18}),
  cbBTC:Object.freeze({address:'0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf',decimals:8}),
  EURC:Object.freeze({address:'0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42',decimals:6}),
  USDbC:Object.freeze({address:'0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA',decimals:6})
});
const venues=Object.freeze([uniswapVenue,aerodromeVenue,slipstreamVenue,pancakeVenue,sushiVenue]);
export const MAX_MATRIX_RPC=130;
const MAX_POOLS=19, MAX_LIVE_AGE_MS=120000;
const HEAD_QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const HASH=/^0x[0-9a-f]{64}$/i;
const decimalsABI=new Interface(['function decimals() view returns(uint8)']);
const MAX_UINT=(1n<<256n)-1n;

function clock(now){const v=now();if(!Number.isFinite(v)||v<0||v>8.64e15)throw Error('Invalid wall clock');return v;}
function blockMetadata(raw){
  if(!raw||typeof raw.number!=='string'||!HEAD_QUANTITY.test(raw.number)||typeof raw.timestamp!=='string'||!HEAD_QUANTITY.test(raw.timestamp)||typeof raw.hash!=='string'||!HASH.test(raw.hash))throw Error('Invalid block metadata');
  const n=BigInt(raw.number),seconds=BigInt(raw.timestamp);
  if(n<=0n||n>BigInt(Number.MAX_SAFE_INTEGER)||seconds>8640000000000n)throw Error('Invalid block metadata');
  return {number:n.toString(),tag:'0x'+n.toString(16),hash:raw.hash.toLowerCase(),timestamp:new Date(Number(seconds)*1000).toISOString()};
}
function fresh(block,now){const age=now-Date.parse(block.timestamp);if(age < -15000||age > MAX_LIVE_AGE_MS)throw Error('Current head stale or invalid');}
function equalBlock(a,b){return a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp;}
function parseBlock(value){if(typeof value!=='string'||!/^\d{1,16}$/.test(value)||BigInt(value)<=0n||BigInt(value)>BigInt(Number.MAX_SAFE_INTEGER)||BigInt(value).toString()!==value)throw Error('Invalid historical block number');return value;}
function validPoolAddress(v){const a=getAddress(v);if(a===ZeroAddress)throw Error('Zero pool');return a.toLowerCase();}
function briefPool(rec){return {venue:rec.venue.id,id:rec.pool.id,label:rec.pool.label,poolAddress:rec.address,status:rec.status,...(rec.reason?{reason:rec.reason}:{})};}
function validateDescriptor(p,venue){
  if(!p||typeof p.id!=='string'||!p.id.startsWith(venue.id)||typeof p.label!=='string'||p.id.length>100||p.label.length>120||!['registered','unavailable'].includes(p.status))throw Error('Venue descriptor invalid');
  return {venue,pool:p,address:p.status==='registered'?validPoolAddress(p.poolAddress):null,status:p.status,...(p.reason?{reason:String(p.reason).slice(0,80)}:{})};
}
function decodeDecimals(raw,expected){if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw))throw Error('Malformed token precision');const [value]=decimalsABI.decodeFunctionResult('decimals',raw);if(value!==BigInt(expected)||decimalsABI.encodeFunctionResult('decimals',[value]).toLowerCase()!==raw.toLowerCase())throw Error('Token precision mismatch');}
function validateAmount(v){return parseAmount(v);}
function validUnits(v){return typeof v==='bigint'&&v>0n&&v<=MAX_UINT;}
function unavailable(amount, sell,reason,buy=null){return {amountUsdc:amount,status:'unavailable',assessment:'withheld',reason,sellPool:sell?briefPool(sell):null,buyPool:buy?briefPool(buy):null,executable:false};}

// Injection points are for deterministic tests, never exposed as CLI or HTTP route inputs.
// The public wrapper below only binds the fixed reviewed venue and lender registry.
export function makeMatrix({venueRegistry,loanReader,classifier,maxRpc=MAX_MATRIX_RPC}){
  if(!Array.isArray(venueRegistry)||venueRegistry.length<1||venueRegistry.length>5||new Set(venueRegistry.map(x=>x.id)).size!==venueRegistry.length||typeof loanReader!=='function'||typeof classifier!=='function'||!Number.isInteger(maxRpc)||maxRpc<1||maxRpc>MAX_MATRIX_RPC)throw Error('Invalid internal registry');
  return async function run({pair='WETH',amounts=['1000'],blockNumber=null,rpc=createRpc(process.env.BASE_RPC_URL),now=Date.now,paceMs=300,gasReserveUsdc=null}={}){
    if(!Object.hasOwn(INTERMEDIATES,pair)||!Array.isArray(amounts)||amounts.length<1||amounts.length>2)throw Error('Invalid pair or 1–2 requested amounts required');
    const parsed=amounts.map(validateAmount);
    if(new Set(parsed).size!==parsed.length)throw Error('Duplicate requested amount');
    const gas=gasReserveUsdc===null?null:parseAmount(gasReserveUsdc,'gas reserve',true);
    if(blockNumber!==null)parseBlock(blockNumber);
    if(!Number.isInteger(paceMs)||paceMs<0||paceMs>5000||typeof rpc!=='function')throw Error('Invalid RPC pacing');
    const startedAt=new Date(clock(now)).toISOString(),mode=blockNumber===null?'live':'historical',asset=INTERMEDIATES[pair];
    let rpcCalls=0,budgetExhausted=false;
    // Live assessments require both a pinned identity recheck and the latest
    // observed head at completion. Preserve the historical single-recheck
    // lane and its existing immutable receipts.
    const reservedFinalReads=mode==='live'?2:1;
    const read=async(method,params=[],finalRead=false)=>{
      if(!['eth_chainId','eth_getBlockByNumber','eth_call'].includes(method))throw Error('Only pinned public reads allowed');
      if(rpcCalls>=maxRpc-(finalRead?0:reservedFinalReads)){budgetExhausted=true;throw Error('Matrix RPC budget exhausted');}
      if(rpcCalls&&paceMs)await new Promise(resolve=>setTimeout(resolve,paceMs));
      rpcCalls++;
      return rpc(method,params);
    };
    if(await read('eth_chainId')!=='0x2105')throw Error('Base mainnet required');
    const headAtStart=blockMetadata(await read('eth_getBlockByNumber',['latest',false]));fresh(headAtStart,clock(now));
    let observedHead=headAtStart;
    const block=blockNumber===null?headAtStart:blockMetadata(await read('eth_getBlockByNumber',['0x'+BigInt(blockNumber).toString(16),false]));
    if(blockNumber!==null&&(block.number!==blockNumber||BigInt(block.number)>=BigInt(observedHead.number)||Date.parse(block.timestamp)>Date.parse(observedHead.timestamp)))throw Error('Historical target is not an older verified block');
    const call=(to,data)=>read('eth_call',[{to:getAddress(to),data},block.tag]);
    for(const token of [USDC,asset])decodeDecimals(await call(token.address,decimalsABI.encodeFunctionData('decimals')),token.decimals);
    let loan;
    try{loan=await loanReader({call,asset:USDC.address});}catch{loan={status:'unknown',availableLiquidityUnits:null,feeBasisPoints:null};}
    if(!loan||typeof loan!=='object')loan={status:'unknown',availableLiquidityUnits:null,feeBasisPoints:null};

    const discovered=[],discoveryFailures=[];
    for(const venue of venueRegistry){
      try{
        const records=await venue.discover({call,tokenA:USDC.address,tokenB:asset.address});
        if(!Array.isArray(records)||!records.length||records.length>5||new Set(records.map(x=>x.id)).size!==records.length)throw Error('Venue discovery contract mismatch');
        const valid=records.map(p=>validateDescriptor(p,venue));
        discovered.push(...valid);
      }catch{discoveryFailures.push({venue:venue.id,status:'unavailable'});}
    }
    if(discovered.length>MAX_POOLS)throw Error('Discovery exceeds fixed pool budget');
    const addresses=new Map();
    for(const d of discovered.filter(x=>x.status==='registered'))addresses.set(d.address,(addresses.get(d.address)||0)+1);
    for(const d of discovered)if(d.address&&addresses.get(d.address)>1){d.status='unavailable';d.reason='aliased_pool_address';}
    const pools=discovered.filter(x=>x.status==='registered');
    const tokenPair=[USDC.address.toLowerCase(),asset.address.toLowerCase()].sort();
    const verifiedPools=pools.map(d=>({poolId:d.address,venue:d.venue.id,token0:tokenPair[0],token1:tokenPair[1],block,status:'registered_at_block'}));
    const routes=[],coverage=[];
    const quote=async(d,tokenIn,tokenOut,amountIn)=>{
      try{const out=await d.venue.quote({call,pool:d.pool,tokenIn,tokenOut,amountIn});return validUnits(out)?out:null;}catch{return null;}
    };
    for(let i=0;i<parsed.length;i++){
      const input=parsed[i],amount=amounts[i];
      // Exact-input buys for every verified pool; for each possible sell pool
      // choose highest observed first-leg output from a DISTINCT pool. The
      // second quote is exact, but this shortlist is not an exhaustive search.
      const buys=[];
      for(const d of pools){const output=await quote(d,USDC.address,asset.address,input);buys.push({pool:d,output});}
      const ranked=buys.filter(b=>b.output!==null).sort((a,b)=>a.output>b.output?-1:a.output<b.output?1:a.pool.address.localeCompare(b.pool.address));
      let sellAttempts=0,passed=0;
      for(const sell of pools){
        const buy=ranked.find(b=>b.pool.address!==sell.address);
        if(!buy){routes.push(unavailable(amount,sell,'no_distinct_quoted_buy_pool'));continue;}
        sellAttempts++;
        const returned=await quote(sell,asset.address,USDC.address,buy.output);
        if(returned===null){routes.push(unavailable(amount,sell,'second_leg_unavailable',buy.pool));continue;}
        passed++;
        const bps=loan.feeReferenceStatus==='observed'&&typeof loan.feeBasisPoints==='string'&&/^\d{1,4}$/.test(loan.feeBasisPoints)?BigInt(loan.feeBasisPoints):null;
        const fee=bps!==null&&bps<=1000n?(input*bps+9999n)/10000n:null;
        const record={
          mode,source:'pinned_read_only_quotes',chainId:8453,block,observedHead,
          poolIds:[buy.pool.address,sell.address],
          legs:[
            {source:'pinned_read_only_quote',block,poolId:buy.pool.address,venue:buy.pool.venue.id,tokenIn:USDC.address,tokenOut:asset.address,amountInUnits:String(input),amountOutUnits:String(buy.output)},
            {source:'pinned_read_only_quote',block,poolId:sell.address,venue:sell.venue.id,tokenIn:asset.address,tokenOut:USDC.address,amountInUnits:String(buy.output),amountOutUnits:String(returned)}
          ],
          principalUnits:String(input),returnedUnits:String(returned),feeCeilUnits:fee===null?null:String(fee),gasReserveUnits:gas===null?null:String(gas),
          loanFeeReference:fee===null?null:{status:'observed',provider:'Aave V3',basisPoints:String(bps),block},
          gasBasis:gas===null?null:{kind:'explicit_reserve',block,amountUnits:String(gas)},
          loanAvailability:loan.status==='observed_supported'&&loan.supported===true||loan.status==='blocked'&&loan.supported===false?{status:loan.status==='blocked'?'observed_insufficient':'observed_available',provider:'Aave V3',block,asset:USDC.address,flashLoanEnabled:loan.reserve?.flashLoanEnabled,paused:loan.reserve?.paused,active:loan.reserve?.active,availableLiquidityUnits:loan.availableLiquidityUnits}:null
        };
        const classified=mode==='historical'?classifier(record,{nowMs:clock(now),verifiedPools}):{status:'withheld',estimatedNetUsdcUnits:null,reasonCodes:['awaiting_final_head_identity']};
        routes.push({amountUsdc:amount,status:'quoted',assessment:classified.status,executable:false,
          buyPool:briefPool(buy.pool),sellPool:briefPool(sell),
          intermediateUnits:String(buy.output),returnedUnits:String(returned),grossSpreadUsdcUnits:String(returned-input),
          estimatedLoanFeeUsdcUnits:fee===null?null:String(fee),gasReserveUsdcUnits:gas===null?null:String(gas),
          estimatedNetUsdcUnits:classified.estimatedNetUsdcUnits??null,
          reasoning:classified.reasonCodes??[],candidateEvidence:record});
      }
      coverage.push({amountUsdc:amount,verifiedPools:pools.length,quotedBuys:ranked.length,sellAttempts,quotedRoundTrips:passed});
      if(pools.length===0)routes.push(unavailable(amount,null,'no_verified_pool'));
    }
    // Never publish if exact final state identity cannot be checked.
    const final=blockMetadata(await read('eth_getBlockByNumber',[block.tag,false],true));
    if(!equalBlock(block,final))throw Error('Pinned block changed; discard matrix');
    let liveAssessment=null,headLagBlocks=null;
    if(mode==='live'){
      fresh(final,clock(now));
      observedHead=blockMetadata(await read('eth_getBlockByNumber',['latest',false],true));
      const finishedClock=clock(now);fresh(observedHead,finishedClock);fresh(final,finishedClock);
      const normalized=x=>({number:BigInt(x.number),idHash:x.hash,time:Date.parse(x.timestamp)});
      const rejection=candidateHeadRejection({mode:'live',expected:normalized(block),head:normalized(observedHead),nowMs:finishedClock,maxAge:MAX_LIVE_AGE_MS});
      if(/^0x0+$/.test(observedHead.hash)||/^0x0+$/.test(block.hash)||(rejection!==null&&rejection!=='live_head_advanced'))
        throw Error('Invalid live observed head');
      const lag=BigInt(observedHead.number)-BigInt(block.number);
      liveAssessment=rejection===null?'same_latest_observed_head':'superseded_by_observed_head';
      headLagBlocks=String(lag);
      // Classify only after all quote and final-head receipts have arrived.
      // The raw superseded quotes remain available as pinned research
      // receipts, never as live positive candidates or estimated current net.
      for(const route of routes.filter(r=>r.status==='quoted')){
        route.candidateEvidence={...route.candidateEvidence,observedHead};
        const classified=classifier(route.candidateEvidence,{nowMs:finishedClock,verifiedPools});
        route.freshness=liveAssessment;
        if(lag>0n){
          route.assessment='withheld';
          route.estimatedNetUsdcUnits=null;
          route.reasoning=[...new Set(['live_head_advanced',...(classified.status==='withheld'?classified.reasonCodes??[]:[])])];
        }else {
          route.assessment=classified.status;
          route.estimatedNetUsdcUnits=classified.estimatedNetUsdcUnits??null;
          route.reasoning=classified.reasonCodes??[];
        }
      }
    }
    const quoted=routes.filter(x=>x.status==='quoted').length;
    const failed=(mode==='live'&&liveAssessment==='superseded_by_observed_head')||discoveryFailures.length>0||discovered.some(x=>x.status==='unavailable'&&x.reason!=='not_registered_at_block')||coverage.some(x=>x.quotedBuys!==x.verifiedPools)||quoted!==routes.length||budgetExhausted;
    return {mode,chainId:8453,pair,requested:{pair,amounts,blockNumber,gasReserveUsdc},block,observedHead,startedAt,finishedAt:new Date(clock(now)).toISOString(),status:quoted===0?'unavailable':failed?'partial':'complete',
      ...(mode==='live'?{headAtStart,headLagBlocks,liveAssessment}:{}),
      rpcCalls,rpcCallLimit:maxRpc,discovery:discovered.map(briefPool),discoveryFailures,loanAvailability:loan,coverage,routes,executable:false,
      notice:'Bounded read-only shortlist, not an exhaustive search, executable trade, confirmed execution cost or guarantee. Each registered distinct sell pool uses the highest observed first-leg amount from another verified pool. Rare nonmonotonic/failed quotes and unsearched venues, tiers and sizes may hide candidates; failed reads are unavailable. Native USDC is the only principal. All positive estimates require independent atomic replay and actual fees.'};
  };
}
export const scanMatrix=makeMatrix({venueRegistry:venues,loanReader:observeLoanAvailability,classifier:classifyCandidate});

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    // Explicit positional flags, no arbitrary addresses or arbitrary execution.
    const args=process.argv.slice(2);
    if(args.length<2||args.length>4)throw Error('Usage: matrix <WETH|cbBTC|EURC|USDbC> <amount[,amount]> [blockNumber|latest] [gasReserveUsdc]');
    const [pair,list,block='latest',gas]=args;
    const report=await scanMatrix({pair,amounts:list.split(','),blockNumber:block==='latest'?null:block,gasReserveUsdc:gas??null});
    console.log(JSON.stringify(report,null,2));
    if(report.status==='unavailable')process.exitCode=1;
  }catch(e){console.error('Matrix unavailable:',e.message);process.exitCode=1;}
}
