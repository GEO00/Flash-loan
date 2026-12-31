// One frozen historical read-only scope. No retry, alternate provider or transactions.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX} from './v4-quoter-identity.mjs';
const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();ok(eq(m,fixed),'transport_manifest_changed');m=fixed;
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4);let i=0,stopped=false,busy=false,first=null,last=null;
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};
  const s=m.requests[i],t=now();
  if(stopped||busy||!s||i>=m.limits.maxOriginReads||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  if(i===0){if(t<Date.parse(m.startUtc)||t>=Date.parse(m.endUtc))fail('start_window_closed');first=t;}
  if(t>=Date.parse(m.endUtc)||t-first>m.limits.maxElapsedMs||t<first||last!==null&&t-last<m.limits.minPaceMs)fail('transport_time_budget');
  busy=true;i++;
  let res;try{res=await fetcher(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.timeout(m.limits.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let n=0,parts=[];try{for await(const c of res.body){n+=c.length;if(n>m.limits.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(key)||raw.includes(u.href))fail('credential_echo_refused');
  let v;try{v=JSON.parse(raw);}catch{fail('malformed_json');}
  if(v?.jsonrpc!=='2.0'||v.id!==s.id||Object.hasOwn(v,'error')||!Object.hasOwn(v,'result')||Buffer.byteLength(JSON.stringify(v.result))>m.limits.maxResponseBytes)fail('provider_rpc_error');
  const parsed=JSON.stringify(v);if(parsed.includes(key)||parsed.includes(u.href))fail('credential_echo_refused');
  if(stopped)fail('fixed_scope_refused');busy=false;last=now();return v.result;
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
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,runtime:a.projection.runtime,managerBinding:a.projection.managerBinding,canonicalRecheckMatched:a.projection.canonicalRecheckMatched,identityComplete:a.projection.identityComplete,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed V4 Quoter historical identity observation unavailable');process.exitCode=1;}
}
