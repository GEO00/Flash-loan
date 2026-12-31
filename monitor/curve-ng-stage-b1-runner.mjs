// Bounded read-only origin runner. Never auto-run on import; explicit frozen
// declaration CLI authorization required. No quotes, wallet or writes to chain.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {declaration as plan,declarationBytes as planBytes,validateSyntheticJournal} from './curve-ng-stage-b1-plan.mjs';
const SHA=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(a,r)=>{if(!a)throw Error(r)},copy=structuredClone;
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-stage-b1-';
const expectedPlan='f809503d4f0b66eb3af0b9ebff5792b6ebd8d81b4c67d458f49227ba20c5eb73',expectedSource='ae5cc5b81355de005fb2ad0086d1e4ee5f64208874b9fd8d15d894e86c764b4c';
ok(SHA(planBytes())===expectedPlan&&readFileSync(new URL(prefix+'declaration.json',dir)).equals(planBytes())&&SHA(readFileSync(new URL('./curve-ng-stage-b1-plan.mjs',import.meta.url)))===expectedSource,'plan_pin_mismatch');
const P=plan(),schedule=P.schedule,limits=Object.freeze({maxOriginReads:101,waitMs:525,minPaceMs:520,timeoutMs:12000,maxResponseBytes:600000,maxJournalBytes:64*1024*1024,maxArchiveBytes:64*1024*1024,retries:0});
export function declaration(){return {schemaVersion:1,profileId:'curve-ng-stage-b1-origin-once-v1',chainId:8453,head:P.head,planSHA256:expectedPlan,planSourceSHA256:expectedSource,runnerSourceSHA256:SHA(readFileSync(new URL(import.meta.url))),sourceSHA256:P.sourceSHA256,slots:copy(P.slots),limits:copy(limits),schedule:copy(schedule),identityOnly:true,networkAllowed:false,currentVerified:false,quoteAttempted:false,executable:false};}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const codes=new Set(['transport_error','http_error','body_read_error','response_too_large','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','provider_envelope_error','unknown_result','execution_reverted']);
const exactEmptyRevert=e=>e&&Object.keys(e).sort().join(',')==='code,data,message'&&e.code===3&&e.message==='execution reverted'&&e.data==='0x';
const optional=(s)=>s.fn==='get_pool_asset_types'||s.role==='indices';
function safeReply(s,o){
 if(o&&Object.hasOwn(o,'error')){
  if(o.error==='execution_reverted'&&optional(s)&&exactEmptyRevert(o.providerError))return {error:o.error,providerError:copy(o.providerError)};
  ok(codes.has(o.error)&&o.error!=='execution_reverted'&&!Object.hasOwn(o,'result')&&!Object.hasOwn(o,'providerError'),'invalid_safe_error');
  return {error:o.error};
 }
 ok(o&&Object.hasOwn(o,'result'),'unknown_result');return {result:copy(o.result)};
}
function render(lines,fixture,stopReason){
 const p=validateSyntheticJournal(lines);
 const status=p.canonicalRecheckMatched?'observed_identity_only':'partial_or_unavailable';
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_exact_hash_identity_observation',declarationSHA256:SHA(declarationBytes()),head:P.head,status:fixture?'synthetic_'+status:status,identityOnly:true,requests:lines.length,stopReason,canonicalRecheckMatched:p.canonicalRecheckMatched,rows:p.rows,failure:p.failure,actualProviderCompletenessProven:false,sourceBytecodeEquivalent:false,reservesVerified:false,consumedInputVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,networkAllowed:false,executable:false,journal:copy(lines)};
}
const wireAuthority=Symbol('cli_only');
export async function acquire(rpc,{fixture=true,authority=null,wait=sleep,now=Date.now,onJournal=()=>{}}={}){
 ok(typeof rpc==='function'&&typeof fixture==='boolean'&&(fixture||authority===wireAuthority),'explicit_fixture_or_cli_mode_required');
 const journal=[];let bytes=0,stopReason=null;
 for(const [i,s] of schedule.entries()){
  if(i)await wait(limits.waitMs);
  const start=now();if(!Number.isSafeInteger(start)||i&&start-Date.parse(journal.at(-1).finishedAt)<limits.minPaceMs){stopReason='pace_or_clock_refused_before_read';break;}
  // Reserve worst-case bounded serialized result before issuing a read.
  if(bytes+limits.maxResponseBytes+10000>limits.maxJournalBytes){stopReason='journal_cap_before_read';break;}
  const row={id:i+1,method:s.method,params:copy(s.params),startedAt:new Date(start).toISOString()};
  try{Object.assign(row,safeReply(s,await rpc({jsonrpc:'2.0',id:row.id,method:s.method,params:copy(s.params)})));}catch{row.error='transport_error';}
  const end=now();ok(Number.isSafeInteger(end)&&end>=start,'clock_invalid_after_read');
  row.finishedAt=new Date(end).toISOString();
  let sz=Buffer.byteLength(JSON.stringify(row)+'\n');if(sz>limits.maxResponseBytes+10000){delete row.result;delete row.providerError;row.error='response_too_large';sz=Buffer.byteLength(JSON.stringify(row)+'\n');}
  journal.push(row);bytes+=sz;onJournal(copy(row));const p=validateSyntheticJournal(journal);
  if(p.failure){stopReason='mandatory_validation_or_provider_failure';break;}
 }
 return render(journal,fixture,stopReason);
}
// Transport injection only for fixture tests. The CLI constructs this exact
// endpoint transport once, never accepts arbitrary targets/methods.
export function transport(endpoint,{fetchFn=fetch}={}){
 const u=new URL(endpoint);ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'endpoint_not_approved');
 const key=u.pathname.split('/').at(-1);let cursor=0,stopped=false;
 return async req=>{
  const s=schedule[cursor];ok(!stopped&&s&&req.jsonrpc==='2.0'&&req.id===cursor+1&&req.method===s.method&&same(req.params,s.params),'request_scope_mismatch');cursor++;
  const fail=error=>{stopped=true;return {error};};
  let res;try{res=await fetchFn(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(limits.timeoutMs)});}catch{return fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});return fail('http_error');}
  const chunks=[];let n=0;
  try{for await(const part of res.body){n+=part.length;if(n>limits.maxResponseBytes)return fail('response_too_large');chunks.push(part);}}catch{return fail('body_read_error');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));}catch{return fail('invalid_utf8');}
  if(text.includes(key)||text.includes(u.href))return fail('credential_echo_refused');
  let obj;try{obj=JSON.parse(text);}catch{return fail('malformed_json');}
  if(obj?.jsonrpc!=='2.0'||obj.id!==req.id||Object.hasOwn(obj,'result')===Object.hasOwn(obj,'error'))return fail('provider_envelope_error');
  if(Object.hasOwn(obj,'error')){
   // Empty EVM revert is an unavailable getter observation, not evidence
   // that its selector is absent. The plan independently checks meta=true.
   if(optional(s)&&exactEmptyRevert(obj.error))return {error:'execution_reverted',providerError:copy(obj.error)};
   return fail('provider_rpc_error');
  }
  return {result:obj.result};
 };
}
export function replayEvidence(a,lines=a.journal){
 ok(a&&['synthetic_transport_fixture','historical_exact_hash_identity_observation'].includes(a.sourceType)&&same(lines,a.journal)&&a.declarationSHA256===SHA(declarationBytes())&&lines.length<=limits.maxOriginReads,'archive_scope');
 let bytes=0;
 for(const [i,r] of lines.entries()){
  const s=schedule[i],canonical=Object.hasOwn(r,'error')?safeReply(s,{error:r.error,...(r.providerError?{providerError:r.providerError}:{})}):safeReply(s,{result:r.result});
  ok(same(r,{id:r.id,method:r.method,params:r.params,startedAt:r.startedAt,...canonical,finishedAt:r.finishedAt}),'journal_shape_or_error_provenance');
  bytes+=Buffer.byteLength(JSON.stringify(r)+'\n');ok(bytes<=limits.maxJournalBytes,'journal_cap');
 }
 const p=validateSyntheticJournal(lines);const reason=p.failure?'mandatory_validation_or_provider_failure':lines.length===101?null:a.stopReason;
 ok(lines.length===101||p.failure||['pace_or_clock_refused_before_read','journal_cap_before_read'].includes(reason),'unexplained_partial');
 const rebuilt=render(lines,a.sourceType==='synthetic_transport_fixture',reason);
 ok(same(rebuilt,a),'archive_replay_mismatch');return rebuilt;
}
export function readVerifiedEvidence(resultPath,resultSHA,journalPath,journalSHA){
 const read=(p,d,max)=>{const b=readFileSync(p);ok(b.length<=max&&SHA(b)===d,'evidence_digest');return gunzipSync(b,{maxOutputLength:max});};
 const a=JSON.parse(read(resultPath,resultSHA,limits.maxArchiveBytes)),lines=read(journalPath,journalSHA,limits.maxJournalBytes).toString('utf8').trimEnd().split('\n').filter(Boolean).map(JSON.parse);
 return replayEvidence(a,lines);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--declaration')process.stdout.write(declarationBytes());
  else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'explicit_frozen_declaration_required');
   const d=readFileSync(new URL(prefix+'runner-declaration.json',dir));ok(SHA(d)===process.argv[3]&&d.equals(declarationBytes()),'declaration_changed');
   const raw=new URL(prefix+'origin-journal.jsonl',dir),f=new URL(prefix+'result.json.gz',dir),j=new URL(prefix+'journal.jsonl.gz',dir);
   ok(!existsSync(raw)&&!existsSync(f)&&!existsSync(j),'output_exists');
   const rpc=transport(process.env.BASE_RPC_URL),fd=openSync(raw,'wx',0o600);let a;
   try{a=await acquire(rpc,{fixture:false,authority:wireAuthority,onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   const lines=readFileSync(raw),b=Buffer.from(JSON.stringify(a,null,2)+'\n');ok(lines.length<=limits.maxJournalBytes&&b.length<=limits.maxArchiveBytes,'archive_cap');
   replayEvidence(a,lines.toString('utf8').trimEnd().split('\n').filter(Boolean).map(JSON.parse));
   writeFileSync(f,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(j,gzipSync(lines),{flag:'wx',mode:0o600});
   console.log(JSON.stringify({status:a.status,requests:a.requests,rows:a.rows.length,sha256:SHA(readFileSync(f)),journalSHA256:SHA(readFileSync(j)),executable:false}));if(a.status!=='observed_identity_only')process.exitCode=1;
  }
 }catch{console.error('Bounded Curve identity observation stopped');process.exitCode=1;}
}
