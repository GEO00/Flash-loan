// Exact dedicated HTTPS read-only transport. One frozen prospective scope.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildDeclaration,createScope,acquire,replayEvidence,bytes,journalBytes} from './stable-cl-prospective-range.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-stable-cl-prospective-range-';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(x,r)=>{if(!x)throw Error(r)};
const file=n=>new URL(prefix+n,dir);
export function buildRunnerManifest(){
 const d=buildDeclaration(),raw=readFileSync(file('declaration.json'));
 ok(bytes(d).equals(raw),'declaration_changed');
 return {schemaVersion:1,scope:'Fixed prospective window; one latest header; subsequent exact range/selected header and log requests derived solely from validated results. No other RPC access.',
  declarationSHA256:sha(raw),collectorSHA256:d.sourceSHA256.collector,runnerSHA256:sha(readFileSync(new URL('./stable-cl-prospective-range-runner.mjs',import.meta.url))),
  provider:d.provider,startUtc:d.acquisitionStartUtc,endUtc:d.acquisitionEndUtc,addresses:d.addresses,bounds:d.bounds,networkAuthorized:false,exactQuoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
export async function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 ok(eq(m,buildRunnerManifest()),'manifest_scope');let u;try{u=new URL(endpoint);}catch{throw Error('dedicated_required');}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');
 const key=u.pathname.slice(4),d=buildDeclaration(),scope=createScope(d);let i=0,stopped=false,last=null,firstStart=null;
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r});};
  const s=scope.next(),t=now();
  if(stopped||!s||i>=m.bounds.maxOriginReads||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  if(i===0&&(t<Date.parse(m.startUtc)||t>=Date.parse(m.endUtc)))fail('prospective_start_window_closed');
  if(i===0)firstStart=t;
  if(t-firstStart>m.bounds.maxAcquisitionStartElapsedMs)fail('acquisition_wall_budget');
  if(last!==null&&t-last<m.bounds.minimumObservedPaceMs)fail('transport_pace_violation');
  i++;let res;try{res=await fetcher(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(m.bounds.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let n=0,parts=[];try{for await(const c of res.body){n+=c.length;if(n>m.bounds.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(text.includes(key)||text.includes(u.href))fail('credential_echo_refused');
  let v;try{v=JSON.parse(text);}catch{fail('malformed_json');}
  if(v?.jsonrpc!=='2.0'||v.id!==req.id||Object.hasOwn(v,'error')||!Object.hasOwn(v,'result'))fail('provider_rpc_error');
  last=now();
  // Preserve the parsed raw result for the collector journal even when
  // invalid; the independent transport guard stops before the next request.
  try{scope.accept(s,v.result,new Date(last).toISOString());}catch{stopped=true;}
  return v.result;
 };
}
export function readVerifiedEvidence(resultPath,resultGzipSHA,resultRawSHA,journalPath,journalGzipSHA,journalRawSHA){
 const d=buildDeclaration(),m=buildRunnerManifest();
 function read(p,g,r,max){const b=readFileSync(p);ok(b.length<=max&&sha(b)===g,'archive_digest');const raw=gunzipSync(b,{maxOutputLength:max});ok(sha(raw)===r,'archive_raw_digest');return raw;}
 const raw=read(resultPath,resultGzipSHA,resultRawSHA,m.bounds.maxArchiveBytes),jr=read(journalPath,journalGzipSHA,journalRawSHA,m.bounds.maxJournalBytes);
 const a=JSON.parse(raw),lines=jr.length?jr.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(lines).equals(jr),'archive_not_canonical');return replayEvidence(a,d,lines);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const m=buildRunnerManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')console.log(JSON.stringify(m,null,2));
  else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
   const raw=readFileSync(file('runner-manifest.json'));ok(sha(raw)===process.argv[3]&&bytes(m).equals(raw),'approved_manifest_changed');
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'prospective_start_window_closed');
   ok(['journal.jsonl','journal.jsonl.gz','result.json','result.json.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   const rpc=await privateTransport(process.env.BASE_RPC_URL||'',m),d=buildDeclaration(),j=file('journal.jsonl'),fd=openSync(j,'wx',0o600);let a;
   try{a=await acquire(rpc,{d,onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   const b=bytes(a),journal=readFileSync(j);ok(b.length<=m.bounds.maxArchiveBytes&&journal.length<=m.bounds.maxJournalBytes&&journalBytes(a.journal).equals(journal),'archive_limit_or_journal_mismatch');
   const resultPath=file('result.json.gz'),journalPath=file('journal.jsonl.gz');
   writeFileSync(resultPath,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(journalPath,gzipSync(journal),{flag:'wx',mode:0o600});
   readVerifiedEvidence(resultPath,sha(readFileSync(resultPath)),sha(b),journalPath,sha(readFileSync(journalPath)),sha(journal));
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,window:a.projection.window,returnedLogCount:a.projection.returnedLogCount,selection:a.projection.selection,exactAnchorsReconciled:a.projection.exactAnchorsReconciled}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed prospective historical range observation unavailable');process.exitCode=1;}
}
