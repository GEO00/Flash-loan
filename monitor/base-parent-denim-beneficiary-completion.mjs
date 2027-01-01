// Final five historical parent reads after two immutable terminal studies.
// Zero address is a historical account, not necessarily nonce zero. Only the
// observed exact nonce 8 is accepted. No local state override or execution.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {keccak256,concat,toBeHex,encodeRlp} from 'ethers';
import {readVerifiedEvidence as replayContinuation} from './base-parent-denim-system-continuation-runner.mjs';
import {verifyPrior as verifyOld,validateContinuationResult as validateContinuation} from './base-parent-denim-system-continuation.mjs';
export const PREFIX='base-2027-01-01-parent-denim-beneficiary-completion-';
export const START='2027-01-01T02:50:00.000Z',END='2027-01-01T03:20:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:5,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:120000,maxResponseBytes:600000,maxArchiveBytes:8*1024*1024,maxJournalBytes:4*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=structuredClone;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url)),E='../docs/evidence/';
const PREVIOUS=Object.freeze({prefix:'base-2027-01-01-parent-denim-system-continuation-',manifest:'cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08',rg:'d13cdcd02567f8a7a9106c0a06a7c42ea39eadd4f2cbc440428cc4cdd58d8dde',rr:'e34feffe4b7bdd45057bf3ba8171ee01271111cdb7bbea531ce135bce03a396d',jg:'73a93991245b80cfddf4627209d9a91cc1578b52c3ec1073356494dc09a4bec7',jr:'6397ad5fbe0ed3bc7ebc709a3203c68dc73ea1ff4b3ea8d307c8c07cc2ec1b9d'});
const SOURCE_PINS={'./base-parent-denim-system-continuation.mjs':'a19fec916b7dc01e48cc8b494a4fdc65e0635621f3df6a253f54f6370fddd31b','./base-parent-denim-system-continuation-runner.mjs':'11d374876cef4c1534225f51ad018ce5dc4258d30eb74b381e4ed8897fc71e3b'};
const OLD=Object.freeze({prefix:'base-2027-01-01-parent-denim-system-identity-',manifest:'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528',rg:'77adefc2ef2e2dd23588e7387043939302f305dd94ace6906dd3c647f9e8f4a9',rr:'d37f1737e6fb2f14e1b912be65b419b52d05939dd4cf192cbcc21af6f8e28079',jg:'b1bfe97f0e6afad0dba06a02b93e1e360cb57d225692c8bfe8bfbdc2cd14c6a1',jr:'f2f4917e02119ed3517c891f464033fa044861e6660a5b90856852bd288139bb'});
const STATIC_PATH=E+'base-2027-01-01-denim-zero-beneficiary-source-pins.json',STATIC_SHA='e1eaf667d346ddb09a277c40e865f9989eef65c60d8e6febf2016bdbda9d3f95';
const H={number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',stateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b'};
const BT='0x4200000000000000000000000000000000000030',L1='0x4200000000000000000000000000000000000015';
const BASE_FEE='0x4200000000000000000000000000000000000019',L1_FEE='0x420000000000000000000000000000000000001a',OP_FEE='0x420000000000000000000000000000000000001b',COINBASE='0x0000000000000000000000000000000000000000';
const SENDER='0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001',TX_TIME=1798676110,EXPECTED_PHASE=600;
const NONCE='0x8';
const FALSE_FLAGS=Object.freeze({transactionPrestateVerified:false,transactionBodyRootVerified:false,fullStateVerified:false,storageProofVerified:false,systemDepositsExecuted:false,localFeeAccountingExecuted:false,actualSystemDepositIdentityVerified:false,settlementVerified:false,executionAdmitted:false,allInProfitVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
const f=n=>new URL(E+PREVIOUS.prefix+n,import.meta.url),MB=read(E+PREVIOUS.prefix+'manifest.json');ok(sha(MB)===PREVIOUS.manifest,'previous_manifest_digest');const M=JSON.parse(MB);
ok(M.requests.length===29&&M.parent.hash===H.hash&&M.requests[26].role==='local_beneficiary_nonce'&&M.requests[27].role==='local_beneficiary_balance'&&M.requests[28].role==='post_header','previous_scope');
const plan=[{...M.requests[0],previousContinuationOrigin:1,recheck:true},{...M.requests[1],previousContinuationOrigin:2,recheck:true},{...M.requests[26],role:'local_beneficiary_nonce_recheck',previousContinuationOrigin:27,recheck:true},{...M.requests[27],previousContinuationOrigin:28,recheck:false},{...M.requests[28],previousContinuationOrigin:29,recheck:false}].map((r,i)=>({...r,id:i+1}));
ok(plan.length===5&&plan[2].params[0]===COINBASE&&plan[3].params[0]===COINBASE,'final_scope');
let prior=null;
export function verifyPrior(now=Date.now()){
 for(const [n,h] of Object.entries(SOURCE_PINS))ok(sha(read(n))===h,'previous_source_changed');
 for(const p of [OLD,PREVIOUS])for(const [n,h] of [['manifest.json',p.manifest],['result.json.gz',p.rg],['journal.jsonl.gz',p.jg]])ok(sha(read(E+p.prefix+n))===h,'previous_archive_changed');
 const stat=read(STATIC_PATH);ok(sha(stat)===STATIC_SHA,'official_nonce_source_digest');const source=JSON.parse(stat),e=source.expected,t=source.priorTerminalArchive;
 ok(source.sourceType==='historical_terminal_archive_exact_observation_and_retained_primary_source_correction'&&source.chainId===8453&&source.parent.hash===H.hash&&e.address===COINBASE&&e.localDefaultBeneficiary===COINBASE&&e.historicalNonceHex===NONCE&&e.historicalNonceDecimal==='8'&&e.historicalCode==='0x'&&e.historicalBalanceWei===null&&e.localNonceUnchangedRequired===true&&e.localZeroPriorityBalanceUnchangedRequired===true&&e.localCodeUnchangedRequired===true&&e.resetOrModifyBeneficiaryAuthorized===false&&e.signOrSendAsBeneficiaryAuthorized===false&&e.historicalActorOwnershipInferred===false,'official_nonce_source_scope');
 ok(t.manifestSHA256===PREVIOUS.manifest&&t.resultGzipSHA256===PREVIOUS.rg&&t.resultRawSHA256===PREVIOUS.rr&&t.journalGzipSHA256===PREVIOUS.jg&&t.journalRawSHA256===PREVIOUS.jr&&t.requests===27&&t.plannedRequests===29&&t.fixture===false&&t.codeObservedOrigin===26&&t.codeObserved==='0x'&&t.nonceObservedOrigin===27&&t.nonceObserved===NONCE&&eq(t.terminalFailure,{id:27,role:'local_beneficiary_nonce',reason:'beneficiary_nonce_nonzero'})&&eq(t.unrequestedRoles,['local_beneficiary_balance','post_header']),'official_prior_terminal_scope');
 if(!prior){
  const old=verifyOld(Date.parse(START));
  const a=replayContinuation(f('result.json.gz'),PREVIOUS.rg,PREVIOUS.rr,f('journal.jsonl.gz'),PREVIOUS.jg,PREVIOUS.jr);
  ok(a.fixture===false&&a.sourceType==='historical_denim_parent_fixed_continuation'&&a.requests===27&&a.manifestSHA256===PREVIOUS.manifest&&eq(a.failure,{id:27,role:'local_beneficiary_nonce',reason:'beneficiary_nonce_nonzero'})&&a.projection.canonicalRecheckMatched===false&&a.projection.combinedProjectionRows===null&&a.parent.hash===H.hash,'continuation_terminal_scope');
  for(const [i,r] of a.journal.entries()){const s=M.requests[i];ok(r.id===i+1&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params)&&Object.hasOwn(r,'result'),'continuation_journal_scope');}
  ok(a.journal[25].role==='local_beneficiary_code'&&a.journal[25].result==='0x'&&a.journal[26].result===NONCE,'observed_beneficiary_nonce');
  const combined=clone(old.validatedRows),rechecks={};
  for(let i=0;i<26;i++){
   const r=a.journal[i],v=validateContinuation(i+1,r.result);
   if(i<3){rechecks[r.role]=v;}else combined[r.role]=v;
  }
  ok(eq(combined.chain,rechecks.chain)&&eq(combined.pre_header,rechecks.pre_header)&&eq(combined.l1_block_implementation_slot,rechecks.l1_block_implementation_slot_recheck)&&Object.keys(combined).length===32,'previous_combined_scope');
  prior={firstFailure:old.oldFailure,secondFailure:clone(a.failure),secondFinishedAt:a.finishedAt,secondJournalSHA256:a.journalSHA256,observedBeneficiaryNonce:NONCE,observedBeneficiaryCode:'0x',validatedRows:combined};
 }
 ok(Date.parse(prior.secondFinishedAt)+LIMITS.minPaceMs<=now,'prior_terminal_pace');return clone(prior);
}
export function buildManifest(){
 const p=verifyPrior(Date.parse(START));
 return {schemaVersion:1,profile:'parent_denim_beneficiary_exact_nonce8_final_completion_v1',purpose:'Only two previously unrequested continuation roles plus chain, exact parent and exact zero-address nonce8 rechecks. No account nonce override.',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:clone(LIMITS),parent:clone(H),firstTerminal:{archive:clone(OLD),failure:p.firstFailure,reachedOrigins:9},secondTerminal:{archive:clone(PREVIOUS),failure:p.secondFailure,finishedAt:p.secondFinishedAt,reachedOrigins:27,journalSHA256:p.secondJournalSHA256,observedBeneficiaryNonce:p.observedBeneficiaryNonce,observedBeneficiaryCode:p.observedBeneficiaryCode},officialNonceSource:{file:STATIC_PATH.split('/').at(-1),sha256:STATIC_SHA,expectedHistoricalNonce:NONCE},sourcePins:{...SOURCE_PINS,observer:sha(read('./base-parent-denim-beneficiary-completion.mjs')),runner:sha(read('./base-parent-denim-beneficiary-completion-runner.mjs'))},requests:clone(plan),policy:'Both historical terminal mismatches preserved. Address zero alone does not imply empty historical nonce; preserve exactly observed nonce8 and externally verified static source reasoning only. No change to old archive; no provider-output dynamic selection. Combined original 35 role projection only on all five exact results and both headers. No local execution or fee accounting.',...FALSE_FLAGS};
}
const errors=new Set(['wrong_chain','beneficiary_nonce_mismatch','header_identity_mismatch','header_reconstruction_mismatch','implementation_slot_mismatch','admin_slot_invalid','invalid_code','invalid_quantity','invalid_storage_word','runtime_mismatch','parent_word_invalid','sender_nonce_mismatch','sender_code_nonempty','beneficiary_nonce_nonzero','fee_vault_nonce_invalid','system_state_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(errors.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt,finishedAt,result:r.result};}
function validate(s,raw){
 if(s.id===3){ok(raw===NONCE,'beneficiary_nonce_mismatch');return {nonce:'8'};}
 return validateContinuation(s.previousContinuationOrigin,raw);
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
export function validateCompletionResult(id,raw){verifyPrior(Date.parse(START));const s=plan[id-1];ok(s?.id===id,'fixed_scope_refused');return validate(s,raw);}
function reduce(j,startedAt,finishedAt,final){
 const p=verifyPrior(Date.parse(START));ok(Array.isArray(j)&&j.length<=5,'journal_scope');ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const rows={};let failure=null,prev=null;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=plan[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{rows[s.role]=validate(s,r.result);}catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'invalid_code'};}
 }
 const full=!failure&&j.length===5&&Object.keys(rows).length===5;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:plan[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:plan[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 let combined=null,conditional=null;
 if(full){
  try{
   combined={...p.validatedRows,local_beneficiary_nonce:rows.local_beneficiary_nonce_recheck,local_beneficiary_balance:rows.local_beneficiary_balance,post_header:rows.post_header};
   ok(Object.keys(combined).length===35&&eq(combined.chain,rows.chain)&&eq(combined.pre_header,rows.pre_header)&&combined.local_beneficiary_nonce.nonce==='8','system_state_invalid');
   conditional=decodeAndDescribe(combined);ok(conditional.feeAccounts.local_beneficiary.nonce==='8','system_state_invalid');
  }catch{combined=null;conditional=null;failure={id:5,role:'post_header',reason:'system_state_invalid'};}
 }
 return {failure,next:!full&&!failure?clone(plan[j.length]):null,projection:{canonicalRecheckMatched:full&&!failure,plannedNewOrigins:5,rawRetainedNewOrigins:j.length,firstOriginalTerminalOrigins:9,secondContinuationTerminalOrigins:27,uniqueOriginalRolesCombined:full&&!failure?35:0,priorMismatchesPreserved:true,projectionRows:full&&!failure?rows:null,combinedProjectionRows:combined,conditionalSystemDeposits:conditional,interpretation:'Both previous terminal errors preserved. Exact historical beneficiary nonce8 retained, no override. Complete source-bound original role observations only, no local execution or settlement.'}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_denim_beneficiary_completion':'historical_denim_parent_final_balance_completion',manifestSHA256:sha(bytes(m)),parent:clone(H),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_final_completion_reference':'observed_historical_final_completion_reference_only',requests:j.length,failure:r.failure,projection:r.projection,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<5;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:clone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
  catch(e){entry={id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(clone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.fixture);ok(eq(a,b),'archive_replay_mismatch');return b;}
