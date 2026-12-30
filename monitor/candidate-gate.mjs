/**
 * Local evidence-consistency classifier for block-pinned Base native-USDC/allowed-intermediate quotes.
 *
 * This is NOT a simulator or transaction authorizer. The caller (not this
 * arithmetic gate) must perform read-only RPC and factory/reserve verification.
 * In particular, a JSON record claiming to be observed is not proof by itself.
 * Pass verifiedPools only from trusted internal discovery at the pinned block,
 * NEVER directly from an arbitrary route address or an untrusted client.
 *
 * Input contract: JSON-safe decimal integer strings, two exact ordered quote
 * legs and two distinct verified pool addresses. Block references use
 * {number: decimal string, hash: 0x + 64 hex}, plus canonical UTC timestamp
 * on the main block and the observed current head for historical mode.
 *
 * `nowMs` is the actual wall-clock observation supplied by the caller
 * (injectable only for deterministic tests); historical mode never substitutes
 * a historical clock for now. All results are expressly non-executable.
 */
export const CANDIDATE_GATE_CONSTANTS=Object.freeze({
  chainId:8453,
  usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
  weth:'0x4200000000000000000000000000000000000006',
  cbbtc:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',
  eurc:'0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',
  usdbc:'0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',
  aavePool:'0xa238dd80c259a72e81d7e4664a9801593f98d1c5',
});
const C=CANDIDATE_GATE_CONSTANTS;
const INTERMEDIATES=new Set([C.weth,C.cbbtc,C.eurc,C.usdbc]);
const U256=(1n<<256n)-1n, MAX_PRINCIPAL=100_000n*1_000_000n;
const MAX_BLOCK_NUMBER=BigInt(Number.MAX_SAFE_INTEGER);
const MAX_FRESHNESS=120_000, FUTURE_TOLERANCE=15_000;
const UTC=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ZERO_ADDRESS='0x'+'0'.repeat(40);
const ZERO_HASH='0x'+'0'.repeat(64);
const NOTICE='Independent block-pinned quote evidence and explicit cost assumptions only; not atomic simulation, confirmed execution, realized profit, or authorization to send a transaction.';
function record(v){return v!==null && typeof v==='object' && !Array.isArray(v);}
function uint(v,max=U256){
  if(typeof v!=='string'||v.length>78||! /^(0|[1-9][0-9]*)$/.test(v))return null;
  const n=BigInt(v);
  return n<=max?n:null;
}
function addr(v){
  return typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)&&v.toLowerCase()!==ZERO_ADDRESS?v.toLowerCase():null;
}
function hash(v){
  return typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v)&&v.toLowerCase()!==ZERO_HASH?v.toLowerCase():null;
}
function timestamp(v){
  if(typeof v!=='string'||!UTC.test(v))return null;
  const ms=Date.parse(v);
  return Number.isSafeInteger(ms)&&ms>=0&&new Date(ms).toISOString()===v?ms:null;
}
function blockId(v,requireTime=false){
  if(!record(v))return null;
  const number=uint(v.number,MAX_BLOCK_NUMBER), idHash=hash(v.hash);
  if(number===null||number===0n||idHash===null)return null;
  const time=v.timestamp===undefined&&!requireTime?null:timestamp(v.timestamp);
  if((requireTime||v.timestamp!==undefined)&&time===null)return null;
  return {number,idHash,time};
}
function sameChain(v){return v.chainId===undefined||v.chainId===C.chainId;}
function quoted(v){return v.status===undefined||v.status==='quoted';}
function sameBlock(v,expected){
  const actual=blockId(v);
  return actual!==null&&actual.number===expected.number&&actual.idHash===expected.idHash&&
    (actual.time===null||actual.time===expected.time);
}
function fresh(time,nowMs,maxAge){return time<=nowMs+FUTURE_TOLERANCE&&nowMs-time<=maxAge;}
function pair(a,b,selected){return (a===C.usdc&&b===selected)||(a===selected&&b===C.usdc);}
function poolAddressSafe(v){
  return v!==null && v!==C.usdc && v!==C.aavePool && !INTERMEDIATES.has(v);
}
// Pool registration is the trusted upstream adapter's responsibility.
// Venue is a bounded stable identifier, not a human label or an address.
// Distinct addresses can legitimately correspond to different pools at the
// same venue (e.g. different fee tiers or tick spacing).
function poolMetadata(v){
  if(!record(v)||typeof v.venue!=='string'||! /^[a-z][a-z0-9_-]{0,63}$/.test(v.venue))return null;
  const factory=v.factory===undefined?undefined:addr(v.factory);
  if(factory===null)return null;
  return {venue:v.venue,factory};
}
function samePoolMetadata(a,b){
  return a!==null&&a.venue===b.venue&&a.factory===b.factory;
}
function response(status,mode,reasons,gross=null,net=null){
  return {status,mode,reasonCodes:reasons,grossUsdcUnits:gross===null?null:gross.toString(),
    estimatedNetUsdcUnits:net===null?null:net.toString(),executable:false,notice:NOTICE};
}
function feeEvidence(candidate,expected,principal){
  const f=candidate.feeCeilUnits;
  if(f===null)return {cost:null,reason:'loan_fee_unknown',invalid:false};
  const fee=uint(f);
  const evidence=candidate.loanFeeReference;
  if(fee===null||!record(evidence)||evidence.status!=='observed'||evidence.provider!=='Aave V3'||!sameChain(evidence)||
     !sameBlock(evidence.block,expected))return {cost:null,reason:'loan_fee_evidence_invalid',invalid:true};
  const bps=uint(evidence.basisPoints,1000n);
  if(bps===null||fee!==(principal*bps+9999n)/10000n)return {cost:null,reason:'loan_fee_evidence_invalid',invalid:true};
  return {cost:fee,reason:null,invalid:false};
}
function gasEvidence(candidate,expected){
  const g=candidate.gasReserveUnits;
  if(g===null)return {cost:null,reason:'gas_reserve_unknown',invalid:false};
  const gas=uint(g);
  const evidence=candidate.gasBasis;
  // Zero is not a credible reserve for a Base transaction. Keep even a
  // positive gross quote with zero budget ineligible for positive status.
  if(gas===null||gas===0n||!record(evidence)||
     !['block_fee_budget','explicit_reserve'].includes(evidence.kind)||!sameChain(evidence)||
     !sameBlock(evidence.block,expected)||uint(evidence.amountUnits)!==gas)
    return {cost:null,reason:'gas_evidence_invalid',invalid:true};
  return {cost:gas,reason:null,invalid:false};
}
function liquidityEvidence(loan,expected,principal){
  if(!record(loan))return 'loan_availability_unknown';
  if(loan.status==='unavailable'||loan.status==='unknown')return 'loan_availability_unknown';
  if(loan.provider!=='Aave V3'||addr(loan.asset)!==C.usdc||!sameChain(loan)||
     !sameBlock(loan.block,expected)||
     (loan.poolAddress!==undefined&&addr(loan.poolAddress)!==C.aavePool))return 'loan_evidence_invalid';
  if(loan.flashLoanEnabled===false||loan.paused===true||loan.active===false)return 'loan_unavailable';
  const liquidity=uint(loan.availableLiquidityUnits);
  if(liquidity===null||loan.flashLoanEnabled!==true||loan.paused!==false||loan.active!==true)
    return 'loan_evidence_invalid';
  if(liquidity<principal||loan.status==='observed_insufficient')return 'insufficient_loan_liquidity';
  if(loan.status!=='observed_available')return 'loan_evidence_invalid';
  return null;
}
function classify(candidate,options){
  const mode=candidate?.mode;
  const goodMode=mode==='live'||mode==='historical';
  const reject=(reason,gross=null)=>response('withheld',goodMode?mode:null,[reason],gross);
  if(!record(candidate)||!record(options)||!goodMode)return reject('invalid_mode_or_input');
  if(candidate.source!=='pinned_read_only_quotes'||candidate.chainId!==C.chainId||!quoted(candidate))
    return reject('invalid_quote_source_or_chain');
  const nowMs=options.nowMs??Date.now(), maxAge=options.freshnessMs??MAX_FRESHNESS;
  if(!Number.isSafeInteger(nowMs)||nowMs<0||nowMs>8.64e15||!Number.isSafeInteger(maxAge)||
      maxAge<1||maxAge>MAX_FRESHNESS)return reject('invalid_observation_clock');
  const expected=blockId(candidate.block,true);
  if(expected===null)return reject('invalid_block');
  if(mode==='live'){
    if(!fresh(expected.time,nowMs,maxAge))return reject('stale_or_future_live_block');
  }else{
    const head=blockId(candidate.observedHead,true);
    if(head===null||!fresh(head.time,nowMs,maxAge)||expected.number>=head.number||
       expected.time>head.time||expected.idHash===head.idHash)return reject('invalid_historical_head_or_block');
  }
  const principal=uint(candidate.principalUnits,MAX_PRINCIPAL),returned=uint(candidate.returnedUnits);
  if(principal===null||principal===0n||returned===null||returned===0n)return reject('invalid_quote_amount');
  if(!Array.isArray(candidate.poolIds)||candidate.poolIds.length!==2)return reject('invalid_pool_ids');
  const ids=candidate.poolIds.map(addr);
  if(!ids.every(poolAddressSafe))return reject('invalid_pool_ids');
  if(ids[0]===ids[1])return reject('same_pool_round_trip');
  const legs=candidate.legs;
  if(!Array.isArray(legs)||legs.length!==2||!legs.every(record))return reject('invalid_leg_evidence');
  const [first,second]=legs;
  const selected=addr(first.tokenOut);
  if(!INTERMEDIATES.has(selected)||
      (candidate.intermediateAsset!==undefined&&addr(candidate.intermediateAsset)!==selected))
    return reject('invalid_leg_pair_or_amount_continuity');
  const registry=options.verifiedPools;
  if(!Array.isArray(registry)||registry.length<2||registry.length>19)
    return reject('verified_pool_registry_required');
  const pools=new Map();
  for(const registered of registry){
    if(!record(registered))return reject('invalid_verified_pool');
    const address=addr(registered.poolId), metadata=poolMetadata(registered);
    if(!poolAddressSafe(address)||metadata===null||!sameChain(registered)||!sameBlock(registered.block,expected)||
       registered.status!=='registered_at_block'||!pair(addr(registered.token0),addr(registered.token1),selected)||
       pools.has(address))return reject('invalid_verified_pool');
    pools.set(address,metadata);
  }
  if(!ids.every(id=>pools.has(id)))return reject('unverified_pool');
  for(const [i,leg] of legs.entries()){
    if(!record(leg)||leg.source!=='pinned_read_only_quote'||addr(leg.poolId)!==ids[i]||!quoted(leg)||!sameChain(leg)||
       !sameBlock(leg.block,expected)||!samePoolMetadata(poolMetadata(leg),pools.get(ids[i])))
      return reject('invalid_leg_identity_or_block');
  }
  const intermediate=uint(first.amountOutUnits);
  if(addr(first.tokenIn)!==C.usdc||addr(first.tokenOut)!==selected||
     addr(second.tokenIn)!==selected||addr(second.tokenOut)!==C.usdc||
     uint(first.amountInUnits)!==principal||intermediate===null||intermediate===0n||
     uint(second.amountInUnits)!==intermediate||uint(second.amountOutUnits)!==returned)
    return reject('invalid_leg_pair_or_amount_continuity');
  // Only after all quote identities and amount flow agree may we display gross.
  const gross=returned-principal;
  const fee=feeEvidence(candidate,expected,principal), gas=gasEvidence(candidate,expected);
  const liquidity=liquidityEvidence(candidate.loanAvailability,expected,principal);
  const reasons=[fee.reason,gas.reason,liquidity].filter(Boolean);
  const net=fee.cost!==null&&gas.cost!==null?gross-fee.cost-gas.cost:null;
  // A valid gross loss cannot become positive after nonnegative costs. It is
  // useful even if the lender or costs were not observed.
  if(net!==null&&net<=0n)return response('non_positive_estimate',mode,['non_positive_after_costs',...reasons],gross,net);
  if(gross<=0n)return response('gross_nonpositive',mode,['non_positive_before_costs',...reasons],gross);
  if(liquidity!==null||fee.invalid||gas.invalid)
    return response('withheld',mode,reasons,gross);
  if(net===null)return response('gross_positive_costs_unknown',mode,reasons,gross);
  return response(mode==='historical'?'historical_positive_estimate_only':'positive_estimate_only',
    mode,['positive_under_supplied_costs_only'],gross,net);
}
export function classifyCandidate(candidate,options={}){
  // Treat malformed data/getters/proxy exceptions as unavailable. No exception,
  // untrusted error message, or implicit numeric conversion becomes a result.
  try{return classify(candidate,options);}
  catch{return response('withheld',null,['malformed_evidence']);}
}
