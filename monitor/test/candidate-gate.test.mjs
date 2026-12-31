import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyCandidate, CANDIDATE_GATE_CONSTANTS as BASE } from '../candidate-gate.mjs';

const NOW=Date.parse('2026-12-30T10:00:03.000Z');
const B={number:'77174809',hash:'0x'+'ab'.repeat(32),timestamp:'2026-12-30T10:00:00.000Z'};
const BAD_BLOCK={...B,hash:'0x'+'cc'.repeat(32)};
const A='0x'+'ab'.repeat(20), D='0x'+'de'.repeat(20);
const P='1000000001', R='1008000001', MID='250000000000000000';
const FEE='500001', GAS='1000000';
const clone=x=>structuredClone(x);

function fixture({block=B,mode='live',sameVenue=false,intermediate=BASE.weth,mid=MID}={}) {
  const venues=['uniswap-v3-500',sameVenue?'uniswap-v3-500':'sushiswap-v3-100'];
  const pools=[A,D].map((poolId,i)=>({poolId,venue:venues[i],token0:BASE.usdc,token1:intermediate,
    block:clone(block),status:'registered_at_block'}));
  const leg=(i,tokenIn,tokenOut,amountInUnits,amountOutUnits)=>({
    source:'pinned_read_only_quote',poolId:[A,D][i],venue:venues[i],block:clone(block),
    tokenIn,tokenOut,amountInUnits,amountOutUnits
  });
  const candidate={
    source:'pinned_read_only_quotes',mode,chainId:8453,block:clone(block),...(mode==='live'?{observedHead:clone(block)}:{}),
    principalUnits:P,returnedUnits:R,feeCeilUnits:FEE,gasReserveUnits:GAS,
    intermediateAsset:intermediate,poolIds:[A,D],legs:[leg(0,BASE.usdc,intermediate,P,mid),leg(1,intermediate,BASE.usdc,mid,R)],
    loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5',block:clone(block)},
    gasBasis:{kind:'explicit_reserve',amountUnits:GAS,block:clone(block)},
    loanAvailability:{status:'observed_available',provider:'Aave V3',asset:BASE.usdc,
      active:true,paused:false,flashLoanEnabled:true,block:clone(block),availableLiquidityUnits:'2000000000'}
  };
  return {candidate,options:{nowMs:NOW,verifiedPools:pools}};
}
function run(f){const output=classifyCandidate(f.candidate,f.options);assert.equal(output.executable,false);assert.doesNotThrow(()=>JSON.stringify(output));return output;}
function returnAmount(f,value){f.candidate.returnedUnits=value;f.candidate.legs[1].amountOutUnits=value;}
function withheld(f,reason,gross=null){
  const output=run(f);assert.equal(output.status,'withheld');assert.equal(output.grossUsdcUnits,gross);
  assert.equal(output.estimatedNetUsdcUnits,null);assert.ok(output.reasonCodes.includes(reason),JSON.stringify(output));return output;
}

