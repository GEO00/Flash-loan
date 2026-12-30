import { pathToFileURL } from 'node:url';
import { Interface, formatUnits, parseUnits } from 'ethers';
import { BASE, calculateEconomics, createRpc, parseAmount } from './scanner.mjs';

// Four official V3 fee tiers. Verify actual registered Base pair pools at the
// selected block; a supported tier is not necessarily a usable pool.
// https://support.uniswap.org/hc/en-us/articles/20904283758349-What-are-fee-tiers
// https://developers.uniswap.org/docs/protocols/v3/deployments/v3-base-deployments
export const UNISWAP_FACTORY = '0x33128a8fC17869897dcE68Ed026d694621f6FDfD';
export const EXPLORE_TIERS = Object.freeze([100,500,3000,10000]);
export const MAX_EXPLORE_RPC = 23;
const MAX_AGE = 120;
const QUANTITY = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const HEX = /^0x[0-9a-f]+$/i;
const HASH = /^0x[0-9a-f]{64}$/i;
const ZERO_ADDRESS = '0x'+'0'.repeat(40);
const quoter = new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)']);
const aero = new Interface(['function getAmountsOut(uint256 amountIn,(address from,address to,bool stable,address factory)[] routes) view returns (uint256[] amounts)']);
const factory = new Interface(['function getPool(address,address,uint24) view returns(address)']);
const aave = new Interface(['function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)']);
const token = new Interface(['function decimals() view returns(uint8)']);

function checkedClock(now) {
  const value=now();
  if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>8.64e15)throw new Error('Invalid exploration clock');
  return value;
}

function blockMetadata(raw,now) {
  if(!raw||typeof raw.number!=='string'||!QUANTITY.test(raw.number)||typeof raw.timestamp!=='string'||
      !QUANTITY.test(raw.timestamp)||typeof raw.hash!=='string'||!HASH.test(raw.hash))throw new Error('Missing canonical block metadata');
  const seconds=Number(BigInt(raw.timestamp));
  const number=BigInt(raw.number);
  if(number>BigInt(Number.MAX_SAFE_INTEGER)||!Number.isSafeInteger(seconds)||seconds>8_640_000_000_000||
      seconds>now/1000+15||now/1000-seconds>MAX_AGE)throw new Error('Stale or invalid block metadata');
  return {number:number.toString(),tag:'0x'+number.toString(16),hash:raw.hash.toLowerCase(),timestamp:new Date(seconds*1000).toISOString()};
}

function decodeExact(abi, name, raw, bytes) {
  if(typeof raw!=='string'||!HEX.test(raw)||raw.length!==2+2*bytes)throw new Error('Malformed quote response');
  const decoded=abi.decodeFunctionResult(name,raw);
  if(abi.encodeFunctionResult(name,decoded).toLowerCase()!==raw.toLowerCase())throw new Error('Noncanonical quote response');
  return decoded;
}

function label(tier) { return `Uniswap V3 · ${tier/10000}%`; }
function enrich(principal,output,intermediate,feeRef) {
  const bps=feeRef.status==='observed'?BigInt(feeRef.basisPoints):null;
  const economics=calculateEconomics(principal,output,bps,null);
  const fee=economics.assumedLoanFeeUsdc;
  return {inputUsdc:economics.inputUsdc,outputUsdc:economics.outputUsdc,grossSpreadUsdc:economics.grossSpreadUsdc,
    intermediateWeth:formatUnits(intermediate,18),estimatedLoanFeeUsdc:fee,
    spreadAfterEstimatedLoanFeeBeforeGasUsdc:fee===null?null:formatUnits(output-principal-parseUnits(fee,6),6),
    gasUsdc:null,estimatedNetUsdc:null,assessment:'gas_execution_and_loan_availability_unverified'};
}

