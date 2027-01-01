import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DENIM_FINAL_ACTUAL_ARCHIVE,ACTUAL_BOOTSTRAP_PUBLIC_PIN} from '../first-candidate-parent-read-proxy.mjs';
import {readApprovedDenimBinding,readFailedDenimPredecessor,readFailedDenimContinuationPredecessor,ACTUAL_DENIM_PARTIAL_PIN,ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN,FUTURE_WITNESS_MANIFESTS,EXECUTION_ADMISSION_ENABLED} from '../first-candidate-denim-continuation-settlement-runner.mjs';
import {getCreateAddress} from 'ethers';
import {SUPERVISOR_ENABLED,TENTATIVE_SUPERVISOR_WINDOW as WINDOW,CONTINUATION_SETTLEMENT_RUNNER_PIN,redactedSeedFlags,validateBootstrapArtifact,verifyProxyReady,verifyProxyScope,verifyProxyPostflight,minimumProxyOrigins,validateRunnerExit,validateRunnerOutput,screenChildStdout,buildOfflineApprovalCandidate,buildIndependentReviewArtifactCandidates,validateIndependentReviewArtifact,SUPERVISOR_REVIEW_FILENAMES,verifyForkArgv,validateSupervisorApproval,assembleRunnerAdmission,validateLocalStartupRead} from '../first-candidate-local-supervisor.mjs';
import {PIN,PARENT,hypotheticalSeedFlags} from '../first-candidate-local-supervisor-preflight.mjs';
const d='1'.repeat(64),scopeDigest='89'.repeat(32),r='34'.repeat(32),owner=ACTUAL_BOOTSTRAP_PUBLIC_PIN.owner,probe=ACTUAL_BOOTSTRAP_PUBLIC_PIN.probe,nodePin={sha:d,bytes:100};
const bootstrap={schemaVersion:1,profile:'first_candidate_nonsecret_dev_bootstrap_v1',source:'actual_disposable_nonfork_local_account_only',owner,probe,createNonce:0,seedSHA256:ACTUAL_BOOTSTRAP_PUBLIC_PIN.seedSHA256,readCount:7,localChainId:31337,noTransactions:true,noSigning:true,actualForkVerified:false,settlementVerified:false,executionAdmitted:false};
const proxyManifest={productionProxyReady:true,localSettlementReady:true,readyPolicyCandidateQualified:true,readyScopeWitness:{independentScopeReviewQualified:true,windowReviewEvidenceQualified:true,factory:{storageWords:[{},{}]},startup:{predecessorAdmitted:false},publicActor:{owner,probe},readinessDigests:{bootstrapArtifactSHA256:ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256,scopeApprovalArtifactSHA256:scopeDigest}},localWindowApproved:true,startUtc:WINDOW.start,endUtc:WINDOW.end,unresolvedDependencies:[],chainId:8453,localExecutionChainId:31337,parent:{hash:PARENT},localSender:owner,probeAddress:probe,localMiner:'0x'+'0'.repeat(40),createNonce:0,systemWitness:{actualArchiveVerified:true,priorMismatchesPreserved:true,combinedUniqueRoles:35,firstTerminalOrigins:9,secondTerminalOrigins:27,actualFinalCompletionOrigins:5,zeroBeneficiaryNonce:'0x8',nativeMetadata:{['0x'+'0'.repeat(40)]:{nonce:'0x8',codeHash:'0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'}},archiveDigests:{manifest:'92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc'}},freshAccountPreflight:{required:true,methods:['eth_getCode','eth_getTransactionCount','eth_getBalance'],addresses:[owner,probe]}};
const proxyReady={ready:true,port:38551,parent:PARENT,manifestSHA256:d};
const roles=['source-review','finite-proxy-review','usdc-runtime-witness','denim-system-witness','v4-state-bitmap-witness','miner-startup-review'];
const continuation='92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc';
const pins=DENIM_FINAL_ACTUAL_ARCHIVE;
const v4Pins={manifest:'67'.repeat(32),rg:'23'.repeat(32),rr:r,jg:'45'.repeat(32),jr:'56'.repeat(32)};
const approval={schemaVersion:1,profile:'first_candidate_local_supervisor_approval_v1',supervisorSourceSHA256:d,runnerSourceSHA256:CONTINUATION_SETTLEMENT_RUNNER_PIN.sha256,proxySourceSHA256:d,nodeExecutablePin:nodePin,anvilPin:PIN,startUtc:WINDOW.start,endUtc:WINDOW.end,bootstrapArtifactSHA256:ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256,scopeApprovalArtifactSHA256:scopeDigest,proxyManifestFilename:'base-2027-01-01-first-candidate-proxy-manifest.json',proxyManifestSHA256:d,approvedDenimArchiveDigests:pins,approvedV4ArchiveDigests:v4Pins,reviewArtifacts:roles.map(role=>({role,filename:'base-2027-01-01-first-candidate-'+role+'.json',sha256:d}))};
const pid=(n,p)=>({pid:n,uid:1000,startTicks:'123',exeDev:'7',exeInode:String(n+100),exeBytes:p.bytes,exeSHA256:p.sha});
const input={approval,bootstrap,proxyManifest,proxyReady,proxyReadySHA256:d,proxyIdentity:pid(101,nodePin),anvilIdentity:pid(102,PIN),usdc:{archiveResultSHA256:r},denim:{archiveResultSHA256:pins.rr,feeAccounts:{local_beneficiary:{address:'0x'+'0'.repeat(40),nonce:'8',codeIdentity:{code:'0x'},feeCreditObserved:false}}},v4:{archiveResultSHA256:r},now:Date.parse(WINDOW.start)+1};
test('disabled supervisor assembles only fixed seed-redacted manifest from externally supplied fixture inputs',()=>{
 assert.equal(SUPERVISOR_ENABLED,false);assert.equal(validateSupervisorApproval(approval,input.now),true);
 for(const field of ['approvedDenimArchiveDigests','approvedV4ArchiveDigests'])for(const patch of [{rg:'0'.repeat(64)},{rr:approval[field].rg},{jr:approval[field].manifest}])assert.throws(()=>validateSupervisorApproval({...approval,[field]:{...approval[field],...patch}},input.now),/supervisor_archive_digest_shape/);
 const a=assembleRunnerAdmission(input);
 assert.equal(a.localSender,owner);assert.equal(a.probeAddress,probe);assert.equal(a.createNonce,0);assert.equal(a.parent.hash,PARENT);assert.equal(a.localSeedSHA256,ACTUAL_BOOTSTRAP_PUBLIC_PIN.seedSHA256);
 assert.equal(a.localStartupFlags.at(-1),'<nonsecret-seed-redacted>');assert.equal(a.localStartupFlagsRedacted,true);assert.equal(a.localWindowApproved,true);assert.deepEqual(a.localStartupFlags,redactedSeedFlags());assert.equal(a.reviewArtifacts.length,7);
 assert.equal(a.localProcesses.anvilPid,102);assert.equal(a.localProcesses.proxyPid,101);
});
test('unsafe/incomplete actor, proxy, plan, process identity or path blocks assembly',()=>{
 for(const patch of [{bootstrap:{...bootstrap,actualForkVerified:true}},{proxyManifest:{...proxyManifest,localSettlementReady:false}},{proxyManifest:{...proxyManifest,readyScopeWitness:null}},{approval:{...approval,scopeApprovalArtifactSHA256:'90'.repeat(32)}},{proxyManifest:{...proxyManifest,localMiner:owner}},{proxyReady:{...proxyReady,port:8545}},{proxyIdentity:pid(102,nodePin)},{anvilIdentity:pid(101,nodePin)},{approval:{...approval,proxyManifestFilename:'../../other'}},{approval:{...approval,reviewArtifacts:approval.reviewArtifacts.slice(1)}},{now:Date.parse(WINDOW.end)},{denim:{...input.denim,feeAccounts:{local_beneficiary:{...input.denim.feeAccounts.local_beneficiary,nonce:'0'}}}},{v4:{archiveResultSHA256:d}}])assert.throws(()=>assembleRunnerAdmission({...input,...patch}));
 assert.throws(()=>validateBootstrapArtifact({...bootstrap,seed:'1'}));assert.throws(()=>verifyProxyReady({...proxyReady,url:'http://other.invalid'},d));assert.throws(()=>verifyProxyScope({...proxyManifest,unresolvedDependencies:['missing']},validateBootstrapArtifact(bootstrap)));
});
test('startup reads enforce public seeded account, nonce zero, auto mining off, no pending transaction',()=>{
 const b=validateBootstrapArtifact(bootstrap);
 for(const [m,v] of [['eth_chainId','0x7a69'],['eth_accounts',[owner]],['eth_getTransactionCount','0x0'],['anvil_getAutomine',false],['txpool_content',{pending:{},queued:{}}]])assert.equal(validateLocalStartupRead(m,v,b,false),true);
 for(const [m,v] of [['eth_chainId','0x2105'],['eth_accounts',[probe]],['eth_getTransactionCount','0x1'],['anvil_getAutomine',true],['txpool_content',{pending:{x:{}},queued:{}}],['eth_sendTransaction',{}]])assert.throws(()=>validateLocalStartupRead(m,v,b,false));
});
test('exact seed flags privately checked and source gate rejects postflight failure/budget overflow',()=>{
 const f=hypotheticalSeedFlags('123').fork;assert.equal(verifyForkArgv(f,'123'),true);assert.throws(()=>verifyForkArgv(f,'124'));assert.throws(()=>verifyForkArgv([...f,'--fork-state-by-number'],'123'));
 const x={origins:20,localRequests:21,closed:true,failure:null,preflighted:true,finalHeaderMatched:true,productionProxyReady:true};assert.equal(minimumProxyOrigins(proxyManifest),9);assert.equal(verifyProxyPostflight(x,proxyManifest),true);
 for(const p of [{finalHeaderMatched:false},{failure:'closed'},{origins:8},{origins:241},{localRequests:501},{closed:false}])assert.throws(()=>verifyProxyPostflight({...x,...p},proxyManifest));
});

