// Separate actual wire candidate. Hard-disabled before any private context,
// environment, evidence marker, archived plan or network capability is read.
// No endpoint or approval is embedded. No test API can invoke actual transport.
import {openSync,writeFileSync,fsyncSync,closeSync,fstatSync,lstatSync,readSync,constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';

export const ACTUAL_WIRE_RUNNER_ENABLED=false;
export const ACTUAL_WIRE_SCOPE_SHA256='dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0';
export const ACTUAL_WIRE_STOP_REASONS=Object.freeze(['transport_time_budget','transport_error','response_too_large','response_read_error','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','timeout','canonical_form_rejected','fixed_scope_refused','invalid_utf8','semantic_replay_refused','admission_refused']);
const SAFE_REPLAY_REASONS=new Set(['wrong_chain','header_binding','header_reconstruction','header_relationship','post_header_binding','runtime_length','runtime_digest','clone_mismatch','unsupported_isolated_read','abi_length','abi_noncanonical','getter_binding','metadata_binding','reserve_metadata_mismatch','reserve_timestamp_invalid','slot0_invalid','invalid_response','journal_scope','journal_timing','response_too_large','replay_contract_invalid','public_header_shape']);
const SAFE_WIRE_ERRORS=new Set(['transport_time_budget','transport_error','response_too_large','response_read_error','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','timeout','canonical_form_rejected','fixed_scope_refused','invalid_utf8']);
const L=Object.freeze({maximumOriginAttempts:63,delayMs:545,minimumPostCompletionSpacingMs:535,timeoutMs:12000,maximumElapsedMs:180000,maxResponseBytes:600000,maxJournalBytes:6*1024*1024,maxResultBytes:12*1024*1024,maxOriginsBytes:512*1024});
const flags=Object.freeze({actualOriginProven:false,actualNewStateObserved:false,networkAuthorized:false,quoteAuthorized:false,executionAdmitted:false,retryAllowed:false,externalTransactionsSent:0});
const ok=(v,r)=>{if(!v)throw Error(r);},sha=b=>createHash('sha256').update(b).digest('hex'),digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const line=x=>Buffer.from(JSON.stringify(x)+'\n'),lines=a=>Buffer.concat(a.map(line));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Parent/market-lock continuity has precedence over timing. This pure
// policy does not inspect actual context; only the gated caller does.
function retentionDisposition(admissionBound,withinBudget){
 return !admissionBound?{error:'fixed_scope_refused',stopReason:'admission_refused'}:!withinBudget?{error:'transport_time_budget',stopReason:'transport_time_budget'}:null;
}
// A screened public value may already be available when continuity or a
// deadline fails. Keep only its digest; never an error's raw result or text.
const screenedValueDigest=value=>sha(Buffer.from(JSON.stringify(value)));
function failedOutcome(error,dispatched,screenedPublicResultSHA256=null){return {error,dispatched,screenedPublicResultSHA256};}
export function inspectActualWireRetentionFixture(canonicalJson){
 ok(typeof canonicalJson==='string'&&Buffer.byteLength(canonicalJson)<=256,'fixture_retention_shape');
 let v;try{v=JSON.parse(canonicalJson);}catch{throw Error('fixture_retention_shape');}
 ok(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3&&Object.hasOwn(v,'fixtureOnly')&&v.fixtureOnly===true&&Object.hasOwn(v,'admissionBound')&&typeof v.admissionBound==='boolean'&&Object.hasOwn(v,'withinBudget')&&typeof v.withinBudget==='boolean'&&JSON.stringify(v)===canonicalJson,'fixture_retention_shape');
 const decision=retentionDisposition(v.admissionBound,v.withinBudget);
 return {fixtureOnly:true,decision,screenedFailureFixture:decision?failedOutcome(decision.error,true,screenedValueDigest('0x2105')):null,...flags};
}

export function assertActualWireRunnerEnabled(){ok(ACTUAL_WIRE_RUNNER_ENABLED===true,'actual_wire_runner_hard_disabled');}

async function fixedGraph(){
 const plan=await import('./aero-first-cross-pool-state-plan.mjs'),m=plan.buildAeroFirstCrossPoolStateManifest(),d=plan.digestAeroFirstCrossPoolStateManifest();
 ok(d===ACTUAL_WIRE_SCOPE_SHA256&&m.networkAuthorized===false&&m.ownerApproved===false&&m.actualOriginProven===false&&m.requests.length===L.maximumOriginAttempts&&Object.entries(m.limits).every(([k,v])=>L[k]===v),'fixed_manifest_refused');
 return {m,d,replay:plan.replayAeroFirstCrossPoolStateJournal};
}
const wire=row=>({jsonrpc:'2.0',id:row.id,method:row.method,params:row.params});
// Strict known public header metadata. The canonical plan additionally
// reconstructs the exact committed header hash/relationship. Unknown or
// arbitrary uncommitted provider text never enters the durable journal.
function publicHeaderShape(h){
 const required=['hash','parentHash','sha3Uncles','miner','stateRoot','transactionsRoot','receiptsRoot','logsBloom','difficulty','number','gasLimit','gasUsed','timestamp','extraData','mixHash','nonce','baseFeePerGas','withdrawalsRoot','blobGasUsed','excessBlobGas','parentBeaconBlockRoot','requestsHash','transactions'];
 const optional=['size','timestampMs','uncles','withdrawals'];
 if(!h||typeof h!=='object'||Array.isArray(h)||!required.every(k=>Object.hasOwn(h,k))||!Object.keys(h).every(k=>required.includes(k)||optional.includes(k)))return false;
 const hex=(v,n)=>typeof v==='string'&&new RegExp('^0x[0-9a-f]{'+(2*n)+'}$','i').test(v);
 const q=v=>typeof v==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(v);
 for(const k of ['hash','parentHash','sha3Uncles','stateRoot','transactionsRoot','receiptsRoot','mixHash','withdrawalsRoot','parentBeaconBlockRoot','requestsHash'])if(!hex(h[k],32))return false;
 if(!hex(h.miner,20)||!hex(h.nonce,8)||!hex(h.logsBloom,256)||typeof h.extraData!=='string'||!/^0x(?:[0-9a-f]{2}){0,256}$/i.test(h.extraData))return false;
 for(const k of ['difficulty','number','gasLimit','gasUsed','timestamp','baseFeePerGas','blobGasUsed','excessBlobGas',...['size','timestampMs'].filter(k=>Object.hasOwn(h,k))])if(!q(h[k]))return false;
 if(!Array.isArray(h.transactions)||!h.transactions.every(v=>hex(v,32)))return false;
 if(Object.hasOwn(h,'uncles')&&(!Array.isArray(h.uncles)||!h.uncles.every(v=>hex(v,32))))return false;
 if(Object.hasOwn(h,'withdrawals')&&(!Array.isArray(h.withdrawals)||!h.withdrawals.every(w=>w&&typeof w==='object'&&!Array.isArray(w)&&Object.keys(w).length===4&&['index','validatorIndex','address','amount'].every(k=>Object.hasOwn(w,k))&&q(w.index)&&q(w.validatorIndex)&&hex(w.address,20)&&q(w.amount))))return false;
 return true;
}
function prefixReview(graph,journal,count){
 if(journal.some(r=>r?.method==='eth_getBlockByNumber'&&Object.hasOwn(r,'result')&&!publicHeaderShape(r.result)))return {accepted:false,reason:'public_header_shape'};
 try{
  const r=graph.replay(graph.m,journal);
  if(r.actualOriginProven!==false||r.networkAuthorized!==false||r.suppliedRows!==count||r.trailingRowsAfterTerminalFailure!==0)return {accepted:false,reason:'replay_contract_invalid'};
  const passed=r.validatedRows===count&&(count===L.maximumOriginAttempts?r.failure===null&&r.canonicalRecheckMatched===true&&r.status==='offline_transcript_validated_raw_state_only':r.status==='partial_or_unavailable'&&r.failure?.id===count+1&&r.failure.reason==='fixed_acquisition_incomplete'&&r.canonicalRecheckMatched===false&&r.projection===null);
  return passed?{accepted:true,reason:null}:{accepted:false,reason:SAFE_REPLAY_REASONS.has(r.failure?.reason)?r.failure.reason:'replay_contract_invalid'};
 }catch{return {accepted:false,reason:'replay_contract_invalid'};}
}
// Pure inspection of the immutable public schedule, not an origin or an
// authorization. Does not accept arbitrary destinations/methods/params.
export async function inspectActualWireRequestForReview(id){
 ok(Number.isSafeInteger(id)&&id>=1&&id<=L.maximumOriginAttempts,'fixed_row_id');
 const {m,d}=await fixedGraph(),row=m.requests[id-1];
 return {fixtureInspectionOnly:true,scopeManifestSHA256:d,request:JSON.parse(JSON.stringify(wire(row))),paramsSHA256:sha(Buffer.from(JSON.stringify(row.params))),...flags};
}
// Inert fixture-only prefix decision test. Canonical JSON string input
// (no user object/getter/function) and no raw values in output.
export async function inspectActualWirePrefixFixture(canonicalJson){
 ok(typeof canonicalJson==='string'&&Buffer.byteLength(canonicalJson)<=L.maxJournalBytes,'fixture_prefix_shape');
 let rows;try{rows=JSON.parse(canonicalJson);}catch{throw Error('fixture_prefix_shape');}
 ok(Array.isArray(rows)&&rows.length>0&&rows.length<=L.maximumOriginAttempts&&JSON.stringify(rows)===canonicalJson,'fixture_prefix_shape');
 const graph=await fixedGraph(),review=prefixReview(graph,rows,rows.length);
 return {fixtureOnly:true,accepted:review.accepted,stopReason:review.accepted?null:'semantic_replay_refused',semanticFailureReason:review.reason,...flags};
}
function pinFile(path,cap){
 const fd=openSync(path,constants.O_CREAT|constants.O_EXCL|constants.O_APPEND|constants.O_RDWR|constants.O_NOFOLLOW,0o600);
 const opened=fstatSync(fd);let expectedBytes=0,closed=false;
 const same=()=>{
  const a=fstatSync(fd),b=lstatSync(path);
  ok(a.isFile()&&b.isFile()&&!b.isSymbolicLink()&&a.ino===opened.ino&&a.dev===opened.dev&&b.ino===a.ino&&b.dev===a.dev&&a.uid===process.getuid()&&(a.mode&0o777)===0o600&&a.size===expectedBytes&&a.nlink===1,'evidence_file_identity');
 };
 try{
  same();fsyncSync(fd);
  const d=openSync(dirname(path),constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
  try{fsyncSync(d);}finally{closeSync(d);}
 }catch(e){closeSync(fd);throw e;}
 return {
  append(record){
   ok(!closed,'evidence_closed');const b=line(record);ok(expectedBytes+b.length<=cap,'evidence_cap');
   same();writeFileSync(fd,b);fsyncSync(fd);expectedBytes+=b.length;same();
  },
  seal(records){
   ok(!closed,'evidence_closed');same();fsyncSync(fd);const expected=lines(records);
   ok(expected.length===expectedBytes,'evidence_size_mismatch');
   const b=Buffer.alloc(expectedBytes);let n=0;
   while(n<b.length){const k=readSync(fd,b,n,b.length-n,n);ok(k>0,'evidence_readback');n+=k;}
   ok(b.equals(expected),'evidence_readback');same();return sha(b);
  },
  close(){if(!closed){closed=true;closeSync(fd);}}
 };
}
function monotonicClock(context,ctxModule){
 const begunAt=Date.now(),begunMono=process.hrtime.bigint();let last=begunAt;
 const absoluteEnd=Date.parse(context.authorizedEndUtc);
 function now(){
  const t=Date.now();
  ok(Number.isSafeInteger(t)&&t>=last,'transport_time_budget');
  last=t;return t;
 }
 function remaining(){
  const t=now(),elapsed=Number((process.hrtime.bigint()-begunMono)/1000000n);
  try{ctxModule.verifyWindow(context,t);}catch{throw Error('transport_time_budget');}
  const ms=Math.min(absoluteEnd-t,L.maximumElapsedMs-(t-begunAt),L.maximumElapsedMs-elapsed);
  ok(ms>0,'transport_time_budget');return ms;
 }
 return {begunAt,now,remaining};
}
function finiteError(e,fallback='transport_error'){
 return SAFE_WIRE_ERRORS.has(e?.message)?e.message:fallback;
}
// Bounded one response. Native fetch only and only reachable from gated
// actual CLI; no injectable fetcher, endpoint selector, retries or fallback.
// Abort timer covers HTTP and body read, actual wall/monotonic checks bracket
// all awaited I/O. Validation happens before any result can be journaled.
async function oneWireRead(endpoint,row,decoder,privateRedactions,clock,rowStart){
 let timer=null,controller=null,response=null,reader=null,stage='transport',timedOut=false,dispatched=false,screenedPublicResultSHA256=null;
 const remain=()=>{
  const x=Math.min(clock.remaining(),L.timeoutMs-(clock.now()-rowStart));
  ok(x>0,'transport_time_budget');return x;
 };
 const cap=L.maxResponseBytes;
 try{
  const ms=remain();controller=new AbortController();
  timer=setTimeout(()=>{timedOut=true;controller.abort();},ms);
  dispatched=true;response=await globalThis.fetch(endpoint,{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify(wire(row)),redirect:'error',cache:'no-store',signal:controller.signal});
  remain();
  ok(response?.status===200&&response.redirected===false&&response.url===endpoint,'transport_error');
  const contentType=response.headers.get('content-type');
  ok(typeof contentType==='string'&&contentType.length<=512&&!/[\x00-\x08\x0a-\x1f\x7f]/.test(contentType)&&contentType.split(';',1)[0].trim().toLowerCase()==='application/json','transport_error');
  const size=response.headers.get('content-length');
  if(size!==null){
   ok(/^(?:0|[1-9][0-9]*)$/.test(size),'response_read_error');
   ok(BigInt(size)<=BigInt(cap),'response_too_large');
  }
  ok(response.body&&typeof response.body.getReader==='function','response_read_error');
  reader=response.body.getReader();stage='body';
  const chunks=[];let n=0;
  for(;;){
   remain();const {done,value}=await reader.read();remain();
   if(done)break;
   ok(value instanceof Uint8Array,'response_read_error');
   n+=value.byteLength;ok(n<=cap,'response_too_large');
   chunks.push(Buffer.from(value));
  }
  stage='decode';
  const result=decoder(Buffer.concat(chunks,n),row.id,privateRedactions);
  screenedPublicResultSHA256=screenedValueDigest(result);
  remain();
  // Parser accepts a strictly screened public result only. Hash the parsed
  // value, not raw provider/error text, for terminal semantic rejection audit.
  return {result,dispatched,screenedPublicResultSHA256};
 }catch(e){
  const category=timedOut?'timeout':finiteError(e,stage==='body'?'response_read_error':'transport_error');
  return failedOutcome(category,dispatched,screenedPublicResultSHA256);
 }finally{
  if(timer!==null)clearTimeout(timer);
  if(reader){try{reader.releaseLock();}catch{}}
  if(controller)controller.abort();
 }
}
function reserveRecord(row,startedAt,binding){
 return {schemaVersion:1,phase:'reservation',id:row.id,anchor:row.anchor,role:row.role,method:row.method,startedAt,paramsSHA256:sha(Buffer.from(JSON.stringify(row.params))),...binding};
}
function responseRecord(row,finishedAt,dispatched,screenedPublicResultSHA256,safeCategory,semanticFailureReason,binding){
 return {schemaVersion:1,phase:'response_receipt',id:row.id,anchor:row.anchor,role:row.role,method:row.method,finishedAt,dispatched,screenedPublicResultSHA256,safeCategory,semanticFailureReason,...binding};
}
async function runActual(file,privateSHA){
 // The first gate, before dynamic imports/readApprovedContext, ambient env,
 // Date.now/private markers or fetch. CLI also checks before entering.
 assertActualWireRunnerEnabled();
 const ctxModule=await import('./aero-first-cross-pool-state-actual-context.mjs');
 ok(ctxModule.ACTUAL_CONTEXT_ENABLED===true&&digest(privateSHA)&&privateSHA===ctxModule.APPROVED_PRIVATE_MANIFEST_SHA256&&digest(ctxModule.APPROVED_PLATFORM_REVIEW_SHA256),'admission_refused');
 const context=ctxModule.readApprovedContext(file,privateSHA);
 ctxModule.verifyActualNodeBinary();
 ok(context.scopeManifestSHA256===ACTUAL_WIRE_SCOPE_SHA256&&ctxModule.ACTUAL_SCOPE_MANIFEST_SHA256===ACTUAL_WIRE_SCOPE_SHA256,'admission_refused');
 const admission=ctxModule.verifyActualRunnerAdmission(context,privateSHA);
 ok(digest(admission.attemptDigest),'admission_refused');
 const capability=ctxModule.validateActualChildEnvironment(process.env,context);
 const graph=await fixedGraph();
 const {decodeAeroFirstCrossPoolActualResponse:decoder}=await import('./aero-first-cross-pool-actual-response.mjs');
 const clock=monotonicClock(context,ctxModule),binding={scopeManifestSHA256:graph.d,privateManifestSHA256:privateSHA,attemptDigest:admission.attemptDigest};
 let reservedOrigins=0,dispatchedOrigins=0,stopReason=null,originsFile=null,journalFile=null,previousFinished=null;
 const origins=[],journal=[];
 const checkAdmission=()=>{
  const a=ctxModule.verifyActualRunnerAdmission(context,privateSHA);
  ok(a.attemptDigest===admission.attemptDigest&&a.launcherPid===admission.launcherPid&&a.createdAt===admission.createdAt,'admission_refused');
 };
 const terminalReplay=()=>graph.replay(graph.m,journal);
 try{
  clock.remaining();checkAdmission();
  originsFile=pinFile(ctxModule.actualEvidencePath(ctxModule.ACTUAL_NAMES.origins),L.maxOriginsBytes);
  journalFile=pinFile(ctxModule.actualEvidencePath(ctxModule.ACTUAL_NAMES.journal),L.maxJournalBytes);
  for(const row of graph.m.requests){
   // Delay after the previous journal fsync. Never skip pace to fit a window.
   try{
    clock.remaining();
    if(previousFinished!==null){ok(clock.remaining()>L.delayMs,'transport_time_budget');await wait(L.delayMs);clock.remaining();ok(clock.now()-previousFinished>=L.minimumPostCompletionSpacingMs,'transport_time_budget');}
   }catch{stopReason='transport_time_budget';break;}
   try{checkAdmission();}catch{stopReason='admission_refused';break;}
   // Conservatively leave room for a safe terminal journal entry before any
   // new reservation. Cap checks do not depend on a provider-returned shape.
   if(lines(journal).length+4096>L.maxJournalBytes){stopReason='fixed_scope_refused';break;}
   let rowStart;
   try{clock.remaining();rowStart=clock.now();}catch{stopReason='transport_time_budget';break;}
   const startedAt=new Date(rowStart).toISOString(),reservation=reserveRecord(row,startedAt,binding);
   originsFile.append(reservation);origins.push(reservation);reservedOrigins++;
   // Reservation is durable BEFORE any origin, even if clock/admission later
   // refuses this first attempt. An incomplete reservation is never retried.
   let outcome=null,dispatched=false;
   try{clock.remaining();ok(clock.now()-rowStart<L.timeoutMs,'transport_time_budget');}catch{outcome={error:'transport_time_budget',screenedPublicResultSHA256:null};}
   if(!outcome){
    try{checkAdmission();}catch{outcome={error:'fixed_scope_refused',screenedPublicResultSHA256:null};stopReason='admission_refused';}
   }
   if(!outcome){
    // Last check before native fetch. The read's internal remain() also
    // guards the UTC and elapsed deadlines immediately before I/O.
    try{clock.remaining();outcome=await oneWireRead(capability.endpoint,row,decoder,capability.redactionValues,clock,rowStart);dispatched=outcome.dispatched===true;if(dispatched)dispatchedOrigins++;}
    catch{outcome={error:'transport_time_budget',screenedPublicResultSHA256:null};}
   }
   // A parent/lock or deadline loss during the await may not publish a
   // successful row. Preserve only its screened response hash, typed failure
   // and actual invocation count; the same attempt is terminal.
   if(!Object.hasOwn(outcome,'error')){
    let admissionBound=true,withinBudget=true;
    try{checkAdmission();}catch{admissionBound=false;}
    try{clock.remaining();ok(clock.now()-rowStart<=L.timeoutMs,'transport_time_budget');}catch{withinBudget=false;}
    const disposition=retentionDisposition(admissionBound,withinBudget);
    if(disposition){outcome=failedOutcome(disposition.error,dispatched,outcome.screenedPublicResultSHA256);stopReason=disposition.stopReason;}
   }
   // Record real observed end time; do not rewrite a timed-out row's time.
   const finishedAt=new Date(Date.now()).toISOString(),base={id:row.id,anchor:row.anchor,role:row.role,method:row.method,params:row.params,startedAt,finishedAt};
   let entry,safeCategory=null,semanticFailureReason=null;
   if(Object.hasOwn(outcome,'error')){
    safeCategory=stopReason??finiteError({message:outcome.error});stopReason=safeCategory;entry={...base,error:finiteError({message:outcome.error})};
   }else{
    const proposed={...base,result:outcome.result};
    if(lines([...journal,proposed]).length+4096>L.maxJournalBytes){safeCategory=stopReason='fixed_scope_refused';entry={...base,error:'fixed_scope_refused'};}
    else{
     const review=prefixReview(graph,[...journal,proposed],journal.length+1);
     if(!review.accepted){semanticFailureReason=review.reason;safeCategory=stopReason='semantic_replay_refused';entry={...base,error:'fixed_scope_refused'};}
     else entry=proposed;
    }
   }
   const receipt=responseRecord(row,finishedAt,dispatched,outcome.screenedPublicResultSHA256,safeCategory,semanticFailureReason,binding);
   // Response receipt binds a hash of a bounded, screened *parsed value*,
   // even if semantic replay refused it. Raw provider/error body discarded.
   // Both receipt and sanitized journal persisted before next origin.
   originsFile.append(receipt);origins.push(receipt);
   journalFile.append(entry);journal.push(entry);
   previousFinished=Date.now();
   if(stopReason!==null)break;
  }
  const final=terminalReplay();
  ok(final.actualOriginProven===false&&final.networkAuthorized===false&&final.suppliedRows===journal.length&&final.trailingRowsAfterTerminalFailure===0&&final.validatedRows<=journal.length,'terminal_replay_inconsistent');
  if(stopReason===null){try{checkAdmission();}catch{stopReason='admission_refused';}}
  if(stopReason===null){try{clock.remaining();}catch{stopReason='transport_time_budget';}}
  let complete=stopReason===null&&journal.length===L.maximumOriginAttempts&&final.failure===null&&final.canonicalRecheckMatched===true&&final.validatedRows===journal.length;
  if(!complete&&stopReason===null)stopReason='fixed_scope_refused';
  ok((stopReason===null||ACTUAL_WIRE_STOP_REASONS.includes(stopReason))&&reservedOrigins===journal.length&&origins.length===2*reservedOrigins&&dispatchedOrigins<=reservedOrigins&&reservedOrigins-dispatchedOrigins<=1,'terminal_count_inconsistent');
  const originsSHA256=originsFile.seal(origins),journalSHA256=journalFile.seal(journal);
  ok(final.journalSHA256===journalSHA256,'terminal_journal_digest');
  // Sealing and readback may block. Recheck continuity and time once more
  // immediately before any complete terminal status can leave the child.
  if(complete){
   let admissionBound=true,withinBudget=true;
   try{checkAdmission();}catch{admissionBound=false;}
   try{clock.remaining();}catch{withinBudget=false;}
   const disposition=retentionDisposition(admissionBound,withinBudget);
   if(disposition){complete=false;stopReason=disposition.stopReason;}
  }
  return {schemaVersion:1,sourceType:'actual_read_only_transport_terminal',...binding,startedAt:new Date(clock.begunAt).toISOString(),finishedAt:new Date(Date.now()).toISOString(),status:complete?'complete_transport_only':'partial_or_unavailable',stopReason,reservedOrigins,dispatchedOrigins,validatedRows:final.validatedRows,journalRows:journal.length,originsSHA256,journalSHA256,canonicalRecheckMatched:complete,...flags};
 }finally{
  if(journalFile)journalFile.close();
  if(originsFile)originsFile.close();
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  assertActualWireRunnerEnabled(); // No context/env/marker or network before gate.
  ok(process.argv.length===5&&process.argv[2]==='--run','actual_runner_arguments');
  const summary=await runActual(process.argv[3],process.argv[4]);
  // The launcher verifies exact retained files and writes result; no raw
  // context, records or parsed result ever printed by this child.
  console.log(JSON.stringify(summary));
  if(summary.status!=='complete_transport_only')process.exitCode=1;
 }catch{
  console.error('Actual Aero first cross-pool transport unavailable; no retry.');
  process.exitCode=1;
 }
}
