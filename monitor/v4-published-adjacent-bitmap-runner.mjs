// One frozen historical adjacent directional V4 bitmap diagnostic study, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {Interface} from 'ethers';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
import {verifyPrecedingBitmap,readVerifiedEvidence as replayBitmap} from './v4-published-bitmap-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,START,END} from './v4-published-adjacent-bitmap.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('v4-published-adjacent-bitmap-transport-local-failure');

const HEADS=Object.freeze({parent:{numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde'},event:{numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d'}});
const VIEW='0xa3c0c9b65bad0b08107aa264b0f3db444b867a71';
const POOL='0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0';
const B=new Interface(['function getTickBitmap(bytes32 poolId,int16 tick) view returns(uint256)']);
export function validateAdjacentBitmapScope(m){
 try{
  if(m?.requests?.length!==7||!m.requests.every((r,i)=>r.id===i+1))return false;
  for(const role of ['parent','event'])if(m.heads[role].numberHex!==HEADS[role].numberHex||m.heads[role].hash!==HEADS[role].hash)return false;
  const h=(r,role,head)=>r.role===role&&r.method==='eth_getBlockByNumber'&&eq(r.params,[HEADS[head].numberHex,false]);
  const first=m.requests[0];if(first.role!=='chain'||first.method!=='eth_chainId'||!eq(first.params,[])||!h(m.requests[1],'parent_pre','parent')||!h(m.requests[2],'event_pre','event')||!h(m.requests[5],'parent_post','parent')||!h(m.requests[6],'event_post','event'))return false;
  for(const [head,r] of [['parent',m.requests[3]],['event',m.requests[4]]]){
   if(!(r.role==='tick_bitmap'&&r.headRole===head&&r.poolId===POOL&&r.word===-194&&r.tickSpacing===4&&r.zeroForOne===true&&r.method==='eth_call'&&r.params.length===2&&r.params[1]===HEADS[head].hash&&eq(Object.keys(r.params[0]).sort(),['data','to'])&&r.params[0].to.toLowerCase()===VIEW&&r.params[0].data.toLowerCase()===B.encodeFunctionData('getTickBitmap',[POOL,-194])))return false;
  }
  return true;
 }catch{return false}
}
function exactHeader(raw,head){
 try{return raw.number===HEADS[head].numberHex&&raw.hash===HEADS[head].hash&&reconstructPublishedHeaderHash(raw)===HEADS[head].hash&&(head!=='event'||raw.parentHash===HEADS.parent.hash)}catch{return false}
}

function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validateAdjacentBitmapScope(m)&&m.requests.length===7&&m.limits.maxOriginReads===7&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc==='2026-12-31T11:32:00.000Z'&&m.endUtc==='2026-12-31T11:45:00.000Z'&&m.startUtc===START&&m.endUtc===END&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_call'].includes(r.method)),'transport_manifest_scope');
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
  if(['event_pre','event_post'].includes(s.role)&&!exactHeader(response.result,'event'))stopped=true;
  if(['parent_pre','parent_post'].includes(s.role)&&!exactHeader(response.result,'parent'))stopped=true;
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Exact completed initial bitmap archive and recursively pinned predecessors.
const BITMAP=Object.freeze({manifest:'740d66a9b3243c298bc25ca6b40098fa10383d8a3a1a43c84de0e3fd9f604132',rg:'082c2a9be2520580ed408cf0c7af8df3e37813add02c25e1701884d34ab7e2dd',rr:'ad14dead88e7a909513b093859c8d3a7e29b834c501218f79003605e4a8a367c',jg:'be436914bb61bb2f40a2f802130fa7feac6bb202345c2500f0e46e274e7545bb',jr:'6aa7b2d3c4f613e7f81f9fa9ac477013f3b7946110540ccf3d0a594c9f0302ee'});
export function verifyPrecedingAdjacentBitmap(now=Date.now()){
 const prev=verifyPrecedingBitmap(now),p=BITMAP,f=n=>new URL('../docs/evidence/base-2026-12-31-v4-published-bitmap-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'bitmap_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'bitmap_lock_mismatch');
 const a=replayBitmap(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_v4_published_bitmap'&&a.status==='observed_historical_initial_bitmap_only'&&a.failure===null&&a.requests===11&&a.manifestSHA256===p.manifest&&a.projection.canonicalRecheckMatched===true&&a.projection.fixture===false&&a.projection.reconciledRows===6&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'bitmap_terminal_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(prev.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'bitmap_overlap_or_pace');
 return {manifestSHA256:p.manifest,requests:a.requests,finishedAt:a.finishedAt};
}
function noLocalFork(){
 const ports=[38549,38550,38551].map(p=>p.toString(16).toUpperCase().padStart(4,'0'));
 for(const path of ['/proc/net/tcp','/proc/net/tcp6']){
  const table=readFileSync(path,'utf8');
  ok(!table.split('\n').some(l=>{const a=l.trim().split(/\s+/);return a[3]==='0A'&&ports.some(p=>a[1]?.toUpperCase().endsWith(':'+p))}),'fork_listener_present');
 }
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
   noLocalFork();verifyPrecedingAdjacentBitmap(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'v4-published-adjacent-bitmap',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   noLocalFork();verifyPrecedingAdjacentBitmap(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_v4_published_adjacent_bitmap','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical V4 published adjacent bitmap unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
