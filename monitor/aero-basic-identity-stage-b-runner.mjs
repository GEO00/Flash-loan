// Private, historical read-only runner for the exact frozen Stage B manifest.
import {readFileSync,writeFileSync,appendFileSync,existsSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildManifest,manifestSHA256,observe,replayEvidence} from './aero-basic-identity-stage-b.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-basic-identity-stage-b-';
const sha=x=>createHash('sha256').update(x).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),maxBody=600000,timeout=12000,maxArchive=8*1024*1024;
export const stageASource={archivePath:new URL('base-2026-12-31-aero-new-registry-discovery-result.json.gz',dir),archiveSHA256:'8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62',stageASourceSHA256:'b9a682e2be350be3e2aa552ba81e19d2353d22a164f75064a702f5eb9ed8a850'};
export async function frozenManifest(){const m=await buildManifest(stageASource);ensure(m.exactReadCap===89&&m.selectedSlots.length===4&&!m.fixture,'fixed_manifest_scope_invalid');return m;}
// Endpoint is validated in-process and never logged. No redirects, retries,
// fallback, signing, transaction calls or caller-defined addresses.
export async function privateTransport(endpoint,manifest,{fetcher=fetch}={}){
 const m=await frozenManifest();ensure(eq(m,manifest),'transport_manifest_mismatch');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4);let n=0,stopped=false;
 return async req=>{const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};
  const s=m.requests[n];if(stopped||!s||n>=89||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==n+1||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');n++;
  let res;try{res=await fetcher(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(timeout)})}catch{fail('transport_error')}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let size=0,parts=[];try{for await(const c of res.body){size+=c.length;if(size>maxBody)fail('response_too_large');parts.push(c)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
  let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}
  if(t.includes(key)||t.includes(u.href))fail('credential_echo_refused');
  let envelope;try{envelope=JSON.parse(t)}catch{fail('malformed_json')}
  if(envelope?.jsonrpc!=='2.0'||envelope.id!==req.id||envelope.error||!Object.hasOwn(envelope,'result'))fail('provider_rpc_error');
  return envelope.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const m=await frozenManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')console.log(JSON.stringify(m,null,2));
  else{
   ensure(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_sha_required');
   const rawManifest=readFileSync(new URL(prefix+'manifest.json',dir));
   ensure(sha(rawManifest)===process.argv[3]&&manifestSHA256(m)===process.argv[3]&&rawManifest.toString()===JSON.stringify(m,null,2)+'\n','approved_manifest_changed');
   const file=n=>new URL(prefix+n,dir),j=file('journal.jsonl');
   ensure(['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'fixed_sample_already_retained');
   const rpc=await privateTransport(process.env.BASE_RPC_URL||'',m);
   writeFileSync(j,'',{flag:'wx'});
   const a=await observe(rpc,{manifest:m,approvedManifestSHA256:process.argv[3],stageASource,onJournal:r=>appendFileSync(j,JSON.stringify(r)+'\n')});
   // Keep raw append-only journal on error, including errors during compression.
   const raw=Buffer.from(JSON.stringify(a,null,2)+'\n'),jb=readFileSync(j);
   ensure(raw.length<=maxArchive&&jb.length<=maxArchive,'archive_limit');
   const lines=jb.toString('utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
   ensure(eq(lines,a.journal),'journal_mismatch');
   writeFileSync(file('result.json.gz'),gzipSync(raw),{flag:'wx'});
   writeFileSync(file('journal.jsonl.gz'),gzipSync(jb),{flag:'wx'});
   await replayEvidence(a,m,{stageASource});
   unlinkSync(j);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,canonicalRecheckMatched:a.canonicalRecheckMatched,rawResultSHA256:sha(raw),rawJournalSHA256:sha(jb),gzipResultSHA256:sha(readFileSync(file('result.json.gz'))),gzipJournalSHA256:sha(readFileSync(file('journal.jsonl.gz')))}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed Basic identity observation unavailable');process.exitCode=1;}
}
