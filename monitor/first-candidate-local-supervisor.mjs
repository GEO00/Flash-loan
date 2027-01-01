// Full supervisor wiring, deliberately disabled before touching private state,
// launching a process or opening a socket. Future readiness remains external.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,lstatSync,statSync,readdirSync,readlinkSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import http from 'node:http';
import {getCreateAddress} from 'ethers';
import {PIN,PARENT,hypotheticalSeedFlags,verifyBinaryBytes,verifyListenerSnapshot,verifyPortsVacant,verifyProcessSnapshot,checkChildEnvironmentKeys} from './first-candidate-local-supervisor-preflight.mjs';
import {readActualUsdcBinding,readActualV4Binding,readFailedDenimPredecessor,readFailedDenimContinuationPredecessor,readApprovedDenimBinding,readApprovedV4Binding,ACTUAL_V4_PIN,validateAdmission,PROBE_PIN,EXECUTION_ADMISSION_ENABLED,FIXED,DENIM} from './first-candidate-denim-continuation-settlement-runner.mjs';
import {buildProxyManifest,buildReadyScopeReviewCandidate,manifestBytes,manifestSHA256,DENIM_CONTINUATION_MANIFEST,DENIM_FINAL_COMPLETION_MANIFEST,DENIM_FINAL_ACTUAL_ARCHIVE,ACTUAL_BOOTSTRAP_PUBLIC_PIN,readFailedDenimContinuation,START as PROXY_TENTATIVE_START,END as PROXY_TENTATIVE_END} from './first-candidate-parent-read-proxy.mjs';
export const SUPERVISOR_ENABLED=false;
export const TENTATIVE_SUPERVISOR_WINDOW=Object.freeze({start:'2027-01-01T03:05:00.000Z',end:'2027-01-01T03:35:00.000Z',approved:false});
export const CONTINUATION_SETTLEMENT_RUNNER_PIN=Object.freeze({filename:'first-candidate-denim-continuation-settlement-runner.mjs',sha256:'dc05fafe2a713fb90b639d1d0b13b518bdb6e211d79c919d0c8d8fec306067d0'});
const ok=(v,r)=>{if(!v)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),archiveDigestTuple=x=>exact(x,['manifest','rg','rr','jg','jr'])&&Object.values(x).every(h=>digest(h)&&!/^([0-9a-f])\1{63}$/.test(h))&&new Set(Object.values(x)).size===5,addr=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/.test(x),nonzero=x=>addr(x)&&!/^0x0{40}$/.test(x);
const ORIGINAL_FAILED_DENIM_MANIFEST='9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528';
const ZERO='0x'+'0'.repeat(40),seedValid=x=>typeof x==='string'&&/^[1-9][0-9]{0,19}$/.test(x)&&BigInt(x)<=18446744073709551615n;
const BASE='base-2027-01-01-first-candidate-',E=fileURLToPath(new URL('../docs/evidence/',import.meta.url)),p=n=>join(E,n);
const PROXY=fileURLToPath(new URL('./first-candidate-parent-read-proxy.mjs',import.meta.url)),RUNNER=fileURLToPath(new URL('./first-candidate-denim-continuation-settlement-runner.mjs',import.meta.url)),SELF=fileURLToPath(import.meta.url);
const ANVIL=fileURLToPath(new URL('../../flash-foundry-v111-reverified/anvil-v1.11.0-pinned',import.meta.url));
const BOOTSTRAP_RESULT=BASE+'offline-dev-bootstrap.json',SEED_FILE=join(tmpdir(),'first-candidate-offline-dev-bootstrap-20270101','one-nonsecret-dev-only-seed.txt');
const MARKER=BASE+'local-supervisor.permanent-attempt.lock',READY=BASE+'local-supervisor-proxy-ready.json',ADMISSION=BASE+'local-supervisor-runner-admission.json',RESULT=BASE+'local-supervisor-result.json',AUDIT=BASE+'local-supervisor-proxy-audit.jsonl',JOURNAL=BASE+'local-supervisor-runner';
const REVIEW_ROLES=['source-review','finite-proxy-review','usdc-runtime-witness','denim-system-witness','v4-state-bitmap-witness','miner-startup-review'];
export const SUPERVISOR_REVIEW_FILENAMES=Object.freeze(Object.fromEntries(REVIEW_ROLES.map(role=>[role,BASE+'local-supervisor-'+role+'.json'])));
export const CANONICAL_PROXY_MANIFEST_FILENAME=BASE+'local-supervisor-proxy-manifest.json';
const APPROVAL_KEYS=['schemaVersion','profile','supervisorSourceSHA256','runnerSourceSHA256','proxySourceSHA256','nodeExecutablePin','anvilPin','startUtc','endUtc','bootstrapArtifactSHA256','scopeApprovalArtifactSHA256','proxyManifestFilename','proxyManifestSHA256','approvedDenimArchiveDigests','approvedV4ArchiveDigests','reviewArtifacts'];
const FILE_RE=/^base-2027-01-01-first-candidate-[a-z0-9.-]+$/;
const MAX_LOG=2*1024*1024,MAX_BOOTSTRAP_AGE=60*60*1000;
export function redactedSeedFlags(){
 const sample=hypotheticalSeedFlags('1').fork;return [...sample.slice(0,-1),'<nonsecret-seed-redacted>'];
}
export function validateBootstrapArtifact(b){
 ok(exact(b,['schemaVersion','profile','source','owner','probe','createNonce','seedSHA256','readCount','localChainId','noTransactions','noSigning','actualForkVerified','settlementVerified','executionAdmitted'])&&b.schemaVersion===1&&b.profile==='first_candidate_nonsecret_dev_bootstrap_v1'&&b.source==='actual_disposable_nonfork_local_account_only'&&nonzero(b.owner)&&nonzero(b.probe)&&b.owner!==b.probe&&getCreateAddress({from:b.owner,nonce:0}).toLowerCase()===b.probe&&b.createNonce===0&&digest(b.seedSHA256)&&b.readCount===7&&b.localChainId===31337&&b.noTransactions===true&&b.noSigning===true&&b.actualForkVerified===false&&b.settlementVerified===false&&b.executionAdmitted===false,'bootstrap_actual_artifact_required');
 return {owner:b.owner,probe:b.probe,seedDigest:b.seedSHA256};
}
export function verifyProxyReady(ready,manifestSHA256){
 ok(exact(ready,['ready','port','parent','manifestSHA256'])&&ready.ready===true&&ready.port===38551&&ready.parent===PARENT&&ready.manifestSHA256===manifestSHA256&&digest(manifestSHA256),'proxy_ready_record_mismatch');return true;
}
export function minimumProxyOrigins(manifest){
 const f=manifest?.freshAccountPreflight;
 ok(f?.required===true&&eq(f.methods,['eth_getCode','eth_getTransactionCount','eth_getBalance'])&&eq(f.addresses,[manifest.localSender,manifest.probeAddress])&&new Set(f.addresses).size===2&&f.addresses.every(nonzero),'supervisor_proxy_preflight_policy');
 // Exact proxy prepare: chain+parent, six fresh-address reads; one final header.
 return 2+f.methods.length*f.addresses.length+1;
}
export function verifyProxyPostflight(x,manifest){
 const minimum=minimumProxyOrigins(manifest);
 ok(exact(x,['origins','localRequests','closed','failure','preflighted','finalHeaderMatched','productionProxyReady'])&&Number.isInteger(x.origins)&&x.origins>=minimum&&x.origins<=240&&Number.isInteger(x.localRequests)&&x.localRequests>=0&&x.localRequests<=500&&x.closed===true&&x.failure===null&&x.preflighted===true&&x.finalHeaderMatched===true&&x.productionProxyReady===true,'supervisor_proxy_postflight_withheld');return true;
}
export function verifyForkArgv(argv,seed){
 ok(seedValid(seed)&&Array.isArray(argv)&&eq(argv,hypotheticalSeedFlags(seed).fork),'supervisor_fork_argv_mismatch');return true;
}
export function verifyProxyScope(m,b){
 ok(m&&m.productionProxyReady===true&&m.localSettlementReady===true&&m.localWindowApproved===true&&m.startUtc===TENTATIVE_SUPERVISOR_WINDOW.start&&m.endUtc===TENTATIVE_SUPERVISOR_WINDOW.end&&eq(m.unresolvedDependencies,[])&&m.chainId===8453&&m.localExecutionChainId===31337&&m.parent?.hash===PARENT&&m.localSender===b.owner&&m.probeAddress===b.probe&&m.localMiner===ZERO&&m.createNonce===0&&m.systemWitness?.actualArchiveVerified===true&&m.systemWitness.priorMismatchesPreserved===true&&m.systemWitness.combinedUniqueRoles===35&&m.systemWitness.firstTerminalOrigins===9&&m.systemWitness.secondTerminalOrigins===27&&m.systemWitness.actualFinalCompletionOrigins===5&&m.systemWitness.zeroBeneficiaryNonce==='0x8'&&m.systemWitness.nativeMetadata?.[ZERO]?.nonce==='0x8'&&m.systemWitness.nativeMetadata?.[ZERO]?.codeHash==='0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'&&m.systemWitness.archiveDigests?.manifest===DENIM_FINAL_COMPLETION_MANIFEST&&m.readyPolicyCandidateQualified===true&&m.readyScopeWitness?.independentScopeReviewQualified===true&&m.readyScopeWitness?.windowReviewEvidenceQualified===true&&m.readyScopeWitness?.factory?.storageWords?.length===2&&m.readyScopeWitness?.startup?.predecessorAdmitted===false&&m.readyScopeWitness?.publicActor?.owner===b.owner&&m.readyScopeWitness?.publicActor?.probe===b.probe,'proxy_scope_not_ready');return true;
}
const uintString=x=>typeof x==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(x)&&BigInt(x)<(1n<<256n);
const signedString=x=>typeof x==='string'&&/^(?:0|-?[1-9][0-9]{0,77})$/.test(x);
const COST_KEYS=['gasUsed','effectiveGasPriceWei','gasProductWei','senderNativeDebitWei','unallocatedNativeDebitWei','basis','allInBaseCostDetermined'];
function validateCost(c,allowPartial=false,extra=[]){
 ok(c&&typeof c==='object'&&!Array.isArray(c),'supervisor_runner_cost_shape');
 const hasFee=Object.hasOwn(c,'feeReconciliation');
 ok(exact(c,[...COST_KEYS,...extra,...(hasFee?['feeReconciliation']:[])])&&(hasFee||allowPartial)&&COST_KEYS.slice(0,5).every(k=>uintString(c[k]))&&c.basis==='observed_local_only_not_historical_fee'&&c.allInBaseCostDetermined===false,'supervisor_runner_cost_shape');
 const gas=BigInt(c.gasUsed),price=BigInt(c.effectiveGasPriceWei),product=BigInt(c.gasProductWei),debit=BigInt(c.senderNativeDebitWei),unallocated=BigInt(c.unallocatedNativeDebitWei);
 ok(gas>0n&&gas<=BigInt(FIXED.maxGas)&&price>0n&&price<=BigInt(FIXED.maxFee)&&gas*price===product&&debit===product+unallocated,'supervisor_runner_cost_arithmetic');
 if(hasFee)validateFeeReconciliation(c.feeReconciliation,product,debit);
 return true;
}
function validateFeeReconciliation(f,product,debit){
 const names=['base_fee_vault','l1_fee_vault','operator_fee_vault','local_beneficiary'];
 ok(exact(f,['basis','feeAccountDeltasWei','senderNativeDebitWei','gasProductWei','localReceiptL1FeeWei','localReceiptOperatorFeeWei','unallocatedNativeDebitWei','historicalL1FeeDetermined','historicalOperatorFeeDetermined','allInBaseCostDetermined'])&&f.basis==='observed_local_native_debits_and_exact_qualified_fee_account_deltas_only'&&exact(f.feeAccountDeltasWei,names)&&names.every(k=>uintString(f.feeAccountDeltasWei[k]))&&f.gasProductWei===String(product)&&f.senderNativeDebitWei===String(debit)&&f.unallocatedNativeDebitWei==='0'&&f.historicalL1FeeDetermined===false&&f.historicalOperatorFeeDetermined===false&&f.allInBaseCostDetermined===false,'supervisor_runner_fee_shape');
 const d=f.feeAccountDeltasWei;
 ok(BigInt(d.base_fee_vault)===product&&d.local_beneficiary==='0'&&debit===product+BigInt(d.l1_fee_vault)+BigInt(d.operator_fee_vault)&&(f.localReceiptL1FeeWei===null||f.localReceiptL1FeeWei===d.l1_fee_vault)&&(f.localReceiptOperatorFeeWei===null||f.localReceiptOperatorFeeWei===d.operator_fee_vault),'supervisor_runner_fee_arithmetic');
}
function validateSettlementResult(s,status){
 ok(exact(s,['status','settlement','cost','productionEligible','allInProfitDetermined','feeReconciliation'])&&s.status===status&&s.productionEligible===false&&s.allInProfitDetermined===false,'supervisor_runner_nested_settlement');
 validateCost(s.cost,true);
 ok(!Object.hasOwn(s.cost,'feeReconciliation'),'supervisor_runner_nested_cost_shape');
 validateFeeReconciliation(s.feeReconciliation,BigInt(s.cost.gasProductWei),BigInt(s.cost.senderNativeDebitWei));
 if(status==='observed_local_revert')ok(s.settlement===null,'supervisor_runner_revert_mismatch');
 else{
  const x=s.settlement;
  ok(exact(x,['inputUsdcRaw','intermediateAxisRaw','returnedUsdcRaw','residualUsdcRaw','nominalDeltaRaw'])&&['inputUsdcRaw','intermediateAxisRaw','returnedUsdcRaw','residualUsdcRaw'].every(k=>uintString(x[k]))&&signedString(x.nominalDeltaRaw),'supervisor_runner_settlement_amount_shape');
  const paid=BigInt(x.inputUsdcRaw),axis=BigInt(x.intermediateAxisRaw),returned=BigInt(x.returnedUsdcRaw);
  ok(paid===BigInt(FIXED.inputUsdc)&&axis>0n&&axis<=40n*10n**18n&&returned>=paid&&returned<=3000000n&&BigInt(x.residualUsdcRaw)===returned-paid&&BigInt(x.nominalDeltaRaw)===returned-1502519n,'supervisor_runner_settlement_amount_arithmetic');
 }
}
export function validateRunnerOutput(x){
 ok(exact(x,['status','failure','deployment','settlement','restored','productionEligible','allInProfitDetermined'])&&['observed_local_settlement','observed_local_revert','withheld_local_settlement'].includes(x.status)&&typeof x.restored==='boolean'&&x.productionEligible===false&&x.allInProfitDetermined===false,'supervisor_runner_result_shape');
 if(x.status==='withheld_local_settlement'){
  ok(typeof x.failure==='string'&&/^[a-z0-9_]{1,100}$/.test(x.failure)&&x.settlement===null,'supervisor_runner_withheld_shape');
  if(x.deployment!==null)validateCost(x.deployment,true);
  return {status:x.status,observedSettlement:false};
 }
 ok(x.failure===null&&x.restored===true&&x.deployment!==null&&x.settlement!==null,'supervisor_runner_observed_shape');
 validateCost(x.deployment);validateSettlementResult(x.settlement,x.status);
 return {status:x.status,observedSettlement:x.status==='observed_local_settlement'};
}
export function validateRunnerExit(status){
 ok(exact(status,['code','signal'])&&((Number.isInteger(status.code)&&status.code>=0&&status.code<=255&&status.signal===null)||(status.code===null&&typeof status.signal==='string'&&/^SIG[A-Z0-9]+$/.test(status.signal))),'supervisor_runner_exit_shape');
 ok(status.code===0&&status.signal===null,'supervisor_runner_nonzero_or_signaled');return true;
}
export function validateSupervisorApproval(a,now){
 ok(exact(a,APPROVAL_KEYS)&&a.schemaVersion===1&&a.profile==='first_candidate_local_supervisor_approval_v1','supervisor_approval_shape');
 for(const k of ['supervisorSourceSHA256','runnerSourceSHA256','proxySourceSHA256','bootstrapArtifactSHA256','scopeApprovalArtifactSHA256','proxyManifestSHA256'])ok(digest(a[k]),'supervisor_approval_digest');
 ok(a.runnerSourceSHA256===CONTINUATION_SETTLEMENT_RUNNER_PIN.sha256,'supervisor_continuation_runner_source_required');ok(a.bootstrapArtifactSHA256===ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256,'supervisor_frozen_bootstrap_digest');
 ok(eq(a.anvilPin,PIN)&&exact(a.nodeExecutablePin,['sha','bytes'])&&digest(a.nodeExecutablePin.sha)&&Number.isSafeInteger(a.nodeExecutablePin.bytes)&&a.nodeExecutablePin.bytes>0,'supervisor_binary_pin');
 ok(Number.isFinite(now)&&a.startUtc===TENTATIVE_SUPERVISOR_WINDOW.start&&a.endUtc===TENTATIVE_SUPERVISOR_WINDOW.end&&Date.parse(a.startUtc)===Date.parse(DENIM.tentativeLocalWindow.startUtc)&&Date.parse(a.endUtc)===Date.parse(DENIM.tentativeLocalWindow.endUtc)&&a.startUtc===PROXY_TENTATIVE_START&&a.endUtc===PROXY_TENTATIVE_END&&now>=Date.parse(a.startUtc)&&now<Date.parse(a.endUtc),'supervisor_window');
 ok(FILE_RE.test(a.proxyManifestFilename)&&Array.isArray(a.reviewArtifacts)&&eq(a.reviewArtifacts.map(r=>r.role).sort(),REVIEW_ROLES.slice().sort())&&a.reviewArtifacts.every(r=>exact(r,['role','filename','sha256'])&&FILE_RE.test(r.filename)&&digest(r.sha256))&&new Set(a.reviewArtifacts.map(r=>r.filename)).size===REVIEW_ROLES.length,'supervisor_review_artifacts');
 for(const field of ['approvedDenimArchiveDigests','approvedV4ArchiveDigests'])ok(archiveDigestTuple(a[field]),'supervisor_archive_digest_shape');
 ok(a.approvedDenimArchiveDigests.manifest!==ORIGINAL_FAILED_DENIM_MANIFEST&&a.approvedDenimArchiveDigests.manifest!==DENIM_CONTINUATION_MANIFEST,'supervisor_partial_denim_refused');ok(a.approvedDenimArchiveDigests.manifest===DENIM_FINAL_COMPLETION_MANIFEST,'supervisor_final_completion_manifest_required');ok(Object.keys(DENIM_FINAL_ACTUAL_ARCHIVE).every(k=>a.approvedDenimArchiveDigests[k]===DENIM_FINAL_ACTUAL_ARCHIVE[k]),'supervisor_final_completion_archive_pin');
 return true;
}
export function assembleRunnerAdmission({approval,bootstrap,proxyManifest,proxyReady,proxyReadySHA256,proxyIdentity,anvilIdentity,usdc,denim,v4,now}){
 validateSupervisorApproval(approval,now);const b=validateBootstrapArtifact(bootstrap);ok(b.owner===ACTUAL_BOOTSTRAP_PUBLIC_PIN.owner&&b.probe===ACTUAL_BOOTSTRAP_PUBLIC_PIN.probe&&b.seedDigest===ACTUAL_BOOTSTRAP_PUBLIC_PIN.seedSHA256,'supervisor_frozen_bootstrap_actor');verifyProxyScope(proxyManifest,b);ok(proxyManifest.readyScopeWitness.readinessDigests.bootstrapArtifactSHA256===approval.bootstrapArtifactSHA256&&proxyManifest.readyScopeWitness.readinessDigests.scopeApprovalArtifactSHA256===approval.scopeApprovalArtifactSHA256,'supervisor_ready_scope_digest_binding');minimumProxyOrigins(proxyManifest);verifyProxyReady(proxyReady,approval.proxyManifestSHA256);
 ok(digest(proxyReadySHA256)&&proxyIdentity&&anvilIdentity&&proxyIdentity.pid!==anvilIdentity.pid&&proxyIdentity.uid===anvilIdentity.uid&&anvilIdentity.exeBytes===PIN.bytes&&anvilIdentity.exeSHA256===PIN.sha&&proxyIdentity.exeBytes===approval.nodeExecutablePin.bytes&&proxyIdentity.exeSHA256===approval.nodeExecutablePin.sha,'supervisor_process_pin');
 verifyProcessSnapshot(proxyIdentity,proxyIdentity);verifyProcessSnapshot(anvilIdentity,anvilIdentity);
 ok(usdc&&denim&&v4&&usdc.archiveResultSHA256&&denim.archiveResultSHA256===approval.approvedDenimArchiveDigests.rr&&v4.archiveResultSHA256===approval.approvedV4ArchiveDigests.rr,'supervisor_actual_typed_witness');
 const beneficiary=denim.feeAccounts?.local_beneficiary;ok(beneficiary?.address===ZERO&&beneficiary.nonce==='8'&&eq(beneficiary.codeIdentity,{code:'0x'})&&beneficiary.feeCreditObserved===false,'supervisor_historical_beneficiary_nonce8_required');
 const proof=approval.reviewArtifacts.find(r=>r.role==='source-review'),miner=approval.reviewArtifacts.find(r=>r.role==='miner-startup-review');
 return {schemaVersion:1,profile:'first_candidate_exact_local_settlement_v1',productionProxyReady:true,localSettlementReady:true,unresolvedDependencies:[],chainId:8453,localExecutionChainId:31337,parent:{number:FIXED.parentNumber,hash:PARENT,stateRoot:FIXED.parentStateRoot},localSender:b.owner,probeAddress:b.probe,createNonce:0,localMiner:ZERO,startUtc:approval.startUtc,endUtc:approval.endUtc,
 independentReview:{sourceReview:true,opBinaryReview:true,finiteProxyReview:true,usdcRuntimeReview:true,storageScopeReview:true,reviewArtifactSHA256:proof.sha256},
 probeSourceSHA256:PROBE_PIN.sourceSHA,probeCreationKeccak:PROBE_PIN.creationHash,anvilPin:PIN,reviewArtifacts:[...approval.reviewArtifacts,{role:'proxy-ready',filename:READY,sha256:proxyReadySHA256}],proxyManifestFilename:approval.proxyManifestFilename,proxyManifestSHA256:approval.proxyManifestSHA256,
 usdcImplementation:usdc,approvedDenimArchiveDigests:approval.approvedDenimArchiveDigests,approvedV4ArchiveDigests:approval.approvedV4ArchiveDigests,denimTypedBinding:denim,v4TypedBinding:v4,localStartupFlags:redactedSeedFlags(),localStartupFlagsRedacted:true,localWindowApproved:proxyManifest.localWindowApproved===true,localSeedSHA256:b.seedDigest,bootstrapArtifactSHA256:approval.bootstrapArtifactSHA256,minerStartupReviewSHA256:miner.sha256,
 localProcesses:{anvilPid:anvilIdentity.pid,proxyPid:proxyIdentity.pid,anvilStartIdentity:anvilIdentity.startTicks,proxyStartIdentity:proxyIdentity.startTicks,proxyScriptSHA256:approval.proxySourceSHA256,proxyExecutablePin:approval.nodeExecutablePin}};
}
export function validateLocalStartupRead(method,value,b,parentIdentity){
 if(method==='eth_chainId')ok(value==='0x7a69','supervisor_chain');
 else if(method==='eth_accounts')ok(Array.isArray(value)&&value.length===1&&value[0]?.toLowerCase()===b.owner,'supervisor_dev_actor_mismatch');
 else if(method==='eth_getTransactionCount')ok(value==='0x0','supervisor_nonzero_create_nonce');
 else if(method==='anvil_getAutomine')ok(value===false,'supervisor_automine');
 else if(method==='txpool_content')ok(exact(value,['pending','queued'])&&exact(value.pending,[])&&exact(value.queued,[]),'supervisor_nonempty_pool');
 else if(method==='eth_getBlockByNumber')ok(value?.hash===PARENT&&value.number===FIXED.parentHex&&value.stateRoot===FIXED.parentStateRoot&&value.parentHash===FIXED.parentPreviousHash&&parentIdentity===true,'supervisor_parent_header');
 else throw Error('supervisor_method_refused');
 return true;
}
function makeReviewArtifactDrafts({bootstrap,denim,v4,usdc,proxy,scopeApprovalArtifactSHA256,bootstrapArtifactSHA256,sourcePins}){
 ok(proxy?.readyScopeWitness?.independentScopeReviewQualified===true&&proxy.readyPolicyCandidateQualified===true&&proxy.readyScopeWitness.factory.storageWords.length===2&&proxy.readyScopeWitness.startup.predecessorAdmitted===false&&proxy.localMiner===ZERO,'supervisor_review_scope_candidate_required');
 const b=validateBootstrapArtifact(bootstrap),w=proxy.readyScopeWitness;
 const witnessByRole={
  'source-review':{sourcePins,anvilPin:PIN,oneAttempt:true,noPublicExecution:true,unknownDependencyDenied:true},
  'finite-proxy-review':{factory:w.factory,startup:w.startup,factoryProofAdmitted:false,predecessorAdmitted:false,limits:proxy.limits,storageKeys:proxy.storageKeys,localMiner:ZERO},
  'usdc-runtime-witness':usdc,
  'denim-system-witness':denim,
  'v4-state-bitmap-witness':v4,
  'miner-startup-review':{owner:b.owner,probe:b.probe,createNonce:0,publicSeedSHA256:b.seedDigest,localMiner:ZERO,localStartupFlags:redactedSeedFlags(),localStartupFlagsRedacted:true,expectedLocalTestBalanceWei:DENIM.expectedLocalTestBalanceWei,startup:w.startup,actualStartupVerified:false}
 };
 return Object.fromEntries(REVIEW_ROLES.map(role=>[role,{schemaVersion:1,profile:'first_candidate_local_independent_review_artifact_v1',role,parentHash:PARENT,chainId:8453,localExecutionChainId:31337,startUtc:proxy.startUtc,endUtc:proxy.endUtc,sourcePins:structuredClone(sourcePins),bootstrapArtifactSHA256,scopeApprovalArtifactSHA256,denimArchiveDigests:structuredClone(proxy.systemWitness.archiveDigests),witness:structuredClone(witnessByRole[role]),independentlyReviewed:false,executionAuthorized:false}]));
}
export function validateIndependentReviewArtifact(actual,draft){
 ok(draft?.independentlyReviewed===false&&draft.executionAuthorized===false&&eq(actual,{...draft,independentlyReviewed:true}),'supervisor_independent_review_artifact_content');
 return true;
}
export function buildIndependentReviewArtifactCandidates(input){
 ok(exact(input,['bootstrapArtifactSHA256','denimArchiveDigests','scopeApprovalArtifactSHA256']),'supervisor_review_candidate_input_scope');
 const out=buildOfflineApprovalCandidate(input);
 ok(out.independentReviewCandidates!==null,'supervisor_review_scope_candidate_required');
 return {filenames:SUPERVISOR_REVIEW_FILENAMES,drafts:out.independentReviewCandidates};
}
export function buildOfflineApprovalCandidate(input={}){
 ok(input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).every(k=>['bootstrapArtifactSHA256','denimArchiveDigests','reviewDigests','scopeApprovalArtifactSHA256'].includes(k)),'supervisor_builder_input_scope');
 const {bootstrapArtifactSHA256=null,denimArchiveDigests=null,reviewDigests=null,scopeApprovalArtifactSHA256=null}=input;
 const usdc=readActualUsdcBinding(),v4=readActualV4Binding(),predecessor=readFailedDenimPredecessor(),secondPredecessor=readFailedDenimContinuation().summary,runnerSecondPredecessor=readFailedDenimContinuationPredecessor();
 ok(runnerSecondPredecessor.archiveResultSHA256===secondPredecessor.archiveDigests.rr&&runnerSecondPredecessor.requests===27&&runnerSecondPredecessor.observedZeroBeneficiaryNonce==='8'&&runnerSecondPredecessor.observedZeroBeneficiaryCode==='0x','supervisor_second_terminal_cross_binding');
 const approvedV4ArchiveDigests=Object.fromEntries(['manifest','rg','rr','jg','jr'].map(k=>[k,ACTUAL_V4_PIN[k]]));
 const sourcePins={supervisorSourceSHA256:sha(readFileSync(SELF)),runnerSourceSHA256:sha(readFileSync(RUNNER)),proxySourceSHA256:sha(readFileSync(PROXY))};
 ok(sourcePins.runnerSourceSHA256===CONTINUATION_SETTLEMENT_RUNNER_PIN.sha256,'supervisor_continuation_runner_source_required');
 const pending=[];let bootstrap=null,denim=null,proxy=null,approval=null,scopeReviewCandidate=null;
 if(bootstrapArtifactSHA256===null)pending.push('actual_bootstrap_artifact_digest_required');
 else {ok(bootstrapArtifactSHA256===ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256,'supervisor_bootstrap_digest');bootstrap=JSON.parse(safeFile(p(BOOTSTRAP_RESULT),bootstrapArtifactSHA256));const b=validateBootstrapArtifact(bootstrap);ok(b.owner===ACTUAL_BOOTSTRAP_PUBLIC_PIN.owner&&b.probe===ACTUAL_BOOTSTRAP_PUBLIC_PIN.probe&&b.seedDigest===ACTUAL_BOOTSTRAP_PUBLIC_PIN.seedSHA256,'supervisor_frozen_bootstrap_actor');}
 if(denimArchiveDigests===null)pending.push('actual_denim_terminal9_plus_terminal27_plus_final5_combined35_roles_required');
 else {ok(archiveDigestTuple(denimArchiveDigests)&&Object.keys(DENIM_FINAL_ACTUAL_ARCHIVE).every(k=>denimArchiveDigests[k]===DENIM_FINAL_ACTUAL_ARCHIVE[k]),'supervisor_denim_final_completion_digests');denim=readApprovedDenimBinding(denimArchiveDigests);}
 if(scopeApprovalArtifactSHA256!==null)ok(digest(scopeApprovalArtifactSHA256)&&bootstrap!==null&&denim!==null,'supervisor_scope_approval_requires_actual_inputs');else pending.push('independent_ready_scope_artifact_digest_required');
 if(bootstrap&&denim)scopeReviewCandidate=buildReadyScopeReviewCandidate({bootstrapArtifactSHA256,denimArchiveDigests});
 if(bootstrap){
  const readiness=scopeApprovalArtifactSHA256===null?null:{bootstrapArtifactSHA256,scopeApprovalArtifactSHA256};
  proxy=buildProxyManifest(bootstrap.owner,bootstrap.probe,denim?denimArchiveDigests:null,readiness);
  if(!proxy.productionProxyReady||!proxy.localSettlementReady||proxy.unresolvedDependencies.length||proxy.localWindowApproved!==true)pending.push('canonical_proxy_scope_not_ready');
 }
 let reviewArtifacts=null,independentReviewCandidates=null;
 if(proxy&&scopeApprovalArtifactSHA256!==null)independentReviewCandidates=makeReviewArtifactDrafts({bootstrap,denim,v4,usdc,proxy,scopeApprovalArtifactSHA256,bootstrapArtifactSHA256,sourcePins});
 if(reviewDigests===null)pending.push('independent_review_artifact_digests_required');
 else {
  ok(exact(reviewDigests,REVIEW_ROLES)&&Object.values(reviewDigests).every(digest)&&independentReviewCandidates!==null,'supervisor_review_digest_scope');
  reviewArtifacts=REVIEW_ROLES.map(role=>{const filename=SUPERVISOR_REVIEW_FILENAMES[role],sha256=reviewDigests[role];validateIndependentReviewArtifact(JSON.parse(safeFile(p(filename),sha256)),independentReviewCandidates[role]);return {role,filename,sha256};});
 }
 if(!SUPERVISOR_ENABLED||!EXECUTION_ADMISSION_ENABLED)pending.push('execution_revision_not_admitted');
 // Build the exact typed static candidate, even when closed, only after all
 // source/actual archive/independent-artifact inputs exist. No process values
 // and no endpoint/seed plaintext are ever accepted or materialized here.
 if(bootstrap&&denim&&proxy&&reviewArtifacts&&scopeApprovalArtifactSHA256!==null){
  const nodeRaw=readFileSync(process.execPath);
  approval={schemaVersion:1,profile:'first_candidate_local_supervisor_approval_v1',...sourcePins,nodeExecutablePin:{sha:sha(nodeRaw),bytes:nodeRaw.length},anvilPin:PIN,startUtc:proxy.startUtc,endUtc:proxy.endUtc,bootstrapArtifactSHA256,scopeApprovalArtifactSHA256,proxyManifestFilename:CANONICAL_PROXY_MANIFEST_FILENAME,proxyManifestSHA256:manifestSHA256(proxy),approvedDenimArchiveDigests:denimArchiveDigests,approvedV4ArchiveDigests,reviewArtifacts};
 }
 return {schemaVersion:1,profile:'first_candidate_local_supervisor_offline_approval_candidate_v1',admitted:false,pending,sourcePins,actualUsdcIdentity:usdc,actualV4Binding:v4,actualDenimPredecessor:predecessor,actualDenimSecondPredecessor:secondPredecessor,actualDenimBinding:denim,bootstrapPublicActor:bootstrap?validateBootstrapArtifact(bootstrap):null,readyScopeReviewCandidate:scopeReviewCandidate,independentReviewCandidates,proxyManifest:proxy,proxyManifestSHA256:proxy?manifestSHA256(proxy):null,proxyManifestBytes:proxy?manifestBytes(proxy).toString('utf8'):null,staticApprovalCandidate:approval,staticApprovalCandidateSHA256:approval?sha(encode(approval)):null,staticApprovalCandidateBytes:approval?encode(approval).toString('utf8'):null};
}
function safeFile(path,expectedSHA,max=16*1024*1024){
 const s=lstatSync(path);ok(s.isFile()&&!s.isSymbolicLink()&&s.size<=max,'supervisor_file_type');const raw=readFileSync(path);ok(sha(raw)===expectedSHA,'supervisor_file_pin');return raw;
}
function writeExclusive(path,raw){
 const fd=openSync(path,'wx',0o600);try{writeFileSync(fd,raw);fsyncSync(fd);}finally{closeSync(fd);}
}
const encode=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const now=()=>Date.now(),wait=ms=>new Promise(r=>setTimeout(r,ms));
function getSockets(){return {tcp4:readFileSync('/proc/net/tcp','utf8'),tcp6:readFileSync('/proc/net/tcp6','utf8')};}
function identity(pid){
 const root='/proc/'+pid,s=statSync(root+'/exe'),r=readFileSync(root+'/stat','utf8');return {pid,uid:statSync(root).uid,startTicks:r.slice(r.lastIndexOf(')')+2).split(' ')[19],exeDev:String(s.dev),exeInode:String(s.ino),exeBytes:s.size,exeSHA256:sha(readFileSync(root+'/exe'))};
}
function guard(id,port){
 verifyProcessSnapshot(id,identity(id.pid));
 const root='/proc/'+id.pid+'/fd',links=readdirSync(root).flatMap(n=>{try{return [readlinkSync(root+'/'+n)]}catch{return []}});
 verifyListenerSnapshot({...getSockets(),links,port});
}
function safeNodePin(binary,pin){
 const s=lstatSync(binary);ok(s.isFile()&&!s.isSymbolicLink()&&s.size===pin.bytes&&(s.mode&0o022)===0,'supervisor_binary_file');ok(sha(readFileSync(binary))===pin.sha,'supervisor_binary_digest');
 return s;
}
function childEnv(path,kind,endpoint){
 const env={HOME:join(path,'home'),XDG_CONFIG_HOME:join(path,'config'),XDG_CACHE_HOME:join(path,'cache'),XDG_DATA_HOME:join(path,'data'),TMPDIR:join(path,'tmp'),LANG:'C'};
 if(kind==='proxy')env.BASE_RPC_URL=endpoint;
 checkChildEnvironmentKeys(kind,Object.keys(env));return env;
}
function startChild(binary,args,environment,cwd,capture){
 const child=spawn(binary,args,{shell:false,cwd,env:environment,stdio:['ignore',capture?'pipe':'ignore','ignore']});
 const state={child,output:[],length:0,overflow:false,spawnError:false,id:null,exit:null,streamsClosed:false};child.on('close',()=>{state.streamsClosed=true;});child.on('error',()=>{state.spawnError=true;});child.on('exit',(code,signal)=>{state.exit={code,signal};});
 if(capture)child.stdout.on('data',chunk=>{state.length+=chunk.length;if(state.length>MAX_LOG){state.overflow=true;child.stdout.destroy();}else state.output.push(chunk);});
 return state;
}
export function screenChildStdout(raw,forbidden=[]){
 ok(typeof raw==='string'&&Array.isArray(forbidden)&&forbidden.every(x=>typeof x==='string'&&x.length>0&&!raw.includes(x))&&!/(?:https?:\/\/base-mainnet\.g\.alchemy\.com|\b(?:mnemonic|private.?key|api.?key|authorization|bearer)\s*[:=])/i.test(raw),'supervisor_sensitive_stdout');
 // Scan each decoded JSON string token independently, including object keys
 // and even overwritten duplicate keys. Escaped credentials cannot bypass
 // the raw-byte filter or evade detection by JSON.parse overwriting a key.
 for(const token of raw.match(/"(?:\\.|[^"\\])*"/g)??[]){
  let decoded;try{decoded=JSON.parse(token);}catch{continue;}
  if(typeof decoded==='string')ok(forbidden.every(x=>!decoded.includes(x))&&!/(?:https?:\/\/base-mainnet\.g\.alchemy\.com|\b(?:mnemonic|private.?key|api.?key|authorization|bearer)\s*[:=])/i.test(decoded),'supervisor_sensitive_stdout');
 }
 return true;
}
function lines(state,forbidden=[],requireComplete=false){
 ok(!state.overflow&&!state.spawnError,'supervisor_child_output_withheld');
 let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(state.output));}catch{throw Error('supervisor_child_output_invalid_utf8');}
 if(requireComplete)ok(state.streamsClosed&&raw.endsWith('\n'),'supervisor_child_output_incomplete');
 screenChildStdout(raw,forbidden);
 return raw.slice(0,raw.lastIndexOf('\n')+1).split('\n').filter(Boolean).map(x=>{const parsed=JSON.parse(x);ok(JSON.stringify(parsed)===x,'supervisor_child_output_noncanonical');return parsed;});
}
function identifyChild(state,binaryStat,pin){
 state.binaryStat=binaryStat;state.pin=pin;
 if(state.id)return state.id;
 if(!Number.isSafeInteger(state.child.pid))return null;
 try{const x=identity(state.child.pid);if(x.uid===process.getuid()&&x.exeDev===String(binaryStat.dev)&&x.exeInode===String(binaryStat.ino)&&x.exeBytes===pin.bytes&&x.exeSHA256===pin.sha){state.id=x;return x;}}catch{}
 return null;
}
async function waitStarted(state,stat,pin,port,deadline){
 while(now()<deadline){ok(!state.spawnError&&!state.exit,'supervisor_child_ended');
  const id=identifyChild(state,stat,pin);if(id){try{if(port)guard(id,port);return id;}catch{}}
  await wait(50);
 }throw Error('supervisor_child_start_timeout');
}
async function waitStreams(state,deadline){while(now()<deadline&&!state.streamsClosed)await wait(10);ok(state.streamsClosed,'supervisor_child_stream_close_unconfirmed');}
async function stopOwned(state,deadline){
 if(!state||state.exit)return;
 if(!state.id&&state.binaryStat&&state.pin)identifyChild(state,state.binaryStat,state.pin);ok(state.id,'supervisor_unidentified_process');verifyProcessSnapshot(state.id,identity(state.id.pid));state.child.kill('SIGTERM');
 while(now()<deadline&&!state.exit)await wait(50);
 if(!state.exit){verifyProcessSnapshot(state.id,identity(state.id.pid));state.child.kill('SIGKILL');const stop=now()+1500;while(now()<stop&&!state.exit)await wait(50);}
 ok(state.exit,'supervisor_process_exit_unconfirmed');
}
async function readLocal(method,params,id,proxy,deadline){
 ok(now()<deadline,'supervisor_local_read_deadline');guard(id,38552);guard(proxy,38551);ok(now()<deadline,'supervisor_local_read_deadline');
 const payload=Buffer.from(JSON.stringify({jsonrpc:'2.0',id:1,method,params}));
 const raw=await new Promise((resolve,reject)=>{
  let done=false,timer,req;const fail=()=>{if(done)return;done=true;clearTimeout(timer);req?.destroy();reject(Error('supervisor_local_read_failed'));};
  req=http.request({host:'127.0.0.1',port:38552,agent:false,method:'POST',path:'/',headers:{'content-type':'application/json','content-length':String(payload.length),connection:'close'}},res=>{
   res.on('error',fail);res.on('aborted',fail);if(res.statusCode!==200){res.destroy();fail();return;}
   let n=0;const chunks=[];res.on('data',c=>{if(done)return;n+=c.length;if(n>2*1024*1024){res.destroy();fail();return;}chunks.push(c);});
   res.on('end',()=>{if(done)return;try{const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));ok(exact(x,['jsonrpc','id','result'])&&x.jsonrpc==='2.0'&&x.id===1,'rpc');done=true;clearTimeout(timer);resolve(x.result);}catch{fail();}});
  });req.on('error',fail);timer=setTimeout(fail,Math.max(1,Math.min(2500,deadline-now())));req.end(payload);
 });
 ok(now()<deadline,'supervisor_local_read_deadline');guard(id,38552);guard(proxy,38551);ok(now()<deadline,'supervisor_local_read_deadline');return raw;
}
async function runtime(approvalFile,approvalSHA){
 // Must stay closed in this revision. New reviewed source hashes and a ready
 // independently reviewed proxy+runner are required before enabling.
 ok(SUPERVISOR_ENABLED&&EXECUTION_ADMISSION_ENABLED,'supervisor_execution_revision_not_admitted');
 ok(process.platform==='linux'&&typeof process.getuid==='function','supervisor_linux_required');
 const raw=safeFile(approvalFile,approvalSHA,1024*1024),approval=JSON.parse(raw);
 validateSupervisorApproval(approval,now());
 for(const [path,digest] of [[SELF,approval.supervisorSourceSHA256],[RUNNER,approval.runnerSourceSHA256],[PROXY,approval.proxySourceSHA256]])safeFile(path,digest);
 const bootRaw=safeFile(p(BOOTSTRAP_RESULT),approval.bootstrapArtifactSHA256),bootstrap=JSON.parse(bootRaw),b=validateBootstrapArtifact(bootstrap);
 ok(now()-statSync(p(BOOTSTRAP_RESULT)).mtimeMs>=0&&now()-statSync(p(BOOTSTRAP_RESULT)).mtimeMs<MAX_BOOTSTRAP_AGE,'supervisor_bootstrap_age');
 const privateSeed=lstatSync(SEED_FILE);ok(privateSeed.isFile()&&!privateSeed.isSymbolicLink()&&privateSeed.uid===process.getuid()&&(privateSeed.mode&0o777)===0o600&&privateSeed.size<=20,'supervisor_seed_file');
 const seed=readFileSync(SEED_FILE,'utf8');ok(seedValid(seed)&&sha(Buffer.from(seed))===b.seedDigest,'supervisor_seed_digest');
 const proxyRaw=safeFile(p(approval.proxyManifestFilename),approval.proxyManifestSHA256),proxyManifest=JSON.parse(proxyRaw);
 const canonicalProxy=buildProxyManifest(b.owner,b.probe,approval.approvedDenimArchiveDigests,{bootstrapArtifactSHA256:approval.bootstrapArtifactSHA256,scopeApprovalArtifactSHA256:approval.scopeApprovalArtifactSHA256});ok(manifestBytes(canonicalProxy).equals(proxyRaw),'supervisor_canonical_proxy_scope_mismatch');verifyProxyScope(proxyManifest,b);
 const usdc=readActualUsdcBinding(),denim=readApprovedDenimBinding(approval.approvedDenimArchiveDigests),v4=readApprovedV4Binding(approval.approvedV4ArchiveDigests);
 const reviewDrafts=makeReviewArtifactDrafts({bootstrap,denim,v4,usdc,proxy:proxyManifest,scopeApprovalArtifactSHA256:approval.scopeApprovalArtifactSHA256,bootstrapArtifactSHA256:approval.bootstrapArtifactSHA256,sourcePins:{supervisorSourceSHA256:approval.supervisorSourceSHA256,runnerSourceSHA256:approval.runnerSourceSHA256,proxySourceSHA256:approval.proxySourceSHA256}});
 for(const r of approval.reviewArtifacts){ok(r.filename===SUPERVISOR_REVIEW_FILENAMES[r.role],'supervisor_review_filename');validateIndependentReviewArtifact(JSON.parse(safeFile(p(r.filename),r.sha256)),reviewDrafts[r.role]);}
 const bin=safeNodePin(ANVIL,PIN);verifyBinaryBytes(readFileSync(ANVIL));const node=safeNodePin(process.execPath,approval.nodeExecutablePin);
 // Never read or interpolate the endpoint before the admission gate.
 const endpoint=process.env.BASE_RPC_URL;ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]{8,128}$/.test(endpoint),'supervisor_proxy_endpoint');
 const endpointKey=endpoint.slice('https://base-mainnet.g.alchemy.com/v2/'.length),forbidden=[endpoint,endpointKey,seed];
 ok(!Object.keys(process.env).some(k=>/^(?:https?_proxy|all_proxy|node_options|node_use_env_proxy|global_agent_http_proxy)$/i.test(k)),'supervisor_parent_environment');
 verifyPortsVacant(...Object.values(getSockets()));
 ok([MARKER,READY,ADMISSION,RESULT,AUDIT,JOURNAL+'.journal.jsonl'].every(n=>!existsSync(p(n))),'supervisor_attempt_already_exists');
 writeExclusive(p(MARKER),encode({schemaVersion:1,profile:approval.profile,approvalSHA256:approvalSHA,startedAt:new Date().toISOString(),parent:PARENT,seedSHA256:b.seedDigest}));
 const work=join(tmpdir(),'first-candidate-local-supervisor-20270101');mkdirSync(work,{mode:0o700});
 for(const kind of ['proxy','anvil','runner']){const sub=join(work,kind);mkdirSync(sub,{mode:0o700});for(const n of ['home','config','cache','data','tmp'])mkdirSync(join(sub,n),{mode:0o700});}
 let proxy,anvil,runner,proxyReady,childResult=null,failure=null,postflight=null,runnerStatus=null;const cleanupBlockers=[];const deadline=Math.min(now()+470000,Date.parse(approval.endUtc));
 try{
  proxy=startChild(process.execPath,[PROXY,'--run',p(approval.proxyManifestFilename),approval.proxyManifestSHA256,p(AUDIT)],childEnv(join(work,'proxy'),'proxy',endpoint),join(work,'proxy'),true);
  const proxyId=await waitStarted(proxy,node,approval.nodeExecutablePin,38551,Math.min(now()+60000,deadline-40000));
  while(now()<deadline-40000&&!proxyReady){guard(proxyId,38551);const found=lines(proxy,forbidden);if(found.length){ok(found.length===1,'supervisor_proxy_ready_sequence');proxyReady=found[0];verifyProxyReady(proxyReady,approval.proxyManifestSHA256);}else await wait(50);}
  ok(proxyReady,'supervisor_proxy_ready_missing');const readyBytes=encode(proxyReady);writeExclusive(p(READY),readyBytes);
  const flags=hypotheticalSeedFlags(seed).fork;
  anvil=startChild(ANVIL,flags,childEnv(join(work,'anvil'),'anvil'),join(work,'anvil'),false);
  const anvilId=await waitStarted(anvil,bin,PIN,38552,Math.min(now()+30000,deadline-40000));
  // Inspect only in memory; never retain process argv or seed plaintext.
  verifyForkArgv(readFileSync('/proc/'+anvilId.pid+'/cmdline','utf8').split('\0').filter(Boolean).slice(1),seed);
  for(const [method,params] of [['eth_chainId',[]],['eth_accounts',[]],['eth_getTransactionCount',[b.owner,'latest']],['anvil_getAutomine',[]],['txpool_content',[]]]){
   validateLocalStartupRead(method,await readLocal(method,params,anvilId,proxyId,deadline-30000),b,false);
  }
  // Exact local header reconstruction and identity/parity are mandatory in
  // existing runner before any send; supervisor's additional reads stop here.
  const admission=assembleRunnerAdmission({approval,bootstrap,proxyManifest,proxyReady,proxyReadySHA256:sha(readyBytes),proxyIdentity:proxyId,anvilIdentity:anvilId,usdc,denim,v4,now:now()});
  const admissionRaw=encode(admission),admissionSHA=sha(admissionRaw);writeExclusive(p(ADMISSION),admissionRaw);
  validateAdmission(admission,admissionSHA,admissionRaw,now());
  guard(anvilId,38552);guard(proxyId,38551);
  verifyForkArgv(readFileSync('/proc/'+anvilId.pid+'/cmdline','utf8').split('\0').filter(Boolean).slice(1),seed);
  runner=startChild(process.execPath,[RUNNER,'--run',p(ADMISSION),admissionSHA,p(JOURNAL)],childEnv(join(work,'runner'),'runner'),join(work,'runner'),true);
  await waitStarted(runner,node,approval.nodeExecutablePin,null,Math.min(now()+10000,deadline-20000));
  while(now()<deadline-20000&&!runner.exit){guard(anvilId,38552);guard(proxyId,38551);ok(!runner.overflow,'supervisor_runner_output_cap');await wait(50);}
  ok(runner.exit,'supervisor_runner_deadline');runnerStatus=runner.exit;
  validateRunnerExit(runnerStatus);await waitStreams(runner,deadline-20000);const rows=lines(runner,forbidden,true);ok(rows.length===1,'supervisor_runner_result_missing');validateRunnerOutput(rows[0]);childResult=rows[0];
 }catch(e){failure=/^[a-z0-9_]{1,100}$/.test(e?.message??'')?e.message:'supervisor_failed';}
 finally{
  // Always terminate runner first, then node, then allow the proxy's final
  // canonical header postflight. Never make an extra direct origin.
  try{await stopOwned(runner,Math.min(now()+1500,deadline));}catch(e){cleanupBlockers.push({phase:'runner',reason:e?.message==='supervisor_unidentified_process'?'supervisor_unidentified_process':'supervisor_runner_cleanup_withheld'});failure=failure??'supervisor_runner_cleanup_withheld';}
  try{await stopOwned(anvil,Math.min(now()+1500,deadline));}catch(e){cleanupBlockers.push({phase:'anvil',reason:e?.message==='supervisor_unidentified_process'?'supervisor_unidentified_process':'supervisor_anvil_cleanup_withheld'});failure=failure??'supervisor_anvil_cleanup_withheld';}
  try{await stopOwned(proxy,deadline);if(proxy){await waitStreams(proxy,deadline);const r=lines(proxy,forbidden,true);if(r.length===2)postflight=r[1];verifyProxyPostflight(postflight,proxyManifest);}}catch(e){cleanupBlockers.push({phase:'proxy',reason:e?.message==='supervisor_unidentified_process'?'supervisor_unidentified_process':'supervisor_proxy_cleanup_withheld'});failure=failure??'supervisor_proxy_cleanup_withheld';}
  try{verifyPortsVacant(...Object.values(getSockets()));}catch{cleanupBlockers.push({phase:'ports',reason:'supervisor_port_cleanup_withheld'});failure=failure??'supervisor_port_cleanup_withheld';}
  // Never erase partial archive evidence. Remove only dedicated local
  // temp node/cache directories, not retained audit, marker or seed.
  if([proxy,anvil,runner].every(x=>!x||x.exit))rmSync(work,{recursive:true,force:true});
 }
 const result={schemaVersion:1,profile:'first_candidate_local_supervisor_result_v1',approvalSHA256:approvalSHA,parent:PARENT,completedWithoutSupervisorFailure:failure===null,failure,cleanupBlockers,runnerStatus,runnerResult:failure?null:childResult,proxyPostflight:postflight,localSettlementEvidenceOnly:true,executionAdmitted:false,allInProfitVerified:false,productionEligible:false};
 writeExclusive(p(RESULT),encode(result));process.stdout.write(JSON.stringify(result)+'\n');if(failure)process.exitCode=1;
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 if(process.argv.length===3&&process.argv[2]==='--plan')process.stdout.write(JSON.stringify({enabled:SUPERVISOR_ENABLED,runnerEnabled:EXECUTION_ADMISSION_ENABLED,runner:CONTINUATION_SETTLEMENT_RUNNER_PIN,tentativeLocalWindow:TENTATIVE_SUPERVISOR_WINDOW,denimContinuationManifest:DENIM_CONTINUATION_MANIFEST,denimFinalCompletionManifest:DENIM_FINAL_COMPLETION_MANIFEST,noLaunch:true,parent:PARENT,proxyPort:38551,localPort:38552,seedFlags:redactedSeedFlags(),requiresIndependentReview:true})+'\n');
 else if(process.argv.length===5&&process.argv[2]==='--run'&&digest(process.argv[4]))runtime(process.argv[3],process.argv[4]).catch(()=>{console.error('local_supervisor_unavailable');process.exitCode=1;});
 else process.exitCode=1;
}
