import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildTransactionPoolEventAnalysis,conditionalStartPriceInterval} from '../base-transaction-pool-event-analysis.mjs';

test('actual fixed target: two original hookless parent-model event and terminal matches, conditional singleton only',()=>{
 const a=buildTransactionPoolEventAnalysis();
 assert.equal(a.sourceType,'actual_archived_receipt_parent_state_conditional_compatibility');
 assert.equal(a.transactionHash,'0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17');
 assert.deepEqual([a.targetIndex,a.sourceHeaderReportedTransactionCount,a.sourceHeaderReportedPrecedingCount,a.sourceHeaderReportedFollowingCount],[190,210,190,19]);
 assert.deepEqual([a.observedOriginalSwaps,a.originalHooklessSwapsCompared,a.exactParentModelMatches,a.exactTerminalStateMatches,a.conditionalSingletonParentMatches],[3,2,2,2,2]);
 assert.deepEqual(a.rows.map(r=>[r.logIndex,r.observedInputUnits,r.observedOutputUnits,r.modeledOutputUnits,r.inverseConditionalStartPrice.minimumSqrtPriceX96,r.inverseConditionalStartPrice.integerCount,r.initializedTicksCrossed,r.visitedBitmapWords]),[
 ['505','46040056249115','122788','122788','4097414819618375453106210','1',[],[-193]],
 ['506','122788','122875','122875','79199077392868456583625152091','1',[],[-1]]
 ]);
 for(const r of a.rows)assert.equal(r.inverseConditionalStartPrice.maximumSqrtPriceX96,r.parentState.sqrtPriceX96);
 assert.equal(a.excludedOriginalHookedEvent.logIndex,'507');
 assert.equal(a.alternateHooklessClosingPool.notInTargetReceipt,true);
 assert.equal(a.alternateHooklessClosingPool.identicalObservedAnchorState,true);
 assert.equal(a.alternateHooklessClosingPool.intermediateStateUnknown,true);
 assert.equal(a.prefixReceiptCoverage,null);
 for(const k of ['transactionBoundaryStateVerified','fullStateVerified','transactionTrieInclusionVerified','receiptTrieInclusionVerified','actualHistoricalRouteRecreated','settlementVerified','profitVerified','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
});

test('tampered archive refused before projection',()=>{
 const read=n=>{const b=readFileSync(new URL('../../docs/evidence/'+n,import.meta.url));if(n.includes('published-cycle-state-result'))b[0]^=1;return b};
 assert.throws(()=>buildTransactionPoolEventAnalysis(read),/archive_pin/);
});

test('conditional inverse with changed observed output is withheld, not coerced',()=>{
 assert.throws(()=>conditionalStartPriceInterval({direction:'zeroForOne',liquidity:'894905753820',finalPrice:'4086544101915442758821459',usableInput:'46030848237865',output:'122789'}),/inverse_empty/);
 assert.throws(()=>conditionalStartPriceInterval({direction:'oneForZero',liquidity:'124600327655511',finalPrice:'79199077470942327795340874952',usableInput:'122785',output:'122874'}),/inverse_empty/);
});

test('conditional inverse supports nonunique rounded case and refuses invalid bounds',()=>{
 // Pure synthetic arithmetic control, not historical evidence. Pick x and
 // calculate y/output by rounding as in the source, then require inclusion.
 const Q=1n<<96n,L=10n**20n,u=10n**18n,x=2n*Q,A=L*Q;
 const y=(A*x+A+u*x-1n)/(A+u*x),o=L*(x-y)/Q;
 const result=conditionalStartPriceInterval({direction:'zeroForOne',liquidity:String(L),finalPrice:String(y),usableInput:String(u),output:String(o)});
 assert(BigInt(result.minimumSqrtPriceX96)<=x&&BigInt(result.maximumSqrtPriceX96)>=x);
 assert.equal(result.conditionalOnly,true);
 assert.throws(()=>conditionalStartPriceInterval({direction:'zeroForOne',liquidity:'0',finalPrice:String(y),usableInput:String(u),output:String(o)}),/inverse_input_bounds/);
});
