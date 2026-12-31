import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectConditionalFee500Step,replayFee500InteriorStep} from '../v3-weth-fee500-intrastep-replay.mjs';
import {sqrtPriceAtTick} from '../v3-local-quote.mjs';
let verified;
async function result(){return verified??=(await replayFee500InteriorStep());}
test('actual archived fee500 one-step conditional projection matches event and independent terminal getter',async()=>{
 const r=await result(); assert.equal(r.sourceType,'actual_archived_fee500_conditional_interior_step');assert.equal(r.eventMatches,true);assert.equal(r.independentTerminalMatches,true);
 assert.equal(r.projected.inputExcludingFeeUnits,'13029409588');assert.equal(r.projected.feeUnits,'6517964');assert.equal(r.projected.outputUnits,'7913342504942064145');assert.equal(r.projected.sqrtPriceX96,'3215030356163104004209675');assert.equal(r.projected.tick,-202256);assert.equal(r.projected.liquidity,'3017483508766168607');assert.deepEqual(r.projected.spacingInterval,[-202260,-202250]);
 for(const flag of ['actualHistoricalExactInputModeVerified','completeTickBitmapObservedAtTheseHeads','actualFullAmountStateTransitionVerified','providerCompletenessProven','transactionBoundaryStateVerified','currentVerified','candidateEligible','executable'])assert.equal(r[flag],false,flag);
});
test('no crossing or alternative fee admitted; boundary start and altered fee are withheld',async()=>{
 const r=await result(),p=r.parent;
 for(const input of [{parent:{...p,feePips:100},inputUnits:r.event.inputUnits},{parent:{...p,sqrtPriceX96:String(sqrtPriceAtTick(-202260)),tick:-202260},inputUnits:r.event.inputUnits},{parent:p,inputUnits:'999999999999999999999999999'}])assert.equal(projectConditionalFee500Step(input).status,'withheld');
});
test('different raw input does not silently recover observed event',async()=>{
 const r=await result(),m=projectConditionalFee500Step({parent:r.parent,inputUnits:'13035927553'});if(m.status!=='withheld'){assert.notEqual(m.inputUnits,r.event.inputUnits);assert.notEqual(m.sqrtPriceX96,r.event.sqrtPriceX96);}
});
