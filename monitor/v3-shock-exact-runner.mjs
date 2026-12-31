// Fixed exact parent/event header and scoped-log reconciliation runner.
// No quotes or state mutation. Actual origin use requires a separately
// approved frozen declaration AND exact retained actual stream archive.
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {buildShockExactPlan,reconcileShockSelection,replayArchive,decodeWatchedLog} from './v3-shock-stream.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash,assessHeaderLogScope} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-shock-exact-',streamPrefix='base-2026-12-31-v3-shock-stream-';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(p,r)=>{if(!p)throw Error(r)};
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&!/^0+$/.test(x);
const bytes=a=>Buffer.from(JSON.stringify(a,null,2)+'\n');
const journalBytes=rows=>Buffer.from(rows.map(r=>JSON.stringify(r)+'\n').join(''));
const STREAM_SOURCE_SHA='52b41e1302b5b320c35549f548d94b9a10be0ab23d72f1051f531d18066736d0',STREAM_DECL_SHA='c0706dc385245eb4759360c633696be5f6e6b68a47e29aed63fa787fda115d47';
ok(sha(readFileSync(new URL('v3-shock-stream.mjs',import.meta.url)))===STREAM_SOURCE_SHA&&sha(readFileSync(new URL(streamPrefix+'declaration.json',dir)))===STREAM_DECL_SHA,'stream_source_changed');
const B=Object.freeze({maximumReads:11,requestedPaceMs:525,minimumObservedPaceMs:520,timeoutMs:10000,maxResponseBytes:1500000,maxArchiveBytes:24*1024*1024});
const safe=e=>/^[a-z_0-9]+$/.test(e?.message)?e.message:'validation_error';
export function deriveShockExactDeclaration({archive,streamRawSHA256,streamArtifactSHA256,fixture=false}={}){
 ok(archive&&digest(streamRawSHA256)&&digest(streamArtifactSHA256)&&sha(bytes(archive))===streamRawSHA256,'stream_digest_mismatch');
 ok(archive.sourceType===(fixture?'synthetic_transport_fixture':'actual_dedicated_subscription')&&archive.declarationSHA256===STREAM_DECL_SHA&&archive.status==='observed'&&archive.executable===false&&archive.currentVerified===false,'stream_source_type_or_status');
 const p=replayArchive(archive),selected=p.selection;
 ok(selected.status==='observed_shock_anchors_requires_exact_reconciliation'&&selected.anchors.some(a=>a.status==='provisional_observed_trigger'),'no_eligible_exact_anchor');
 const plan=buildShockExactPlan(archive);
 ok(plan.rows.length===1+5*plan.anchors.length&&plan.anchors.length<=2&&plan.rows.length<=B.maximumReads&&plan.networkAuthorized===false,'exact_plan_scope');
 return {schemaVersion:1,purpose:'Independent historical exact header/log reconciliation of selected original shock anchors only, no pricing',sourceType:archive.sourceType,chainId:8453,streamRawSHA256,streamArtifactSHA256,streamDeclarationSHA256:STREAM_DECL_SHA,streamSourceSHA256:STREAM_SOURCE_SHA,
  originalAnchors:selected.anchors.map(a=>({head:a.head,parent:a.parent,poolId:a.poolId,trigger:a.trigger,status:a.status,reason:a.reason})),missingAnchors:selected.missingAnchors,plan,bounds:B,sourceSHA256:sha(readFileSync(new URL('v3-shock-exact-runner.mjs',import.meta.url))),
  currentVerified:false,candidateEligible:false,executable:false};
}
function retainedAnchors(d,reconciled){
 return d.originalAnchors.map(a=>{
  if(a.status==='withheld')return {status:'withheld_original_anchor',anchor:a,reason:a.reason??'stream_withheld',currentVerified:false,executable:false};
  const result=reconciled?.anchors?.find(r=>r.anchor.head.hash===a.head.hash);
  return result??{status:'reconciliation_unavailable',anchor:a,reason:'exact_receipt_cohort_incomplete_or_invalid',currentVerified:false,executable:false};
 });
}
// Fail immediately on mismatched exact response, before any later anchor
// is queried. Matching scoped logs to the already replayed stream preserves
// the trigger; the final frozen reconciler checks the full cohort again.
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
const key=l=>JSON.stringify({address:l.address.toLowerCase(),blockHash:l.blockHash.toLowerCase(),blockNumber:BigInt(l.blockNumber).toString(),transactionHash:l.transactionHash.toLowerCase(),transactionIndex:BigInt(l.transactionIndex).toString(),logIndex:BigInt(l.logIndex).toString(),topics:l.topics.map(x=>x.toLowerCase()),data:l.data.toLowerCase()});
function validateExactResponse(spec,row,archive,heads){
 if(spec.role==='chain'){ok(row.result==='0x2105','wrong_chain');return;}
 const a=archive.projection.selection.anchors.find(x=>x.head.hash===spec.eventHash);ok(a&&a.status==='provisional_observed_trigger','anchor_scope_invalid');
 let state=heads.get(spec.eventHash);if(!state){state={};heads.set(spec.eventHash,state);}
 if(spec.role==='event_logs'){
  ok(Array.isArray(row.result)&&row.result.length<=1024&&state.eventRaw,'exact_log_bound_or_header_missing');
  let prev=-1n,prevTx=-1n,lastHash=null;const txs=new Map();
  for(const l of row.result.map(decodeWatchedLog)){const ix=BigInt(l.logIndex),tx=BigInt(l.transactionIndex);ok(l.blockHash===a.head.hash&&l.blockNumber===a.head.number&&!l.removed&&ix>prev&&tx>=prevTx&&(tx===prevTx)===(l.transactionHash===lastHash)&&(!txs.has(l.transactionHash)||txs.get(l.transactionHash)===tx),'exact_log_order_or_scope');prev=ix;prevTx=tx;lastHash=l.transactionHash;txs.set(l.transactionHash,tx);}
  ok(eq(row.result.map(key),a.streamLogs.map(key)),'exact_stream_log_mismatch');
  ok(assessHeaderLogScope({header:state.eventRaw,expectedHead:a.head,addresses:archive.declaration.addresses,observedLogs:row.result}).status!=='unavailable','exact_bloom_contradiction');return;
 }
 const h=core(normalizeHead(row.result));ok(reconstructHeaderHash(row.result)===h.hash,'exact_header_hash_mismatch');
 if(spec.role==='parent_pre'||spec.role==='parent_post'){
  ok(h.hash===a.head.parentHash&&BigInt(h.number)+1n===BigInt(a.head.number)&&h.timestampSeconds<=a.head.timestampSeconds&&(!a.parent||eq(h,a.parent)),'exact_parent_header_mismatch');
  if(spec.role==='parent_pre')state.parent=h;else ok(eq(state.parent,h),'parent_canonical_recheck_mismatch');
 }else{
  ok(eq(h,a.head)&&state.parent?.hash===h.parentHash,'exact_event_header_mismatch');
  if(spec.role==='event_pre'){state.event=h;state.eventRaw=row.result;}else ok(eq(state.event,h),'event_canonical_recheck_mismatch');
 }
}
export async function acquireShockExact(rpc,{archive,d,wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 ok(eq(deriveShockExactDeclaration({archive,streamRawSHA256:d.streamRawSHA256,streamArtifactSHA256:d.streamArtifactSHA256,fixture}),d),'declaration_scope_mismatch');
 let failure=null,active=null,reconciled=null;const journal=[],heads=new Map(),startedAt=new Date(now()).toISOString();
 try{
  for(const spec of d.plan.rows){
   active={id:spec.id,role:spec.role,eventHash:spec.eventHash??null};ok(journal.length<B.maximumReads,'read_budget');if(journal.length)await wait(B.requestedPaceMs);
   const row={id:spec.id,method:spec.method,params:spec.params,role:spec.role,eventHash:spec.eventHash??null,startedAt:new Date(now()).toISOString()};
   ok(row.id===journal.length+1&&(journal.length===0||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=B.minimumObservedPaceMs),'observed_pace_violation');journal.push(row);
   try{row.result=await rpc({jsonrpc:'2.0',id:row.id,method:row.method,params:row.params});}
   catch(e){row.error=e?.safeCode||'transport_or_provider_error';throw Error(row.error);}
   finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
   validateExactResponse(spec,row,archive,heads);
  }
  reconciled=reconcileShockSelection({archive,streamRawSHA256:d.streamRawSHA256,exactJournal:journal,exactJournalSHA256:sha(journalBytes(journal))});
 }catch(e){failure={...active,reason:safe(e)};}
 return {schemaVersion:1,sourceType:fixture?'synthetic_exact_reconciliation':'actual_exact_historical_reconciliation',declarationSHA256:sha(bytes(d)),streamRawSHA256:d.streamRawSHA256,streamArtifactSHA256:d.streamArtifactSHA256,status:failure?'partial_or_unavailable':reconciled?.status??'withheld',failure,startedAt,finishedAt:new Date(now()).toISOString(),requests:journal.length,plannedReads:d.plan.rows.length,journalSHA256:sha(journalBytes(journal)),journal,reconciled,originalAnchors:retainedAnchors(d,reconciled),missingAnchors:d.missingAnchors,providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false};
}
function transport(endpoint,d){
 const u=new URL(endpoint);ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');const key=u.pathname.slice(4);let idx=0,stopped=false;
 return async req=>{
  const fail=code=>{stopped=true;throw Object.assign(Error(code),{safeCode:code});};
  const r=d.plan.rows[idx];if(stopped||!r||idx>=B.maximumReads||req?.jsonrpc!=='2.0'||req.id!==r.id||req.method!==r.method||!eq(req.params,r.params))fail('fixed_scope_refused');idx++;
  let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(B.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let size=0,parts=[];try{for await(const c of res.body){size+=c.length;if(size>B.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(text.includes(key)||text.includes(u.href))fail('credential_echo_refused');
  let m;try{m=JSON.parse(text);}catch{fail('malformed_json');}if(m?.jsonrpc!=='2.0'||m.id!==r.id||m.error||!Object.hasOwn(m,'result'))fail('provider_rpc_error');return m.result;
 };
}
export async function replayShockExact({archive,d,result,journalLines=result.journal}={}){
 ok(result.schemaVersion===1&&result.declarationSHA256===sha(bytes(d))&&result.streamRawSHA256===d.streamRawSHA256&&result.streamArtifactSHA256===d.streamArtifactSHA256&&result.requests===result.journal.length&&result.requests<=B.maximumReads&&eq(journalLines,result.journal)&&sha(journalBytes(journalLines))===result.journalSHA256,'archive_scope_mismatch');
 let i=0,prior=null,invalid=false,clock=Date.parse(result.startedAt);
 const out=await acquireShockExact(async req=>{
  const r=result.journal[i++];
  try{ok(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params),'journal_scope_mismatch');const a=Date.parse(r.startedAt),b=Date.parse(r.finishedAt);ok(Number.isFinite(a)&&Number.isFinite(b)&&b>=a&&a>=Date.parse(result.startedAt)&&b<=Date.parse(result.finishedAt)&&(prior===null||a-prior>=B.minimumObservedPaceMs),'journal_time_mismatch');prior=b;ok(r.error?(!Object.hasOwn(r,'result')&&/^[a-z_0-9]+$/.test(r.error)):Object.hasOwn(r,'result'),'journal_result_missing');}catch{invalid=true;throw Error('replay_invalid');}
  if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;
 },{archive,d,fixture:result.sourceType==='synthetic_exact_reconciliation',wait:async()=>{clock+=B.requestedPaceMs},now:()=>clock});
 ok(!invalid&&i===result.journal.length&&eq(result.journal.map(r=>[r.role,r.eventHash]),out.journal.map(r=>[r.role,r.eventHash]))&&['status','failure','requests','plannedReads','originalAnchors','missingAnchors','providerCompletenessProven','currentVerified','candidateEligible','executable','sourceType'].every(k=>eq(result[k],out[k])),'replay_mismatch');
 // Reconciliation result contains digest of actual receipt timestamps.
 // Recompute from original verified raw journal, not synthetic replay times.
 if(!result.failure)ok(eq(result.reconciled,reconcileShockSelection({archive,streamRawSHA256:d.streamRawSHA256,exactJournal:result.journal,exactJournalSHA256:result.journalSHA256})),'reconciled_archive_mismatch');
 return result;
}
function readFixedStream(expectedArtifactSHA){
 const rawPath=new URL(streamPrefix+'result.json',dir),gzPath=new URL(streamPrefix+'result.json.gz',dir),hasRaw=existsSync(rawPath),hasGz=existsSync(gzPath);ok(hasRaw!==hasGz,'missing_or_ambiguous_stream_archive');
 const packed=readFileSync(hasRaw?rawPath:gzPath);ok(packed.length<=B.maxArchiveBytes&&sha(packed)===expectedArtifactSHA,'stream_artifact_digest_mismatch');
 const raw=hasGz?gunzipSync(packed,{maxOutputLength:B.maxArchiveBytes}):packed,archive=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));ok(eq(bytes(archive),raw),'noncanonical_retained_stream_bytes');
 return {archive,streamRawSHA256:sha(raw),streamArtifactSHA256:expectedArtifactSHA};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===4&&process.argv[2]==='--declaration'){
   ok(digest(process.argv[3]),'stream_artifact_digest_required');console.log(JSON.stringify(deriveShockExactDeclaration(readFixedStream(process.argv[3])),null,2));
  }else{
   ok(process.argv.length===3&&digest(process.argv[2]),'approved_declaration_hash_required');
   const dBytes=readFileSync(new URL(prefix+'declaration.json',dir));ok(sha(dBytes)===process.argv[2],'declaration_digest_mismatch');const d=JSON.parse(dBytes),input=readFixedStream(d.streamArtifactSHA256);ok(eq(deriveShockExactDeclaration(input),d)&&eq(bytes(d),dBytes),'declaration_scope_mismatch');
   const raw=new URL(prefix+'result.json',dir),gz=new URL(prefix+'result.json.gz',dir),j=new URL(prefix+'journal.jsonl',dir);ok([raw,gz,j].every(x=>!existsSync(x)),'sample_already_retained');const rpc=transport(process.env.BASE_RPC_URL||'',d);
   writeFileSync(j,'',{flag:'wx'});const a=await acquireShockExact(rpc,{archive:input.archive,d,onJournal:r=>appendFileSync(j,JSON.stringify(r)+'\n')});const b=bytes(a);ok(b.length<=B.maxArchiveBytes,'archive_limit');writeFileSync(b.length>100000?gz:raw,b.length>100000?gzipSync(b):b,{flag:'wx'});await replayShockExact({archive:input.archive,d,result:a});console.log(JSON.stringify({status:a.status,requests:a.requests,plannedReads:a.plannedReads,failure:a.failure,anchors:a.originalAnchors.map(x=>({head:x.anchor.head.number,status:x.status,reason:x.reason??null}))}));if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Bounded independent shock reconciliation unavailable');process.exitCode=1;}
}
