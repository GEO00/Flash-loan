import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calibratePublishedCase} from '../published-case-calibration.mjs';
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
