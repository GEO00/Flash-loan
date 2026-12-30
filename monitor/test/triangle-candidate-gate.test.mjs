import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTriangleCandidate } from '../triangle-candidate-gate.mjs';
import { CANDIDATE_GATE_CONSTANTS as BASE } from '../candidate-gate.mjs';

const NOW=Date.parse('2026-12-30T10:00:03.000Z');
const B={number:'77174809',hash:'0x'+'ab'.repeat(32),timestamp:'2026-12-30T10:00:00.000Z'};
const BAD_BLOCK={...B,hash:'0x'+'cc'.repeat(32)};
const IDS=['0x'+'ab'.repeat(20),'0x'+'de'.repeat(20),'0x'+'ef'.repeat(20)];
const P='1000000001',R='1008000001',RAW_A='250000000000000000',RAW_B='123456';
const FEE='500001',GAS='1000000';
const clone=x=>structuredClone(x);

function fixture({block=B,mode='live',a=BASE.weth,b=BASE.cbbtc,amountA=RAW_A,amountB=RAW_B,sameVenue=false}={}){
  const path=[BASE.usdc,a,b,BASE.usdc];
  const venues=sameVenue?['uniswap-v3','uniswap-v3','uniswap-v3']:['uniswap-v3','aerodrome-classic','sushiswap-v3'];
  const values=[P,amountA,amountB,R];
  const pools=IDS.map((poolId,i)=>({poolId,venue:venues[i],token0:path[i],token1:path[i+1],
    block:clone(block),status:'registered_at_block'}));
  const candidate={
    source:'pinned_read_only_quotes',mode,chainId:8453,block:clone(block),
    principalUnits:P,returnedUnits:R,feeCeilUnits:FEE,gasReserveUnits:GAS,
    intermediateAssets:[a,b],poolIds:[...IDS],
    legs:IDS.map((poolId,i)=>({source:'pinned_read_only_quote',poolId,venue:venues[i],
      block:clone(block),tokenIn:path[i],tokenOut:path[i+1],amountInUnits:values[i],amountOutUnits:values[i+1]})),
    loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5',block:clone(block)},
    gasBasis:{kind:'explicit_reserve',amountUnits:GAS,block:clone(block)},
    loanAvailability:{status:'observed_available',provider:'Aave V3',asset:BASE.usdc,
      active:true,paused:false,flashLoanEnabled:true,block:clone(block),availableLiquidityUnits:'2000000000'}
  };
  if(mode==="live")candidate.observedHead=clone(block);
  return {candidate,options:{nowMs:NOW,verifiedPools:pools}};
}
function run(f){
  const output=classifyTriangleCandidate(f.candidate,f.options);
  assert.equal(output.executable,false);assert.doesNotThrow(()=>JSON.stringify(output));
  return output;
}
function returnAmount(f,value){f.candidate.returnedUnits=value;f.candidate.legs[2].amountOutUnits=value;}
function withheld(f,reason,gross=null){
  const output=run(f);assert.equal(output.status,'withheld');assert.equal(output.grossUsdcUnits,gross);
  assert.equal(output.estimatedNetUsdcUnits,null);assert.ok(output.reasonCodes.includes(reason),JSON.stringify(output));return output;
}

test('exact three-leg positive estimate from independently bound quote flow and observed lender, never executable',()=>{
  const f=fixture(),original=clone(f),out=run(f);
  assert.equal(out.status,'positive_estimate_only');
  assert.equal(out.grossUsdcUnits,'8000000');
  assert.equal(out.estimatedNetUsdcUnits,'6499999');
  assert.match(out.notice,/three-leg/);
  assert.match(out.notice,/not atomic simulation/);
  assert.deepEqual(f,original);
});

test('twelve ordered choices of two distinct allowed intermediates; mixed native units never converted',()=>{
  const assets=[BASE.weth,BASE.cbbtc,BASE.eurc,BASE.usdbc];
  for(const a of assets)for(const b of assets)if(a!==b){
    const f=fixture({a,b,amountA:'250000',amountB:'5000001'});
    assert.equal(run(f).status,'positive_estimate_only');
    // Upstream explicitly selected path is also represented by ordered legs.
    delete f.candidate.intermediateAssets;
    assert.equal(run(f).status,'positive_estimate_only');
  }
  const reversed=fixture();reversed.candidate.intermediateAssets.reverse();
  withheld(reversed,'invalid_triangle_intermediates');
});

