import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../base-first-v3-prefix-state-runner.mjs';
const f=n=>new URL('../../docs/evidence/base-2027-01-01-first-v3-prefix-state-'+n,import.meta.url);
test('actual 19-read V3 state archive corroborates conditional boundary branch without establishing complete prestate',()=>{
 const a=readVerifiedEvidence(f('result.json.gz'),'5d9850e83d3f5ed683ceab80b781a86f47181d094b04aec0c3c86520b7a92d02','c25a4891f4097a0aad7421b166a1e422f177206950e1604b4fdd50ec758a4690',f('journal.jsonl.gz'),'aeb698a92eb38ba14c0aaa47c7fa9dd174f52ee80ea5e1817d06c3eab3741466','c38ffec519b396af85d9d956540b2f3f0b835d16570d969bd1a9ab9065badd24');
 assert.equal(a.fixture,false);assert.equal(a.requests,19);assert.equal(a.failure,null);assert.equal(a.status,'complete_historical_observation');
 const p=a.projection,{parent,event}=p.anchors,c=p.conditionalTwoStepBranch;
 assert.equal(p.rootVerifiedPriorReceiptPrefix,true);assert.equal(p.actualHistoricalEndpointGetterEvidence,true);
 assert.equal(parent.scope,'exact_historical_block_end_not_transaction_prestate');assert.equal(event.scope,parent.scope);
 assert.equal(parent.slot0.sqrtPriceX96,'21826880832565971565395');assert.equal(parent.slot0.tick,-302110);
 assert.equal(event.slot0.sqrtPriceX96,'21863430750007020914836');assert.equal(event.slot0.tick,-302076);
 assert.equal(parent.liquidity,'3247963796927878');assert.equal(event.liquidity,parent.liquidity);
 assert.equal(parent.slot0.feeProtocol,68);assert.equal(event.slot0.feeProtocol,68);
 assert.deepEqual(parent.bitmap,{'-119':'11417981541647679048466287755595961091095527424','-118':'52656145834278593348959013841835216159447547700274555627155554304'});
 assert.deepEqual(event.bitmap,parent.bitmap);
 for(const x of [parent,event]){
  assert.deepEqual(x.ticks.map(t=>[t.tick,t.word,t.bit,t.bitSet,t.initialized]),[[-302100,-119,254,false,false],[-302090,-119,255,false,false],[-302080,-118,0,false,false]]);
  for(const t of x.ticks)for(const k of ['liquidityGross','liquidityNet','feeGrowthOutside0X128','feeGrowthOutside1X128','tickCumulativeOutside','secondsPerLiquidityOutsideX128'])assert.equal(t[k],'0');
 }
 assert.equal(p.target.amount0,'-19709117344370735360');assert.equal(p.target.amount1,'1499117');
 assert.deepEqual(c.startInterval,{min:'21826880832565971565394',max:'21826880832565971565395',count:'2'});
 assert.equal(c.boundaryTick,-302090);assert.equal(c.branchEndpointCompatible,true);
 assert.deepEqual(c.eventTupleMatches,{sqrtPriceX96:true,liquidity:true,tick:true});
 for(const k of ['transactionBodyRootVerified','transactionPrestateVerified','fullStateVerified','unloggedChangesRuledOut','completeBitmapObserved','allTicksObserved','storageProofVerified','actualHistoricalCallModeVerified','tokenBalancesVerified','permissionlessSettlementVerified','allInProfitVerified','profitDetermined','candidateEligible','currentVerified','executionAdmitted','executable']) assert.equal(p[k],false,k);
});
