// One-shot fixed-scope read-only origin transport. No quote, signing, arbitrary
// targets or execution. Importing this module never sends a request.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {declaration as plan,declarationBytes as planBytes,validateJournal} from './curve-ng-continuation-holdings.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)},copy=structuredClone;
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-continuation-holdings-';
const planSHA='8900848ae134ab0bd43e4a3fbee6c406d65968a20fb89a74ac06bcd3c65f4ab3',planSourceSHA='dbaa7c73f6b72f9f3a1ad0eca2ea976a0304a49d3e75ff0fd266c8b4eadce60b';
ok(sha(planBytes())===planSHA&&readFileSync(new URL(prefix+'declaration.json',dir)).equals(planBytes())&&sha(readFileSync(new URL('./curve-ng-continuation-holdings.mjs',import.meta.url)))===planSourceSHA,'plan_pin');
const P=plan(),schedule=P.schedule,limits={...P.limits,maxArchiveBytes:16*1024*1024};
const authority=Symbol('explicit private one-shot cli authorization');
const safeErrors=new Set(['transport_error','http_error','body_read_error','response_too_large','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','provider_envelope_error','unknown_result']);
export function declaration(){return copy({schemaVersion:1,profileId:'curve-ng-usdbc-holdings-origin-v1',chainId:P.chainId,head:P.head,planSHA256:planSHA,planSourceSHA256:planSourceSHA,runnerSHA256:sha(readFileSync(new URL(import.meta.url))),sourcePins:P.pins,schedule,limits,plannedAddresses:8,plannedHoldingReads:16,registryMembershipVerified:false,reservesVerified:false,usableLiquidityInferred:false,quoteAttempted:false,sourceBytecodeEquivalence:false,networkAllowed:false,currentVerified:false,executable:false});}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const serializeJournal=j=>Buffer.from(j.map(r=>JSON.stringify(r)+'\n').join(''));
function canonicalReply(r){
 ok(r&&Object.keys(r).length===1,'reply_shape');
 if(Object.hasOwn(r,'error')){ok(safeErrors.has(r.error),'unsafe_error');return {error:r.error};}
 ok(Object.hasOwn(r,'result')&&r.result!==undefined,'unknown_result');
 // Treat JSON value as raw provider result; keep original data and bound.
 const text=JSON.stringify(r.result);ok(typeof text==='string'&&Buffer.byteLength(text)<=limits.maxResponseBytes,'response_too_large');
 return {result:JSON.parse(text)};
}
function render(lines,fixture,stopReason){
 const p=validateJournal(lines),complete=p.canonicalRecheckMatched;
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_exact_hash_token_holding_observation',
  declarationSHA256:sha(declarationBytes()),head:P.head,status:complete?'observed_token_holdings_only':'partial_or_unavailable',
  startedAt:lines[0]?.startedAt??null,finishedAt:lines.at(-1)?.finishedAt??null,requests:lines.length,stopReason,
  projection:p,journalSHA256:sha(serializeJournal(lines)),journal:copy(lines),registryMembershipVerified:false,reservesVerified:false,usableLiquidityInferred:false,
  poolRuntimeVerified:false,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,networkAllowed:false,executable:false};
}
export async function acquire(rpc,{fixture=true,wireAuthority=null,wait=sleep,now=Date.now,onJournal=()=>{}}={}){
 ok(typeof rpc==='function'&&(fixture===true||fixture===false&&wireAuthority===authority),'not_authorized');
 const journal=[];let bytes=0,stopReason=null;
 for(const [i,s] of schedule.entries()){
  if(i)await wait(limits.waitMs);
  const startedAt=new Date(now()).toISOString();
  if(i&&Date.parse(startedAt)-Date.parse(journal.at(-1).finishedAt)<limits.minimumObservedPaceMs){stopReason='pace_refused_before_read';break;}
  if(bytes+limits.maxResponseBytes+4096>limits.maxJournalBytes){stopReason='journal_cap_before_read';break;}
  let response;
  try{response=canonicalReply(await rpc({jsonrpc:'2.0',id:i+1,method:s.method,params:copy(s.params)}));}
  catch(e){response={error:e?.message==='response_too_large'?'response_too_large':'transport_error'};}
  const r={id:i+1,method:s.method,params:copy(s.params),startedAt,...response,finishedAt:new Date(now()).toISOString()};
  journal.push(r);bytes+=Buffer.byteLength(JSON.stringify(r)+'\n');ok(bytes<=limits.maxJournalBytes,'journal_cap');
  onJournal(copy(r));
  const p=validateJournal(journal);
  if(p.failure){stopReason='mandatory_validation_or_provider_failure';break;}
 }
 return render(journal,fixture,stopReason);
}
// Dedicated endpoint only, fixed sequential request allowlist; no automatic
// redirects, fallback, retries, propagated provider errors or credentials.
export function transport(endpoint,{fetchFn=fetch}={}){
 ok(typeof endpoint==='string','endpoint_not_approved');const u=new URL(endpoint);
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'endpoint_not_approved');
 const key=u.pathname.split('/').at(-1);let cursor=0,stopped=false;
 return async req=>{
  const s=schedule[cursor];
  ok(!stopped&&s&&req?.jsonrpc==='2.0'&&req.id===cursor+1&&req.method===s.method&&eq(req.params,s.params)&&Object.keys(req).length===4,'request_scope');
  cursor++;const fail=error=>{stopped=true;return {error};};
  let res;try{res=await fetchFn(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(limits.timeoutMs)});}catch{return fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});return fail('http_error');}
  const chunks=[];let total=0;
  try{for await(const c of res.body){total+=c.length;if(total>limits.maxResponseBytes)return fail('response_too_large');chunks.push(c);}}catch{return fail('body_read_error');}
  let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));}catch{return fail('invalid_utf8');}
  if(t.includes(key)||t.includes(u.href))return fail('credential_echo_refused');
  let obj;try{obj=JSON.parse(t);}catch{return fail('malformed_json');}
  if(obj?.jsonrpc!=='2.0'||obj.id!==req.id||Object.hasOwn(obj,'result')===Object.hasOwn(obj,'error'))return fail('provider_envelope_error');
  if(Object.hasOwn(obj,'error'))return fail('provider_rpc_error');
  return {result:obj.result};
 };
}
export function replayEvidence(a,lines=a.journal){
 ok(a&&['synthetic_transport_fixture','historical_exact_hash_token_holding_observation'].includes(a.sourceType)&&eq(lines,a.journal)&&a.declarationSHA256===sha(declarationBytes()),'archive_scope');
 for(const r of lines){
  const canonical=canonicalReply(Object.hasOwn(r,'error')?{error:r.error}:{result:r.result});
  ok(eq(r,{id:r.id,method:r.method,params:r.params,startedAt:r.startedAt,...canonical,finishedAt:r.finishedAt}),'receipt_shape');
 }
 const p=validateJournal(lines);
 const stop=p.failure?'mandatory_validation_or_provider_failure':lines.length===limits.maxOriginReads?null:a.stopReason;
 ok(p.failure||lines.length===limits.maxOriginReads||['pace_refused_before_read','journal_cap_before_read'].includes(stop),'unexplained_partial');
 ok(eq(a,render(lines,a.sourceType==='synthetic_transport_fixture',stop)),'archive_projection_mismatch');return copy(a);
}
export function readVerifiedEvidence(resultPath,resultSha,journalPath,journalSha,resultRawSha,journalRawSha){
 const pinned=(path,digest,rawDigest,max)=>{const b=readFileSync(path);ok(b.length<=max&&sha(b)===digest,'archive_digest');const raw=gunzipSync(b,{maxOutputLength:max});ok(sha(raw)===rawDigest,'raw_digest');return raw;};
 const a=JSON.parse(pinned(resultPath,resultSha,resultRawSha,limits.maxArchiveBytes)),raw=pinned(journalPath,journalSha,journalRawSha,limits.maxJournalBytes);
 ok(raw.length===0||raw.toString('utf8').endsWith('\n'),'journal_format');
 const lines=raw.length===0?[]:raw.toString('utf8').slice(0,-1).split('\n').map(JSON.parse);
 ok(serializeJournal(lines).equals(raw),'journal_bytes');return replayEvidence(a,lines);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--declaration')process.stdout.write(declarationBytes());
  else {
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'explicit_frozen_declaration_required');
   const d=readFileSync(new URL(prefix+'runner-declaration.json',dir));
   ok(sha(d)===process.argv[3]&&d.equals(declarationBytes()),'declaration_changed');
   const raw=new URL(prefix+'origin-journal.jsonl',dir),result=new URL(prefix+'result.json.gz',dir),journal=new URL(prefix+'journal.jsonl.gz',dir);
   ok(!existsSync(raw)&&!existsSync(result)&&!existsSync(journal),'output_exists');
   const rpc=transport(process.env.BASE_RPC_URL),fd=openSync(raw,'wx',0o600);let a;
   try{a=await acquire(rpc,{fixture:false,wireAuthority:authority,onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   const rawJournal=readFileSync(raw),rawResult=Buffer.from(JSON.stringify(a,null,2)+'\n');
   ok(rawJournal.equals(serializeJournal(a.journal))&&rawResult.length<=limits.maxArchiveBytes,'archive_bytes');replayEvidence(a,a.journal);
   writeFileSync(result,gzipSync(rawResult),{flag:'wx',mode:0o600});writeFileSync(journal,gzipSync(rawJournal),{flag:'wx',mode:0o600});
   console.log(JSON.stringify({status:a.status,requests:a.requests,coverage:a.projection.coverage,resultSHA256:sha(readFileSync(result)),resultRawSHA256:sha(rawResult),journalSHA256:sha(readFileSync(journal)),journalRawSHA256:sha(rawJournal),executable:false}));
   if(a.status!=='observed_token_holdings_only')process.exitCode=1;
  }
 }catch{console.error('Bounded token holdings observation stopped');process.exitCode=1;}
}
