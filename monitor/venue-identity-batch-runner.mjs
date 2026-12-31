// Two fixed historical venue identity lanes, globally serialized. No live scan,
// retry, alternate provider, arbitrary query, quote, signing, or transaction.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import * as aero from './aero-token-pool-identity.mjs';
import * as hydrex from './hydrex-registry-identity.mjs';
const IDS=Object.freeze(['aero','hydrex']),COUNTS=Object.freeze({aero:68,hydrex:13});
export const START='2026-12-31T09:48:00.000Z',END='2026-12-31T10:10:00.000Z',MAX_TOTAL=81,MIN_PACE=535;
const profile=id=>{if(id==='aero')return aero;if(id==='hydrex')return hydrex;throw Error('unknown_fixed_profile')};
const file=(id,n)=>new URL('../docs/evidence/'+profile(id).PREFIX+n,import.meta.url);
const lock=new URL('../docs/evidence/base-2026-12-31-venue-identity-batch.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('venue-identity-batch-local-failure');

export function buildBatchManifests(){return Object.fromEntries(IDS.map(id=>[id,profile(id).buildManifest()]));}
function privateTransport(endpoint,id,m,shared,{fetcher,now}){
 const {nextRequest,normalizeJournalEntry,classifyRpcEnvelope,journalBytes}=profile(id);
 ok(m.requests.length===COUNTS[id]&&m.limits.maxOriginReads===COUNTS[id]&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc===START&&m.endUtc===END&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method)),'transport_manifest_scope');
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.startUtc),end=Date.parse(m.endUtc);
 let stopped=false,busy=false,first=null,last=null,journalSize=0;const privateJournal=[];
 return async req=>{
  const fail=r=>{stopped=true;shared.failed=true;throw Object.assign(Error(r),{safeCode:r,[LOCAL_FAILURE]:true})};
  if(stopped||busy||shared.failed||shared.busy||shared.active!==id||shared.total>=MAX_TOTAL||privateJournal.length>=m.requests.length||privateJournal.length>=m.limits.maxOriginReads)fail('fixed_scope_refused');
  const t=now();
  if(!Number.isSafeInteger(t))fail('transport_time_budget');
  if(first===null){if(t<start||t>=end)fail('start_window_closed');first=t;}
  if(t<start||t>=end||t-first>=m.limits.maxElapsedMs||t<first||(last!==null&&t-last<m.limits.minPaceMs)||(shared.last!==null&&t-shared.last<MIN_PACE))fail('transport_time_budget');
  const st=new Date(t).toISOString(),budget=Math.min(m.limits.timeoutMs,m.limits.maxElapsedMs-(t-first),end-t);
  let s;
  try{
   s=nextRequest(privateJournal,new Date(first).toISOString(),st);
   // The next request must satisfy both independent replay and the frozen
   // immutable sequence, not arbitrary data contained in provider results.
   if(!s||!eq(s,m.requests[privateJournal.length]))fail('fixed_scope_refused');
   if(req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  }catch(e){if(e?.[LOCAL_FAILURE])throw e;fail('fixed_scope_refused');}
  busy=true;shared.busy=true;
  // Replay work itself may consume the remaining time; re-read the real
  // clock before any origin is authorized, without shifting journal start.
  const preflight=now();
  if(!Number.isSafeInteger(preflight)||preflight<t||preflight>=end||preflight-first>=m.limits.maxElapsedMs||preflight-t>=budget)fail('transport_time_budget');
  const remaining=Math.min(budget-(preflight-t),m.limits.maxElapsedMs-(preflight-first),end-preflight);
  let res;shared.total++;
  try{
   res=await fetcher(target,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params}),
    redirect:'error',signal:AbortSignal.timeout(Math.max(1,remaining))});
  }catch{fail('transport_error');}
  if(!res?.ok){
   try{await res?.body?.cancel()}catch{}
   // Never interpolate untrusted arbitrary provider text into safe errors.
   const status=res?.status;
   if(Number.isInteger(status)&&status>=100&&status<=599)fail('http_'+status);
   fail('transport_error');
  }
  let n=0,parts=[];
  try{
   for await(const chunk of res.body){
    if(!(chunk instanceof Uint8Array))fail('response_read_error');
    n+=chunk.length;if(n>m.limits.maxResponseBytes)fail('response_too_large');
    parts.push(chunk);
   }
  }catch(e){if(e?.[LOCAL_FAILURE])throw e;fail('response_read_error');}
  let raw;
  try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(key)||raw.includes(target))fail('credential_echo_refused');
  let v;try{v=JSON.parse(raw);}catch{fail('malformed_json');}
  // Parse then serialize as well to detect escaped credential echoes.
  const parsed=JSON.stringify(v);if(parsed.includes(key)||parsed.includes(target))fail('credential_echo_refused');
  let response;
  try{response=classifyRpcEnvelope(v,s);}catch{fail('provider_rpc_error');}
  if(response?.kind!=='result'||Object.keys(response).sort().join(',')!=='kind,result')fail('provider_rpc_error');
  if(Buffer.byteLength(JSON.stringify(response.result))>m.limits.maxResponseBytes)fail('response_too_large');
  const f=now();
  if(stopped||shared.failed)fail('fixed_scope_refused');
  if(!Number.isSafeInteger(f)||f<t||f-t>budget||f-first>m.limits.maxElapsedMs||f>=end)fail('transport_time_budget');
  const fi=new Date(f).toISOString();
  // Detached raw-response evidence. Malformed registry/header content remains
  // visible to the collector's journal; its nextRequest replay cannot advance
  // on invalid evidence. The returned object cannot mutate the private journal.
  let row;try{row=normalizeJournalEntry(s,detach(response),st,fi);}
  catch{fail('provider_rpc_error');}
  const rowBytes=journalBytes([row]).length;
  // Reserve a bounded final error-row slot; never permit a retained result
  // to push the independent journal over its frozen archive allowance.
  if(journalSize+rowBytes+4096>m.limits.maxJournalBytes)fail('response_too_large');
  journalSize+=rowBytes;privateJournal.push(row);
  busy=false;shared.busy=false;last=f;shared.last=f;return response;
 };
}