test('exact endpoint key segment and nonzero/signaled runner exit are refused',()=>{
 const endpoint='https://base-mainnet.g.alchemy.com/v2/fixtureKeyNotReal',key='fixtureKeyNotReal',seed='123456789123456789';
 assert.equal(screenChildStdout('{"ready":true}',[endpoint,key,seed]),true);
 for(const s of [endpoint,key,seed])assert.throws(()=>screenChildStdout(JSON.stringify({value:s}),[endpoint,key,seed]));
 assert.equal(validateRunnerExit({code:0,signal:null}),true);
 for(const x of [{code:1,signal:null},{code:null,signal:'SIGTERM'},{code:0,signal:'SIGTERM'},{code:'0',signal:null},{code:0,signal:null,extra:true}])assert.throws(()=>validateRunnerExit(x));
});
test('offline approval builder independently verifies actual USDC/V4 and honestly withholds absent bootstrap/Denim/independent review',()=>{
 const a=buildOfflineApprovalCandidate();
 assert.equal(a.admitted,false);assert.ok(a.actualUsdcIdentity.archiveResultSHA256);assert.ok(a.actualV4Binding.archiveResultSHA256);
 assert.equal(a.actualDenimBinding,null);assert.equal(a.actualDenimPredecessor.requests,9);assert.equal(a.actualDenimPredecessor.actualSystemWitnessComplete,false);assert.equal(a.actualDenimSecondPredecessor.requests,27);assert.equal(a.actualDenimSecondPredecessor.zeroBeneficiaryNonce,'0x8');assert.equal(a.actualDenimSecondPredecessor.actualCombinedRolesComplete,false);assert.equal(a.sourcePins.runnerSourceSHA256,CONTINUATION_SETTLEMENT_RUNNER_PIN.sha256);assert.equal(a.proxyManifest,null);assert.equal(a.staticApprovalCandidate,null);
 assert.ok(a.pending.includes('actual_denim_terminal9_plus_terminal27_plus_final5_combined35_roles_required'));assert.ok(a.pending.includes('actual_bootstrap_artifact_digest_required'));assert.ok(a.pending.includes('independent_ready_scope_artifact_digest_required'));assert.equal(a.readyScopeReviewCandidate,null);assert.ok(a.pending.includes('execution_revision_not_admitted'));
 assert.throws(()=>buildOfflineApprovalCandidate({denimArchiveDigests:{rg:'bad'}}));for(const patch of [{rr:'f'.repeat(64)},{jr:pins.rg}])assert.throws(()=>buildOfflineApprovalCandidate({denimArchiveDigests:{...pins,...patch}}),/supervisor_denim_final_completion_digests/);assert.throws(()=>buildOfflineApprovalCandidate({denimArchiveDigests:{...pins,manifest:'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528'}}),/supervisor_denim_final_completion_digests/);assert.throws(()=>buildOfflineApprovalCandidate({proxyManifest:{}}),/supervisor_builder_input_scope/);assert.throws(()=>buildOfflineApprovalCandidate({scopeApprovalArtifactSHA256:scopeDigest}),/supervisor_scope_approval_requires_actual_inputs/);
});

