import test from 'node:test';import assert from 'node:assert/strict';import {conditionalV4PublishedCycle} from '../v4-published-cycle-marginal.mjs';
const ids=['0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0','0xd3020570106c58635ff7f549659c4c310409c9a5d698cb826842bc8a39e3ce81','0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a'];
const fixture=()=>ids.map((poolId,i)=>({poolId,status:'nonzero_state_positive_active_liquidity',sqrtPriceX96:String(1n<<96n),liquidity:'100000',storageViewParity:true,mathematicalConsistency:true,lpFeePips:[200,20,500][i],feeZeroForOnePips:10,feeOneForZeroPips:30}));
test('equal spot ratios are negative after directional fees in both cycles',()=>{
 const r=conditionalV4PublishedCycle(fixture());assert.equal(r.forward.positiveBeforeOtherCosts,false);assert.equal(r.reverse.positiveBeforeOtherCosts,false);assert.deepEqual(r.forward.directionalCombinedFeePips,[210,50,530]);assert.deepEqual(r.reverse.directionalCombinedFeePips,[510,30,230]);assert.equal(r.executable,false);
});
test('unknown or original hooked key and zero active liquidity never pass',()=>{
 const a=fixture();a[2].poolId='0xd840e12d89a5303b554a76c5915b86cf3d504b41bccd0b8c49190c942ea90a16';assert.equal(conditionalV4PublishedCycle(a).status,'scope_unavailable');
 const b=fixture();b[1].liquidity='0';assert.equal(conditionalV4PublishedCycle(b).status,'state_unavailable_or_no_active_liquidity');
 const c=fixture();c[1].lpFeePips=21;assert.equal(conditionalV4PublishedCycle(c).status,'fee_mismatch');
});
test('conditional positive marginal ratio has no candidate or quote claim',()=>{
 const a=fixture();a[0].sqrtPriceX96=String(2n<<96n);const r=conditionalV4PublishedCycle(a);assert.equal(r.forward.positiveBeforeOtherCosts,true);assert.equal(r.reverse.positiveBeforeOtherCosts,false);assert.equal(r.candidateEligible,false);assert.equal(r.finiteQuote,false);
});
