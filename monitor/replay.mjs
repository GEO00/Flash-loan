import { pathToFileURL } from 'node:url';
import { formatUnits, parseUnits } from 'ethers';
import { BASE, calculateEconomics, createRpc, parseAmount, scan } from './scanner.mjs';

// These are independent historical eth_call quotes, not a transaction replay,
// forked-chain simulation, or strategy performance backtest.
export const MAX_REPLAY_BLOCKS = 8;
const QUANTITY = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const HASH = /^0x[0-9a-f]{64}$/i;
const MAX_HEAD_AGE_SECONDS = 120;

function asTime(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 8.64e15) {
    throw new Error('Invalid replay clock');
  }
  return value;
}

export function parseBlockNumbers(blockNumbers) {
  if (!Array.isArray(blockNumbers) || blockNumbers.length < 1 || blockNumbers.length > MAX_REPLAY_BLOCKS) {
    throw new Error(`Supply 1–${MAX_REPLAY_BLOCKS} distinct historical Base block numbers`);
  }
  const parsed = blockNumbers.map(value => {
    if (typeof value !== 'string' || !/^[1-9][0-9]{0,15}$/.test(value) || BigInt(value) > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('Block number must be a positive decimal integer');
    }
    return BigInt(value);
  });
  if (new Set(parsed).size !== parsed.length) throw new Error('Duplicate replay block');
  return parsed;
}

function metadata(raw, expected, latestLimit) {
  if (!raw || typeof raw.number !== 'string' || !QUANTITY.test(raw.number) ||
      typeof raw.timestamp !== 'string' || !QUANTITY.test(raw.timestamp) ||
      typeof raw.hash !== 'string' || !HASH.test(raw.hash)) {
    throw new Error('Invalid historical block metadata');
  }
  const number = BigInt(raw.number), seconds = BigInt(raw.timestamp);
  if (number > BigInt(Number.MAX_SAFE_INTEGER) || seconds > 8_640_000_000_000n ||
      (expected !== null && number !== expected) || (latestLimit !== null && seconds > latestLimit)) {
    throw new Error('Unexpected historical block metadata');
  }
  return {
    number, seconds, tag: '0x' + number.toString(16),
    hash: raw.hash.toLowerCase(), timestamp: new Date(Number(seconds) * 1000).toISOString()
  };
}

function publicBlock(meta) {
  return {number: meta.number.toString(), hash: meta.hash, timestamp: meta.timestamp};
}

function pinnedRpc(rpc, snapshot) {
  return async (method, params=[]) => {
    if (method === 'eth_chainId') {
      if (params.length !== 0) throw new Error('Invalid chain query');
      return rpc(method, params);
    }
    if (method === 'eth_getBlockByNumber') {
      if (params.length !== 2 || !['latest',snapshot.tag].includes(params[0]) || params[1] !== false) {
        throw new Error('Unpinned historical block query refused');
      }
      const raw = await rpc(method,[snapshot.tag,false]);
      const seen = metadata(raw,snapshot.number,snapshot.seconds);
      if (seen.hash !== snapshot.hash || seen.seconds !== snapshot.seconds) {
        throw new Error('Historical block changed during replay');
      }
      // Normalize quantities and hash case for the existing scanner's strict
      // exact-tag comparison, but only *after* matching the actual RPC response.
      return {number:seen.tag,timestamp:'0x'+seen.seconds.toString(16),hash:seen.hash};
    }
    if (method === 'eth_call' || method === 'eth_getCode') {
      if (params.length !== 2 || params[1] !== snapshot.tag) throw new Error('Unpinned historical read refused');
      return rpc(method,params);
    }
    throw new Error('Non-read-only or unsupported historical RPC method refused');
  };
}

function historicalRoute(route, feeReference) {
  const labels = {buy: route.buy, sell: route.sell, status: route.status};
  if (route.status !== 'quoted') return {...labels, reason:route.reason};
  const principal = parseUnits(route.inputUsdc,6), returned = parseUnits(route.outputUsdc,6);
  const observedBps = feeReference.status === 'observed' ? BigInt(feeReference.basisPoints) : null;
  const fee = calculateEconomics(principal,returned,observedBps,null).assumedLoanFeeUsdc;
  return {
    ...labels,
    inputUsdc:route.inputUsdc, outputUsdc:route.outputUsdc, intermediateWeth:route.intermediateWeth,
    grossSpreadUsdc:route.grossSpreadUsdc,
    estimatedLoanFeeUsdc:fee,
    spreadAfterEstimatedLoanFeeBeforeGasUsdc:fee === null ? null :
      formatUnits(returned-principal-parseUnits(fee,6),6),
    gasUsdc:null, estimatedNetUsdc:null,
    assessment:'gas_execution_and_loan_availability_unverified'
  };
}