test('must contain exactly three ordered legs and distinct allowed intermediates, not cycles or another principal',()=>{
  for(const f of [
    fixture({a:BASE.weth,b:BASE.weth}),fixture({a:BASE.usdc,b:BASE.cbbtc}),
    fixture({a:'0x'+'88'.repeat(20),b:BASE.weth}),fixture({a:BASE.weth,b:'0x'+'77'.repeat(20)})
  ])withheld(f,'invalid_triangle_intermediates');
  const badPath=fixture();badPath.candidate.legs[1].tokenIn=BASE.usdc;
  withheld(badPath,'invalid_leg_pair_or_amount_continuity');
  for(const [i,key,value] of [[0,'tokenIn',BASE.usdbc],[2,'tokenIn',BASE.weth],[2,'tokenOut',BASE.eurc]]){
    const f=fixture();f.candidate.legs[i][key]=value;withheld(f,'invalid_leg_pair_or_amount_continuity');
  }
  for(const len of [0,1,2,4]){
    const f=fixture();f.candidate.legs=len===4?[...f.candidate.legs,f.candidate.legs[0]]:f.candidate.legs.slice(0,len);
    withheld(f,'invalid_leg_evidence');
  }
});

test('pool addresses must be three distinct registered non-token, non-lender addresses, case-insensitive',()=>{
  const sameVenue=fixture({sameVenue:true});
  assert.equal(run(sameVenue).status,'positive_estimate_only');
  for(const i of [1,2]){
    const f=fixture();f.candidate.poolIds[i]=IDS[0].toUpperCase();
    withheld(f,'repeated_pool_in_triangle');
  }
  for(const bad of [BASE.usdc,BASE.weth,BASE.cbbtc,BASE.eurc,BASE.usdbc,BASE.aavePool,'0x'+'00'.repeat(20),'bad']){
    const f=fixture();f.candidate.poolIds[1]=bad;withheld(f,'invalid_pool_ids');
  }
  const duplicate=fixture();
  duplicate.options.verifiedPools.push({...duplicate.options.verifiedPools[0],poolId:IDS[0].toUpperCase()});
  withheld(duplicate,'invalid_verified_pool');
});

test('exact registered graph edge for every pool; another allowed edge is not the leg edge',()=>{
  const wrongEdge=fixture();
  wrongEdge.options.verifiedPools[0].token0=BASE.weth;wrongEdge.options.verifiedPools[0].token1=BASE.cbbtc;
  withheld(wrongEdge,'invalid_leg_identity_or_block');
  for(const patch of [
    {token0:BASE.usdbc},{token1:BASE.eurc},{token1:BASE.usdc},
    {poolId:'invalid'},{poolId:BASE.cbbtc},{status:'discovery_unavailable'},
    {venue:'<invalid>'},{venue:'u'.repeat(65)},{block:BAD_BLOCK},{chainId:1}
  ]){
    const f=fixture();Object.assign(f.options.verifiedPools[0],patch);
    withheld(f,'invalid_verified_pool');
  }
  const unknownPool=fixture();unknownPool.options.verifiedPools[1].poolId='0x'+'32'.repeat(20);
  withheld(unknownPool,'unverified_pool');
});

test('registry bounds enforce at most 57 and at most 19 per exact graph edge',()=>{
  const f=fixture();
  let n=0;
  for(let edge=0;edge<3;edge++)for(let i=0;i<18;i++){
    f.options.verifiedPools.push({...clone(f.options.verifiedPools[edge]),poolId:'0x'+(++n).toString(16).padStart(40,'0')});
  }
  assert.equal(f.options.verifiedPools.length,57);assert.equal(run(f).status,'positive_estimate_only');
  f.options.verifiedPools.push({...clone(f.options.verifiedPools[0]),poolId:'0x'+'12'.repeat(20)});
  withheld(f,'verified_pool_registry_required');
  // Keep global count far below 57 but exceed the limit on edge 0.
  const uneven=fixture();for(let i=1;i<=19;i++)uneven.options.verifiedPools.push({
    ...clone(uneven.options.verifiedPools[0]),poolId:'0x'+i.toString(16).padStart(40,'0')});
  assert.equal(uneven.options.verifiedPools.length,22);
  withheld(uneven,'verified_pool_edge_limit');
});

