// Fixed historical, exact-size holdout. No executable/trading entry point or
// default network transport. A caller must explicitly supply an authorized
// read-only RPC and run exactly one declared historical block per pass.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,getAddress,ZeroAddress} from 'ethers';
import {BASE,parseAmount,parseFee} from './scanner.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';
import {uniswapVenue} from './venues/core.mjs';
import {pancakeVenue} from './venues/pancake.mjs';
import {slipstreamVenue} from './venues/slipstream.mjs';
import {observeLoanAvailability} from './loan-availability.mjs';
import {classifyCandidate} from './candidate-gate.mjs';
import {createBoundedReads} from './bounded-reads.mjs';

const FILE='base-2026-12-30-size-holdout-declaration.json';
export const HOLDOUT_DECLARATION_SHA256='1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06';
const evidence=name=>new URL('../docs/evidence/'+name,import.meta.url);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const address=x=>getAddress(x).toLowerCase();
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const poolKey=p=>p.venue+'|'+p.id+'|'+address(p.poolAddress);
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const ABI=new Interface(['function decimals() view returns(uint8)']);
const VENUES=Object.freeze([pancakeVenue,uniswapVenue,slipstreamVenue]);
const EXPECTED_TIERS=Object.freeze([4,4,5]);
const U256=(1n<<256n)-1n;
const UINT=/^(0|[1-9][0-9]{0,77})$/;
const Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i;
const HASH=/^0x[0-9a-f]{64}$/i;
const USDC=address(BASE.usdc);

function assert(ok,reason){if(!ok)throw Error(reason);}
function verifySelection(d,training){
 // Only the actual immutable training archive informs fixed route selection.
 // Never read the holdout outcomes or use them to alter a path set.
 const candidates=training.samples.map(s=>{
  const r=s.report;
  assert(r?.mode==='historical'&&r.block?.number===d.trainingBlock&&r.block?.hash===d.trainingBlockHash&&r.executable===false,'Training identity mismatch');
  const winners=['100','1000'].map(amount=>r.routes.filter(x=>x.status==='quoted'&&x.amountUsdc===amount&&typeof x.grossSpreadUsdcUnits==='string')
    .sort((a,b)=>{const aGross=BigInt(a.grossSpreadUsdcUnits),bGross=BigInt(b.grossSpreadUsdcUnits);return aGross===bGross?
      cmp(address(a.buyPool.poolAddress)+'|'+address(a.sellPool.poolAddress),address(b.buyPool.poolAddress)+'|'+address(b.sellPool.poolAddress)):
      aGross>bGross?-1:1;})[0]);
  assert(winners.every(Boolean),'Training winner unavailable');
  for(const [i,w] of winners.entries())assert(BigInt(w.returnedUnits)-parseAmount(['100','1000'][i])===BigInt(w.grossSpreadUsdcUnits),'Training inconsistent gross quote');
  return {symbol:r.pair,winners,gross:BigInt(winners[0].grossSpreadUsdcUnits)};
 }).sort((a,b)=>a.gross===b.gross?cmp(a.symbol,b.symbol):a.gross>b.gross?-1:1).slice(0,2);
 assert(candidates.length===2&&d.assets.length===2&&new Set(d.assets.map(a=>a.symbol)).size===2,'Training asset selection mismatch');
 for(const c of candidates){
  const declared=d.assets.find(a=>a.symbol===c.symbol);
  const expected=[...new Set(c.winners.flatMap(w=>[poolKey(w.buyPool),poolKey(w.sellPool)]))].sort();
  assert(declared?.pools.length===3&&JSON.stringify(declared.pools.map(poolKey).sort())===JSON.stringify(expected),'Training pool selection mismatch');
 }
}
function loadDeclaration(){
 const bytes=readFileSync(evidence(FILE));assert(sha(bytes)===HOLDOUT_DECLARATION_SHA256,'Holdout declaration changed');
 const d=JSON.parse(bytes);
 const training=readFileSync(evidence(d.trainingArchive));assert(sha(training)===d.trainingArchiveSHA256,'Holdout training archive changed');
 verifySelection(d,JSON.parse(training));
 assert(d.assets.flatMap(x=>x.pools.map(p=>address(p.poolAddress))).length===6&&new Set(d.assets.flatMap(x=>x.pools.map(p=>address(p.poolAddress)))).size===6,'Holdout pool identities overlap');
 return freeze(d);
}
export const SIZE_HOLDOUT_DECLARATION=loadDeclaration();

