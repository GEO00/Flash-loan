import { Interface, formatUnits, parseUnits } from 'ethers';
import {candidateHeadRejection} from './candidate-head-policy.mjs';

export const BASE = Object.freeze({
  chainId: 8453n,
  rpc: 'https://mainnet.base.org',
  usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  weth: '0x4200000000000000000000000000000000000006',
  uniswapQuoter: '0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a',
  aerodromeRouter: '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43',
  aavePool: '0xA238Dd80C259a72e81d7e4664a9801593F98d1c5',
  aerodromeFactory: '0x420DD381b31aEf6683db6B902084cB0FFECe40Da',
});
const uniswap = new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)']);
const aero = new Interface(['function getAmountsOut(uint256 amountIn,(address from,address to,bool stable,address factory)[] routes) view returns (uint256[] amounts)']);
const aave = new Interface(['function FLASHLOAN_PREMIUM_TOTAL() view returns (uint128)']);
const erc20 = new Interface(['function decimals() view returns (uint8)']);
const permitted = new Set(['eth_chainId', 'eth_getBlockByNumber', 'eth_call', 'eth_getCode', 'eth_getTransactionReceipt', 'eth_getLogs']);
const MAX_AMOUNT = 100_000n * 1_000_000n;
const MAX_BLOCK_AGE = 120;
const MAX_RPC_RESPONSE_BYTES = 600_000;
const wordHex = /^0x[0-9a-f]+$/i;
const quantity=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i;
export function parseAmount(value, name='amount', allowZero=false) {
  if (typeof value !== 'string' || !/^\d{1,6}(?:\.\d{1,6})?$/.test(value)) {
    throw new Error(`${name}: enter a decimal USDC amount with up to 6 decimal places`);
  }
  const n = parseUnits(value, 6);
  if (n < (allowZero ? 0n : 1n) || n > MAX_AMOUNT) throw new Error(`${name}: outside supported range (max 100000 USDC)`);
  return n;
}
export function parseFee(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{1,4}$/.test(value) || Number(value) > 1000) throw new Error('loan fee: expected 0–1000 whole basis points');
  return BigInt(value);
}
export function calculateEconomics(principal, returned, loanFeeBps=null, gasUsdc=null) {
  if (typeof principal !== 'bigint' || principal <= 0n || typeof returned !== 'bigint' || returned <= 0n) throw new Error('Invalid quote amounts');
  if ((loanFeeBps !== null && (typeof loanFeeBps !== 'bigint' || loanFeeBps < 0n || loanFeeBps > 1000n)) ||
      (gasUsdc !== null && (typeof gasUsdc !== 'bigint' || gasUsdc < 0n || gasUsdc > MAX_AMOUNT))) throw new Error('Invalid cost assumptions');
  const gross = returned - principal;
  const fee = loanFeeBps === null ? null : (principal * loanFeeBps + 9999n) / 10000n;
  const net = fee === null || gasUsdc === null ? null : gross - fee - gasUsdc;
  return {
    inputUsdc: formatUnits(principal, 6), outputUsdc: formatUnits(returned, 6),
    grossSpreadUsdc: formatUnits(gross, 6),
    assumedLoanFeeUsdc: fee === null ? null : formatUnits(fee, 6),
    assumedGasUsdc: gasUsdc === null ? null : formatUnits(gasUsdc, 6),
    estimatedNetUsdc: net === null ? null : formatUnits(net, 6),
    assessment: net === null ? 'costs_unknown' : net > 0n ? 'positive_estimate_only' : 'non_positive_estimate',
  };
}
// Bound both declared and actually delivered bytes (including decompressed data).
// response.text() alone only checks after buffering the entire response.
async function boundedResponseText(response) {
  const declared=response.headers.get('content-length');
  if(declared!==null && (!/^\d{1,20}$/.test(declared)||BigInt(declared)>BigInt(MAX_RPC_RESPONSE_BYTES))){
    await response.body?.cancel().catch(()=>{});
    throw new Error('RPC response too large or malformed length');
  }
  if(!response.body)throw new Error('RPC returned empty response');
  const reader=response.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0, text='', done=false;
  try {
    while(true){
      const part=await reader.read();
      if(part.done){done=true;break;}
      size+=part.value.byteLength;
      if(size>MAX_RPC_RESPONSE_BYTES)throw new Error('RPC response too large');
      try{text+=decoder.decode(part.value,{stream:true});}catch{throw new Error('RPC returned invalid UTF-8');}
    }
    try{return text+decoder.decode();}catch{throw new Error('RPC returned invalid UTF-8');}
  }finally{
    if(!done)await reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
}
/** Public, read-only JSON-RPC. No signer, wallet, private key or send method. */
export function createRpc(endpoint = BASE.rpc, fetchImpl = globalThis.fetch) {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('BASE_RPC_URL must be HTTPS (no embedded credentials or fragment)');
  let nextId = 1, stoppedReason=null, transportFailures=0;
  return async (method, params=[]) => {
    if(stoppedReason!==null)throw new Error("Base RPC stopped: "+stoppedReason);
    if (!permitted.has(method)) throw new Error('Non-read-only RPC method refused');
    // Only exact block-hash, bounded address-filtered event reads. Never an
    // unbounded block range, wildcard subscription, or arbitrary RPC method.
    if(method==='eth_getLogs'){
      const f=Array.isArray(params)&&params.length===1?params[0]:null;
      if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).sort().join(',')!=='address,blockHash'||
         typeof f.blockHash!=='string'||!/^0x[0-9a-f]{64}$/i.test(f.blockHash)||/^0x0+$/i.test(f.blockHash)||
         !Array.isArray(f.address)||f.address.length<1||f.address.length>64||
         !f.address.every(a=>typeof a==='string'&&/^0x[0-9a-f]{40}$/i.test(a)&&!/^0x0+$/i.test(a))||
         new Set(f.address.map(a=>a.toLowerCase())).size!==f.address.length)
        throw new Error('Bounded exact block-hash address filter required');
    }
    const id=nextId++;
    let response;
    try {
      response=await fetchImpl(url, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params}),redirect:'error',signal:AbortSignal.timeout(10_000)});
    } catch {
      transportFailures++;
      if(transportFailures>=2)stoppedReason='repeated transport failure';
      throw new Error('Base RPC unreachable or timed out');
    }
    if (!response.ok) {
      if(response.status===429||response.status===503)stoppedReason='provider rate or service limit';
      await response.body?.cancel().catch(()=>{});throw new Error(`Base RPC HTTP ${response.status}`);
    }
    const raw=await boundedResponseText(response);
    let obj;
    try { obj=JSON.parse(raw); } catch { throw new Error('RPC returned invalid JSON'); }
    // EIP-1474's structured Limit exceeded may arrive in an HTTP 200
    // response. Only a matching JSON-RPC error-only envelope can trip this
    // circuit; ordinary quote reverts and malformed replies remain distinct.
    if(obj?.jsonrpc==='2.0'&&obj.id===id&&!Object.hasOwn(obj,'result')&&
       obj.error&&typeof obj.error==='object'&&!Array.isArray(obj.error)&&
       obj.error.code===-32005&&typeof obj.error.message==='string'){
      stoppedReason='provider rate or service limit';
      throw new Error('Base RPC provider rate or service limit');
    }
    if (obj?.jsonrpc !== '2.0' || obj.id !== id || obj.error || !Object.hasOwn(obj,'result')) throw new Error(`RPC ${method} failed or returned mismatched response`);
    return obj.result;
  };
}
const quoteRoutes = [
  { id:'uniswap-v3-500', label:'Uniswap V3 · 0.05%', quote:async(rpc, tokenIn, tokenOut, amount, block)=>{
    const data=uniswap.encodeFunctionData('quoteExactInputSingle',[[tokenIn, tokenOut, amount, 500, 0]]);
    const raw=await rpc('eth_call',[{to:BASE.uniswapQuoter,data},block]);
    if(typeof raw!=='string'|| !wordHex.test(raw)||raw.length!==258)throw new Error('Malformed Uniswap quote');
    const decoded=uniswap.decodeFunctionResult('quoteExactInputSingle',raw);
    if(decoded[0]<=0n)throw new Error('No usable Uniswap quote');
    return decoded[0];
  }},
  { id:'aerodrome-volatile', label:'Aerodrome · volatile', quote:async(rpc, tokenIn, tokenOut, amount, block)=>{
    const data=aero.encodeFunctionData('getAmountsOut',[amount,[[tokenIn,tokenOut,false,BASE.aerodromeFactory]]]);
    const raw=await rpc('eth_call',[{to:BASE.aerodromeRouter,data},block]);
    if(typeof raw!=='string'||!wordHex.test(raw)||raw.length!==258)throw new Error('Malformed Aerodrome quote');
    const [out]=aero.decodeFunctionResult('getAmountsOut',raw);
    if(out.length!==2||out[0]!==amount||out[1]<=0n)throw new Error('No usable Aerodrome quote');
    return out[1];
  }},
];
function verifyBlock(block, now) {
  if(!Number.isSafeInteger(now)||now<0||now>8.64e15||!block||
     typeof block.number!=='string'||!quantity.test(block.number)||typeof block.timestamp!=='string'||!quantity.test(block.timestamp)||
     typeof block.hash!=='string'||!/^0x[0-9a-f]{64}$/i.test(block.hash)||/^0x0+$/.test(block.hash.toLowerCase()))throw new Error('Missing canonical block metadata');
  const number=BigInt(block.number),seconds=BigInt(block.timestamp);
  if(number<=0n||number>BigInt(Number.MAX_SAFE_INTEGER)||seconds<=0n||seconds>8640000000000n)throw new Error('Invalid block metadata');
  const time=Number(seconds);
  if(time>now/1000+15||now/1000-time>MAX_BLOCK_AGE)throw new Error('RPC block timestamp is stale or invalid');
  return {number:number.toString(),tag:'0x'+number.toString(16),hash:block.hash.toLowerCase(),timestamp:new Date(time*1000).toISOString()};
}
const normalizedHead=header=>({number:BigInt(header.number),idHash:header.hash,time:Date.parse(header.timestamp)});
export async function scan({ amount='1000', loanFeeBps=null, gasUsdc=null, rpc=createRpc(), now=Date.now } = {}) {
  const input=parseAmount(amount);
  const fee=parseFee(loanFeeBps);
  const gas=gasUsdc===null||gasUsdc===''?null:parseAmount(gasUsdc,'gas reserve',true);
  const chain=await rpc('eth_chainId');
  if (typeof chain!=='string'||!wordHex.test(chain)||BigInt(chain)!==BASE.chainId) throw new Error('Wrong network: Base mainnet (8453) required');
  const block=verifyBlock(await rpc('eth_getBlockByNumber',['latest',false]),now());
  // Verify the documented token precision against the exact block.
  for (const [token,expected] of [[BASE.usdc,6n],[BASE.weth,18n]]) {
    const raw=await rpc('eth_call',[{to:token,data:erc20.encodeFunctionData('decimals')},block.tag]);
    if(typeof raw!=='string'||!wordHex.test(raw)||raw.length!==66||erc20.decodeFunctionResult('decimals',raw)[0]!==expected)throw new Error('Unexpected token decimals');
  }
  let loanFeeReference={status:'unavailable',provider:'Aave V3',basisPoints:null};
  try {
    const raw=await rpc('eth_call',[{to:BASE.aavePool,data:aave.encodeFunctionData('FLASHLOAN_PREMIUM_TOTAL')},block.tag]);
    if(typeof raw==='string'&&wordHex.test(raw)&&raw.length===66){
      const bps=aave.decodeFunctionResult('FLASHLOAN_PREMIUM_TOTAL',raw)[0];
      if(bps<=1000n)loanFeeReference={status:'observed',provider:'Aave V3',basisPoints:bps.toString()};
    }
  }catch{} // Fee reference unavailable does not invent a number or prevent public quotes.
  const results=[];
  for (const [first,second] of [[quoteRoutes[0],quoteRoutes[1]],[quoteRoutes[1],quoteRoutes[0]]]) {
    const route={buy:first.label,sell:second.label};
    try {
      const weth=await first.quote(rpc,BASE.usdc,BASE.weth,input,block.tag);
      const returned=await second.quote(rpc,BASE.weth,BASE.usdc,weth,block.tag);
      Object.assign(route,{status:'quoted',intermediateWeth:formatUnits(weth,18),...calculateEconomics(input,returned,fee,gas)});
    } catch { Object.assign(route,{status:'unavailable',reason:'One or both quote calls failed or returned no usable amount'}); }
    results.push(route);
  }
  // Detect a reorg or inconsistent endpoint before displaying any quote.
  const final=await rpc('eth_getBlockByNumber',[block.tag,false]);
  const checked=verifyBlock(final,now());
  if(checked.hash!==block.hash||checked.tag!==block.tag||checked.timestamp!==block.timestamp)throw new Error('Block changed during scan; discarded quotes');
  // A valid old pinned header is not the latest observed head. Check the
  // completion head independently, including same-second Base advances.
  const rawLatest=await rpc('eth_getBlockByNumber',['latest',false]);
  const completedAt=now(),observedHead=verifyBlock(rawLatest,completedAt);
  const reason=candidateHeadRejection({mode:'live',expected:normalizedHead(block),head:normalizedHead(observedHead),nowMs:completedAt,maxAge:MAX_BLOCK_AGE*1000});
  if(reason!==null&&reason!=='live_head_advanced')throw new Error('Completion head inconsistent or unavailable; discarded quotes');
  const freshness=reason==='live_head_advanced'?'superseded_by_observed_head':'same_latest_observed_head';
  for(const route of results)if(route.status==='quoted'){
    // Preserve backward-compatible numerical what-if estimates, never
    // label the legacy two-route quote scanner an admissible candidate.
    route.assessment=freshness==='superseded_by_observed_head'?'superseded_quote_estimate_only':
      route.estimatedNetUsdc===null?'costs_unknown':'what_if_cost_estimate_only';
  }
  return {mode:'read_only',network:'Base Mainnet',chainId:8453,block,observedHead,freshness,executable:false,scannedAt:new Date(completedAt).toISOString(),inputUsdc:formatUnits(input,6),
    loanFeeReference,loanAvailability:{status:'unverified'},assumptions:{loanFeeBps:fee===null?null:fee.toString(),gasUsdc:gas===null?null:formatUnits(gas,6)},
    status:results.every(x=>x.status==='quoted')?'complete':results.some(x=>x.status==='quoted')?'partial':'unavailable',routes:results,
    notice:'Independent read-only swap quotes at one block; not an atomic execution simulation, guaranteed profit, or a transaction. Gas reserve and supplied loan fee are user assumptions. Separate Aave V3 on-chain fee reference does not verify loan availability or execution costs. Completion-head freshness is a bounded observation; superseded quotes are historical measurements only. No executable candidate or wallet.'};
}