/** Read-only bounded fee-tier exploration. No signing, transaction sending, or arbitrary route API. */
export async function exploreRoutes({amount='1000',rpc=createRpc(),now=Date.now,paceMs=300}={}) {
  const input=parseAmount(amount);
  if(!Number.isInteger(paceMs)||paceMs<0||paceMs>5000)throw new Error('Invalid exploration pacing');
  const startedAt=new Date(checkedClock(now)).toISOString();
  let rpcCalls=0;
  const read=async(method,params=[])=>{
    if(!['eth_chainId','eth_getBlockByNumber','eth_call'].includes(method))throw Error('Non-read-only exploration RPC refused');
    if(rpcCalls>=MAX_EXPLORE_RPC)throw Error('Exploration RPC budget exhausted');
    if(rpcCalls&&paceMs)await new Promise(resolve=>setTimeout(resolve,paceMs));
    rpcCalls++;
    return rpc(method,params);
  };
  const chain=await read('eth_chainId');
  if(typeof chain!=='string'||!QUANTITY.test(chain)||BigInt(chain)!==BASE.chainId)throw new Error('Wrong network: Base Mainnet (8453) required');
  const block=blockMetadata(await read('eth_getBlockByNumber',['latest',false]),checkedClock(now));
  const call=(to,data)=>read('eth_call',[{to,data},block.tag]);

  for(const [address,expected] of [[BASE.usdc,6n],[BASE.weth,18n]]) {
    const raw=await call(address,token.encodeFunctionData('decimals'));
    if(decodeExact(token,'decimals',raw,32)[0]!==expected)throw Error('Unexpected token decimals');
  }
  let feeRef={status:'unavailable',provider:'Aave V3',basisPoints:null};
  try {
    const raw=await call(BASE.aavePool,aave.encodeFunctionData('FLASHLOAN_PREMIUM_TOTAL'));
    const [bps]=decodeExact(aave,'FLASHLOAN_PREMIUM_TOTAL',raw,32);
    if(bps<=1000n)feeRef={status:'observed',provider:'Aave V3',basisPoints:bps.toString()};
  } catch {}

  // Discovery is not an assertion about liquidity. Only query verified factory
  // records for the requested pair, and don't invent a pool when discovery fails.
  const pools=[];
  for(const tier of EXPLORE_TIERS) {
    try {
      const raw=await call(UNISWAP_FACTORY,factory.encodeFunctionData('getPool',[BASE.usdc,BASE.weth,tier]));
      const [address]=decodeExact(factory,'getPool',raw,32);
      pools.push({tier,poolAddress:address===ZERO_ADDRESS?null:address,
        poolStatus:address===ZERO_ADDRESS?'not_registered_at_block':'registered_at_block'});
    } catch {
      pools.push({tier,poolAddress:null,poolStatus:'discovery_unavailable'});
    }
  }
  for(const p of pools){
    if(p.poolAddress&&pools.filter(q=>q.poolAddress===p.poolAddress).length>1)
      p.poolStatus='inconsistent_factory_response';
  }
  // Cache exactly matching leg requests, including failures. Both reverse routes
  // and identical output integer amounts reuse the one already observed result.
  const cache=new Map();
  const attempt=async(venue,tier,from,to,amountIn)=>{
    const key=[venue,tier,from,to,amountIn.toString()].join(':');
    if(cache.has(key))return cache.get(key);
    let result;
    try {
      let output;
      if(venue==='uniswap'){
        const raw=await call(BASE.uniswapQuoter,quoter.encodeFunctionData('quoteExactInputSingle',[[from,to,amountIn,tier,0]]));
        const [amountOut,sqrtPriceAfter]=decodeExact(quoter,'quoteExactInputSingle',raw,128);
        if(amountOut<=0n||sqrtPriceAfter<=0n)throw Error('No usable Uniswap quote');
        output=amountOut;
      }else{
        const raw=await call(BASE.aerodromeRouter,aero.encodeFunctionData('getAmountsOut',[amountIn,[[from,to,false,BASE.aerodromeFactory]]]));
        const [amounts]=decodeExact(aero,'getAmountsOut',raw,128);
        if(amounts.length!==2||amounts[0]!==amountIn||amounts[1]<=0n)throw Error('No usable Aerodrome quote');
        output=amounts[1];
      }
      result={ok:true,output};
    }catch{result={ok:false};}
    cache.set(key,result);
    return result;
  };

  const routes=[];
  for(const pool of pools){
    for(const reverse of [false,true]){
      const base={uniswapFeeTier:pool.tier,uniswapPoolAddress:pool.poolAddress,
        buy:reverse?'Aerodrome · volatile':label(pool.tier),
        sell:reverse?label(pool.tier):'Aerodrome · volatile'};
      if(pool.poolStatus!=='registered_at_block'){
        routes.push({...base,status:'unavailable',reason:pool.poolStatus});
        continue;
      }
      const first=await attempt(reverse?'aerodrome':'uniswap',reverse?null:pool.tier,BASE.usdc,BASE.weth,input);
      if(!first.ok){routes.push({...base,status:'unavailable',reason:'first_leg_quote_unavailable'});continue;}
      const second=await attempt(reverse?'uniswap':'aerodrome',reverse?pool.tier:null,BASE.weth,BASE.usdc,first.output);
      if(!second.ok){routes.push({...base,status:'unavailable',reason:'second_leg_quote_unavailable'});continue;}
      routes.push({...base,status:'quoted',...enrich(input,second.output,first.output,feeRef)});
    }
  }
  const checked=blockMetadata(await read('eth_getBlockByNumber',[block.tag,false]),checkedClock(now));
  if(checked.number!==block.number||checked.hash!==block.hash||checked.timestamp!==block.timestamp)
    throw Error('Block changed during exploration; all quotes discarded');

  const count=routes.filter(row=>row.status==='quoted').length;
  return {mode:'read_only_route_exploration',network:'Base Mainnet',chainId:8453,
    startedAt,finishedAt:new Date(checkedClock(now)).toISOString(),block,
    inputUsdc:formatUnits(input,6),loanFeeReference:feeRef,
    rpcCalls,rpcCallLimit:MAX_EXPLORE_RPC,uniqueLegRequests:cache.size,uniswapPools:pools,
    status:count===routes.length?'complete':count?'partial':'unavailable',routes,
    notice:'Independent block-pinned quotes only; not atomic simulation, confirmed liquidity, profitability or execution. Factory registration is not proof of usable liquidity. Loan fees conservatively estimated from the observed same-block Aave V3 premium, if available; gas, net profit, MEV, latency and loan availability are unverified. Quoter gas estimates are not transaction execution estimates. No wallet or signer is used.'};
}

async function main(){
  const [amount='1000',...rest]=process.argv.slice(2);
  try{
    if(rest.length)throw Error('Usage: node monitor/explore.mjs [USDC amount]');
    const report=await exploreRoutes({amount,rpc:createRpc(process.env.BASE_RPC_URL)});
    console.log(JSON.stringify(report,null,2));
    if(report.status==='unavailable')process.exitCode=1;
  }catch(error){
    console.error('Route exploration unavailable:',error instanceof TypeError?'Invalid RPC endpoint or arguments':error.message);
    process.exitCode=1;
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