test('each leg has exact same-block pool identity and trusted venue, source and optional factory',()=>{
  for(let i=0;i<3;i++)for(const patch of [
    {source:'user_supplied'},{poolId:IDS[(i+1)%3]},{venue:'different-venue'},
    {block:BAD_BLOCK},{block:{...B,number:'77174808'}},
    {block:{...B,timestamp:'2026-12-30T09:59:59.000Z'}},{chainId:1},{status:'unavailable'}
  ]){
    const f=fixture();Object.assign(f.candidate.legs[i],patch);
    withheld(f,'invalid_leg_identity_or_block');
  }
  const factory=fixture();const addr='0x'+'88'.repeat(20);
  factory.options.verifiedPools[1].factory=addr;factory.candidate.legs[1].factory=addr.toUpperCase();
  assert.equal(run(factory).status,'positive_estimate_only');
  factory.candidate.legs[1].factory='0x'+'99'.repeat(20);
  withheld(factory,'invalid_leg_identity_or_block');
});

test('no timestamp may be omitted from three-leg pinned quote, registry, fee, gas, or reserve evidence',()=>{
  for(const location of ['leg','registry','fee','gas','reserve']){
    const f=fixture();
    const ref={leg:f.candidate.legs[2].block,registry:f.options.verifiedPools[0].block,
      fee:f.candidate.loanFeeReference.block,gas:f.candidate.gasBasis.block,reserve:f.candidate.loanAvailability.block}[location];
    delete ref.timestamp;
    const reason={leg:'invalid_leg_identity_or_block',registry:'invalid_verified_pool',
      fee:'loan_fee_evidence_invalid',gas:'gas_evidence_invalid',reserve:'loan_evidence_invalid'}[location];
    withheld(f,reason,['fee','gas','reserve'].includes(location)?'8000000':null);
  }
});
test('all leg amounts positive exact decimal integers and exact raw amount continuity in both intermediates',()=>{
  for(const bad of [-1,1n,'-1','+1','1.0','1e9',' 1','01','0x1','',null,undefined,'9'.repeat(79),(1n<<256n).toString(),'0']){
    const f=fixture();f.candidate.principalUnits=bad;withheld(f,'invalid_quote_amount');
    const g=fixture();returnAmount(g,bad);withheld(g,'invalid_quote_amount');
    for(const [i,key] of [[0,'amountOutUnits'],[1,'amountInUnits'],[1,'amountOutUnits'],[2,'amountInUnits']]){
      const h=fixture();h.candidate.legs[i][key]=bad;withheld(h,'invalid_leg_pair_or_amount_continuity');
    }
  }
  const tooLarge=fixture();tooLarge.candidate.principalUnits='100000000001';withheld(tooLarge,'invalid_quote_amount');
  for(const [i,k] of [[0,'amountInUnits'],[0,'amountOutUnits'],[1,'amountInUnits'],[1,'amountOutUnits'],[2,'amountInUnits'],[2,'amountOutUnits']]){
    const f=fixture();f.candidate.legs[i][k]='257';withheld(f,'invalid_leg_pair_or_amount_continuity');
  }
});

test('gross loss stays visible with unknown costs or lender, but disconnected quotes have no trusted gross',()=>{
  for(const returned of [P,'999000000']){
    const f=fixture();returnAmount(f,returned);f.candidate.feeCeilUnits=null;f.candidate.gasReserveUnits=null;
    f.candidate.loanAvailability={status:'unknown'};
    const out=run(f);assert.equal(out.status,'gross_nonpositive');assert.equal(out.estimatedNetUsdcUnits,null);
    assert.equal(out.grossUsdcUnits,(BigInt(returned)-BigInt(P)).toString());
    assert.ok(out.reasonCodes.includes('non_positive_before_costs'));
    f.candidate.legs[1].amountInUnits='1';withheld(f,'invalid_leg_pair_or_amount_continuity');
  }
});

