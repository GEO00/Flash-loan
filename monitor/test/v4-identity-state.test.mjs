import test from 'node:test';
import assert from 'node:assert/strict';
import {AbiCoder,keccak256,toBeHex} from 'ethers';
import {V4_KEYS,V4_MANAGER,V4_STATE_VIEW,V4_STATE_ABI,v4StateCalls,decodeV4ManagerBinding,decodeV4IdentityState} from '../v4-identity-state.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';

const encode=(f,values)=>V4_STATE_ABI.encodeFunctionResult(f,values);
const word=x=>toBeHex(x,32);
function fixture(k,{sqrt=sqrtPriceAtTick(-10),tick=-10,protocol=0,lp=k.fee,liq=123456789n,slotExtra=0n,liqExtra=0n}={}){
  // Independently construct storage words using shifts and signed-bit masking.
  const packed=BigInt(sqrt)+(BigInt.asUintN(24,BigInt(tick))<<160n)+(BigInt(protocol)<<184n)+(BigInt(lp)<<208n)+slotExtra;
  return {slot0:encode('getSlot0',[sqrt,tick,protocol,lp]),liquidity:encode('getLiquidity',[liq]),rawSlot0:word(packed),rawLiquidity:word(liq+liqExtra)};
}
test('four fixed IDs independently reconstruct from five words, no packed encoding',()=>{
  assert.equal(V4_KEYS.length,4);
  assert.equal(new Set(V4_KEYS.map(k=>k.poolId)).size,4);
  for(const k of V4_KEYS){
    const manual='0x'+k.currency0.slice(2).padStart(64,'0')+k.currency1.slice(2).padStart(64,'0')+word(k.fee).slice(2)+word(k.tickSpacing).slice(2)+k.hooks.slice(2).padStart(64,'0');
    assert.equal(keccak256(manual),k.poolId);
    assert.ok(k.currency0<k.currency1);
    assert.equal(k.hooks,'0x'+'0'.repeat(40));
  }
});
test('only known targets/selectors and mapping slot 6 plus three are admitted',()=>{
  const c=AbiCoder.defaultAbiCoder();
  for(const k of V4_KEYS){
    const calls=v4StateCalls(k),s=keccak256(c.encode(['bytes32','bytes32'],[k.poolId,word(6)]));
    assert.deepEqual(calls,[
      {label:'slot0',to:V4_STATE_VIEW,data:'0xc815641c'+k.poolId.slice(2)},
      {label:'liquidity',to:V4_STATE_VIEW,data:'0xfa6793d5'+k.poolId.slice(2)},
      {label:'rawSlot0',to:V4_MANAGER,data:'0x1e2eaeaf'+s.slice(2)},
      {label:'rawLiquidity',to:V4_MANAGER,data:'0x1e2eaeaf'+word(BigInt(s)+3n).slice(2)}]);
  }
  for(const k of [{...V4_KEYS[0],fee:51},{...V4_KEYS[0],hooks:V4_MANAGER},{...V4_KEYS[0],poolId:V4_KEYS[1].poolId},{...V4_KEYS[0],arbitraryTarget:V4_MANAGER},null]){
    assert.throws(()=>v4StateCalls(k),/v4_key_out_of_scope/);
  }
});
test('manager binding strict canonical address and exact known destination',()=>{
  assert.equal(decodeV4ManagerBinding(encode('poolManager',[V4_MANAGER])),V4_MANAGER);
  assert.throws(()=>decodeV4ManagerBinding(encode('poolManager',[V4_STATE_VIEW])));
  const raw=encode('poolManager',[V4_MANAGER]);
  assert.throws(()=>decodeV4ManagerBinding('0x01'+raw.slice(4)));
  assert.throws(()=>decodeV4ManagerBinding(raw+'00'));
});
test('negative tick, directional protocol fees, fixed LP fee and liquidity parity',()=>{
  for(const k of V4_KEYS){
    const r=decodeV4IdentityState(k,fixture(k,{protocol:25+(1000<<12)}));
    assert.equal(r.status,'initialized-state-observation');
    assert.equal(r.poolId,k.poolId);
    assert.equal(r.tick,-10);
    assert.equal(r.protocolFeeZeroForOnePips,25);
    assert.equal(r.protocolFeeOneForZeroPips,1000);
    assert.equal(r.lpFeePips,k.fee);
    assert.equal(r.liquidity,'123456789');
    assert.equal(r.storageViewParity,true);
    for(const name of ['independentlyVerifiedInitialized','sourceBytecodeEquivalence','quoteAttempted','currentVerified','candidateEligible','executable'])assert.equal(r[name],false);
    assert.doesNotThrow(()=>JSON.stringify(r));
  }
});
test('literal zero is not proof of unregistered pool, zero active liquidity not usable depth',()=>{
  const k=V4_KEYS[0];
  const r=decodeV4IdentityState(k,fixture(k,{sqrt:0n,tick:0,protocol:0,lp:0,liq:0n}));
  assert.equal(r.status,'zero-state-observation');
  assert.equal(r.independentlyVerifiedInitialized,false);
  assert.equal(r.candidateEligible,false);
  assert.equal(decodeV4IdentityState(k,fixture(k,{liq:0n})).candidateEligible,false);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{sqrt:0n,tick:0,lp:0})),/v4_inconsistent_zero_state/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{sqrt:0n,tick:1,lp:0,liq:0n})),/v4_inconsistent_zero_state/);
});
test('reject view/storage disagreement, extra response fields and unused bits',()=>{
  const k=V4_KEYS[0],x=fixture(k);
  assert.throws(()=>decodeV4IdentityState(k,{...x,rawSlot0:word(0n)}),/v4_storage_view_mismatch/);
  assert.throws(()=>decodeV4IdentityState(k,{...x,rawLiquidity:word(1n)}),/v4_storage_view_mismatch/);
  assert.throws(()=>decodeV4IdentityState(k,{...x,extra:'0x'}),/v4_response_scope/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{slotExtra:1n<<232n})),/v4_nonzero_reserved_storage/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{liqExtra:1n<<128n})),/v4_nonzero_reserved_storage/);
});
test('reject wrong width, noncanonical sign extension, overflow, malformed calldata result',()=>{
  const k=V4_KEYS[0],x=fixture(k);
  const mutateWord=(raw,n,replacement)=>raw.slice(0,2+64*n)+replacement+raw.slice(2+64*(n+1));
  for(const slot0 of [
      x.slot0+'00',
      x.slot0.slice(0,-2),
      mutateWord(x.slot0,1,word(BigInt.asUintN(24,-10n)).slice(2)),
      mutateWord(x.slot0,0,word((1n<<160n)+sqrtPriceAtTick(-10)).slice(2)),
      mutateWord(x.slot0,2,word(1n<<24n).slice(2)),
      '0xzz'
  ])assert.throws(()=>decodeV4IdentityState(k,{...x,slot0}));
  assert.throws(()=>decodeV4IdentityState(k,{...x,liquidity:word(1n<<128n)}));
  assert.throws(()=>decodeV4IdentityState(k,{...x,rawLiquidity:x.rawLiquidity+'00'}));
});
test('enforce exact static LP fee and both directional protocol fee bounds',()=>{
  const k=V4_KEYS[1];
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{lp:100})),/v4_static_lp_fee_mismatch/);
  for(const protocol of [1001,1001<<12])assert.throws(()=>decodeV4IdentityState(k,fixture(k,{protocol})),/v4_protocol_fee_out_of_range/);
});
test('price/tick consistency allows a one-tick discrepancy only at exact aligned boundary',()=>{
  const k=V4_KEYS[1];
  assert.equal(decodeV4IdentityState(k,fixture(k,{tick:-11})).tick,-11);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{tick:-12})),/v4_tick_price_mismatch/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{sqrt:sqrtPriceAtTick(-9),tick:-10})),/v4_tick_price_mismatch/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{sqrt:sqrtPriceAtTick(-10)+1n,tick:-11})),/v4_tick_price_mismatch/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{sqrt:1n})),/sqrt_price_out_of_range/);
  assert.throws(()=>decodeV4IdentityState(k,fixture(k,{sqrt:sqrtPriceAtTick(887272),tick:887271})),/sqrt_price_out_of_range/);
  assert.equal(decodeV4IdentityState(k,fixture(k,{sqrt:sqrtPriceAtTick(-887272),tick:-887272})).tick,-887272);
});