test('escaped secrets in JSON values, keys and overwritten duplicate keys are withheld',()=>{
 const secret='fixtureKeyNotReal',escaped=Array.from(secret,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 assert.equal(escaped.includes(secret),false);
 for(const raw of ['{"value":"'+escaped+'"}','{"'+escaped+'":true}','{"duplicate":"'+escaped+'","duplicate":"ok"}'])assert.throws(()=>screenChildStdout(raw,[secret]),/supervisor_sensitive_stdout/);
 assert.equal(screenChildStdout('{"value":"\\u006f\\u006b"}',[secret]),true);
});
const cost={gasUsed:'10',effectiveGasPriceWei:'5',gasProductWei:'50',senderNativeDebitWei:'53',unallocatedNativeDebitWei:'3',basis:'observed_local_only_not_historical_fee',allInBaseCostDetermined:false};
const fee={basis:'observed_local_native_debits_and_exact_qualified_fee_account_deltas_only',feeAccountDeltasWei:{base_fee_vault:'50',l1_fee_vault:'2',operator_fee_vault:'1',local_beneficiary:'0'},senderNativeDebitWei:'53',gasProductWei:'50',localReceiptL1FeeWei:null,localReceiptOperatorFeeWei:'1',unallocatedNativeDebitWei:'0',historicalL1FeeDetermined:false,historicalOperatorFeeDetermined:false,allInBaseCostDetermined:false};
const observed={status:'observed_local_settlement',failure:null,deployment:{...cost,feeReconciliation:fee},settlement:{status:'observed_local_settlement',settlement:{inputUsdcRaw:'1499117',intermediateAxisRaw:'19709117344370735360',returnedUsdcRaw:'1502519',residualUsdcRaw:'3402',nominalDeltaRaw:'0'},cost,productionEligible:false,allInProfitDetermined:false,feeReconciliation:fee},restored:true,productionEligible:false,allInProfitDetermined:false};
test('strict final runner result schema distinguishes observed settlement, revert and withheld',()=>{
 assert.deepEqual(validateRunnerOutput(observed),{status:'observed_local_settlement',observedSettlement:true});
 const revert={...observed,status:'observed_local_revert',settlement:{...observed.settlement,status:'observed_local_revert',settlement:null}};
 assert.deepEqual(validateRunnerOutput(revert),{status:'observed_local_revert',observedSettlement:false});
 const withheld={...observed,status:'withheld_local_settlement',failure:'local_parent_mismatch',deployment:cost,settlement:null,restored:false};
 assert.deepEqual(validateRunnerOutput(withheld),{status:'withheld_local_settlement',observedSettlement:false});
 for(const patch of [{status:'success'},{productionEligible:true},{allInProfitDetermined:true},{restored:false},{failure:'oops'},{settlement:null},{extra:'unexpected'},{deployment:cost},{settlement:{...observed.settlement,settlement:{...observed.settlement.settlement,residualUsdcRaw:'9999'}}},{settlement:{...observed.settlement,feeReconciliation:{...fee,historicalL1FeeDetermined:true}}},{settlement:{...observed.settlement,cost:{...cost,gasProductWei:'51'}}}])assert.throws(()=>validateRunnerOutput({...observed,...patch}));
 assert.throws(()=>validateRunnerOutput({...withheld,settlement:observed.settlement}));
 assert.throws(()=>validateRunnerOutput({...withheld,failure:null}));
 assert.throws(()=>validateRunnerOutput({...revert,settlement:observed.settlement}));
});

test('exact distinct settlement runner pin matches final5 tuple; both actual partials alone refused',()=>{
 const h=f=>createHash('sha256').update(readFileSync(new URL(f,import.meta.url))).digest('hex');
 assert.equal(h('../first-candidate-denim-continuation-settlement-runner.mjs'),CONTINUATION_SETTLEMENT_RUNNER_PIN.sha256);
 assert.equal(h('../first-candidate-local-settlement-runner.mjs'),'5b7ad0789e5cd8f04e58b58e5d9710543423a0c158e3687c38861762bd9ce683');
 assert.equal(EXECUTION_ADMISSION_ENABLED,false);assert.equal(SUPERVISOR_ENABLED,false);
 assert.equal(FUTURE_WITNESS_MANIFESTS.denim.manifest,continuation);assert.equal(FUTURE_WITNESS_MANIFESTS.denim.requests,5);
 const prior=readFailedDenimPredecessor();assert.equal(prior.requests,9);assert.equal(prior.failure.reason,'implementation_slot_mismatch');assert.equal(prior.actualSystemWitnessComplete,false);
 const old=Object.fromEntries(['manifest','rg','rr','jg','jr'].map(k=>[k,ACTUAL_DENIM_PARTIAL_PIN[k]]));
 assert.throws(()=>readApprovedDenimBinding(old),/actual_witness_digest_approval_missing/);const old2=Object.fromEntries(['manifest','rg','rr','jg','jr'].map(k=>[k,ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN[k]]));assert.throws(()=>readApprovedDenimBinding(old2),/actual_witness_digest_approval_missing/);assert.equal(readFailedDenimContinuationPredecessor().observedZeroBeneficiaryNonce,'8');
 assert.throws(()=>validateSupervisorApproval({...approval,runnerSourceSHA256:h('../first-candidate-local-settlement-runner.mjs')},input.now),/supervisor_continuation_runner_source_required/);
 // Exact manifest and unique digest tuple passes the new runner's schema and
 // reaches the fixed archive requirement; missing/incorrect bytes still refuse.
 const newTuple={manifest:continuation,rg:'23'.repeat(32),rr:'34'.repeat(32),jg:'45'.repeat(32),jr:'56'.repeat(32)};
 assert.throws(()=>readApprovedDenimBinding(newTuple),/ENOENT|gzip_digest|archive_digest|actual_witness_digest_approval_missing|denim_final.*pin|actual_denim_archive_pin|denim_actual_final_archive_pin_mismatch/);
});

test('offline supervisor uses actual completed final witness but no bootstrap/review cannot qualify proxy',()=>{
 const a=buildOfflineApprovalCandidate({denimArchiveDigests:DENIM_FINAL_ACTUAL_ARCHIVE});
 assert.equal(a.admitted,false);assert.equal(a.actualDenimBinding.archiveResultSHA256,DENIM_FINAL_ACTUAL_ARCHIVE.rr);assert.equal(a.actualDenimBinding.feeAccounts.local_beneficiary.nonce,'8');assert.equal(a.actualDenimBinding.feeAccounts.local_beneficiary.balanceWei,'17745498747622581831');
 assert.equal(a.bootstrapPublicActor,null);assert.equal(a.readyScopeReviewCandidate,null);assert.equal(a.proxyManifest,null);assert.equal(a.staticApprovalCandidate,null);
});

test('six independent review artifacts have fixed roles and only a reviewed exact draft qualifies',()=>{
 assert.deepEqual(Object.keys(SUPERVISOR_REVIEW_FILENAMES).sort(),roles.slice().sort());
 for(const role of roles)assert.equal(SUPERVISOR_REVIEW_FILENAMES[role],'base-2027-01-01-first-candidate-local-supervisor-'+role+'.json');
 const draft={schemaVersion:1,profile:'first_candidate_local_independent_review_artifact_v1',role:'finite-proxy-review',parentHash:PARENT,independentlyReviewed:false,executionAuthorized:false,witness:{factoryProofAdmitted:false,predecessorAdmitted:false}};
 assert.equal(validateIndependentReviewArtifact({...draft,independentlyReviewed:true},draft),true);
 assert.throws(()=>validateIndependentReviewArtifact(draft,draft));assert.throws(()=>validateIndependentReviewArtifact({...draft,independentlyReviewed:true,executionAuthorized:true},draft));assert.throws(()=>validateIndependentReviewArtifact({...draft,independentlyReviewed:true,witness:{factoryProofAdmitted:true}},draft));
 assert.throws(()=>buildIndependentReviewArtifactCandidates({bootstrapArtifactSHA256:ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256}),/supervisor_review_candidate_input_scope/);
});
