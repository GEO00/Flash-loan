/**
 * Local evidence-consistency classifier for block-pinned Base native-USDC three-leg quotes.
 *
 * This is NOT a simulator or transaction authorizer. The caller (not this
 * arithmetic gate) must perform read-only RPC and factory/reserve verification.
 * In particular, a JSON record claiming to be observed is not proof by itself.
 * Pass verifiedPools only from trusted internal discovery at the pinned block,
 * NEVER directly from an arbitrary route address or an untrusted client.
 *
 * Input contract: JSON-safe decimal integer strings, three exact ordered quote
 * legs, two distinct allowlisted intermediates and three distinct verified
 * pool addresses. Each pool must belong to the exact matching graph edge. Block references use
 * {number: decimal string, hash: 0x + 64 hex, timestamp: canonical UTC ISO}
 * in every evidence item and the observed current head for historical mode.
 *
 * `nowMs` is the actual wall-clock observation supplied by the caller
 * (injectable only for deterministic tests); historical mode never substitutes
 * a historical clock for now. All results are expressly non-executable.
 */
// Triangle research and its arithmetic gate share one fixed asset registry.
// The two-leg lender/settlement registry remains unchanged.
import { CANDIDATE_GATE_CONSTANTS } from './candidate-gate.mjs';
import { TRIANGLE_INTERMEDIATES } from './triangle-assets.mjs';
import {SIX_FAMILY_PROFILE,SIX_FAMILY_IDS,SIX_FAMILY_SLOTS,triangleProfileLimits} from './triangle-profile.mjs';
import {UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from './venues/uniswap-v2.mjs';
const C=CANDIDATE_GATE_CONSTANTS;
const INTERMEDIATES=new Set(Object.values(TRIANGLE_INTERMEDIATES).map(x=>x.address.toLowerCase()));
const U256=(1n<<256n)-1n, MAX_PRINCIPAL=100_000n*1_000_000n;
const MAX_BLOCK_NUMBER=BigInt(Number.MAX_SAFE_INTEGER);
const MAX_FRESHNESS=120_000, FUTURE_TOLERANCE=15_000;

const UTC=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ZERO_ADDRESS='0x'+'0'.repeat(40);
const ZERO_HASH='0x'+'0'.repeat(64);
const NOTICE='Independent three-leg block-pinned quote evidence and explicit cost assumptions only; not atomic simulation, confirmed execution, realized profit, or authorization to send a transaction.';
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
  // Triangle evidence requires the full pinned header on every edge,
  // registry entry and cost/reserve fact; an omitted timestamp is not proof.
  const actual=blockId(v,true);
  return actual!==null&&actual.number===expected.number&&actual.idHash===expected.idHash&&
    actual.time===expected.time;
}
function fresh(time,nowMs,maxAge){return time<=nowMs+FUTURE_TOLERANCE&&nowMs-time<=maxAge;}
function edge(a,b){
  if(a===null||b===null||a===b)return null;
  return a<b?a+':'+b:b+':'+a;
}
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
  const profile=options.graphProfile;
  if(candidate.graphProfile!==profile||(profile===undefined&&candidate.venueBindings!==undefined)||(profile!==undefined&&(profile!==SIX_FAMILY_PROFILE||mode!=='historical')))
    return reject('invalid_graph_profile');
  const {maxPoolsPerPair}=triangleProfileLimits(profile);
  const nowMs=options.nowMs??Date.now(), maxAge=options.freshnessMs??MAX_FRESHNESS;
  if(!Number.isSafeInteger(nowMs)||nowMs<0||nowMs>8.64e15||!Number.isSafeInteger(maxAge)||
      maxAge<1||maxAge>MAX_FRESHNESS)return reject('invalid_observation_clock');
  const expected=blockId(candidate.block,true);
  if(expected===null)return reject('invalid_block');
  if(profile===SIX_FAMILY_PROFILE){
    const binding=options.venueBindings?.uniswapV2, observed=candidate.venueBindings?.uniswapV2;
    const matches=b=>record(b)&&b.status==='observed_router_factory_match'&&addr(b.router)===UNISWAP_V2_ROUTER.toLowerCase()&&addr(b.factory)===UNISWAP_V2_FACTORY.toLowerCase()&&sameBlock(b.block,expected);
    if(!matches(binding)||!matches(observed))return reject('invalid_v2_router_binding');
  }
  if(mode==='live'){
    if(!fresh(expected.time,nowMs,maxAge))return reject('stale_or_future_live_block');
    // A recent timestamp is not a current canonical head. Base's 200 ms
    // blocks can share a whole-second timestamp. Match number/hash/time
    // against the final head, or withhold the live assessment.
    const head=blockId(candidate.observedHead,true);
    if(head===null||!fresh(head.time,nowMs,maxAge)||head.number<expected.number||
       head.time<expected.time||(head.number===expected.number&&(head.idHash!==expected.idHash||head.time!==expected.time))||
       (head.number>expected.number&&head.idHash===expected.idHash))return reject('invalid_live_observed_head');
    if(head.number>expected.number)return reject('live_head_advanced');
  }else{
    const head=blockId(candidate.observedHead,true);
    if(head===null||!fresh(head.time,nowMs,maxAge)||expected.number>=head.number||
       expected.time>head.time||expected.idHash===head.idHash)return reject('invalid_historical_head_or_block');
  }
  const principal=uint(candidate.principalUnits,MAX_PRINCIPAL),returned=uint(candidate.returnedUnits);
  if(principal===null||principal===0n||returned===null||returned===0n)return reject('invalid_quote_amount');
  if(!Array.isArray(candidate.poolIds)||candidate.poolIds.length!==3)return reject('invalid_pool_ids');
  const ids=candidate.poolIds.map(addr);
  if(!ids.every(poolAddressSafe))return reject('invalid_pool_ids');
  if(new Set(ids).size!==3)return reject('repeated_pool_in_triangle');

  const legs=candidate.legs;
  if(!Array.isArray(legs)||legs.length!==3||!legs.every(record))return reject('invalid_leg_evidence');
  const [first,second,third]=legs;
  const selectedA=addr(first.tokenOut),selectedB=addr(second.tokenOut);
  if(!INTERMEDIATES.has(selectedA)||!INTERMEDIATES.has(selectedB)||selectedA===selectedB)
    return reject('invalid_triangle_intermediates');
  if(candidate.intermediateAssets!==undefined&&(!Array.isArray(candidate.intermediateAssets)||
    candidate.intermediateAssets.length!==2||addr(candidate.intermediateAssets[0])!==selectedA||
    addr(candidate.intermediateAssets[1])!==selectedB))return reject('invalid_triangle_intermediates');

  // Check the ordered asset path, not merely whether each pair is supported.
  if(addr(first.tokenIn)!==C.usdc||addr(second.tokenIn)!==selectedA||
     addr(third.tokenIn)!==selectedB||addr(third.tokenOut)!==C.usdc)
    return reject('invalid_leg_pair_or_amount_continuity');
  const path=[C.usdc,selectedA,selectedB,C.usdc];
  const expectedEdges=path.slice(0,-1).map((from,i)=>edge(from,path[i+1]));
  const allowedEdges=new Set(expectedEdges);

  const registry=options.verifiedPools;
  if(!Array.isArray(registry)||registry.length<3||registry.length>3*maxPoolsPerPair)
    return reject('verified_pool_registry_required');
  const pools=new Map(),edgeCounts=new Map(),venueEdgeCounts=new Map();
  for(const registered of registry){
    if(!record(registered))return reject('invalid_verified_pool');
    const address=addr(registered.poolId),metadata=poolMetadata(registered);
    const registeredEdge=edge(addr(registered.token0),addr(registered.token1));
    if(!poolAddressSafe(address)||metadata===null||!sameChain(registered)||!sameBlock(registered.block,expected)||
       registered.status!=='registered_at_block'||!allowedEdges.has(registeredEdge)||pools.has(address))
      return reject('invalid_verified_pool');
    if(profile===undefined&&metadata.venue==='uniswap-v2')return reject('v2_requires_historical_graph_profile');
    const count=(edgeCounts.get(registeredEdge)??0)+1;
    if(count>maxPoolsPerPair)return reject('verified_pool_edge_limit');
    if(profile===SIX_FAMILY_PROFILE){
      const venueIndex=SIX_FAMILY_IDS.indexOf(metadata.venue),venueEdge=registeredEdge+':'+metadata.venue;
      const venueCount=(venueEdgeCounts.get(venueEdge)??0)+1;
      if(venueIndex<0||venueCount>SIX_FAMILY_SLOTS[venueIndex]||
         (metadata.venue==='uniswap-v2'&&metadata.factory!==UNISWAP_V2_FACTORY.toLowerCase()))
        return reject('invalid_six_family_pool_registry');
      venueEdgeCounts.set(venueEdge,venueCount);
    }
    edgeCounts.set(registeredEdge,count);
    pools.set(address,{...metadata,edge:registeredEdge});
  }
  if(!ids.every(id=>pools.has(id)))return reject('unverified_pool');
  for(const [i,leg] of legs.entries()){
    const metadata=pools.get(ids[i]);
    if(leg.source!=='pinned_read_only_quote'||addr(leg.poolId)!==ids[i]||!quoted(leg)||!sameChain(leg)||
       !sameBlock(leg.block,expected)||!samePoolMetadata(poolMetadata(leg),metadata)||
       metadata.edge!==expectedEdges[i])
      return reject('invalid_leg_identity_or_block');
  }
  const amountA=uint(first.amountOutUnits),amountB=uint(second.amountOutUnits);
  if(uint(first.amountInUnits)!==principal||amountA===null||amountA===0n||
     uint(second.amountInUnits)!==amountA||amountB===null||amountB===0n||
     uint(third.amountInUnits)!==amountB||uint(third.amountOutUnits)!==returned)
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
export function classifyTriangleCandidate(candidate,options={}){
  // Treat malformed data/getters/proxy exceptions as unavailable. No exception,
  // untrusted error message, or implicit numeric conversion becomes a result.
  try{return classify(candidate,options);}
  catch{return response('withheld',null,['malformed_evidence']);}
}
