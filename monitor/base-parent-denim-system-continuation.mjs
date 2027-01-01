// Continuation of the exact failed parent Denim identity study. No retry of
// original code/header cohort; only fixed chain/header/slot recheck and 26
// previously unrequested origins. No execution/settlement/profit admission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {keccak256,concat,toBeHex,encodeRlp} from 'ethers';
import {readVerifiedEvidence as replayOriginal} from './base-parent-denim-system-identity-runner.mjs';
import {validateIdentityResult as validateOriginal} from './base-parent-denim-system-identity.mjs';
export const PREFIX='base-2027-01-01-parent-denim-system-continuation-';
export const START='2027-01-01T02:35:00.000Z',END='2027-01-01T03:05:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:29,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:240000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=structuredClone;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url)),E='../docs/evidence/';
const OLD=Object.freeze({prefix:'base-2027-01-01-parent-denim-system-identity-',manifest:'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528',rg:'77adefc2ef2e2dd23588e7387043939302f305dd94ace6906dd3c647f9e8f4a9',rr:'d37f1737e6fb2f14e1b912be65b419b52d05939dd4cf192cbcc21af6f8e28079',jg:'b1bfe97f0e6afad0dba06a02b93e1e360cb57d225692c8bfe8bfbdc2cd14c6a1',jr:'f2f4917e02119ed3517c891f464033fa044861e6660a5b90856852bd288139bb'});
const OLD_PINS={'./base-parent-denim-system-identity.mjs':'af63cbeca757b467721ae399e66664fbc36f04f8cc8639652870e52dac98d284','./base-parent-denim-system-identity-runner.mjs':'b8593d7566b990996c2a700878854a9332408c64f09ffb825f5d1e028470f8aa'};
const STATIC_PATH=E+'base-2027-01-01-l1block-denim-mainnet-source-pins.json';
const STATIC_SHA='10b61999b66b9d05b03b290127b6470d85e2720ba8cad0a6f47eece1d9ebabae';
const IMPL='0x8bde8f549f56d405f07e1aa15df9e1fc69839881';
const EXPECTED={implementationAddress:IMPL,runtimeBytes:1813,runtimeSHA256:'06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8',runtimeKeccak:'0x3828c878b385799d77f7a600108743e04ec8f049bfc778ecd3941c86cf0164bb'};
const H={number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',stateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b'};
const WORD='0x'+'0'.repeat(24)+IMPL.slice(2);
const BT='0x4200000000000000000000000000000000000030',L1='0x4200000000000000000000000000000000000015';
const BASE_FEE='0x4200000000000000000000000000000000000019',L1_FEE='0x420000000000000000000000000000000000001a',OP_FEE='0x420000000000000000000000000000000000001b',COINBASE='0x0000000000000000000000000000000000000000';
const SENDER='0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001',TX_TIME=1798676110,EXPECTED_PHASE=600;
const FALSE_FLAGS=Object.freeze({transactionPrestateVerified:false,transactionBodyRootVerified:false,fullStateVerified:false,storageProofVerified:false,systemDepositsExecuted:false,localFeeAccountingExecuted:false,actualSystemDepositIdentityVerified:false,settlementVerified:false,executionAdmitted:false,allInProfitVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
const f=n=>new URL(E+OLD.prefix+n,import.meta.url);
const OLD_MANIFEST_BYTES=read(E+OLD.prefix+'manifest.json');ok(sha(OLD_MANIFEST_BYTES)===OLD.manifest,'old_manifest_digest');const M=JSON.parse(OLD_MANIFEST_BYTES);
ok(M.requests.length===35&&M.parent.hash===H.hash&&M.addresses.l1Block===L1&&M.requests[8].role==='l1_block_implementation_slot'&&M.requests[9].role==='l1_block_bound_code','old_scope');
const plan=[{...M.requests[0],previousOrigin:1,recheck:true},{...M.requests[1],previousOrigin:2,recheck:true},{...M.requests[8],role:'l1_block_implementation_slot_recheck',previousOrigin:9,recheck:true},...M.requests.slice(9).map(s=>({...s,params:s.id===10?[IMPL,s.params[1]]:s.params,previousOrigin:s.id,recheck:false}))].map((r,i)=>({...r,id:i+1}));
ok(plan.length===29&&plan[3].params[0]===IMPL&&plan[28].role==='post_header','continuation_scope');
let prior=null;
export function verifyPrior(now=Date.now()){
 for(const [n,h] of Object.entries(OLD_PINS))ok(sha(read(n))===h,'old_source_changed');
 ok(sha(read(E+OLD.prefix+'manifest.json'))===OLD.manifest&&sha(read(E+OLD.prefix+'result.json.gz'))===OLD.rg&&sha(read(E+OLD.prefix+'journal.jsonl.gz'))===OLD.jg,'old_archive_changed');
 const stat=read(STATIC_PATH);ok(sha(stat)===STATIC_SHA,'official_source_digest');const source=JSON.parse(stat);
 ok(source.sourceType==='official_base_denim_deployment_artifact_static_source_only'&&source.chainId===8453&&source.historicalParentHash===H.hash&&source.repository?.deploymentCommit==='2fc0b913ca1d8601b6bc7a3ce1dfcc01ee5ccc60'&&source.files?.deploymentRecord?.sha256==='698d3d93a4047e04ae4670bceabda07fbc55327827e1ed71131c539dae31945a'&&source.expected&&Object.entries(EXPECTED).every(([k,v])=>source.expected[k]===v)&&source.expected.creationBytes===1845&&source.expected.creationSHA256==='e04a555f1e67bbc8447dca92f32c7020a55da918da84f2d9489296cfc6059a27'&&source.expected.runtimeOffset===32,'official_source_scope');
 const terminal=source.priorTerminalArchive;
 ok(terminal.manifestSHA256===OLD.manifest&&terminal.resultGzipSHA256===OLD.rg&&terminal.resultRawSHA256===OLD.rr&&terminal.journalGzipSHA256===OLD.jg&&terminal.journalRawSHA256===OLD.jr&&terminal.observedSlot===WORD&&terminal.terminalRole==='l1_block_implementation_slot'&&terminal.origins===9&&terminal.expectedOldJovianImplementation===M.addresses.l1BlockImplementation,'official_prior_terminal_scope');
 if(!prior){
  const a=replayOriginal(f('result.json.gz'),OLD.rg,OLD.rr,f('journal.jsonl.gz'),OLD.jg,OLD.jr);
  ok(a.fixture===false&&a.sourceType==='historical_parent_denim_system_identity_reference'&&a.requests===9&&a.manifestSHA256===OLD.manifest&&eq(a.failure,{id:9,role:'l1_block_implementation_slot',reason:'implementation_slot_mismatch'})&&a.projection.canonicalRecheckMatched===false&&a.projection.projectionRows===null&&a.parent.hash===H.hash,'original_terminal_scope');
  for(const [i,r] of a.journal.entries()){const s=M.requests[i];ok(r.id===i+1&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params)&&Object.hasOwn(r,'result'),'original_journal_scope');}
  ok(a.journal[8].result===WORD,'original_observed_implementation');
  const validatedRows={};
  for(let i=0;i<8;i++)validatedRows[a.journal[i].role]=validateOriginal(i+1,a.journal[i].result);
  validatedRows.l1_block_implementation_slot={address:IMPL,word:WORD};
  prior={oldFinishedAt:a.finishedAt,oldFailure:clone(a.failure),oldJournalSHA256:a.journalSHA256,observedL1BlockImplementation:IMPL,observedL1BlockImplementationWord:WORD,validatedRows};
 }
 ok(Date.parse(prior.oldFinishedAt)+LIMITS.minPaceMs<=now,'prior_terminal_pace');
 return clone(prior);
}
export function buildManifest(){
 const p=verifyPrior(Date.parse(START));
 return {schemaVersion:1,profile:'parent_denim_failed_scope_fixed_29_origin_continuation_v1',purpose:'Continue only original unrequested rows10–35 after chain, exact parent and observed implementation slot recheck; new source-bound code fingerprint. Historical observations only.',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:clone(LIMITS),parent:clone(H),priorTerminal:{archive:clone(OLD),failure:p.oldFailure,finishedAt:p.oldFinishedAt,reachedOrigins:9,observedImplementation:p.observedL1BlockImplementation,observedImplementationWord:p.observedL1BlockImplementationWord,journalSHA256:p.oldJournalSHA256},officialL1BlockSource:{file:'base-2027-01-01-l1block-denim-mainnet-source-pins.json',sha256:STATIC_SHA,expected:clone(EXPECTED)},sourcePins:{...OLD_PINS,observer:sha(read('./base-parent-denim-system-continuation.mjs')),runner:sha(read('./base-parent-denim-system-continuation-runner.mjs'))},requests:clone(plan),policy:'No retries or original scope amendment; first three rechecks fixed, only remaining unrequested 26 origins. No address follows provider output. Keep prior 9-origin source mismatch retained; combine source-specific corrected validated observations only if all continuation outputs and both exact headers pass. No local execution, actual system deposit, economic or current admission.',...FALSE_FLAGS};
}
const errors=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','implementation_slot_mismatch','admin_slot_invalid','invalid_code','invalid_quantity','invalid_storage_word','runtime_mismatch','parent_word_invalid','sender_nonce_mismatch','sender_code_nonempty','beneficiary_nonce_nonzero','fee_vault_nonce_invalid','system_state_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(errors.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt,finishedAt,result:r.result};}
function validate(s,raw){
 if(s.id===3){ok(typeof raw==='string'&&raw.toLowerCase()===WORD,'implementation_slot_mismatch');return {address:IMPL,word:WORD};}
 if(s.id===4){ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'invalid_code');const b=Buffer.from(raw.slice(2),'hex'),got={bytes:b.length,sha256:sha(b),keccak:keccak256(raw)};ok(got.bytes===EXPECTED.runtimeBytes&&got.sha256===EXPECTED.runtimeSHA256&&got.keccak===EXPECTED.runtimeKeccak,'runtime_mismatch');return got;}
 return validateOriginal(s.previousOrigin,raw);
}
const padded=(x,n)=>toBeHex(x,n);
function decodeAndDescribe(rows){
 const word=n=>rows['l1_word_'+n].word,buf=n=>Buffer.from(word(n).slice(2),'hex');
 const w0=buf(0),w3=buf(3),w8=buf(8),sequence=w3.readBigUInt64BE(24),senderNonce=BigInt(rows.system_sender_nonce.nonce);
 const fields={l1Number:String(w0.readBigUInt64BE(24)),l1Timestamp:String(w0.readBigUInt64BE(16)),l1Hash:word(2),l1BaseFee:String(BigInt(word(1))),blobBaseFee:String(BigInt(word(7))),baseFeeScalar:w3.readUInt32BE(16),blobBaseFeeScalar:w3.readUInt32BE(20),sequence:String(sequence),batcher:word(4),operatorScalar:w8.readUInt32BE(20),operatorConstant:String(w8.readBigUInt64BE(24)),daFootprintGasScalar:w8.readUInt16BE(18),legacyOverheadWord:word(5)};
 const hashDomain=(domain,inner)=>keccak256(concat([padded(domain,32),keccak256(inner)]));
 const zero='0x',gas='0x0f4240',make=(role,to,sourceHash,data,index,nonce)=>({role,type:'0x7e',from:SENDER,to,sourceHash,mint:'0x0',value:'0x0',gas:'0xf4240',isSystemTx:false,input:data,transactionIndex:index,expectedPreDepositNonce:String(nonce),expectedReceiptVersion:1,conditionalTransactionHash:keccak256(concat(['0x7e',encodeRlp([sourceHash,SENDER,to,zero,zero,gas,zero,data])])),expectedNativeBalanceChangeWei:'0',expectedNonceIncrement:1,executed:false});
 const generated=[1,2].map(j=>{
  const number=Number(BigInt(H.number))+j,seq=sequence+BigInt(j),phase=(EXPECTED_PHASE+j*200)%1000,time=TX_TIME+Math.floor((EXPECTED_PHASE+j*200)/1000);
  const data=concat(['0x3db6be2b',padded(fields.baseFeeScalar,4),padded(fields.blobBaseFeeScalar,4),padded(seq,8),padded(BigInt(fields.l1Timestamp),8),padded(BigInt(fields.l1Number),8),word(1),word(7),word(2),word(4),padded(fields.operatorScalar,4),padded(BigInt(fields.operatorConstant),8),padded(fields.daFootprintGasScalar,2)]);
  ok(data.length===2+178*2,'system_state_invalid');
  const btData=concat(['0x86bdf394',padded(phase,32)]),nonce=senderNonce+2n*BigInt(j-1);
  return {blockNumber:number,localExpectedTimestampSeconds:time,localExpectedMillisPart:phase,expectedL1Sequence:String(seq),transactions:[make('l1_info',L1,hashDomain(1,concat([word(2),padded(seq,32)])),data,0,nonce),make('base_time',BT,hashDomain(3,padded(number,32)),btData,1,nonce+1n)],expectedSystemSenderNonceAfter:String(nonce+2n),expectedSystemSenderNativeBalanceWei:rows.system_sender_balance.balanceWei,localExecutionVerified:false};
 });
 const feeAccounts=Object.fromEntries([['base_fee_vault',BASE_FEE],['l1_fee_vault',L1_FEE],['operator_fee_vault',OP_FEE],['local_beneficiary',COINBASE]].map(([role,address])=>[role,{address,codeIdentity:rows[role+'_code'],...rows[role+'_nonce'],...rows[role+'_balance'],feeCreditObserved:false}]));
 return {l1Fields:fields,generatedConditionalDeposits:generated,feeAccounts,localBeneficiarySourceExpected:COINBASE,localFeeAccountingExecuted:false,notice:'Source-derived envelopes from fixed parent observations only, never signed or sent. Anvil may generate these during separately reviewed local execution; hash and state effects must be checked then. Local block times are proposed 200ms advancement, not actual chain replay.'};
}
export function validateContinuationResult(id,raw){verifyPrior(Date.parse(START));const s=plan[id-1];ok(s?.id===id,'fixed_scope_refused');return validate(s,raw);}
function reduce(j,startedAt,finishedAt,final){
 const p=verifyPrior(Date.parse(START));ok(Array.isArray(j)&&j.length<=29,'journal_scope');ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const rows={};let failure=null,prev=null;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=plan[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{rows[s.role]=validate(s,r.result);}catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'invalid_code'};}
 }
 const full=!failure&&j.length===29&&Object.keys(rows).length===29;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:plan[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:plan[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 let combined=null,conditional=null;
 if(full){
  try{
   combined={...p.validatedRows};
   for(const s of plan.filter(x=>!x.recheck))combined[s.role]=rows[s.role];
   ok(Object.keys(combined).length===35&&eq(combined.chain,rows.chain)&&eq(combined.pre_header,rows.pre_header)&&eq(combined.l1_block_implementation_slot,rows.l1_block_implementation_slot_recheck),'system_state_invalid');
   conditional=decodeAndDescribe(combined);
  }catch{combined=null;conditional=null;failure={id:29,role:'post_header',reason:'system_state_invalid'};}
 }
 return {failure,next:!full&&!failure?clone(plan[j.length]):null,projection:{canonicalRecheckMatched:full&&!failure,plannedNewOrigins:29,rawRetainedNewOrigins:j.length,originalTerminalOrigins:9,uniqueOriginalRolesCombined:full&&!failure?35:0,originalMismatchPreserved:true,projectionRows:full&&!failure?rows:null,combinedProjectionRows:combined,conditionalSystemDeposits:conditional,interpretation:'Original terminal failure remains unchanged; source-pinned correction plus new fixed storage/native observations and explicit rechecks. Source-derived conditional local deposits only. No storage proof, local execution or settlements.'}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_denim_continuation':'historical_denim_parent_fixed_continuation',manifestSHA256:sha(bytes(m)),parent:clone(H),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_continuation_reference':'observed_historical_continuation_reference_only',requests:j.length,failure:r.failure,projection:r.projection,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<29;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:clone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
  catch(e){entry={id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(clone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.fixture);ok(eq(a,b),'archive_replay_mismatch');return b;}
