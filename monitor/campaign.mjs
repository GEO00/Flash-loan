import { open } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createRpc, parseAmount } from './scanner.mjs';

// An explicitly declared finite set of independent block-pinned estimates.
// This is not a strategy backtest, simulated execution, or investment result.
export const MAX_CAMPAIGN_SAMPLES = 6;
const MAX_CAMPAIGN_ROWS = 100;
const MAX_FILE_BYTES = 16_384;
const MAX_REPORT_BYTES = 1_000_000;
const PAIRS = new Set(['WETH','cbBTC','EURC','USDbC']);
const STATES = new Set(['complete','partial','unavailable']);
const HASH = /^0x[0-9a-f]{64}$/i;
const REQUEST_KEYS = ['amounts','blockNumber','gasReserveUsdc','pair'];

function exactKeys(object, keys) {
  return object !== null && typeof object === 'object' && !Array.isArray(object) &&
    Object.keys(object).sort().join('|') === keys.join('|');
}
function clock(now) {
  const ms = now();
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0 || ms > 8.64e15) {
    throw Error('Invalid campaign clock');
  }
  return ms;
}
function positiveBlock(value) {
  return typeof value === 'string' && /^[1-9]\d{0,15}$/.test(value) && BigInt(value) <= BigInt(Number.MAX_SAFE_INTEGER);
}
function validateSample(sample) {
  if (!exactKeys(sample, REQUEST_KEYS) || !PAIRS.has(sample.pair) || !positiveBlock(sample.blockNumber)) {
    throw Error('Invalid sample: an explicit supported pair, amounts, historical block number and gas reserve are required');
  }
  if (!Array.isArray(sample.amounts) || sample.amounts.length < 1 || sample.amounts.length > 2) {
    throw Error('Supply one or two distinct USDC amounts per sample');
  }
  const amounts = sample.amounts.map(a => parseAmount(a).toString());
  if (new Set(amounts).size !== amounts.length) throw Error('Duplicate amount within sample');
  if (sample.gasReserveUsdc !== null) parseAmount(sample.gasReserveUsdc, 'gas reserve', true);
  return {pair:sample.pair,amounts:[...sample.amounts],blockNumber:sample.blockNumber,gasReserveUsdc:sample.gasReserveUsdc};
}
export function validateCampaign(samples) {
  if (!Array.isArray(samples) || samples.length < 1 || samples.length > MAX_CAMPAIGN_SAMPLES) {
    throw Error('Supply one to six explicitly declared samples');
  }
  const validated = samples.map(validateSample);
  // One matrix scan already accepts two amounts. Refuse repeated pair/block
  // selections (even reordered amounts or altered cost assumptions) so the
  // denominator cannot count an identical market state twice.
  const keys = validated.map(s => s.pair + ':' + s.blockNumber);
  if (new Set(keys).size !== keys.length) throw Error('Duplicate pair/block sample');
  return validated;
}
function sameRequest(request, wanted) {
  return exactKeys(request, REQUEST_KEYS) && request.pair === wanted.pair &&
    request.blockNumber === wanted.blockNumber && request.gasReserveUsdc === wanted.gasReserveUsdc &&
    Array.isArray(request.amounts) && request.amounts.length === wanted.amounts.length &&
    request.amounts.every((a,i) => a === wanted.amounts[i]);
}
function validIsoDate(value) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value))return false;
  const ms=Date.parse(value);
  if(!Number.isFinite(ms))return false;
  const actual=new Date(ms).toISOString();
  return value===actual||value===actual.replace('.000Z','Z');
}
function validateReport(report, wanted, observedAt) {
  if (!report || report.mode !== 'historical' || report.pair !== wanted.pair ||
      !sameRequest(report.requested,wanted) || (Object.hasOwn(report,'chainId') && report.chainId !== 8453) ||
      !STATES.has(report.status)) throw Error('Matrix request, mode or network mismatch');
  const b=report.block;
  if (!b || b.number !== wanted.blockNumber || typeof b.hash !== 'string' || !HASH.test(b.hash) ||
      !validIsoDate(b.timestamp) ||
      Date.parse(b.timestamp) > observedAt) throw Error('Matrix historical block evidence mismatch');
  if (!Array.isArray(report.routes) || report.routes.length > MAX_CAMPAIGN_ROWS) {
    throw Error('Invalid matrix route evidence');
  }
  const quoted=report.routes.filter(row => row?.status === 'quoted').length;
  if ((report.status==='complete' && (!quoted || quoted!==report.routes.length)) ||
      (report.status==='partial' && !quoted) ||
      (report.status==='unavailable' && quoted)) throw Error('Matrix coverage status mismatch');

  const fields={routeRows:report.routes.length,quotedRows:0,unavailableRows:0,positiveEstimateRows:0,
    nonPositiveEstimateRows:0,unknownCostRows:0,amountsWithQuotes:0,amountsWithoutQuotes:0,amountsWithPositiveEstimate:0};
  const withQuotes=new Set(), withPositives=new Set();
  for (const row of report.routes) {
    if (!row || !wanted.amounts.includes(row.amountUsdc) || !['quoted','unavailable'].includes(row.status) ||
        typeof row.assessment !== 'string') throw Error('Unexpected route evidence');
    if (row.status==='unavailable') {
      if (row.assessment==='historical_positive_estimate_only' || row.assessment==='positive_estimate_only' ||
          (row.estimatedNetUsdcUnits !== undefined && row.estimatedNetUsdcUnits !== null)) {
        throw Error('Unavailable route claims an estimate');
      }
      fields.unavailableRows++;
      continue;
    }
    withQuotes.add(row.amountUsdc);
    fields.quotedRows++;
    const units=row.estimatedNetUsdcUnits;
    const explicitNet=units!==undefined && units!==null;
    if (explicitNet && (typeof units!=='string' || !/^-?(?:0|[1-9]\d{0,38})$/.test(units))) throw Error('Invalid exact net estimate');
    if (row.assessment==='positive_estimate_only') throw Error('Live candidate status in historical campaign');
    if (row.assessment==='historical_positive_estimate_only') {
      if (!explicitNet || BigInt(units)<=0n || wanted.gasReserveUsdc===null) throw Error('Unsubstantiated positive estimate');
      fields.positiveEstimateRows++;withPositives.add(row.amountUsdc);
    } else if (explicitNet){
      if (BigInt(units)>0n || wanted.gasReserveUsdc===null) throw Error('Net amount contradicts historical assessment or gas reserve');
      fields.nonPositiveEstimateRows++;
    } else fields.unknownCostRows++;
  }
  if (report.status==='complete' && withQuotes.size!==wanted.amounts.length) throw Error('Complete matrix omitted a requested amount');
  if (report.status==='partial' && quoted===report.routes.length && withQuotes.size===wanted.amounts.length) {
    const discoveryPartial=(Array.isArray(report.discoveryFailures)&&report.discoveryFailures.length>0)||
      (Array.isArray(report.discovery)&&report.discovery.some(d=>d?.status==='unavailable'&&d.reason!=='not_registered_at_block'))||
      (Array.isArray(report.coverage)&&report.coverage.some(c=>Number.isInteger(c?.quotedBuys)&&Number.isInteger(c?.verifiedPools)&&c.quotedBuys<c.verifiedPools));
    if(!discoveryPartial)throw Error('Matrix coverage status mismatch');
  }
  fields.amountsWithQuotes=withQuotes.size;
  fields.amountsWithoutQuotes=wanted.amounts.length-withQuotes.size;
  fields.amountsWithPositiveEstimate=withPositives.size;
  // Only a bound, serializable local scanner report can enter a campaign.
  const serialized=JSON.stringify(report);
  if (typeof serialized!=='string' || Buffer.byteLength(serialized)>MAX_REPORT_BYTES) throw Error('Matrix report exceeds evidence limit');
  return {fields,report:JSON.parse(serialized)};
}

