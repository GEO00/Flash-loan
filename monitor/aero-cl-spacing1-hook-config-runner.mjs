// Dedicated fixed historical read-only transport. No hook or quote calls.
import {readFileSync,writeFileSync,appendFileSync,existsSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {declaration,digest,observe,replayEvidence} from './aero-cl-spacing1-hook-config.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-cl-spacing1-hook-config-',sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(v,e)=>{if(!v)throw Error(e)};
export async function privateTransport(endpoint,d,{fetcher=fetch}={}){
 const m=await declaration();ensure(eq(m,d)&&m.requests.length===17,'declaration_mismatch');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4);let n=0,stopped=false;
 return async req=>{const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};const s=m.requests[n];if(stopped||!s||n>=17||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==n+1||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');n++;
 let res;try{res=await fetcher(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(m.timeoutMs)})}catch{fail('transport_error')}
 if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
 let size=0,parts=[];try{for await(const c of res.body){size+=c.length;if(size>m.maxResponseBytes)fail('response_too_large');parts.push(c)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
 let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}
 if(t.includes(key)||t.includes(u.href))fail('credential_echo_refused');
 let envelope;try{envelope=JSON.parse(t)}catch{fail('malformed_json')}
 if(envelope?.jsonrpc!=='2.0'||envelope.id!==req.id||envelope.error||!Object.hasOwn(envelope,'result'))fail('provider_rpc_error');return envelope.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const d=await declaration();
 if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(d,null,2));
 else{
  ensure(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_declaration_required');const file=n=>new URL(prefix+n,dir),b=readFileSync(file('declaration.json'));
  ensure(sha(b)===process.argv[3]&&digest(d)===process.argv[3]&&b.toString()===JSON.stringify(d,null,2)+'\n','approved_declaration_changed');
  ensure(['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'fixed_sample_already_retained');
  const rpc=await privateTransport(process.env.BASE_RPC_URL||'',d),j=file('journal.jsonl');writeFileSync(j,'',{flag:'wx'});
  const a=await observe(rpc,{manifest:d,approvedDeclarationSHA256:process.argv[3],onJournal:r=>appendFileSync(j,JSON.stringify(r)+'\n')});
  const raw=Buffer.from(JSON.stringify(a,null,2)+'\n'),jb=readFileSync(j);ensure(raw.length<=8*1024*1024&&jb.length<=8*1024*1024,'archive_limit');const lines=jb.toString().trim().split('\n').filter(Boolean).map(JSON.parse);ensure(eq(lines,a.journal),'journal_mismatch');
  writeFileSync(file('result.json.gz'),gzipSync(raw),{flag:'wx'});writeFileSync(file('journal.jsonl.gz'),gzipSync(jb),{flag:'wx'});
  await replayEvidence(a,d,lines);unlinkSync(j);
  console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,canonicalRecheckMatched:a.canonicalRecheckMatched,coverage:a.coverage,rawResultSHA256:sha(raw),rawJournalSHA256:sha(jb),gzipResultSHA256:sha(readFileSync(file('result.json.gz'))),gzipJournalSHA256:sha(readFileSync(file('journal.jsonl.gz')))}));if(a.failure)process.exitCode=1;
 }
 }catch{console.error('Fixed Aero CL spacing1 hook storage configuration observation unavailable');process.exitCode=1;}
}
