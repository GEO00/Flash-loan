// Fixed historical origin capture CLI. No generic endpoint or exported network API.
// Offline prepare then capture, separately for preflight and state. No retries.
import {readFileSync,writeFileSync,appendFileSync,existsSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {QUOTE_PIN} from './v3-multipool-state-source-pin.mjs';
import {deriveMultipoolStage,collectMultipoolStage} from './v3-multipool-state-runner.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-multipool-state-',sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(b,r)=>{if(!b)throw Error(r);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const planFile=(stage,kind)=>new URL(prefix+stage+'-'+kind,root);
const boundedFile=(file,maximum)=>{ensure(statSync(file).size<=maximum,'file_too_large');return readFileSync(file)};
function readOrigin(name,pin){const z=boundedFile(new URL(name+'.gz',root),pin.gzipBytes);ensure(z.length===pin.gzipBytes&&sha(z)===pin.gzipSHA256,'gzip_origin_mismatch');const raw=gunzipSync(z,{maxOutputLength:pin.rawBytes});ensure(raw.length===pin.rawBytes&&sha(raw)===pin.rawSHA256,'raw_origin_mismatch');return raw;}
export async function readPinnedMultipoolQuote(){
 ensure(QUOTE_PIN&&QUOTE_PIN.declarationSHA256==='af83636d8109e799770436468ea322ee1c1668eff31e47dba8fd5669212c423b','quote_pin_not_published');
 const stem='base-2026-12-31-v3-12pool-direct',decl=boundedFile(new URL(stem+'-declaration.json',root),4*1024*1024);
 ensure(sha(decl)===QUOTE_PIN.declarationSHA256,'quote_declaration_mismatch');
 const archiveBytes=readOrigin(stem+'-result.json',QUOTE_PIN.result),journalBytes=readOrigin(stem+'-journal.jsonl',QUOTE_PIN.journal);
 const a=JSON.parse(archiveBytes),rows=journalBytes.toString('utf8').trim().split('\n').map(JSON.parse);
 ensure(sha(readFileSync(new URL('v3-12pool-direct.mjs',import.meta.url)))===QUOTE_PIN.collectorSHA256,'quote_source_changed');
 const {replayEvidence}=await import('./v3-12pool-direct.mjs');await replayEvidence(a,rows);
 ensure(a.status==='observed'&&a.canonicalRecheckMatched===true&&a.rows.length===304&&a.executable===false,'quote_incomplete_or_unsafe');
 return {quote:a,rawQuoteSHA256:QUOTE_PIN.result.rawSHA256,rawJournalSHA256:QUOTE_PIN.journal.rawSHA256,declarationSHA256:QUOTE_PIN.declarationSHA256};
}
function existing(stage){return ['result.json','journal.jsonl','result.json.gz','journal.jsonl.gz'].some(k=>existsSync(planFile(stage,k)));}
function stageInput(stage){
 if(stage==='preflight')return null;
 const raw=boundedFile(planFile('preflight','result.json'),32*1024*1024),journal=boundedFile(planFile('preflight','journal.jsonl'),32*1024*1024);
 const a=JSON.parse(raw),rows=journal.toString('utf8').trim().split('\n').map(JSON.parse);ensure(a.status==='observed'&&eq(a.journal,rows)&&a.decoded?.strictPacingPassed===true,'preflight_incomplete');return {rawSHA256:sha(raw),journalSHA256:sha(journal),rows};
}
async function declaration(stage){
 const q=await readPinnedMultipoolQuote(),pre=stageInput(stage),plan=deriveMultipoolStage({stage,quote:q.quote,preflightJournal:pre?.rows??null});
 // Source and exact schedule are frozen in the declaration before provider access.
 return {q,pre,plan,decl:{schemaVersion:2,stage,provider:'alchemy_base_mainnet_api_key',quoteRawSHA256:q.rawQuoteSHA256,quoteJournalSHA256:q.rawJournalSHA256,quoteDeclarationSHA256:q.declarationSHA256,preflightRawSHA256:pre?.rawSHA256??null,preflightJournalSHA256:pre?.journalSHA256??null,purePlanSHA256:sha(readFileSync(new URL('v3-multipool-state-plan.mjs',import.meta.url))),runnerSHA256:sha(readFileSync(new URL('v3-multipool-state-runner.mjs',import.meta.url))),plan,executable:false,currentVerified:false}};
}
// Private fixed-read transport helper. Caller must supply immutable declared plan
// verified by the capture CLI. Refuses out-of-order, mismatched or repeated requests.
function makeFixedMultipoolReader(endpoint,plan){
 const u=new URL(endpoint);if(!(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname)))throw Error('dedicated_required');
 const secret=u.pathname.slice(4),schedule=structuredClone(plan.schedule);let count=0,stopped=false;
 const fail=code=>{stopped=true;throw Object.assign(Error(code),{safeCode:code})};
 return async req=>{
  const spec=schedule[count];
  if(stopped||!spec||req?.jsonrpc!=='2.0'||req.id!==spec.id||req.method!==spec.method||JSON.stringify(req.params)!==JSON.stringify(spec.params))fail('fixed_scope_refused');
  count++;let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(plan.bounds.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let bytes=0,parts=[];try{for await(const c of res.body){bytes+=c.length;if(bytes>plan.bounds.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(text.includes(secret)||text.includes(u.href))fail('credential_echo_refused');let m;try{m=JSON.parse(text);}catch{fail('malformed_json');}
  if(m?.jsonrpc!=='2.0'||m.id!==req.id)fail('rpc_envelope');if(m.error||!Object.hasOwn(m,'result'))fail('provider_rpc_error');return m.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,stage]=process.argv.slice(2);ensure(process.argv.length===4&&['prepare','capture'].includes(mode)&&['preflight','state'].includes(stage),'fixed_arguments_required');
  const {q,pre,plan,decl}=await declaration(stage),raw=Buffer.from(JSON.stringify(decl,null,2)+'\n'),f=planFile(stage,'declaration.json');
  ensure(!existing(stage),'fixed_stage_already_retained');
  if(mode==='prepare'){writeFileSync(f,raw,{flag:'wx'});console.log(JSON.stringify({stage,declSHA256:sha(raw),requests:plan.schedule.length,networkUsed:false}));}
  else{
   ensure(eq([...boundedFile(f,4*1024*1024)],[...raw]),'frozen_declaration_changed');
   const read=makeFixedMultipoolReader(process.env.BASE_RPC_URL||'',plan),journal=planFile(stage,'journal.jsonl');writeFileSync(journal,'',{flag:'wx'});
   const result=await collectMultipoolStage({stage,quote:q.quote,preflightJournal:pre?.rows??null,read,wait:sleep,onJournal:r=>{appendFileSync(journal,JSON.stringify(r)+'\n');if(r.id%25===0)console.log(JSON.stringify({stage,completed:r.id}));}});
   const archive={...result,declarationSHA256:sha(raw),quoteSourceSHA256:q.rawQuoteSHA256,preflightRawSHA256:pre?.rawSHA256??null};
   writeFileSync(planFile(stage,'result.json'),JSON.stringify(archive,null,2)+'\n',{flag:'wx'});
   console.log(JSON.stringify({stage,status:archive.status,requests:archive.requests,failure:archive.failure,strictPacingPassed:archive.decoded?.strictPacingPassed??false,availablePools:archive.decoded?.observed.filter(r=>r.snapshot!==null).length??0}));
   if(archive.failure)process.exitCode=1;
  }
 }catch(e){console.error('Fixed multipool state operation withheld:',/^[a-z_0-9]+$/.test(e.message)?e.message:'validation_error');process.exitCode=1;}
}