// No arbitrary public RPC transport: callers may only trigger the fixed ordered
// batch with both independently regenerated, approved manifests.
async function runBatch(endpoint,{manifests,approvedSHA,fetcher=fetch,now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms)),onStart=()=>{},onJournal=()=>{},onResult=()=>{}}={}){
 const fixed=buildBatchManifests();
 ok(eq(manifests,fixed)&&eq(Object.keys(approvedSHA??{}).sort(),[...IDS].sort()),'batch_manifest_changed');
 for(const id of IDS){const p=profile(id);ok(approvedSHA[id]===p.sha(p.bytes(fixed[id])),'batch_manifest_digest');}
 const approved=detach(approvedSHA);
 const shared={active:null,total:0,last:null,failed:false,busy:false},results={};
 // Construct both transports before any origin: invalid second profile scope
 // must not leave an already started first profile.
 const lanes=Object.fromEntries(IDS.map(id=>[id,privateTransport(endpoint,id,detach(fixed[id]),shared,{fetcher,now})]));
 const t=now();ok(Number.isSafeInteger(t)&&t>=Date.parse(START)&&t<Date.parse(END),'start_window_closed');
 for(const id of IDS){
  if(shared.failed)break;
  if(shared.last!==null){
   const elapsed=now()-shared.last;ok(Number.isSafeInteger(elapsed)&&elapsed>=0,'transport_time_budget');
   if(elapsed<545)await wait(545-elapsed);
  }
  const begin=now();ok(Number.isSafeInteger(begin)&&begin>=Date.parse(START)&&begin<Date.parse(END)&&(!shared.last||begin-shared.last>=MIN_PACE),'transport_time_budget');
  shared.active=id;onStart(id);
  const p=profile(id),m=detach(fixed[id]);
  const a=await p.observe(lanes[id],{m,approvedSHA:approved[id],now,wait,onJournal:r=>onJournal(id,r)});
  const verified=p.replay(a,m,a.journal);ok(eq(a,verified),'batch_replay_mismatch');
  results[id]=a;onResult(id,a);
  if(a.failure||a.requests!==COUNTS[id]||shared.failed){shared.failed=true;break;}
 }
 return {status:!shared.failed&&shared.total===MAX_TOTAL&&Object.keys(results).length===IDS.length?'observed_both_fixed_profiles':'partial_or_unavailable',totalOriginAttempts:shared.total,globalPaceMs:MIN_PACE,results};
}

// Test-only entry point requires an injected mock; the real default fetch is
// private to the exclusive-lock CLI lane.
export function runMockBatch(endpoint,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return runBatch(endpoint,options);
}