/** A single scan per predeclared historical state. Failed samples are retained, never retried. */
export async function runCampaign({samples,scanFn,now=Date.now}={}) {
  const declared=validateCampaign(samples);
  if (typeof scanFn!=='function') throw Error('A read-only historical matrix scan function is required');
  const declarationSha256=createHash('sha256').update(JSON.stringify(declared)).digest('hex');
  const startedAt=new Date(clock(now)).toISOString();
  const observations=[];
  for(const sample of declared){
    const requested={...sample,amounts:[...sample.amounts]};
    // Separate the caller-owned declaration from the scanner's parameters.
    const scanRequest={...sample,amounts:[...sample.amounts]};
    const sampleStartedAt=new Date(clock(now)).toISOString();
    let result;
    try {
      result=await scanFn(scanRequest);
    } catch {
      // No raw RPC exception or provider URL is retained.
      observations.push({requested,status:'failure',reason:'Matrix scan failed; no report accepted',
        startedAt:sampleStartedAt,finishedAt:new Date(clock(now)).toISOString(),report:null});
      continue;
    }
    const finished=clock(now);
    try {
      const accepted=validateReport(result,requested,finished);
      observations.push({requested,status:result.status,startedAt:sampleStartedAt,
        finishedAt:new Date(finished).toISOString(),coverage:accepted.fields,report:accepted.report});
    }catch{
      observations.push({requested,status:'failure',reason:'Matrix response failed request, block or estimate validation; report withheld',
        startedAt:sampleStartedAt,finishedAt:new Date(finished).toISOString(),report:null});
    }
  }
  const coverage={requestedSamples:declared.length,completeSamples:0,partialSamples:0,unavailableSamples:0,failedSamples:0,
    requestedAmounts:declared.reduce((sum,s)=>sum+s.amounts.length,0),amountsWithQuotes:0,amountsWithoutQuotes:0,amountsWithPositiveEstimate:0,
    routeRows:0,quotedRows:0,unavailableRows:0,positiveEstimateRows:0,nonPositiveEstimateRows:0,unknownCostRows:0};
  for(const row of observations){
    if(row.status==='failure')coverage.failedSamples++;
    else coverage[row.status+'Samples']++;
    if(row.coverage){
      for(const [key,value] of Object.entries(row.coverage))coverage[key]+=value;
    }else coverage.amountsWithoutQuotes+=row.requested.amounts.length;
  }
  const status=coverage.completeSamples===coverage.requestedSamples?'complete':coverage.quotedRows>0?'partial':'unavailable';
  return {
    mode:'historical_campaign_read_only',chainId:8453,status,startedAt,finishedAt:new Date(clock(now)).toISOString(),
    requestedSamples:declared,declarationSha256,coverage,samples:observations,
    notice:'Predeclared historical quote estimates only; no executions, realized returns, strategy backtest, loan availability or transaction profitability established. Positive estimate counts are candidate observations after the declared cost assumptions, not independent trades or profits. Missing data remains in the coverage denominator. No retries or signer.'
  };
}

