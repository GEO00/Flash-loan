// One frozen historical read-only sample. No wallet, runtime trading, retry or alternate provider.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope} from './v4-quote-study-observation.mjs';
const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const allowedResponseErrors=new Set(['provider_rpc_error','provider_direct_inner_error_unverified','invalid_nominal_quote']);
export function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();ok(eq(m,fixed),'transport_manifest_changed');m=fixed;
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4);let stopped=false,busy=false,first=null,last=null;const privateJournal=[];
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};
  const t=now(),st=new Date(t).toISOString();
  if(stopped||busy||privateJournal.length>=m.limits.maxOriginReads)fail('fixed_scope_refused');
  if(first===null){if(t<Date.parse(m.startUtc)||t>=Date.parse(m.endUtc))fail('start_window_closed');first=t;}
  if(t<Date.parse(m.startUtc)||t>=Date.parse(m.endUtc)||t-first>=m.limits.maxElapsedMs||t<first||last!==null&&t-last<m.limits.minPaceMs)fail('transport_time_budget');
  let s;try{s=nextRequest(privateJournal,new Date(first).toISOString(),st);}catch{fail('fixed_scope_refused');}
  if(!s||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  busy=true;
  const timeout=Math.min(m.limits.timeoutMs,m.limits.maxElapsedMs-(t-first),Date.parse(m.endUtc)-t);
  let res;try{res=await fetcher(u.href,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.timeout(Math.max(1,timeout))});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let n=0,parts=[];try{for await(const c of res.body){n+=c.length;if(n>m.limits.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(key)||raw.includes(u.href))fail('credential_echo_refused');
  let v;try{v=JSON.parse(raw);}catch{fail('malformed_json');}
  const parsed=JSON.stringify(v);if(parsed.includes(key)||parsed.includes(u.href))fail('credential_echo_refused');
  let response;
  try{response=classifyRpcEnvelope(v,s);}catch(e){fail(allowedResponseErrors.has(e?.message)?e.message:'provider_rpc_error');}
  const f=now(),fi=new Date(f).toISOString();
  if(stopped)fail('fixed_scope_refused');
  if(f<t||f-t>timeout||f-first>m.limits.maxElapsedMs||f>=Date.parse(m.endUtc))fail('transport_time_budget');
  // Keep an independent detached copy so neither caller mutation nor toJSON can
  // alter the next wire request. This validates each dynamic amount and gate again.
  privateJournal.push(normalizeJournalEntry(s,JSON.parse(JSON.stringify(response)),st,fi));
  busy=false;last=f;return response;
 };
}
export function readVerifiedEvidence(resultPath,gzipResultSHA,rawResultSHA,journalPath,gzipJournalSHA,rawJournalSHA){
 const m=buildManifest(),read=(p,g,r)=>{const b=readFileSync(p);ok(b.length<=m.limits.maxArchiveBytes&&sha(b)===g,'gzip_digest');const raw=gunzipSync(b,{maxOutputLength:m.limits.maxArchiveBytes});ok(sha(raw)===r,'raw_digest');return raw;};
 const raw=read(resultPath,gzipResultSHA,rawResultSHA),journal=read(journalPath,gzipJournalSHA,rawJournalSHA);
 const a=JSON.parse(raw),j=journal.length?journal.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(journal),'archive_noncanonical');return replay(a,m,j);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const m=buildManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(bytes(m));
  else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
   const mf=readFileSync(file('manifest.json'));ok(sha(mf)===process.argv[3]&&bytes(m).equals(mf),'approved_manifest_changed');
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxArchiveBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,quoteAttempts:a.quoteAttempts,explicitNotEnoughLiquidityCount:a.explicitNotEnoughLiquidityCount,failure:a.failure,gates:a.gates,projectionWithheldWithoutPostHeader:a.projectionWithheldWithoutPostHeader,rows:a.projection.rows.map(k=>({rowId:k.rowId,status:k.status,costProjection:k.costProjection})),rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed V4 historical nominal quote study unavailable');process.exitCode=1;}
}
