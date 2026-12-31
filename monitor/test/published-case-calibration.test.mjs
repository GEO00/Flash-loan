import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calibratePublishedCase,calibratePublishedFlashLoan,calibratePublishedV4Cycle} from '../published-case-calibration.mjs';
test('published matched receipt calibration preserves emitted WETH gain separate from outer fee subset and unknown ownership',()=>{
 const r=calibratePublishedCase();
 assert.equal(r.caseCount,11);assert.equal(r.matchedControlHasNoReceiptLogs,true);assert.equal(r.sameOuterRecipientObserved,true);assert.equal(r.distinctOuterSendersObserved,true);assert.equal(r.intermediateIsOuterParty,false);
 assert.equal(r.observedInputTransferUnits,'25814544473126383');assert.equal(r.observedOutputTransferUnits,'25847881311020407');assert.equal(r.observedEmittedTransferDifferenceUnits,'33336837894024');assert.equal(r.sameDifferenceRawUnclassifiedEventWord,r.observedEmittedTransferDifferenceUnits);
 assert.equal(r.outerExecutionGasProductWei,'3250396396272');assert.equal(r.outerL1FeeWei,'93489406757');assert.equal(r.outerOperatorFeeWei,null);assert.equal(r.observedOuterCostSubsetWei,'3343885803029');assert.equal(r.arithmeticComparisonOnlyUnits,'29992952090995');
 for(const k of ['costPayerAssociationVerified','tokenBehaviorVerified','actualBalanceChangesVerified','actualAllInProfitVerified','ownershipVerified','currentVerified','candidateEligible','executable'])assert.equal(r[k],false);
});
test('calibration refuses altered receipt archive bytes',()=>{
 assert.throws(()=>calibratePublishedCase(name=>{const b=readFileSync(new URL('../../docs/evidence/'+name,import.meta.url));if(name.endsWith('result.json.gz'))b[b.length-1]^=1;return b;}),/archive_digest/);
});

test('published flash loan emitted route preserves equal funding and repayment, residual and cost subset',()=>{
 const r=calibratePublishedFlashLoan();
 assert.equal(r.transactionIndex,'0xf9');
 assert.equal(r.observedFundingTransferUnits,'500000000');
 assert.equal(r.observedRepaymentTransferUnits,r.observedFundingTransferUnits);
 assert.equal(r.observedIntermediateTransferUnits,'166814327565248288');
 assert.equal(r.observedReturnTransferUnits,'500063932');
 assert.equal(r.observedResidualTransferUnits,'63932');
 assert.equal(r.grossEmissionDeltaPartsPerBillion,'127864');
 assert.equal(r.outerExecutionGasProductWei,'297522561728');
 assert.equal(r.outerL1FeeWei,'980699811');
 assert.equal(r.outerOperatorFeeWei,null);
 assert.equal(r.observedOuterCostSubsetWei,'298503261539');
 assert.equal(r.feeSubsetBreakEvenWholeUsdcPerEthFloor,'214175');
 for(const k of ['lenderIdentityVerified','venueIdentityVerified','tokenBehaviorVerified','actualBalanceChangesVerified','ownershipVerified','costPayerAssociationVerified','actualAllInProfitVerified','currentVerified','candidateEligible','executable'])assert.equal(r[k],false);
});

test('published V4 cycle matches three calldata pool identities but rejects nonzero-hook closure',()=>{
 const r=calibratePublishedV4Cycle();
 assert.equal(r.keys.length,3);
 assert.deepEqual(r.keys.map(k=>[k.fee,k.tickSpacing,k.hookless]),[[200,4,true],[20,1,true],[500,10,false]]);
 assert.equal(r.keys[2].hook,'0xf8c3f4243c4d8c02831a718a7978fd869f094300');
 assert.equal(r.observedSignedNativeInputUnits,'46040056249115');assert.equal(r.observedSignedNativeOutputUnits,'46478513627396');
 assert.equal(r.observedSignedNativeDifferenceUnits,'438457378281');
 assert.equal(r.observedOuterCostSubsetWei,'367961741176');assert.equal(r.arithmeticComparisonOnlyUnits,'70495637105');
 for(const k of ['thirdHookless','managerHistoricalIdentityVerified','hookBehaviorVerified','actualSettlementVerified','actualAllInProfitVerified','ownershipVerified','costPayerAssociationVerified','currentVerified','candidateEligible','executable'])assert.equal(r[k],false);
});