// Re-use the already validated live quote implementation, but pin ALL of its
// reads to a historical header and supply that block's clock only to the
// scanner freshness check. The public historical report uses the real wall
// clock, never stores the scanner's artificial scannedAt, and never enters the
// live scanner/history schema. Each snapshot is independent, including both
// route directions and the observed fee reference.
export async function replayHistorical({
  amount='1000', blockNumbers, rpc=createRpc(), now=Date.now, paceMs=300,
} = {}) {
  const numbers = parseBlockNumbers(blockNumbers);
  const principal = parseAmount(amount);
  if (!Number.isInteger(paceMs) || paceMs < 0 || paceMs > 5000) throw new Error('Invalid replay pacing');
  const startedAt=asTime(now());
  let called=false;
  const paced=async(method,params=[])=>{
    if(called && paceMs)await new Promise(resolve=>setTimeout(resolve,paceMs));
    called=true;
    return rpc(method,params);
  };
  const chain=await paced('eth_chainId');
  if(typeof chain !== 'string' || !QUANTITY.test(chain) || BigInt(chain) !== BASE.chainId) {
    throw new Error('Wrong network: Base Mainnet (8453) required');
  }
  const head=metadata(await paced('eth_getBlockByNumber',['latest',false]),null,null);
  const checkedAt=asTime(now());
  if (Number(head.seconds) > checkedAt/1000+15 || checkedAt/1000-Number(head.seconds)>MAX_HEAD_AGE_SECONDS) {
    throw new Error('Current block metadata stale or invalid');
  }
  if(numbers.some(n=>n>=head.number))throw new Error('Replay blocks must precede the observed current head');

  const samples=[];
  for(const requested of numbers) {
    const base={requestedBlock:requested.toString()};
    try {
      const snapshot=metadata(await paced('eth_getBlockByNumber',['0x'+requested.toString(16),false]),requested,head.seconds);
      const result=await scan({
        amount,loanFeeBps:null,gasUsdc:null,
        rpc:pinnedRpc(paced,snapshot),now:()=>Number(snapshot.seconds)*1000
      });
      if(result.block.number!==requested.toString() || result.block.hash!==snapshot.hash ||
          result.block.timestamp!==snapshot.timestamp)throw Error('Replay result block mismatch');
      samples.push({
        ...base, status:result.status, block:publicBlock(snapshot), loanFeeReference:result.loanFeeReference,
        routes:result.routes.map(route=>historicalRoute(route,result.loanFeeReference))
      });
    } catch {
      // No raw provider exception, stale quote reuse, or invented zero result.
      samples.push({...base,status:'unavailable',reason:'Historical block or required quote evidence unavailable or inconsistent',routes:[]});
    }
  }
  const quoted=samples.filter(s=>s.routes.some(r=>r.status==='quoted')).length;
  return {
    mode:'historical_read_only',network:'Base Mainnet',chainId:8453,
    observation:'Independent block-pinned RPC quotes; not transaction replay or backtest profit.',
    startedAt:new Date(startedAt).toISOString(), finishedAt:new Date(asTime(now())).toISOString(),
    observedHead:publicBlock(head), inputUsdc:formatUnits(principal,6),
    requestedBlocks:numbers.map(n=>n.toString()), samples,
    status:samples.every(s=>s.status==='complete')?'complete':quoted?'partial':'unavailable',
    notice:'Historical liquidity and fee references are not evidence of loan availability or actual execution. Loan fees are conservatively rounded estimates using the observed same-block Aave V3 premium. Gas, MEV, latency, atomic execution and net profit are not measured; no wallet or signer is used.'
  };
}

async function main() {
  const [amount,...blockNumbers]=process.argv.slice(2);
  try {
    if(!amount || !blockNumbers.length)throw Error('Usage: node monitor/replay.mjs <USDC amount> <block> [block ...]');
    const result=await replayHistorical({amount,blockNumbers,rpc:createRpc(process.env.BASE_RPC_URL)});
    console.log(JSON.stringify(result,null,2));
    if(result.status!=='complete')process.exitCode=1;
  } catch(error) {
    console.error('Historical replay unavailable:',error instanceof TypeError ? 'Invalid RPC endpoint or arguments' : error.message);
    process.exitCode=1;
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await main();