/** Only a local explicitly requested file is read. Never register campaign paths in HTTP routes. */
export async function readCampaignFile(path) {
  if(typeof path!=='string'||!path||path.length>4096)throw Error('A local campaign JSON file path is required');
  const file=await open(path,'r');
  try{
    const stat=await file.stat();
    if(!stat.isFile()||stat.size>MAX_FILE_BYTES)throw Error('Campaign JSON must be a regular file no larger than 16 KiB');
    const buffer=Buffer.alloc(MAX_FILE_BYTES+1);
    let total=0;
    while(total<buffer.length){
      const {bytesRead}=await file.read(buffer,total,buffer.length-total,total);
      if(!bytesRead)break;
      total+=bytesRead;
    }
    if(total>MAX_FILE_BYTES)throw Error('Campaign JSON exceeds 16 KiB');
    let parsed;
    try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,total)));}catch{throw Error('Malformed campaign JSON');}
    return validateCampaign(parsed);
  }finally{await file.close();}
}
async function main(){
  try{
    const [path,...extra]=process.argv.slice(2);
    if(!path||extra.length)throw Error('Usage: node monitor/campaign.mjs <local samples.json>');
    const samples=await readCampaignFile(path);
    // Deferred because this standalone driver accepts an injected matrix in tests.
    const {scanMatrix}=await import('./market-matrix.mjs');
    const rpc=createRpc(process.env.BASE_RPC_URL);
    const report=await runCampaign({samples,scanFn:sample=>scanMatrix({...sample,rpc})});
    console.log(JSON.stringify(report,null,2));
    if(report.status!=='complete')process.exitCode=1;
  }catch(error){
    console.error('Campaign unavailable:',error instanceof TypeError?'Invalid campaign arguments or RPC configuration':error.message);
    process.exitCode=1;
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
