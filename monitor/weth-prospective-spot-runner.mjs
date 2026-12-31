// Fixed one-shot historical spot transport scaffolding. No source pins until
// the separately authorized prospective range acquisition has completed.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {deriveDeclaration,projectJournal,replayEvidence} from './weth-prospective-spot.mjs';
import {bytes,journalBytes} from './weth-prospective-range.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-weth-prospective-spot-',rangePrefix='base-2026-12-31-weth-prospective-range-',sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(x,r)=>{if(!x)throw Error(r)},file=n=>new URL(prefix+n,dir),rangeFile=n=>new URL(rangePrefix+n,dir);
const SOURCE_PINS=Object.freeze({resultGzip:'24a8055a646f219c00fbfe72f756dc7dc4258cd91f22a8ba30b8acfe025d4b82',resultRaw:'1f523174ef3060b44f99bd6abe826e8d07b31dd07b4fd3375810c433445541e7',journalGzip:'822d84cd2118704b389655349c6f5d6772609d9ef5620032f2960fd9a4663769',journalRaw:'5be9095c3c221ad16f1d846b227c887c0aed9cc328a2af5ca18f2966f4356f9c',declaration:'c1397fdb9769a8d8597fcd6aa8ab96c33d4d62d0fdc72284276fe39e2bc6e812'});
async function loadDeclaration(){
 ok(SOURCE_PINS!==null,'actual_range_pins_not_frozen');
 return deriveDeclaration({rangeArtifact:readFileSync(rangeFile('result.json.gz')),journalArtifact:readFileSync(rangeFile('journal.jsonl.gz')),declarationArtifact:readFileSync(rangeFile('declaration.json')),pins:SOURCE_PINS});
}
export async function buildManifest(){
 const d=await loadDeclaration();
 return {schemaVersion:1,scope:'Exact historical spot-only parent/event followup; fixed selected anchors, no latest or quote read',declarationSHA256:sha(bytes(d)),collectorSHA256:d.sourceSHA256.collector,runnerSHA256:sha(readFileSync(new URL('./weth-prospective-spot-runner.mjs',import.meta.url))),sourcePins:d.sourcePins,provider:d.provider,plannedHeads:d.plannedHeads,plannedRows:d.plannedRows,bounds:d.bounds,networkAuthorized:false,exactQuoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
export async function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 ok(eq(m,await buildManifest()),'manifest_scope');const d=await loadDeclaration();let u;
 try{u=new URL(endpoint);}catch{throw Error('dedicated_required');}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');
 const secret=u.pathname.slice(4);let i=0,last=null,stopped=false;
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r});};const s=d.requests[i],t=now();
  if(stopped||!s||i>=m.bounds.maxOriginReads||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  if(t<Date.parse(d.sourceRangeFinishedAt))fail('acquisition_before_source_finished');
  if(last!==null&&t-last<m.bounds.minimumObservedPaceMs)fail('transport_pace_violation');
  i++;let res;try{res=await fetcher(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(m.bounds.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let n=0,parts=[];try{for await(const c of res.body){n+=c.length;if(n>m.bounds.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(text.includes(secret)||text.includes(u.href))fail('credential_echo_refused');
  let v;try{v=JSON.parse(text);}catch{fail('malformed_json');}
  if(v?.jsonrpc!=='2.0'||v.id!==req.id||Object.hasOwn(v,'error')||!Object.hasOwn(v,'result'))fail('provider_rpc_error');
  last=now();return v.result;
 };
}
async function acquire(rpc,d,{wait=sleep,now=Date.now,onJournal=()=>{}}={}){
 ok(eq(d,await loadDeclaration()),'declaration_scope');const journal=[],startedAt=new Date(now()).toISOString();let last=null;
 for(const s of d.requests){
  if(journal.length)await wait(d.bounds.paceMs);
  const t=now();if(last!==null&&t-last<d.bounds.minimumObservedPaceMs)break; // no wire when pacing failed
  const r={id:s.id,method:s.method,params:s.params,role:s.role,headHash:s.head?.hash??null,startedAt:new Date(t).toISOString()};
  try{r.result=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});}
  catch(e){r.error=/^[a-z0-9_]{1,80}$/.test(e?.safeCode)?e.safeCode:'transport_or_provider_error';}
  finally{r.finishedAt=new Date(now()).toISOString();journal.push(r);onJournal(r);last=Date.parse(r.finishedAt);}
  const partial=projectJournal(d,journal,{startedAt,finishedAt:r.finishedAt,sourceType:'actual_historical_aggregate_spot_liquidity'});
  // Every partial prefix is incomplete_scope until final read; other failures stop.
  if(partial.failure&&partial.failure.reason!=='incomplete_scope')break;
 }
 return projectJournal(d,journal,{startedAt,finishedAt:new Date(now()).toISOString(),sourceType:'actual_historical_aggregate_spot_liquidity'});
}
export async function readVerifiedEvidence({resultGzipSHA,resultRawSHA,journalGzipSHA,journalRawSHA}){
 const d=await loadDeclaration(),m=await buildManifest();ok(bytes(m).equals(readFileSync(file('manifest.json')))&&bytes(d).equals(readFileSync(file('declaration.json'))),'frozen_plan_changed');
 const read=(n,g,r,max)=>{const b=readFileSync(file(n));ok(b.length<=max&&sha(b)===g,'archive_digest');const raw=gunzipSync(b,{maxOutputLength:max});ok(sha(raw)===r,'archive_raw_digest');return raw;};
 const raw=read('result.json.gz',resultGzipSHA,resultRawSHA,d.bounds.maxArchiveBytes),jr=read('journal.jsonl.gz',journalGzipSHA,journalRawSHA,d.bounds.maxJournalBytes),a=JSON.parse(raw),lines=jr.length?jr.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(lines).equals(jr)&&a.sourceType==='actual_historical_aggregate_spot_liquidity','archive_not_canonical');return replayEvidence(a,d,lines);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{
 const d=await loadDeclaration(),m=await buildManifest();
 if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(d,null,2));
 else if(process.argv.length===3&&process.argv[2]==='--manifest')console.log(JSON.stringify(m,null,2));
 else{
  ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
  const raw=readFileSync(file('manifest.json'));ok(sha(raw)===process.argv[3]&&bytes(m).equals(raw)&&bytes(d).equals(readFileSync(file('declaration.json'))),'approved_manifest_changed');
  ok(['journal.jsonl','journal.jsonl.gz','result.json','result.json.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
  ok(d.requests.length>0,'no_qualified_anchors');const rpc=await privateTransport(process.env.BASE_RPC_URL||'',m),j=file('journal.jsonl'),fd=openSync(j,'wx',0o600);let a;
  try{a=await acquire(rpc,d,{onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
  const b=bytes(a),journal=readFileSync(j);ok(b.length<=m.bounds.maxArchiveBytes&&journal.length<=m.bounds.maxJournalBytes&&journalBytes(a.journal).equals(journal),'archive_limit_or_journal_mismatch');
  writeFileSync(file('result.json.gz'),gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(file('journal.jsonl.gz'),gzipSync(journal),{flag:'wx',mode:0o600});
  await readVerifiedEvidence({resultGzipSHA:sha(readFileSync(file('result.json.gz'))),resultRawSHA:sha(b),journalGzipSHA:sha(readFileSync(file('journal.jsonl.gz'))),journalRawSHA:sha(journal)});
  console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,coverage:a.coverage}));if(a.failure)process.exitCode=1;
 }
}catch{console.error('Fixed prospective historical spot followup unavailable');process.exitCode=1;}}