test('after-cost zero and loss exact; gross-positive unknown costs do not become an estimated candidate',()=>{
  const zero=fixture();returnAmount(zero,'1001500002');
  assert.equal(run(zero).status,'non_positive_estimate');assert.equal(run(zero).estimatedNetUsdcUnits,'0');
  const loss=fixture();returnAmount(loss,'1001000000');
  assert.equal(run(loss).status,'non_positive_estimate');assert.equal(run(loss).estimatedNetUsdcUnits,'-500002');
  for(const field of ['feeCeilUnits','gasReserveUnits']){
    const f=fixture();f.candidate[field]=null;
    assert.equal(run(f).status,'gross_positive_costs_unknown');assert.equal(run(f).estimatedNetUsdcUnits,null);
  }
});

test('observed fee premium exact upward rounding and explicit same-block positive gas budget',()=>{
  for(const patch of [
    {feeCeilUnits:'500000'},{feeCeilUnits:'-1'},{feeCeilUnits:500001},{feeCeilUnits:'1e3'},
    {loanFeeReference:{status:'observed',provider:'other',basisPoints:'5',block:B}},
    {loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5',block:BAD_BLOCK}},
    {loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'1001',block:B}},
    {loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5.0',block:B}}
  ]){
    const f=fixture();Object.assign(f.candidate,patch);withheld(f,'loan_fee_evidence_invalid','8000000');
  }
  for(const patch of [
    {gasReserveUnits:'0'},{gasReserveUnits:'-1'},{gasReserveUnits:1000000},{gasReserveUnits:'01'},
    {gasBasis:{kind:'explicit_reserve',amountUnits:GAS,block:BAD_BLOCK}},
    {gasBasis:{kind:'other_transaction_receipt',amountUnits:GAS,block:B}},
    {gasBasis:{kind:'explicit_reserve',amountUnits:'1000001',block:B}},{gasBasis:null}
  ]){
    const f=fixture();Object.assign(f.candidate,patch);withheld(f,'gas_evidence_invalid','8000000');
  }
  // A genuinely assessed zero premium is allowed, but never as an assumed zero
  // or substitute for the required explicit positive gas budget.
  const free=fixture();free.candidate.loanFeeReference.basisPoints='0';free.candidate.feeCeilUnits='0';
  assert.equal(run(free).estimatedNetUsdcUnits,'7000000');
});

test('positive triangle withheld unless Aave USDC same-block reserve is active, enabled, unpaused and sufficient',()=>{
  const unavailable=fixture();unavailable.candidate.loanAvailability={status:'unknown'};
  withheld(unavailable,'loan_availability_unknown','8000000');
  const exact=fixture();exact.candidate.loanAvailability.availableLiquidityUnits=P;
  assert.equal(run(exact).status,'positive_estimate_only');
  for(const [patch,reason] of [
    [{availableLiquidityUnits:'1000000000'},'insufficient_loan_liquidity'],
    [{availableLiquidityUnits:'0'},'insufficient_loan_liquidity'],
    [{availableLiquidityUnits:'-1'},'loan_evidence_invalid'],
    [{availableLiquidityUnits:2000000000},'loan_evidence_invalid'],
    [{status:'observed_supported'},'loan_evidence_invalid'],
    [{flashLoanEnabled:false},'loan_unavailable'],
    [{active:false},'loan_unavailable'],[{paused:true},'loan_unavailable'],
    [{active:undefined},'loan_evidence_invalid'],
    [{asset:BASE.usdbc},'loan_evidence_invalid'],
    [{provider:'other'},'loan_evidence_invalid'],
    [{poolAddress:IDS[0]},'loan_evidence_invalid'],
    [{block:BAD_BLOCK},'loan_evidence_invalid'],
    [{chainId:1},'loan_evidence_invalid']
  ]){
    const f=fixture();Object.assign(f.candidate.loanAvailability,patch);withheld(f,reason,'8000000');
  }
});

test('live freshness, actual observation clock, source and mode fail closed',()=>{
  for(const [candidatePatch,optionsPatch,reason] of [
    [{chainId:'8453'},{},'invalid_quote_source_or_chain'],
    [{source:'untrusted'},{},'invalid_quote_source_or_chain'],
    [{status:'unavailable'},{},'invalid_quote_source_or_chain'],
    [{mode:undefined},{},'invalid_mode_or_input'],
    [{},{nowMs:NOW+121000},'stale_or_future_live_block'],
    [{},{nowMs:NOW-20000},'stale_or_future_live_block'],
    [{},{freshnessMs:121000},'invalid_observation_clock'],
    [{},{nowMs:NaN},'invalid_observation_clock'],
    [{block:{...B,timestamp:'2026-02-30T10:00:00.000Z'}},{},'invalid_block'],
    [{block:{...B,hash:'0x'+'00'.repeat(32)}},{},'invalid_block']
  ]){
    const f=fixture();Object.assign(f.candidate,candidatePatch);Object.assign(f.options,optionsPatch);withheld(f,reason);
  }
});
test('explicit historical mode needs fresh observed head after target; positive historical label never executable',()=>{
  const old={number:'70000000',hash:'0x'+'ab'.repeat(32),timestamp:'2025-12-01T00:00:00.000Z'};
  const f=fixture({mode:'historical',block:old});
  withheld(f,'invalid_historical_head_or_block');
  f.candidate.observedHead={...B,hash:'0x'+'ef'.repeat(32)};
  assert.equal(run(f).status,'historical_positive_estimate_only');
  assert.equal(run(f).estimatedNetUsdcUnits,'6499999');
  const stale=clone(f);stale.options.nowMs+=121000;withheld(stale,'invalid_historical_head_or_block');
  const equal=clone(f);equal.candidate.observedHead.number=old.number;withheld(equal,'invalid_historical_head_or_block');
  const future=clone(f);future.candidate.observedHead.timestamp='2026-12-30T10:05:00.000Z';withheld(future,'invalid_historical_head_or_block');
  f.candidate.mode='live';withheld(f,'stale_or_future_live_block');
});
test('malformed object does not throw or surface caller-provided error text',()=>{
  const out=classifyTriangleCandidate({get mode(){throw Error('must not propagate');}});
  assert.equal(out.status,'withheld');assert.equal(out.executable,false);
  assert.deepEqual(out.reasonCodes,['malformed_evidence']);
});

test('expanded fixed research assets classify without loosening legacy two-leg registry',async()=>{
 const {TRIANGLE_INTERMEDIATES}=await import('../triangle-assets.mjs');
 for(const symbol of ['cbETH','wstETH','rETH','bridgedDAI','bridgedUSDT']){
  const a=TRIANGLE_INTERMEDIATES[symbol].address;
  const old={number:'70000000',hash:B.hash,timestamp:'2025-12-01T00:00:00.000Z'};
  const f=fixture({a,b:BASE.weth,mode:'historical',block:old});
  f.candidate.observedHead={...B,hash:'0x'+'ef'.repeat(32)};
  assert.equal(run(f).status,'historical_positive_estimate_only',symbol);
  assert.equal(run(f).grossUsdcUnits,'8000000',symbol);
 }
});
test('live triangle quotes require the final observed head and withhold advanced head even at same second',()=>{
 const f=fixture();
 delete f.candidate.observedHead;
 withheld(f,'invalid_live_observed_head');
 f.candidate.observedHead=clone(B);assert.equal(run(f).status,'positive_estimate_only');
 f.candidate.observedHead={...B,number:(BigInt(B.number)+1n).toString(),hash:'0x'+'ef'.repeat(32)};
 withheld(f,'live_head_advanced');
 f.candidate.observedHead={...B,hash:'0x'+'ef'.repeat(32)};
 withheld(f,'invalid_live_observed_head');
});
