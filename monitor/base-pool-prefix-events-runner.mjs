// Fixed read-only four-origin runner. No retry, fallback, signing, raw
// submission or dynamic target. Shared and permanent acquisition locks.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,START,END,LIMITS} from './base-pool-prefix-events.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL=Symbol('fixed_transport_failure');
function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();ok(eq(m,fixed),'transport_manifest_changed');m=detach(fixed);
 ok(m.startUtc===START&&m.endUtc===END&&m.requests.length===4&&m.limits.maxOriginReads===4&&eq(m.requests.map(x=>x.method),['eth_chainId','eth_getBlockByNumber','eth_getLogs','eth_getBlockByNumber'])&&eq(m.limits,LIMITS),'transport_scope');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint)&&u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search,'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(START),end=Date.parse(END);
 let stopped=false,busy=false,first=null,last=null,journalSize=0;const privateJournal=[];
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r,[LOCAL]:true})};
  if(stopped||busy||privateJournal.length>=LIMITS.maxOriginReads)fail('fixed_scope_refused');
  const t=now();if(!Number.isSafeInteger(t))fail('transport_time_budget');
  if(first===null){if(t<start||t>=end)fail('start_window_closed');first=t}
  if(t<start||t>=end||t-first>=LIMITS.maxElapsedMs||t<first||(last!==null&&t-last<LIMITS.minPaceMs))fail('transport_time_budget');
  const st=new Date(t).toISOString(),budget=Math.min(LIMITS.timeoutMs,LIMITS.maxElapsedMs-(t-first),end-t);let s;
  try{s=nextRequest(privateJournal,new Date(first).toISOString(),st);if(!s||!eq(s,m.requests[privateJournal.length])||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused')}catch(e){if(e?.[LOCAL])throw e;fail('fixed_scope_refused')}
  busy=true;const preflight=now();if(!Number.isSafeInteger(preflight)||preflight<t||preflight>=end||preflight-first>=LIMITS.maxElapsedMs||preflight-t>=budget)fail('transport_time_budget');
  let res;try{res=await fetcher(target,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.timeout(Math.max(1,budget-(preflight-t)))})}catch{fail('transport_error')}
  if(!res?.ok){try{await res?.body?.cancel()}catch{};if(Number.isInteger(res?.status)&&res.status>=100&&res.status<=599)fail('http_'+res.status);fail('transport_error')}
  let n=0,parts=[];try{for await(const part of res.body){if(!(part instanceof Uint8Array))fail('response_read_error');n+=part.length;if(n>LIMITS.maxResponseBytes)fail('response_too_large');parts.push(part)}}catch(e){if(e?.[LOCAL])throw e;fail('response_read_error')}
  let raw,v;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}
  if(raw.includes(key)||raw.includes(target))fail('credential_echo_refused');
  try{v=JSON.parse(raw)}catch{fail('malformed_json')}
  if(JSON.stringify(v).includes(key)||JSON.stringify(v).includes(target))fail('credential_echo_refused');
  let response;try{response=classifyRpcEnvelope(v,s)}catch{fail('provider_rpc_error')}
  if(Buffer.byteLength(JSON.stringify(response.result))>LIMITS.maxResponseBytes)fail('response_too_large');
  const f=now();if(stopped||!Number.isSafeInteger(f)||f<t||f-t>budget||f-first>LIMITS.maxElapsedMs||f>=end)fail('transport_time_budget');
  let row;try{row=normalizeJournalEntry(s,detach(response),st,new Date(f).toISOString())}catch{fail('provider_rpc_error')}
  const rowBytes=journalBytes([row]).length;if(journalSize+rowBytes+4096>LIMITS.maxJournalBytes)fail('response_too_large');
  privateJournal.push(row);journalSize+=rowBytes;busy=false;last=f;return response;
 };
}
export function mockTransport(endpoint,m,options){ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');return privateTransport(endpoint,m,options)}
function noLocalFork(){const ports=[38549,38550,38551,38552].map(p=>p.toString(16).toUpperCase().padStart(4,'0'));for(const path of ['/proc/net/tcp','/proc/net/tcp6'])ok(!readFileSync(path,'utf8').split('\n').some(l=>{const a=l.trim().split(/\s+/);return a[3]==='0A'&&ports.some(p=>a[1]?.toUpperCase().endsWith(':'+p))}),'fork_listener_present')}
export function readVerifiedEvidence(resultPath,rg,rr,journalPath,jg,jr){
 const read=(p,g,r,cap)=>{ok(/^[0-9a-f]{64}$/.test(g)&&/^[0-9a-f]{64}$/.test(r),'archive_hash_shape');const z=readFileSync(p);ok(z.length<=cap&&sha(z)===g,'gzip_digest');const b=gunzipSync(z,{maxOutputLength:cap});ok(sha(b)===r,'raw_digest');return b};
 const raw=read(resultPath,rg,rr,LIMITS.maxArchiveBytes),journal=read(journalPath,jg,jr,LIMITS.maxJournalBytes),a=JSON.parse(raw),j=journal.length?journal.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(journal),'archive_noncanonical');ok(a.sourceType==='historical_v4_pool_prefix_events'&&(!a.projection||a.projection.fixture===false),'actual_source_required');return replay(a,buildManifest(),j);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let sharedFd=null,identity=null;
 try{
  const m=buildManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(bytes(m));
  else if(process.argv.length===7&&process.argv[2]==='--replay'){
   const [rg,rr,jg,jr]=process.argv.slice(3),a=readVerifiedEvidence(file('result.json.gz'),rg,rr,file('journal.jsonl.gz'),jg,jr);console.log(JSON.stringify({verifiedArchiveReplay:true,status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
  }else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
   const mf=readFileSync(file('manifest.json'));ok(sha(mf)===process.argv[3]&&bytes(m).equals(mf),'approved_manifest_changed');
   ok(Date.now()>=Date.parse(START)&&Date.now()<Date.parse(END),'start_window_closed');noLocalFork();
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   // Validate endpoint, before making the durable attempt marker.
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m);
   sharedFd=openSync(sharedLock,'wx',0o600);identity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'base-pool-prefix-events',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   noLocalFork();ok(Date.now()>=Date.parse(START)&&Date.now()<Date.parse(END),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent)}finally{closeSync(persistent)}
   const fd=openSync(file('journal.jsonl'),'wx',0o600);let a;try{a=await observe(rpc,{m,approvedSHA:process.argv[3],fixture:false,onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd)}})}finally{closeSync(fd)}
   ok(a.sourceType==='historical_v4_pool_prefix_events','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=LIMITS.maxArchiveBytes&&j.length<=LIMITS.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical V4 pool-prefix observation unavailable');process.exitCode=1}
 finally{if(sharedFd!==null){try{const cur=lstatSync(sharedLock);if(identity&&cur.isFile()&&cur.dev===identity.dev&&cur.ino===identity.ino)unlinkSync(sharedLock)}catch{}finally{closeSync(sharedFd)}}}
}