function stamp(now){const t=now();assert(Number.isSafeInteger(t)&&t>=0&&t<=8.64e15,'Invalid observation clock');return t;}
function block(raw,expected){
 assert(raw&&typeof raw.number==='string'&&Q.test(raw.number)&&typeof raw.timestamp==='string'&&Q.test(raw.timestamp)&&typeof raw.hash==='string'&&HASH.test(raw.hash)&&!/^0x0+$/i.test(raw.hash),'Invalid block metadata');
 const n=BigInt(raw.number),t=BigInt(raw.timestamp);
 assert(n>0n&&n<=BigInt(Number.MAX_SAFE_INTEGER)&&t>0n&&t<=8640000000000n,'Invalid block metadata');
 assert(expected===undefined||n.toString()===expected,'Historical target mismatch');
 return {number:String(n),tag:'0x'+n.toString(16),hash:raw.hash.toLowerCase(),timestamp:new Date(Number(t)*1000).toISOString()};
}
function same(a,b){return a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp;}
function fresh(head,now){const age=stamp(now)-Date.parse(head.timestamp);assert(age>=-15000&&age<=120000,'Observed head stale or invalid');}
function precision(raw,expected){
 assert(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'Malformed decimals');
 const [n]=ABI.decodeFunctionResult('decimals',raw);
 assert(n===BigInt(expected)&&ABI.encodeFunctionResult('decimals',[n]).toLowerCase()===raw.toLowerCase(),'Token precision mismatch');
}
function isValidAddress(a){return typeof a==='string'&&/^0x[0-9a-f]{40}$/i.test(a)&&a.toLowerCase()!==ZeroAddress;}
function brief(p){return {venue:p.venue,id:p.pool.id,poolAddress:p.pool.poolAddress,status:p.pool.status,reason:p.pool.reason??null};}
const ordinaryRevert='RPC eth_call failed or returned mismatched response';

