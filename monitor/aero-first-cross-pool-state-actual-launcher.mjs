// Hard-disabled separate actual launcher candidate. No env/file read or
// subprocess on import. The --run gate runs before any private operation.
import {readFileSync,openSync,fstatSync,lstatSync,closeSync,constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ACTUAL_CONTEXT_ENABLED,APPROVED_PRIVATE_MANIFEST_SHA256,APPROVED_PLATFORM_REVIEW_SHA256,ACTUAL_SCOPE_MANIFEST_SHA256,ACTUAL_NAMES,ACTUAL_CLOSED_FLAGS,ACTUAL_STOP_REASONS,ACTUAL_LIMITS,CHILD_KEYS,assertActualContextAdmitted,readApprovedContext,verifyWindow,verifyActualNodeBinary,readApprovedAeroEndpoint,makeActualChildEnvironment,validateActualChildEnvironment,buildActualAttemptRecord,acquireActualSharedLock,reserveActualMarker,actualEvidencePath,validateActualChildSummaryData} from './aero-first-cross-pool-state-actual-context.mjs';
export const ACTUAL_LAUNCHER_ENABLED=false;
const ROOT=fileURLToPath(new URL('../',import.meta.url));
const RUNNER=fileURLToPath(new URL('./aero-first-cross-pool-state-actual-runner.mjs',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex'),digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),ok=(v,r)=>{if(!v)throw Error(r)},json=x=>JSON.stringify(x)+'\n';
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...k].sort().join('|');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const redact=(s,values)=>ok(!values.some(k=>typeof k==='string'&&k.length&&s.includes(k)),'private_echo_refused');
export function assertActualAeroLauncherAdmitted(d){ok(ACTUAL_LAUNCHER_ENABLED===true&&ACTUAL_CONTEXT_ENABLED===true&&digest(APPROVED_PRIVATE_MANIFEST_SHA256)&&digest(APPROVED_PLATFORM_REVIEW_SHA256)&&d===APPROVED_PRIVATE_MANIFEST_SHA256,'actual_launcher_hard_disabled');assertActualContextAdmitted(d);return true}
export function buildActualAeroLauncherDraft(){return Object.freeze({schemaVersion:1,sourceType:'actual_launcher_hard_disabled_draft',launcherEnabled:ACTUAL_LAUNCHER_ENABLED,contextEnabled:ACTUAL_CONTEXT_ENABLED,scopeManifestSHA256:ACTUAL_SCOPE_MANIFEST_SHA256,manifestApproved:false,platformReviewApproved:false,actualWindow:null,childKeys:CHILD_KEYS,limits:ACTUAL_LIMITS,attemptMarker:ACTUAL_NAMES.attempt,sharedMarketLock:ACTUAL_NAMES.sharedLock,...ACTUAL_CLOSED_FLAGS})}
function decodeSummary(raw,expected,privateValues){
 ok(Buffer.isBuffer(raw)&&raw.length>0&&raw.length<=8192,'child_summary_size');let v,text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw);redact(text,privateValues);v=JSON.parse(text);redact(JSON.stringify(v),privateValues);ok(json(v)===text,'child_summary_canonical')}catch{throw Error('child_summary_invalid')}
 validateActualChildSummaryData(v,expected);return v;
}
// Supplied synthetic strings only, no callable fixture, secret capabilities,
// actual file access or launch. Returns closed validation metadata, not data.
export function validateAeroLauncherSummaryFixture(summaryText,expectedJson){
 ok(typeof summaryText==='string'&&typeof expectedJson==='string'&&Buffer.byteLength(summaryText)<=8192&&Buffer.byteLength(expectedJson)<=4096,'summary_fixture_required');let expected;
 try{expected=JSON.parse(expectedJson);ok(JSON.stringify(expected)===expectedJson,'summary_fixture_required')}catch{throw Error('summary_fixture_required')}
 const v=decodeSummary(Buffer.from(summaryText),expected,['notRealFixtureKey_crossPool']);return {fixtureOnly:true,childSummaryShapeValid:true,validatedRows:v.validatedRows,status:v.status,actualOriginProven:false,executionAdmitted:false};
}
function readExactRetained(name,cap,h,n,privateValues){
 const path=actualEvidencePath(name),fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);let raw;
 try{const st=fstatSync(fd);ok(st.isFile()&&st.uid===process.getuid()&&(st.mode&0o777)===0o600&&st.size<=cap,'retained_file_scope');raw=readFileSync(fd);const after=fstatSync(fd),atPath=lstatSync(path);ok(atPath.isFile()&&!atPath.isSymbolicLink()&&atPath.ino===st.ino&&atPath.dev===st.dev&&raw.length===st.size&&after.size===st.size&&after.ino===st.ino&&after.dev===st.dev&&after.mtimeMs===st.mtimeMs&&sha(raw)===h,'retained_file_digest')}finally{closeSync(fd)}
 const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);redact(text,privateValues);ok(!text||text.endsWith('\n'),'retained_file_canonical');const entries=text?text.slice(0,-1).split('\n').map(line=>{const x=JSON.parse(line);redact(JSON.stringify(x),privateValues);ok(JSON.stringify(x)===line,'retained_file_canonical');return x}):[];ok(entries.length===n,'retained_file_rows');return entries;
}
const reservationKeys=['schemaVersion','phase','id','anchor','role','method','startedAt','paramsSHA256','scopeManifestSHA256','privateManifestSHA256','attemptDigest'];
const receiptKeys=['schemaVersion','phase','id','anchor','role','method','finishedAt','dispatched','screenedPublicResultSHA256','safeCategory','semanticFailureReason','scopeManifestSHA256','privateManifestSHA256','attemptDigest'];
const semanticReasons=new Set(['wrong_chain','header_binding','header_reconstruction','header_relationship','post_header_binding','runtime_length','runtime_digest','clone_mismatch','unsupported_isolated_read','abi_length','abi_noncanonical','getter_binding','metadata_binding','reserve_metadata_mismatch','reserve_timestamp_invalid','slot0_invalid','invalid_response','journal_scope','journal_timing','response_too_large','replay_contract_invalid','public_header_shape']);
function verifyOriginJournalRows(v,m,origins,journal){
 ok(origins.length===2*v.reservedOrigins&&journal.length===v.journalRows,'origin_rows');let dispatched=0;
 const identity=(x,r)=>x.schemaVersion===1&&x.id===r.id&&x.anchor===r.anchor&&x.role===r.role&&x.method===r.method&&x.scopeManifestSHA256===v.scopeManifestSHA256&&x.privateManifestSHA256===v.privateManifestSHA256&&x.attemptDigest===v.attemptDigest;
 for(let i=0;i<v.reservedOrigins;i++){
  const r=m.requests[i],a=origins[2*i],b=origins[2*i+1],j=journal[i];
  ok(exact(a,reservationKeys)&&exact(b,receiptKeys)&&identity(a,r)&&identity(b,r)&&a.phase==='reservation'&&b.phase==='response_receipt'&&a.paramsSHA256===sha(Buffer.from(JSON.stringify(r.params)))&&date(a.startedAt)&&date(b.finishedAt)&&Date.parse(b.finishedAt)>=Date.parse(a.startedAt)&&Date.parse(a.startedAt)>=Date.parse(v.startedAt)&&Date.parse(b.finishedAt)<=Date.parse(v.finishedAt)&&typeof b.dispatched==='boolean','origin_binding');
  if(b.dispatched)dispatched++;
  const field=Object.hasOwn(j,'result')?'result':'error';ok(exact(j,['id','anchor','role','method','params','startedAt','finishedAt',field])&&j.id===r.id&&j.anchor===r.anchor&&j.role===r.role&&j.method===r.method&&same(j.params,r.params)&&j.startedAt===a.startedAt&&j.finishedAt===b.finishedAt,'origin_journal_binding');
  if(field==='result')ok(b.dispatched&&b.safeCategory===null&&b.semanticFailureReason===null&&digest(b.screenedPublicResultSHA256)&&b.screenedPublicResultSHA256===sha(Buffer.from(JSON.stringify(j.result))),'origin_result_binding');
  else {const mapped=['semantic_replay_refused','admission_refused'].includes(b.safeCategory)?'fixed_scope_refused':b.safeCategory;ok(i===v.reservedOrigins-1&&b.safeCategory===v.stopReason&&j.error===mapped&&ACTUAL_STOP_REASONS.includes(b.safeCategory)&&(b.screenedPublicResultSHA256===null||(b.dispatched&&digest(b.screenedPublicResultSHA256)))&&(b.dispatched||b.screenedPublicResultSHA256===null),'origin_failure_binding');if(b.safeCategory==='semantic_replay_refused')ok(b.dispatched&&digest(b.screenedPublicResultSHA256)&&semanticReasons.has(b.semanticFailureReason),'origin_semantic_failure_binding');else ok(b.semanticFailureReason===null,'origin_semantic_failure_binding');}
 }
 ok(dispatched===v.dispatchedOrigins,'origin_dispatched_count');return true;
}
// Inert exact first-chain-row fixture only. Tests cannot invoke actual file
// read or provider transport, and do not publish caller-supplied evidence.
export function validateAeroLauncherOriginFixture(fixtureJson){
 ok(typeof fixtureJson==='string'&&Buffer.byteLength(fixtureJson)<=32768,'origin_fixture_required');let f;try{f=JSON.parse(fixtureJson);ok(JSON.stringify(f)===fixtureJson,'origin_fixture_required')}catch{throw Error('origin_fixture_required')}
 ok(exact(f,['summary','expected','origins','journal'])&&Array.isArray(f.origins)&&Array.isArray(f.journal),'origin_fixture_required');validateActualChildSummaryData(f.summary,f.expected);ok(f.summary.reservedOrigins<=1&&sha(f.origins.map(json).join(''))===f.summary.originsSHA256&&sha(f.journal.map(json).join(''))===f.summary.journalSHA256,'origin_fixture_digest');
 verifyOriginJournalRows(f.summary,{requests:[{id:1,anchor:null,role:'chain',method:'eth_chainId',params:[]}]},f.origins,f.journal);return {fixtureOnly:true,originJournalShapeValid:true,actualOriginProven:false,executionAdmitted:false};
}
function verifyRetainedSummary(v,g,m,privateValues){
 const origins=readExactRetained(ACTUAL_NAMES.origins,512*1024,v.originsSHA256,2*v.reservedOrigins,privateValues),journal=readExactRetained(ACTUAL_NAMES.journal,6*1024*1024,v.journalSHA256,v.journalRows,privateValues);verifyOriginJournalRows(v,m,origins,journal);
 const replay=g.replayAeroFirstCrossPoolStateJournal(m,journal);ok(replay.actualOriginProven===false&&replay.networkAuthorized===false&&replay.journalSHA256===v.journalSHA256&&replay.validatedRows===v.validatedRows&&replay.suppliedRows===v.journalRows&&replay.trailingRowsAfterTerminalFailure===0,'child_summary_replay_binding');
 // Child can complete all rows and still be terminal partial if its final
 // deadline gate fails; do not relabel that as a complete transport run.
 if(v.status==='complete_transport_only')ok(replay.failure===null&&replay.canonicalRecheckMatched===true,'child_summary_recheck_binding');
 return true;
}
async function launch(file,d){
 assertActualAeroLauncherAdmitted(d);const p=readApprovedContext(file,d),node=verifyActualNodeBinary();verifyWindow(p);
 const wr=await import('./aero-first-cross-pool-state-actual-runner.mjs');ok(wr.ACTUAL_WIRE_RUNNER_ENABLED===true&&wr.ACTUAL_WIRE_SCOPE_SHA256===ACTUAL_SCOPE_MANIFEST_SHA256&&same(wr.ACTUAL_WIRE_STOP_REASONS,ACTUAL_STOP_REASONS),'actual_wire_not_admitted');
 const g=await import('./aero-first-cross-pool-state-plan.mjs'),m=g.buildAeroFirstCrossPoolStateManifest();ok(g.digestAeroFirstCrossPoolStateManifest()===ACTUAL_SCOPE_MANIFEST_SHA256&&m.requests.length===63,'actual_scope_manifest_changed');
 verifyWindow(p);const endpoint=readApprovedAeroEndpoint(p),env=makeActualChildEnvironment(process.env,endpoint,p),capability=validateActualChildEnvironment(env,p);ok(capability.endpoint===endpoint,'actual_endpoint_changed');
 const record=buildActualAttemptRecord(p,d),attemptDigest=sha(Buffer.from(json(record))),release=acquireActualSharedLock(record,p,d);let result;
 try{
  reserveActualMarker(ACTUAL_NAMES.attempt,record,p,d);
  const expect={privateManifestSHA256:d,attemptDigest,authorizedStartUtc:p.authorizedStartUtc,authorizedEndUtc:p.authorizedEndUtc,createdAt:record.createdAt};
  let childSummary=null;
  try{
   const remaining=verifyWindow(p);ok(remaining>0&&remaining<=ACTUAL_LIMITS.maximumElapsedMs,'launcher_window');
   // One child only, no shell, no inherited ambient env, no stderr forwarding.
   // Timeout covers the entire remaining absolute read-scope duration.
   const child=spawnSync(node,[RUNNER,'--run',file,d],{env,cwd:ROOT,shell:false,stdio:['ignore','pipe','ignore'],timeout:remaining,maxBuffer:8192,killSignal:'SIGKILL'});
   ok(!child.error&&child.signal===null&&[0,1].includes(child.status)&&Buffer.isBuffer(child.stdout),'child_unavailable');
   const decoded=decodeSummary(child.stdout,expect,capability.redactionValues);ok(child.status===(decoded.status==='complete_transport_only'?0:1),'child_exit_status');
   verifyRetainedSummary(decoded,g,m,capability.redactionValues);childSummary=decoded;
  }catch{/* Keep all partial origin/journal files; output typed terminal only. */}
  result={schemaVersion:1,sourceType:'actual_read_only_launcher_terminal',scopeManifestSHA256:ACTUAL_SCOPE_MANIFEST_SHA256,privateManifestSHA256:d,attemptDigest,startedAt:record.createdAt,finishedAt:new Date().toISOString(),status:childSummary?'child_summary_verified':'child_unavailable_or_invalid',reason:childSummary?null:'child_result_unavailable_or_invalid',childSummary,...ACTUAL_CLOSED_FLAGS};
  redact(json(result),capability.redactionValues);reserveActualMarker(ACTUAL_NAMES.result,result,p,d);
 }finally{release()}
 process.stdout.write(json(result));if(result.childSummary?.status!=='complete_transport_only')process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(json(buildActualAeroLauncherDraft()));
 else if(process.argv.length===5&&process.argv[2]==='--run')try{await launch(process.argv[3],process.argv[4])}catch{process.stderr.write('actual_aero_launcher_not_admitted_or_failed\n');process.exitCode=1}
 else{process.stderr.write('actual_aero_launcher_not_admitted\n');process.exitCode=1}
}