test('exact positive estimate requires same-block quote flow, fee ceiling, positive gas reserve and sufficient active liquidity',()=>{
  const f=fixture(), original=clone(f), output=run(f);
  assert.equal(output.status,'positive_estimate_only');
  assert.equal(output.grossUsdcUnits,'8000000');
  assert.equal(output.estimatedNetUsdcUnits,'6499999');
  assert.deepEqual(f,original);
  assert.match(output.notice,/not atomic simulation/);
});
test('same venue with distinct separately registered addresses is not the same-pool round trip',()=>{
  const distinct=fixture({sameVenue:true});assert.equal(run(distinct).status,'positive_estimate_only');
  const same=fixture();same.candidate.poolIds[1]=A.toUpperCase();
  withheld(same,'same_pool_round_trip');
  const duplicateRegistry=fixture();duplicateRegistry.options.verifiedPools.push({...duplicateRegistry.options.verifiedPools[0],poolId:A.toUpperCase()});
  withheld(duplicateRegistry,'invalid_verified_pool');
});
test('strict integer domain rejects malformed, unsafe, signed and coerced quote amounts',()=>{
  for(const invalid of [-1,1n,'-1','+1','1.0','1e9',' 1','01','0x1','',null,undefined,'9'.repeat(79),(1n<<256n).toString()]){
    const f=fixture();f.candidate.principalUnits=invalid;withheld(f,'invalid_quote_amount');
    const g=fixture();returnAmount(g,invalid);withheld(g,'invalid_quote_amount');
  }
  for(const invalid of ['0','100000000001']){
    const f=fixture();f.candidate.principalUnits=invalid;withheld(f,'invalid_quote_amount');
  }
  const g=fixture();returnAmount(g,'0');withheld(g,'invalid_quote_amount');
});
test('pool registry must contain the exact two registered addresses and correct pair, with bounded valid IDs',()=>{
  const unregistered=fixture();unregistered.options.verifiedPools[1].poolId='0x'+'ff'.repeat(20);
  withheld(unregistered,'unverified_pool');
  const noRegistry=fixture();delete noRegistry.options.verifiedPools;withheld(noRegistry,'verified_pool_registry_required');
  for(const change of [
    {poolId:'not-an-address'},{poolId:BASE.usdc},{poolId:'0x'+'00'.repeat(20)},
    {status:'discovery_unavailable'},{token0:BASE.weth},{venue:'<invalid>'},{venue:'a'.repeat(65)},
    {block:BAD_BLOCK},{chainId:1}
  ]){
    const f=fixture();Object.assign(f.options.verifiedPools[0],change);withheld(f,'invalid_verified_pool');
  }
});
test('route metadata binds each leg to exactly its registered address and venue (and optional factory)',()=>{
  for(const change of [
    {poolId:D},{venue:'different-venue'},{source:'user_supplied'},{block:BAD_BLOCK},
    {chainId:1},{status:'unavailable'}
  ]){
    const f=fixture();Object.assign(f.candidate.legs[0],change);withheld(f,'invalid_leg_identity_or_block');
  }
  const withFactory=fixture(), factory='0x'+'88'.repeat(20);
  withFactory.options.verifiedPools[0].factory=factory;withFactory.candidate.legs[0].factory=factory.toUpperCase();
  assert.equal(run(withFactory).status,'positive_estimate_only');
  withFactory.candidate.legs[0].factory='0x'+'99'.repeat(20);
  withheld(withFactory,'invalid_leg_identity_or_block');
});
test('independent quote legs must be same block, same ordered assets and exact chained amounts',()=>{
  for(const [i,change] of [
    [0,{tokenIn:BASE.weth}],[0,{tokenOut:BASE.usdc}],
    [1,{tokenIn:BASE.usdc}],[1,{tokenOut:BASE.weth}],
    [0,{amountInUnits:'1000000000'}],[0,{amountOutUnits:'1'}],
    [1,{amountInUnits:'0'}],[1,{amountInUnits:MID+'0'}],[1,{amountOutUnits:'1000'}]
  ]){
    const f=fixture();Object.assign(f.candidate.legs[i],change);withheld(f,'invalid_leg_pair_or_amount_continuity');
  }
  for(const block of [{...B,number:'77174808'},{...B,timestamp:'2026-12-30T09:59:59.000Z'},BAD_BLOCK]){
    const f=fixture();f.candidate.legs[1].block=block;withheld(f,'invalid_leg_identity_or_block');
  }
});
test('fixed alternate intermediates preserve native-USDC principal and raw chained integer units',()=>{
  // cbBTC uses 8 decimals; the gate never multiplies an intermediate amount
  // by a presumed WETH scale. 250000 raw units are compared without conversion.
  const cb=fixture({intermediate:BASE.cbbtc,mid:'250000'});
  assert.equal(run(cb).status,'positive_estimate_only');assert.equal(run(cb).estimatedNetUsdcUnits,'6499999');
  const exact=clone(cb);exact.candidate.intermediateAsset=BASE.cbbtc.toUpperCase();
  assert.equal(run(exact).status,'positive_estimate_only');
  const badAmount=clone(cb);badAmount.candidate.legs[1].amountInUnits='2500000000000000';
  withheld(badAmount,'invalid_leg_pair_or_amount_continuity');
  for(const token of [BASE.eurc,BASE.usdbc]){
    const f=fixture({intermediate:token,mid:'2000000'});
    assert.equal(run(f).status,'positive_estimate_only');
  }
  const unknown=fixture({intermediate:'0x'+'ee'.repeat(20),mid:'100'});
  withheld(unknown,'invalid_leg_pair_or_amount_continuity');
  const mixedLeg=clone(cb);mixedLeg.candidate.legs[1].tokenIn=BASE.weth;
  withheld(mixedLeg,'invalid_leg_pair_or_amount_continuity');
  const mixedRegistry=clone(cb);mixedRegistry.options.verifiedPools[1].token1=BASE.usdbc;
  withheld(mixedRegistry,'invalid_verified_pool');
  const wrongPrincipal=clone(cb);wrongPrincipal.candidate.legs[0].tokenIn=BASE.usdbc;
  withheld(wrongPrincipal,'invalid_leg_pair_or_amount_continuity');
  const wrongSelected=clone(cb);wrongSelected.candidate.intermediateAsset=BASE.weth;
  withheld(wrongSelected,'invalid_leg_pair_or_amount_continuity');
  for(const excluded of [BASE.usdc,BASE.weth,BASE.cbbtc,BASE.eurc,BASE.usdbc,BASE.aavePool]){
    const f=clone(cb);f.candidate.poolIds[0]=excluded;withheld(f,'invalid_pool_ids');
  }
});
test('registry accepts at most nineteen strictly verified pool records for the selected pair',()=>{
  const f=fixture();
  for(let i=1;i<=17;i++)f.options.verifiedPools.push({...f.options.verifiedPools[0],poolId:'0x'+i.toString(16).padStart(40,'0')});
  assert.equal(f.options.verifiedPools.length,19);assert.equal(run(f).status,'positive_estimate_only');
  f.options.verifiedPools.push({...f.options.verifiedPools[0],poolId:'0x'+'12'.repeat(20)});
  withheld(f,'verified_pool_registry_required');
});
test('gross loss is visible despite explicit unknown costs and unavailable lender',()=>{
  for(const returned of [P,'999000000']){
    const f=fixture();returnAmount(f,returned);f.candidate.feeCeilUnits=null;f.candidate.gasReserveUnits=null;
    f.candidate.loanAvailability={status:'unknown'};
    const output=run(f);assert.equal(output.status,'gross_nonpositive');assert.equal(output.estimatedNetUsdcUnits,null);
    assert.ok(output.reasonCodes.includes('non_positive_before_costs'));assert.ok(output.reasonCodes.includes('loan_availability_unknown'));
  }
});
test('known after-cost zero/loss stays nonpositive and exact; gross-positive incomplete cost evidence withholds net',()=>{
  const zero=fixture();returnAmount(zero,'1001500002');
  assert.equal(run(zero).status,'non_positive_estimate');assert.equal(run(zero).estimatedNetUsdcUnits,'0');
  const loss=fixture();returnAmount(loss,'1001000000');
  assert.equal(run(loss).status,'non_positive_estimate');assert.equal(run(loss).estimatedNetUsdcUnits,'-500002');
  for(const field of ['gasReserveUnits','feeCeilUnits']){
    const f=fixture();f.candidate[field]=null;const output=run(f);
    assert.equal(output.status,'gross_positive_costs_unknown');assert.equal(output.estimatedNetUsdcUnits,null);
  }
});
test('fee must bind observed Aave same-block bps and exact upward rounding, not supplied smaller value',()=>{
  for(const change of [
    {feeCeilUnits:'500000'},{feeCeilUnits:'-1'},{feeCeilUnits:500001},{feeCeilUnits:'1e3'},
    {loanFeeReference:{status:'observed',provider:'other',basisPoints:'5',block:B}},
    {loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5',block:BAD_BLOCK}},
    {loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'1001',block:B}},
    {loanFeeReference:{status:'observed',provider:'Aave V3',basisPoints:'5.0',block:B}},
    {loanFeeReference:{status:'unknown'}}
  ]){
    const f=fixture();Object.assign(f.candidate,change);withheld(f,'loan_fee_evidence_invalid','8000000');
  }
});
test('explicit gas must be positive, exact, same-block, and not a receipt from a different transaction',()=>{
  for(const change of [
    {gasReserveUnits:'0'},{gasReserveUnits:'-1'},{gasReserveUnits:1000000},{gasReserveUnits:'01'},
    {gasBasis:{kind:'explicit_reserve',amountUnits:GAS,block:BAD_BLOCK}},
    {gasBasis:{kind:'other_transaction_receipt',amountUnits:GAS,block:B}},
    {gasBasis:{kind:'explicit_reserve',amountUnits:'1000001',block:B}},
    {gasBasis:null}
  ]){
    const f=fixture();Object.assign(f.candidate,change);withheld(f,'gas_evidence_invalid','8000000');
  }
  const budget=fixture();budget.candidate.gasBasis.kind='block_fee_budget';
  assert.equal(run(budget).status,'positive_estimate_only');
});
test('positive arithmetic cannot escape lender status, asset binding, enabled/active/unpaused flags and exact block liquidity cap',()=>{
  const absent=fixture();absent.candidate.loanAvailability={status:'unknown'};
  withheld(absent,'loan_availability_unknown','8000000');
  const exact=fixture();exact.candidate.loanAvailability.availableLiquidityUnits=P;
  assert.equal(run(exact).status,'positive_estimate_only');
  for(const [patch,reason] of [
    [{availableLiquidityUnits:'1000000000'},'insufficient_loan_liquidity'],
    [{availableLiquidityUnits:'0'},'insufficient_loan_liquidity'],
    [{availableLiquidityUnits:'-1'},'loan_evidence_invalid'],
    [{availableLiquidityUnits:2000000000},'loan_evidence_invalid'],
    [{status:'observed_supported'},'loan_evidence_invalid'],
    [{flashLoanEnabled:false},'loan_unavailable'],
    [{active:false},'loan_unavailable'],
    [{paused:true},'loan_unavailable'],
    [{active:undefined},'loan_evidence_invalid'],
    [{asset:BASE.weth},'loan_evidence_invalid'],
    [{provider:'other'},'loan_evidence_invalid'],
    [{poolAddress:A},'loan_evidence_invalid'],
    [{block:BAD_BLOCK},'loan_evidence_invalid'],
    [{chainId:1},'loan_evidence_invalid']
  ]){
    const f=fixture();Object.assign(f.candidate.loanAvailability,patch);withheld(f,reason,'8000000');
  }
});
test('live freshness bound, explicit mode, canonical times and real clock prevent historical laundering',()=>{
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
test('historical positive is separately labeled and needs an actual fresh observed head after the target block',()=>{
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
test('malformed object does not throw or make caller-provided error text surface as evidence',()=>{
  const output=classifyCandidate({get mode(){throw Error('should not propagate');}});
  assert.equal(output.status,'withheld');assert.equal(output.executable,false);
  assert.deepEqual(output.reasonCodes,['malformed_evidence']);
});

test('two-leg live gate requires final observed canonical head, not a timestamp-only fresh quote',()=>{
 const f=fixture();
 delete f.candidate.observedHead;withheld(f,'invalid_live_observed_head');
 f.candidate.observedHead=clone(B);assert.equal(run(f).status,'positive_estimate_only');
 f.candidate.observedHead={...B,number:(BigInt(B.number)+1n).toString(),hash:'0x'+'ef'.repeat(32)};
 withheld(f,'live_head_advanced');
 f.candidate.observedHead={...B,hash:'0x'+'ef'.repeat(32)};withheld(f,'invalid_live_observed_head');
 f.candidate.observedHead={...B,number:(BigInt(B.number)-1n).toString()};withheld(f,'invalid_live_observed_head');
});