// Test seam for zero-delay fixture execution only. Production export below
// binds the declaration's 500 ms post-completion pacing, serial, one sample.
export function makeHistoricalSizeHoldout({fixturePaceMs=SIZE_HOLDOUT_DECLARATION.paceMsAfterCompletion}={}){
 const d=SIZE_HOLDOUT_DECLARATION;
 assert([0,d.paceMsAfterCompletion].includes(fixturePaceMs),'Invalid holdout fixture pacing');
 return async function run({targetBlock,rpc,now=Date.now}={}){
  assert(typeof rpc==='function'&&typeof now==='function'&&d.blocks.includes(targetBlock),'Explicit declared historical target and read-only RPC required');
  let providerStopped=false,originReads=0;
  const guardedRpc=async(method,params)=>{
   if(providerStopped)throw Error('Holdout stopped on previous provider failure');
   originReads++;
   try{return await rpc(method,params);}
   catch(e){
    // Fixed scanner's ordinary eth_call quote revert is recorded unavailable.
    // Any HTTP, thrown transport, rate-limit, malformed envelope or unknown
    // error stops the entire block. Never automatically retry/requote.
    if(method!=='eth_call'||e?.message!==ordinaryRevert)providerStopped=true;
    throw e;
   }
  };
  const {read,stats}=createBoundedReads({rpc:guardedRpc,maxRpc:d.maxRpcPerBlock,paceMs:fixturePaceMs,parallelism:1});
  const guard=()=>assert(!providerStopped&&!stats().budgetExhausted&&!stats().circuit,'Holdout stopped on provider failure or read budget');
  const startedAt=new Date(stamp(now)).toISOString();
  assert(await read('eth_chainId')==='0x2105','Wrong chain');
  const head0=block(await read('eth_getBlockByNumber',['latest',false]));fresh(head0,now);
  const pin=block(await read('eth_getBlockByNumber',['0x'+BigInt(targetBlock).toString(16),false]),targetBlock);
  assert(BigInt(pin.number)<BigInt(head0.number)&&pin.hash!==head0.hash&&Date.parse(pin.timestamp)<=Date.parse(head0.timestamp),'Not an older canonical target');
  const call=(to,data)=>read('eth_call',[{to:getAddress(to),data},pin.tag]);
  for(const token of [{address:BASE.usdc,decimals:6},...d.assets.map(a=>INTERMEDIATES[a.symbol])]){
   precision(await call(token.address,ABI.encodeFunctionData('decimals')),token.decimals);guard();
  }
  const loan=await observeLoanAvailability({call,asset:BASE.usdc});guard();
  const discoveries=[], selected=[];
  for(const asset of d.assets){
   const token=INTERMEDIATES[asset.symbol],rows=[];
   for(const [i,venue] of VENUES.entries()){
    const records=await venue.discover({call,tokenA:BASE.usdc,tokenB:token.address});guard();
    assert(Array.isArray(records)&&records.length===EXPECTED_TIERS[i]&&new Set(records.map(x=>x.id)).size===records.length,'Holdout discovery descriptor mismatch');
    for(const pool of records){
     assert(pool&&typeof pool.id==='string'&&pool.id.startsWith(venue.id+'-')&&['registered','unavailable'].includes(pool.status),'Invalid discovery descriptor');
     rows.push({symbol:asset.symbol,venue:venue.id,adapter:venue,pool});
    }
   }
   discoveries.push(...rows);
  }
  // A changed, missing, aliased or unexpected selected pool cannot be
  // substituted even if a different factory tier provides a better price.
  const registered=discoveries.filter(p=>p.pool.status==='registered'&&isValidAddress(p.pool.poolAddress)), aliasCount=new Map();
  for(const p of registered){const a=address(p.pool.poolAddress);aliasCount.set(a,(aliasCount.get(a)??0)+1);}
  for(const asset of d.assets)for(const expected of asset.pools){
   const p=discoveries.find(r=>r.symbol===asset.symbol&&r.venue===expected.venue&&r.pool.id===expected.id), expectedAddress=address(expected.poolAddress);
   const found=p?.pool.status==='registered'&&isValidAddress(p.pool.poolAddress)?address(p.pool.poolAddress):null;
   const reason=found===null?'declared_pool_unavailable':found!==expectedAddress?'declared_pool_identity_changed':
    aliasCount.get(found)!==1?'declared_pool_aliased':null;
   selected.push({symbol:asset.symbol,expected,p,found,reason});
  }
  let quoteReads=0;const quoteMemo=new Map();
  const quote=async(p,tokenIn,tokenOut,input)=>{
   assert(p.reason===null&&typeof input==='bigint'&&input>0n&&input<=U256,'Unverified or invalid quote input');
   const key=[p.expected.poolAddress,tokenIn,tokenOut,String(input)].join('|');
   if(quoteMemo.has(key))return quoteMemo.get(key);
   assert(quoteReads<d.uniqueQuoteReadLimitPerBlock,'Holdout quote limit exceeded');
   quoteReads++;let output=null;
   try{const out=await p.p.adapter.quote({call,pool:p.p.pool,tokenIn,tokenOut,amountIn:input});
    if(typeof out==='bigint'&&out>0n&&out<=U256)output=out;
   }catch{}
   guard();quoteMemo.set(key,output);return output;
  };
  const rows=[];
  function missing(base,reason,firstLeg=null){
   return {...base,status:'unavailable',reason,firstLeg,returnedUnits:null,grossUsdcUnits:null,estimatedLoanFeeUsdcUnits:null,
    gasReserveUsdcUnits:String(parseAmount(d.assumedGasReserveUsdc)),estimatedNetUsdcUnits:null,
    counterfactualZeroLoanFeeNetUsdcUnits:null,candidateEvidence:null,assessment:'withheld',executable:false};
  }
  for(const asset of d.assets){
   const token=address(INTERMEDIATES[asset.symbol].address),pools=selected.filter(x=>x.symbol===asset.symbol);
   for(const amount of d.amountUsdc){
    const input=parseAmount(amount),buys=new Map();
    // One quote per eligible first-leg pool and exact size; reuse only that
    // exact response within this block's distinct second-leg paths.
    for(const p of pools)if(!p.reason)buys.set(p,await quote(p,USDC,token,input));
    for(const buy of pools)for(const sell of pools){
     if(buy===sell)continue;
     const base={asset:asset.symbol,amountUsdc:amount,principalUnits:String(input),
      buyPool:{...buy.expected,status:buy.reason?'unavailable':'registered_at_block',reason:buy.reason},
      sellPool:{...sell.expected,status:sell.reason?'unavailable':'registered_at_block',reason:sell.reason}};
     if(buy.reason||sell.reason){rows.push(missing(base,buy.reason??sell.reason));continue;}
     const intermediate=buys.get(buy);
     if(intermediate===null){rows.push(missing(base,'first_leg_quote_unavailable'));continue;}
     const firstLeg={source:'pinned_read_only_quote',block:pin,poolId:buy.expected.poolAddress,venue:buy.expected.venue,tokenIn:USDC,tokenOut:token,amountInUnits:String(input),amountOutUnits:String(intermediate)};
     const returned=await quote(sell,token,USDC,intermediate);
     if(returned===null){rows.push(missing(base,'second_leg_quote_unavailable',firstLeg));continue;}
     rows.push({...base,status:'quoted',firstLeg,secondLeg:{source:'pinned_read_only_quote',block:pin,poolId:sell.expected.poolAddress,venue:sell.expected.venue,tokenIn:token,tokenOut:USDC,amountInUnits:String(intermediate),amountOutUnits:String(returned)},returnedUnits:String(returned),executable:false});
    }
   }
  }
  assert(rows.length===d.declaredRowsPerBlock&&quoteReads<=d.uniqueQuoteReadLimitPerBlock,'Holdout denominator mismatch');guard();
  const recheck=block(await read('eth_getBlockByNumber',[pin.tag,false],true),targetBlock);
  assert(same(pin,recheck),'Historical pin changed; discard sample');
  const head=block(await read('eth_getBlockByNumber',['latest',false],true));fresh(head,now);guard();
  assert(BigInt(head.number)>=BigInt(head0.number)&&Date.parse(head.timestamp)>=Date.parse(head0.timestamp)&&head.hash!==pin.hash&&
    (head.number!==head0.number||same(head,head0))&&(head.hash!==head0.hash||same(head,head0)),'Observed head identity regressed or aliased');
  const gas=parseAmount(d.assumedGasReserveUsdc),bps=loan.feeReferenceStatus==='observed'?parseFee(loan.feeBasisPoints):null;
  const loanEvidence=(loan.status==='observed_supported'&&loan.supported===true||loan.status==='blocked'&&loan.supported===false)?
   {status:loan.status==='blocked'?'observed_insufficient':'observed_available',provider:'Aave V3',block:pin,asset:BASE.usdc,flashLoanEnabled:loan.reserve?.flashLoanEnabled,active:loan.reserve?.active,paused:loan.reserve?.paused,availableLiquidityUnits:loan.availableLiquidityUnits}:null;
  const routes=rows.map(r=>{
   if(r.status!=='quoted')return r;
   const input=BigInt(r.principalUnits),fee=bps===null?null:(input*bps+9999n)/10000n;
   const token=address(INTERMEDIATES[r.asset].address),[token0,token1]=[USDC,token].sort();
   const verifiedPools=selected.filter(x=>x.symbol===r.asset&&!x.reason).map(x=>({poolId:x.expected.poolAddress,venue:x.expected.venue,token0,token1,status:'registered_at_block',block:pin}));
   const candidateEvidence={mode:'historical',source:'pinned_read_only_quotes',chainId:8453,block:pin,observedHead:head,poolIds:[r.firstLeg.poolId,r.secondLeg.poolId],legs:[r.firstLeg,r.secondLeg],principalUnits:r.principalUnits,returnedUnits:r.returnedUnits,feeCeilUnits:fee===null?null:String(fee),gasReserveUnits:String(gas),
    loanFeeReference:fee===null?null:{status:'observed',provider:'Aave V3',basisPoints:String(bps),block:pin},gasBasis:{kind:'explicit_reserve',block:pin,amountUnits:String(gas)},loanAvailability:loanEvidence};
   const c=classifyCandidate(candidateEvidence,{nowMs:stamp(now),verifiedPools});
   return {...r,assessment:c.status,grossUsdcUnits:c.grossUsdcUnits,estimatedLoanFeeUsdcUnits:fee===null?null:String(fee),
    gasReserveUsdcUnits:String(gas),estimatedNetUsdcUnits:c.estimatedNetUsdcUnits,
    counterfactualZeroLoanFeeNetUsdcUnits:c.grossUsdcUnits===null?null:String(BigInt(c.grossUsdcUnits)-gas),
    reasonCodes:c.reasonCodes,candidateEvidence,executable:false};
  });
  const quoteCount=routes.filter(r=>r.status==='quoted').length;
  assert(stats().calls===originReads&&originReads<=d.maxRpcPerBlock,'Holdout origin accounting mismatch');
  return {mode:'historical_fixed_path_size_holdout',chainId:8453,block:pin,observedHead:head,headAtStart:head0,
   declarationSHA256:HOLDOUT_DECLARATION_SHA256,trainingArchiveSHA256:d.trainingArchiveSHA256,declaredSampleIndex:d.blocks.indexOf(targetBlock),
   requested:{targetBlock,assets:d.assets,amountUsdc:d.amountUsdc,parallelism:1,paceMs:fixturePaceMs,gasReserveUsdc:d.assumedGasReserveUsdc},
   startedAt,finishedAt:new Date(stamp(now)).toISOString(),rpcCalls:originReads,rpcCallLimit:d.maxRpcPerBlock,
   quoteReads,quoteReadLimit:d.uniqueQuoteReadLimitPerBlock,discovery:discoveries.map(p=>({symbol:p.symbol,...brief(p)})),
   selectedPools:selected.map(x=>({asset:x.symbol,...x.expected,observedAddress:x.found,reason:x.reason})),
   loanAvailability:loan,coverage:{declaredRows:d.declaredRowsPerBlock,quotedRows:quoteCount,unavailableRows:routes.length-quoteCount,allDeclaredRowsRecorded:true,allDeclaredRowsQuoted:quoteCount===routes.length,exhaustiveMarketCoverage:false},
   status:quoteCount===0?'unavailable':quoteCount===routes.length?'complete':'partial',routes,
   actualExecutionGasUsdcUnits:null,actualExecutionVerified:false,executable:false,
   notice:'Historical exact-quote path/size comparison only. No extrapolation, execution, transaction, Morpho eligibility or profit guarantee. Aave fee and liquidity are block-matched observations, 0.05 USDC gas reserve is an assumption; the zero-fee counterfactual changes only borrowing cost.'};
 };
}
export const observeHistoricalSizeHoldout=makeHistoricalSizeHoldout();
