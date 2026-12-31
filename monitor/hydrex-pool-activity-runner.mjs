// One frozen historical Hydrex default pool activity census, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {verifyPriorActivityFinished,readVerifiedEvidence as replayBasic} from './aero-token-basic-triangle-runner.mjs';
import {readVerifiedEvidence as replayState} from './hydrex-pool-state-runner.mjs';
import {readVerifiedEvidence as replayCL} from './aero-active-cl-state-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope} from './hydrex-pool-activity.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('hydrex-pool-activity-transport-local-failure');

function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(m.requests.length===105&&m.limits.maxOriginReads===105&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===48*1024*1024&&m.limits.maxJournalBytes===24*1024*1024&&m.startUtc==='2026-12-31T10:10:00.000Z'&&m.endUtc==='2026-12-31T10:30:00.000Z'&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getLogs'].includes(r.method)),'transport_manifest_scope');
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.startUtc),end=Date.parse(m.endUtc);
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
  let response;
  try{response=classifyRpcEnvelope(v,s);}catch{fail('provider_rpc_error');}
  if(response?.kind!=='result'||Object.keys(response).sort().join(',')!=='kind,result')fail('provider_rpc_error');
  if(Buffer.byteLength(JSON.stringify(response.result))>m.limits.maxResponseBytes)fail('response_too_large');
  const f=now();
  if(stopped)fail('fixed_scope_refused');
  if(!Number.isSafeInteger(f)||f<t||f-t>budget||f-first>m.limits.maxElapsedMs||f>=end)fail('transport_time_budget');
  const fi=new Date(f).toISOString();
  // Detached raw-response evidence. Malformed event/header content remains
  // visible to the collector's journal; its nextRequest replay cannot advance
  // on invalid evidence. The returned object cannot mutate the private journal.
  let row;try{row=normalizeJournalEntry(s,detach(response),st,fi);}
  catch{fail('provider_rpc_error');}
  const rowBytes=journalBytes([row]).length;
  // Reserve a bounded final error-row slot; never permit a retained result
  // to push the independent journal over its frozen archive allowance.
  if(journalSize+rowBytes+4096>m.limits.maxJournalBytes)fail('response_too_large');
  journalSize+=rowBytes;privateJournal.push(row);
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// All earlier origin lanes remain frozen. This new independent activity
// census is authorized only after their exact terminal receipts replay.
const PRIOR_STATE=Object.freeze({prefix:'base-2026-12-31-hydrex-pool-state-',manifest:'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c',rg:'fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e',rr:'b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb',jg:'dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3',jr:'420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55'});
const PRIOR_BASIC=Object.freeze({prefix:'base-2026-12-31-aero-token-basic-triangle-',manifest:'beddbbcf77412eba544c31bc57c40660ce11fdb559d54920292ea1d467a25187',rg:'10deef16d2bfb0e9e857e2385cff6b4f7c0eef26077f55ba4b4353ef77524fee',rr:'c8bf23d3281a8c52b07ec4dc3af6d3e29e87b8671bbb3f9a8ce57fd74986490a',jg:'f8019aaa0f8297d02b2a585313c6e6dcd66ec83a94663b26ab664466a3115364',jr:'42cb540c8e7c2cb86f2e566c7f8b1b124ab94fa8d38d612c494ca058f69c58c5'});
// Exact terminal CL receipt: full historical raw state/configuration only.
// No fabricated or self-derived approval.
const PRIOR_CL=Object.freeze({prefix:'base-2026-12-31-aero-active-cl-state-',manifest:'7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85',rg:'48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7',rr:'f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447',jg:'f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f',jr:'0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4',status:'observed_raw_state_and_configuration_only',count:25,failure:null});
export function verifyPrecedingLanes(now=Date.now()){
 const prior=verifyPriorActivityFinished(now);
 ok(PRIOR_CL!==null,'prior_cl_terminal_not_frozen');
 const dir=new URL('../docs/evidence/',import.meta.url);
 const retained=(p,replay)=>{
  const f=n=>new URL(p.prefix+n,dir);
  ok(sha(readFileSync(f('manifest.json')))===p.manifest,'prior_lane_manifest_mismatch');
  const locked=JSON.parse(readFileSync(f('acquisition.lock')));
  ok(locked.manifestSHA256===p.manifest&&Number.isFinite(Date.parse(locked.startedAt)),'prior_lane_lock_mismatch');
  const a=replay(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
  ok(a.manifestSHA256===p.manifest&&Date.parse(a.startedAt)>=Date.parse(locked.startedAt),'prior_lane_manifest_mismatch');
  return a;
 };
 const state=retained(PRIOR_STATE,replayState),basic=retained(PRIOR_BASIC,replayBasic),cl=retained(PRIOR_CL,replayCL);
 ok(state.sourceType==='historical_hydrex_default_pool_state'&&state.status==='observed_historical_pool_state_only'&&state.failure===null&&state.requests===30,'prior_hydrex_state_not_complete');
 ok(basic.sourceType==='historical_aero_basic_conditional_triangle'&&basic.status==='partial_or_unavailable'&&basic.requests===44&&eq(basic.failure,{id:44,role:'raw_override',reason:'raw_override_mismatch'}),'prior_basic_terminal_mismatch');
 ok(cl.sourceType==='historical_aero_active_cl_raw_state'&&cl.status===PRIOR_CL.status&&cl.requests===PRIOR_CL.count&&eq(cl.failure,PRIOR_CL.failure),'prior_cl_terminal_mismatch');
 const cadence=(a,b)=>Date.parse(b.startedAt)>=Date.parse(a.finishedAt)&&Date.parse(b.journal[0].startedAt)-Date.parse(a.journal.at(-1).finishedAt)>=535;
 ok(Date.parse(state.startedAt)-Date.parse(prior.finishedAt)>=535&&cadence(state,basic)&&cadence(basic,cl)&&Number.isSafeInteger(now)&&now-Date.parse(cl.finishedAt)>=535&&now-Date.parse(cl.journal.at(-1).finishedAt)>=535,'prior_lane_overlap_or_pace');
 return {hydrexStateRequests:30,basicTerminalRequests:44,clTerminalRequests:cl.requests,finishedAt:cl.finishedAt};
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
 let sharedFd=null,sharedIdentity=null;
 try{
  const m=buildManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(bytes(m));
  else if(process.argv.length===7&&process.argv[2]==='--replay'){
   const [rg,rr,jg,jr]=process.argv.slice(3),a=readVerifiedEvidence(file('result.json.gz'),rg,rr,file('journal.jsonl.gz'),jg,jr);
   console.log(JSON.stringify({verifiedArchiveReplay:true,status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
  }else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
   const mf=readFileSync(file('manifest.json'));ok(sha(mf)===process.argv[3]&&bytes(m).equals(mf),'approved_manifest_changed');
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   verifyPrecedingLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'hydrex-pool-activity',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical Hydrex pool activity census unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
