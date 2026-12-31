// One frozen historical Aero active CL raw-state observation, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {resolve,sep} from 'node:path';
import {verifyPriorBatchFinished,readVerifiedEvidence as replayActivity} from './aero-token-pool-activity-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest} from './aero-active-cl-state.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('aero-active-cl-state-transport-local-failure');
const SHARED_LOCK=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
function acquireOwnedLock(path,contents){
 const fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let released=false;
 const release=()=>{
  if(released)return;released=true;
  try{const at=lstatSync(path);if(!at.isSymbolicLink()&&at.dev===owned.dev&&at.ino===owned.ino)unlinkSync(path);}
  catch(e){if(e?.code!=='ENOENT')throw e;}finally{closeSync(fd)}
 };
 try{writeFileSync(fd,JSON.stringify(contents)+'\n');fsyncSync(fd);}
 catch(e){release();throw e}
 return release;
}
// Test-only temporary lock fixture; no network or production path access.
export function mockExclusiveLock(path){
 ok(typeof path==='string'&&resolve(path).startsWith(resolve(tmpdir())+sep)&&resolve(path).endsWith(sep+'fixture-market-read-exclusive.lock'),'fixture_lock_path_required');
 return acquireOwnedLock(path,{fixture:true});
}


function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(m.requests.length===25&&m.limits.maxOriginReads===25&&m.limits.paceMs===535&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.window.start==='2026-12-31T10:00:00.000Z'&&m.window.end==='2026-12-31T10:25:00.000Z'&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method)),'transport_manifest_scope');
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.window.start),end=Date.parse(m.window.end);
 let stopped=false,busy=false,first=null,last=null,journalSize=0;const privateJournal=[];
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r,[LOCAL_FAILURE]:true})};
  if(stopped||busy||privateJournal.length>=m.requests.length||privateJournal.length>=m.limits.maxOriginReads)fail('fixed_scope_refused');
  const t=now();
  if(!Number.isSafeInteger(t))fail('transport_time_budget');
  if(first===null){if(t<start||t>=end)fail('start_window_closed');first=t;}
  if(t<start||t>=end||t-first>=m.limits.maxElapsedMs||t<first||(last!==null&&t-last<m.limits.minPaceMs))fail('transport_time_budget');
  const st=new Date(t).toISOString(),budget=Math.min(m.limits.timeoutMs,m.limits.maxElapsedMs-(t-first),end-t);
  let s;
  try{
   s=nextRequest(privateJournal,new Date(first).toISOString(),st);
   // The next request must satisfy both independent replay and the frozen
   // immutable sequence, not arbitrary data contained in provider results.
   if(!s||!eq(s,m.requests[privateJournal.length]))fail('fixed_scope_refused');
   if(req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  }catch(e){if(e?.[LOCAL_FAILURE])throw e;fail('fixed_scope_refused');}
  busy=true;
  // Replay work itself may consume the remaining time; re-read the real
  // clock before any origin is authorized, without shifting journal start.
  const preflight=now();
  if(!Number.isSafeInteger(preflight)||preflight<t||preflight>=end||preflight-first>=m.limits.maxElapsedMs||preflight-t>=budget)fail('transport_time_budget');
  const remaining=Math.min(budget-(preflight-t),m.limits.maxElapsedMs-(preflight-first),end-preflight);
  let res;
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
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='id,jsonrpc,result'||v.jsonrpc!=='2.0'||v.id!==s.id)fail('provider_rpc_error');
  const value=v.result;
  if(Buffer.byteLength(JSON.stringify(value))>m.limits.maxResponseBytes)fail('response_too_large');
  const f=now();
  if(stopped)fail('fixed_scope_refused');
  if(!Number.isSafeInteger(f)||f<t||f-t>budget||f-first>m.limits.maxElapsedMs||f>=end)fail('transport_time_budget');
  const fi=new Date(f).toISOString();
  // Detached raw-response evidence. Malformed event/header content remains
  // visible to the collector's journal; its nextRequest replay cannot advance
  // on invalid evidence. The returned object cannot mutate the private journal.
  let row;try{row={id:s.id,role:s.role,method:s.method,params:detach(s.params),startedAt:st,finishedAt:fi,result:detach(value)};}
  catch{fail('provider_rpc_error');}
  const rowBytes=journalBytes([row]).length;
  // Reserve a bounded final error-row slot; never permit a retained result
  // to push the independent journal over its frozen archive allowance.
  if(journalSize+rowBytes+4096>m.limits.maxJournalBytes)fail('response_too_large');
  journalSize+=rowBytes;privateJournal.push(row);
  busy=false;last=f;return value;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Closed until the root freezes the actual preceding read-only activity
