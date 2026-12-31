// Dedicated private historical read-only transport. No default execution.
import {readFileSync,writeFileSync,appendFileSync,existsSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildManifest,manifestSHA256,quoteSpec,acquire,replayEvidence,parseQuoteRevert} from './aero-cbbtc-cross-venue-acquire.mjs';
import {verifyAeroQuote} from './aero-cbbtc-cross-venue-plan.mjs';
import {decodeQuote} from './v3-temporal-direct-followup.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-cbbtc-cross-venue-',sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(v,r)=>{if(!v)throw Error(r)};
export async function privateTransport(endpoint,m,{fetcher=fetch}={}){
 const expected=await buildManifest();ensure(eq(m,expected),'manifest_mismatch');const p=expected.plan;
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),receipts=new Map(),contexts=new Map();let n=0,stopped=false,post=false;
 // Dynamic second-leg input is independently traced to prior accepted raw
 // first-leg receipts retained by this same private transport.
 function validDynamic(s,c){try{
  if(!c||!Number.isInteger(c.rowIndex)||!Number.isInteger(c.legIndex)||!Number.isInteger(c.contextIndex)||![0,1].includes(c.legIndex))return false;
  const row=p.rows[c.rowIndex];if(!row||!Array.isArray(c.priorReceiptIds))return false;
  if(c.legIndex===0){if(c.inputUnits!==row.principalUnits||c.priorReceiptIds.length)return false;}
  else{
   const priorSpecs=quoteSpec(p,row,0,row.principalUnits),ids=c.priorReceiptIds;
   if(ids.length!==priorSpecs.length||new Set(ids).size!==ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<=66||id>n))return false;
   const previous=ids.map(id=>receipts.get(id));if(previous.some((r,i)=>!r||r.error||!eq(r.spec,priorSpecs[i])||r.context.legIndex!==0||r.context.inputUnits!==row.principalUnits||r.context.contextIndex!==i))return false;
   // First legs may be shared between different planned rows at the
   // identical pool/token/input. Validate raw response independently.
   const last=priorSpecs.length===1?decodeQuote(previous[0].result):verifyAeroQuote(p,row.tokenOrder[0],row.principalUnits,previous.map(r=>r.result));
   const output=priorSpecs.length===1?(last.status==='quoted'?last.amountOutUnits:null):last.outputUnits;
   if(output!==c.inputUnits)return false;
  }
  const specs=quoteSpec(p,row,c.legIndex,c.inputUnits),want=specs[c.contextIndex];if(!eq(s,want))return false;
  const k=[row.poolIds[c.legIndex],row.tokenOrder[c.legIndex],c.inputUnits].join('|'),old=contexts.get(k)||0;
  if(c.contextIndex!==old)return false;
  contexts.set(k,old+1);return true;
 }catch{return false;}}
 return async(req,s,c)=>{const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};
  if(stopped||post||n>=expected.maxOriginReads||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==n+1||req.method!==s?.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  if(n<p.fixedPreQuoteRequests.length){if(c!==null||!eq(s,p.fixedPreQuoteRequests[n]))fail('fixed_scope_refused');}
  else if(s.role==='post_header'){if(c!==null||!eq(s,p.postQuoteRequest))fail('fixed_scope_refused');post=true;}
  else if(!validDynamic(s,c)||n>=expected.maxOriginReads-1)fail('dynamic_scope_refused');
  n++;
  let res;try{res=await fetcher(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(expected.timeoutMs)})}catch{fail('transport_error')}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let size=0,parts=[];try{for await(const chunk of res.body){size+=chunk.length;if(size>expected.maxResponseBytes)fail('response_too_large');parts.push(chunk)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
  let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}
  if(t.includes(key)||t.includes(u.href))fail('credential_echo_refused');
  let envelope;try{envelope=JSON.parse(t)}catch{fail('malformed_json')}
  if(envelope?.jsonrpc!=='2.0'||envelope.id!==req.id)fail('provider_rpc_error');
  if(envelope.error){const r=['v3_quote','base_quote','total_quote','metaquoter_quote'].includes(s.role)?parseQuoteRevert(envelope.error):null;if(r&&!Object.hasOwn(envelope,'result')){receipts.set(req.id,{spec:s,context:c,error:r});throw Object.assign(Error('explicit_quote_revert'),{quoteRevert:r});}fail('provider_rpc_error');}
  if(!Object.hasOwn(envelope,'result'))fail('provider_rpc_error');
  receipts.set(req.id,{spec:s,context:c,result:envelope.result});return envelope.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const m=await buildManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')console.log(JSON.stringify(m,null,2));
  else{ensure(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');const f=n=>new URL(prefix+n,dir),b=readFileSync(f('manifest.json'));ensure(sha(b)===process.argv[3]&&manifestSHA256(m)===process.argv[3]&&b.toString()===JSON.stringify(m,null,2)+'\n','approved_manifest_changed');
   ensure(['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(f(n))),'fixed_sample_already_retained');const rpc=await privateTransport(process.env.BASE_RPC_URL||'',m),j=f('journal.jsonl');writeFileSync(j,'',{flag:'wx'});
   const a=await acquire(rpc,{manifest:m,approvedManifestSHA256:process.argv[3],onJournal:r=>appendFileSync(j,JSON.stringify(r)+'\n')});
   const raw=Buffer.from(JSON.stringify(a,null,2)+'\n'),jb=readFileSync(j);ensure(raw.length<=8*1024*1024&&jb.length<=8*1024*1024,'archive_limit');const lines=jb.toString().trim().split('\n').filter(Boolean).map(JSON.parse);ensure(eq(lines,a.journal),'journal_mismatch');
   writeFileSync(f('result.json.gz'),gzipSync(raw),{flag:'wx'});writeFileSync(f('journal.jsonl.gz'),gzipSync(jb),{flag:'wx'});await replayEvidence(a,m,lines);unlinkSync(j);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,coverage:a.coverage,canonicalRecheckMatched:a.canonicalRecheckMatched,rawResultSHA256:sha(raw),rawJournalSHA256:sha(jb),resultGzipSHA256:sha(readFileSync(f('result.json.gz'))),journalGzipSHA256:sha(readFileSync(f('journal.jsonl.gz')))}));if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed Aero cbBTC conditional view comparison unavailable');process.exitCode=1;}
}
