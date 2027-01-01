import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readVerifiedEvidence} from '../base-parent-denim-beneficiary-completion-runner.mjs';
import {buildManifest,sha,bytes} from '../base-parent-denim-beneficiary-completion.mjs';
const prefix=new URL('../../docs/evidence/base-2027-01-01-parent-denim-beneficiary-completion-',import.meta.url).href;
const evidence=n=>new URL(prefix+n);
const digests={rg:'7665e231f04f639726780367bc3ed5de5ad5dd61f4677d03a659804684e89693',rr:'b65ca28d89a0cc81a4ba8eed19b4c450dfcbe6098f5cdc11ec5c6e7af78670d3',jg:'ac3c9196937f3c3e93d98d67146c60f1cdf90bff386fdd42db09634284dae9d4',jr:'3882c6a07e77aa735a3c2b76a7b095d6746f29108e1506514360d8ccaa2d9acd'};
test('actual final five preserve both prior failures and complete all 35 source-qualified historical roles, never settlement',()=>{
 const m=buildManifest();assert.equal(sha(bytes(m)),'92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc');
 const a=readVerifiedEvidence(evidence('result.json.gz'),digests.rg,digests.rr,evidence('journal.jsonl.gz'),digests.jg,digests.jr);
 assert.equal(a.fixture,false);assert.equal(a.requests,5);assert.equal(a.failure,null);assert.equal(a.status,'observed_historical_final_completion_reference_only');
 assert.deepEqual(a.journal.map(r=>r.id),[1,2,3,4,5]);assert.equal(a.journal[2].result,'0x8');assert.equal(a.journal[3].result,'0xf644ad175e2ee647');
 const p=a.projection;assert.equal(p.canonicalRecheckMatched,true);assert.equal(p.firstOriginalTerminalOrigins,9);assert.equal(p.secondContinuationTerminalOrigins,27);assert.equal(p.priorMismatchesPreserved,true);assert.equal(p.uniqueOriginalRolesCombined,35);assert.equal(Object.keys(p.combinedProjectionRows).length,35);
 assert.equal(p.combinedProjectionRows.l1_block_bound_code.sha256,'06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8');
 const c=p.conditionalSystemDeposits;assert.equal(c.l1Fields.sequence,'33');assert.equal(c.l1Fields.daFootprintGasScalar,148);assert.deepEqual(c.feeAccounts.local_beneficiary,{address:'0x0000000000000000000000000000000000000000',codeIdentity:{code:'0x'},nonce:'8',balanceWei:'17745498747622581831',feeCreditObserved:false});
 for(const [k,v] of [['base_fee_vault','49137012544978117146'],['l1_fee_vault','1623524360991560264'],['operator_fee_vault','0']]){assert.equal(c.feeAccounts[k].balanceWei,v);assert.equal(c.feeAccounts[k].nonce,'0');assert.equal(c.feeAccounts[k].feeCreditObserved,false);}
 assert.deepEqual(c.generatedConditionalDeposits.map(x=>[x.blockNumber,x.localExpectedMillisPart,x.expectedL1Sequence,x.expectedSystemSenderNonceAfter]),[[77428676,800,'34','101301230'],[77428677,0,'35','101301232']]);
 for(const d of c.generatedConditionalDeposits){assert.equal(d.localExecutionVerified,false);assert.ok(d.transactions.every(t=>t.executed===false));}
 for(const k of ['transactionPrestateVerified','transactionBodyRootVerified','fullStateVerified','storageProofVerified','systemDepositsExecuted','localFeeAccountingExecuted','actualSystemDepositIdentityVerified','settlementVerified','executionAdmitted','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 const lock=JSON.parse(readFileSync(evidence('acquisition.lock'),'utf8'));assert.equal(lock.manifestSHA256,sha(bytes(m)));assert.ok(Date.parse(lock.startedAt)>=Date.parse(m.startUtc));assert.ok(Date.parse(lock.startedAt)<Date.parse(m.endUtc));
});