export function readVerifiedEvidence(id,resultPath,gzipResultSHA,rawResultSHA,journalPath,gzipJournalSHA,rawJournalSHA){
 const p=profile(id),m=p.buildManifest(),read=(path,g,r,cap)=>{
  ok(/^[0-9a-f]{64}$/.test(g)&&/^[0-9a-f]{64}$/.test(r),'archive_hash_shape');
  const b=readFileSync(path);ok(b.length<=cap&&p.sha(b)===g,'gzip_digest');
  const raw=gunzipSync(b,{maxOutputLength:cap});ok(p.sha(raw)===r,'raw_digest');return raw;
 };
 const raw=read(resultPath,gzipResultSHA,rawResultSHA,m.limits.maxArchiveBytes),journal=read(journalPath,gzipJournalSHA,rawJournalSHA,m.limits.maxJournalBytes);
 const a=JSON.parse(raw),j=journal.length?journal.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(p.bytes(a).equals(raw)&&p.journalBytes(j).equals(journal),'archive_noncanonical');return p.replay(a,m,j);
}
const summary=(id,a,digests={})=>({profile:id,status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,...digests});
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const handles=new Map();
 try{
  if(process.argv.length===4&&process.argv[2]==='--manifest'){
   const p=profile(process.argv[3]);process.stdout.write(p.bytes(p.buildManifest()));
  }else if(process.argv.length===8&&process.argv[2]==='--replay'){
   const id=process.argv[3],[rg,rr,jg,jr]=process.argv.slice(4);
   const a=readVerifiedEvidence(id,file(id,'result.json.gz'),rg,rr,file(id,'journal.jsonl.gz'),jg,jr);
   console.log(JSON.stringify({verifiedArchiveReplay:true,...summary(id,a,{rg,rr,jg,jr})}));
  }else{
   ok(process.argv.length===5&&process.argv[2]==='--run'&&process.argv.slice(3).every(x=>/^[a-f0-9]{64}$/.test(x)),'approved_manifests_required');
   const m=buildBatchManifests(),approved=Object.fromEntries(IDS.map((id,i)=>[id,process.argv[3+i]]));
   for(const id of IDS){const p=profile(id),mf=readFileSync(file(id,'manifest.json'));ok(p.sha(mf)===approved[id]&&p.bytes(m[id]).equals(mf),'approved_manifest_changed');}
   ok(Date.now()>=Date.parse(START)&&Date.now()<Date.parse(END),'start_window_closed');
   ok(!existsSync(lock)&&IDS.every(id=>['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(id,n)))),'batch_already_retained');
   // Persistent exclusive marker makes restart/retry or racing CLI processes
   // fail closed even after a partial result or process crash.
   const lockFd=openSync(lock,'wx',0o600);try{writeFileSync(lockFd,JSON.stringify({aeroSHA:approved.aero,hydrexSHA:approved.hydrex,startedAt:new Date().toISOString()})+'\n');fsyncSync(lockFd);}finally{closeSync(lockFd);}
   const a=await runBatch(process.env.BASE_RPC_URL||'',{manifests:m,approvedSHA:approved,
    onStart:id=>handles.set(id,openSync(file(id,'journal.jsonl'),'wx',0o600)),
    onJournal:(id,row)=>{const fd=handles.get(id);writeFileSync(fd,JSON.stringify(row)+'\n');fsyncSync(fd);},
    onResult:(id,value)=>{
     const fd=handles.get(id);closeSync(fd);handles.delete(id);const p=profile(id),b=p.bytes(value),j=readFileSync(file(id,'journal.jsonl'));
     ok(b.length<=m[id].limits.maxArchiveBytes&&j.length<=m[id].limits.maxJournalBytes&&p.journalBytes(value.journal).equals(j),'archive_limit_or_journal_mismatch');
     const r=file(id,'result.json.gz'),jp=file(id,'journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
     const rg=p.sha(readFileSync(r)),rr=p.sha(b),jg=p.sha(readFileSync(jp)),jr=p.sha(j);
     readVerifiedEvidence(id,r,rg,rr,jp,jg,jr);console.log(JSON.stringify(summary(id,value,{rg,rr,jg,jr})));
    }
   });
   console.log(JSON.stringify({batchStatus:a.status,totalOriginAttempts:a.totalOriginAttempts,globalPaceMs:a.globalPaceMs,profiles:Object.keys(a.results)}));
   if(a.status!=='observed_both_fixed_profiles')process.exitCode=1;
  }
 }catch{console.error('Fixed historical venue identity batch unavailable');process.exitCode=1;}
 finally{for(const fd of handles.values())closeSync(fd);}
}