// archive. This is a sequencing gate, not new authority to make a request.
const PRIOR_ACTIVITY=Object.freeze({manifest:'fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c',rg:'3abf2591baddb693bb05772206fb719e6720b53f674888fa337e141043e17fa8',rr:'8dd76f0dc30a824f618d155c7023f0ba7e209618fa6ad111e84c84d823b4d00f',jg:'be5fa5f22ee3d1c57fd84c40b11187a5e424e5ce3269b40db122a7159a88eea1',jr:'26782499c311cc9a8e2fba912d920309afde14b5799c6ba84b566d1ba67b4d39'});
export function verifyPriorActivityFinished(now=Date.now()){
 const batch=verifyPriorBatchFinished(now);
 ok(PRIOR_ACTIVITY!==null,'prior_activity_not_frozen');
 const p=PRIOR_ACTIVITY,dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-token-pool-activity-';
 const mf=readFileSync(new URL(prefix+'manifest.json',dir));ok(sha(mf)===p.manifest,'prior_activity_manifest_mismatch');
 const a=replayActivity(new URL(prefix+'result.json.gz',dir),p.rg,p.rr,new URL(prefix+'journal.jsonl.gz',dir),p.jg,p.jr);
 ok(a.status==='observed_historical_aero_pool_activity'&&a.requests===105&&a.failure===null&&a.manifestSHA256===p.manifest&&a.projection.rangeEndpointsMatched===true&&a.projection.completedRangeBlocks===1000,'prior_activity_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(batch.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'prior_activity_overlap_or_pace');
 return {previousRequests:a.requests,finishedAt:a.finishedAt};
}
export function readVerifiedEvidence(resultPath,gzipResultSHA,rawResultSHA,journalPath,gzipJournalSHA,rawJournalSHA){
 const m=buildManifest(),read=(p,g,r,cap)=>{
  ok(/^[0-9a-f]{64}$/.test(g)&&/^[0-9a-f]{64}$/.test(r),'archive_hash_shape');
  const b=readFileSync(p);ok(b.length<=cap&&sha(b)===g,'gzip_digest');
  const raw=gunzipSync(b,{maxOutputLength:cap});ok(sha(raw)===r,'raw_digest');return raw;
 };
 const raw=read(resultPath,gzipResultSHA,rawResultSHA,m.limits.maxArchiveBytes),journal=read(journalPath,gzipJournalSHA,rawJournalSHA,m.limits.maxJournalBytes);
 const a=JSON.parse(raw),j=journal.length?journal.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(journal),'archive_noncanonical');
 return replay(a,m,j);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const m=buildManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(bytes(m));
  else if(process.argv.length===7&&process.argv[2]==='--replay'){
   const [rg,rr,jg,jr]=process.argv.slice(3),a=readVerifiedEvidence(file('result.json.gz'),rg,rr,file('journal.jsonl.gz'),jg,jr);
   ok(a.sourceType==='historical_aero_active_cl_raw_state','actual_source_required');
   console.log(JSON.stringify({verifiedArchiveReplay:true,status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
  }else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
   const mf=readFileSync(file('manifest.json'));ok(sha(mf)===process.argv[3]&&bytes(m).equals(mf),'approved_manifest_changed');
   ok(Date.now()>=Date.parse(m.window.start)&&Date.now()<Date.parse(m.window.end),'start_window_closed');
   verifyPriorActivityFinished(Date.now());
   ok(Date.now()>=Date.parse(m.window.start)&&Date.now()<Date.parse(m.window.end),'start_window_closed');
   ok(['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz','acquisition.lock'].every(n=>!existsSync(file(n))),'sample_already_retained');
   const lockRecord={profile:m.profile,manifestSHA256:process.argv[3],startedAt:new Date().toISOString(),pid:process.pid};
   const release=acquireOwnedLock(SHARED_LOCK,lockRecord);
   try{
    // The persistent attempt lock is never automatically removed, even if
    // acquisition or archive verification fails. Root decides next steps.
    const attempt=openSync(file('acquisition.lock'),'wx',0o600);
    try{writeFileSync(attempt,JSON.stringify(lockRecord)+'\n');fsyncSync(attempt);}finally{closeSync(attempt)}
    const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
    try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
    const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
    const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
    const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
    ok(readVerifiedEvidence(r,rg,rr,jp,jg,jr).sourceType==='historical_aero_active_cl_raw_state','actual_source_required');
    console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
    if(a.failure)process.exitCode=1;
   }finally{release()}
  }
 }catch{console.error('Fixed historical Aero active CL raw-state observation unavailable');process.exitCode=1;}
}
