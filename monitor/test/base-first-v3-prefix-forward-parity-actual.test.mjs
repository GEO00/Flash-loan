import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFirstV3PrefixForwardParity,readPinnedForwardParityProjection,projectForwardParityFixture} from '../base-first-v3-prefix-forward-parity.mjs';
const a=buildFirstV3PrefixForwardParity(),p=readPinnedForwardParityProjection();
test('actual pinned V3 block-end observations reproduce both forward modes and modeled fee split without admission',()=>{
 assert.equal(a.actualArchiveVerified,true);assert.equal(a.fixture,false);assert.equal(a.newRpcRequests,0);
 assert.equal(a.transactionHash,'0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891');
 assert.equal(a.observedParent.price,'21826880832565971565395');
 assert.deepEqual(a.observedParent.bitmap,{'-119':'11417981541647679048466287755595961091095527424','-118':'52656145834278593348959013841835216159447547700274555627155554304'});
 assert.equal(a.bothModesCompatible,true);assert.equal(a.exactHistoricalModeIdentified,false);assert.equal(a.modeledFeeSplitOnly,true);
 assert.deepEqual(a.modes.map(m=>m.mode),['conditional_exact_input','conditional_exact_output']);
 for(const m of a.modes){
  assert.equal(m.netInput,'1498367');assert.equal(m.totalFee,'750');assert.equal(m.modeledProtocolFee,'187');assert.equal(m.modeledLPFee,'563');
  assert.equal(m.grossInput,'1499117');assert.equal(m.output,'19709117344370735360');assert.equal(m.finalSqrtPriceX96,'21863430750007020914836');assert.equal(m.finalTick,-302076);assert.equal(m.finalLiquidity,'3247963796927878');
  assert.deepEqual(m.difference,{grossInput:'0',output:'0',sqrtPriceX96:'0',tick:0,liquidity:'0'});
  assert.equal(m.remainingSpecifiedRaw,'0');assert.equal(m.initializedTicksCrossed,0);
  assert.deepEqual(m.steps.map(s=>[s.nextBoundary,s.reached,s.netInput,s.totalFee,s.protocolFee,s.lpFee,s.grossInput,s.output,s.endingPrice]),[
   [{tick:-302090,initialized:false,word:-119,bit:255},true,'855188','428','107','321','855616','11256987458951129281','21847741569485378063081'],
   [{tick:-301920,initialized:true,word:-118,bit:16},false,'643179','322','80','242','643501','8452129885419606079','21863430750007020914836']
  ]);
 }
 for(const k of ['transactionPrestateVerified','actualHistoricalCallModeVerified','fullStateVerified','completeBitmapObserved','observedProtocolFeeTransferVerified','actualFeeSplitVerified','permissionlessSettlementVerified','allInProfitVerified','candidateEligible','currentVerified','executionAdmitted','executable'])assert.equal(a[k],false,k);
});
test('mutation seam never promotes actual evidence; wrong terminal and amount fail closed',()=>{
 const fixture=projectForwardParityFixture(p);assert.equal(fixture.fixture,true);assert.equal(fixture.actualArchiveVerified,false);assert.equal(fixture.archivePins,null);assert.equal(fixture.executable,false);
 const x=structuredClone(p);x.target.sqrtPriceX96=String(BigInt(x.target.sqrtPriceX96)+1n);
 assert.throws(()=>projectForwardParityFixture(x),/emitted_endpoint_mismatch/);
 x.anchors.event.slot0.sqrtPriceX96=x.target.sqrtPriceX96;
 assert.throws(()=>projectForwardParityFixture(x),/terminal_parity_mismatch/);
 const wrong=structuredClone(p);wrong.target.amount0=String(BigInt(wrong.target.amount0)-1n);
 assert.throws(()=>projectForwardParityFixture(wrong),/terminal_parity_mismatch/);
});
test('changed initialized boundary, missing word and contradictory bitmap cannot infer liquidity',()=>{
 const x=structuredClone(p);
 for(const e of Object.values(x.anchors)){
  e.bitmap['-119']=String(BigInt(e.bitmap['-119'])|(1n<<255n));
  const t=e.ticks.find(t=>t.tick===-302090);t.initialized=true;t.bitSet=true;t.liquidityGross='1';t.liquidityNet='1';
 }
 assert.throws(()=>projectForwardParityFixture(x),/initialized_or_nonzero_tick/);
 const y=structuredClone(p);delete y.anchors.parent.bitmap['-118'];
 assert.throws(()=>projectForwardParityFixture(y),/bitmap_scope|unobserved_word/);
 const z=structuredClone(p);z.anchors.parent.bitmap['-119']=String(BigInt(z.anchors.parent.bitmap['-119'])|(1n<<254n));
 assert.throws(()=>projectForwardParityFixture(z),/tick_bitmap_disagreement/);
 // Unknown future target does not silently substitute an empty word.
 const v=structuredClone(p);for(const e of Object.values(v.anchors))e.bitmap['-118']='0';
 assert.throws(()=>projectForwardParityFixture(v),/unexpected_step_path/);
});
test('changed fee nibbles and stale scope cannot claim actual fee split or parity',()=>{
 for(const n of [3,0,65,69,84,255]){
  const x=structuredClone(p);x.anchors.parent.slot0.feeProtocol=n;
  assert.throws(()=>projectForwardParityFixture(x),/unexpected_fee_protocol/);
 }
 const x=structuredClone(p);x.conditionalTwoStepBranch.branchEndpointCompatible=false;
 assert.throws(()=>projectForwardParityFixture(x),/prior_projection_scope/);
 const y=structuredClone(p);y.target.transactionHash='0x'+'0'.repeat(64);
 assert.throws(()=>projectForwardParityFixture(y),/target_scope/);
});
