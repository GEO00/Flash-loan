// One frozen historical published V4 oracle cost reference, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {resolve,sep} from 'node:path';
import {verifyPrecedingQuoteCycle,readVerifiedEvidence as replayQuotes} from './v4-published-cycle-quotes-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope} from './v4-published-cost-reference.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('v4-published-cost-reference-transport-local-failure');
const SHARED_LOCK=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
function acquireOwnedLock(path,contents){
 const fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let released=false;
 const release=()=>{
  if(released)return;released=true;
  try{const at=lstatSync(path);if(!at.isSymbolicLink()&&at.dev===owned.dev&&at.ino===owned.ino)unlinkSync(path);}
  catch(e){if(e?.code!=='ENOENT')throw e;}finally{closeSync(fd)}
 };
 try{writeFileSync(fd,JSON.stringify(contents)+'\n');fsyncSync(fd);}
 catch(e){release();throw e}
 return release;
}
// Test-only temporary lock fixture; no network or production path access.
export function mockExclusiveLock(path){
 ok(typeof path==='string'&&resolve(path).startsWith(resolve(tmpdir())+sep)&&resolve(path).endsWith(sep+'fixture-market-read-exclusive.lock'),'fixture_lock_path_required');
 return acquireOwnedLock(path,{fixture:true});
}



const EXPECTED_HEADS={parent:['0x1db0b86','0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde'],event:['0x1db0b87','0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d']};
const EXPECTED_CALLS=[
 ['address_provider','0xa238dd80c259a72e81d7e4664a9801593f98d1c5','0x0542975c'],
 ['price_oracle','0xe20fcbdbffc4dd138ce8b2e6fbb6cb49777ad64d','0xfca513a8'],
 ['base_currency','0x2cc0fc26ed4563a5ce5e8bdcfe1a2878676ae156','0xe19f4700'],
 ['currency_unit','0x2cc0fc26ed4563a5ce5e8bdcfe1a2878676ae156','0x8c89b64f'],
 ['weth_price','0x2cc0fc26ed4563a5ce5e8bdcfe1a2878676ae156','0xb3596f07'+'0'.repeat(24)+'4200000000000000000000000000000000000006'],
 ['usdc_price','0x2cc0fc26ed4563a5ce5e8bdcfe1a2878676ae156','0xb3596f07'+'0'.repeat(24)+'833589fcd6edb6e08f4c7c32d4f71b54bda02913']
];
export function validateCostScope(m){
 try{
  if(m.requests.length!==17||!m.requests.every((r,i)=>r.id===i+1)||m.receiptReference.receiptGasSubsetWei!=='367961741176')return false;
  const [chain,pp,ep]=m.requests,header=(r,key,phase)=>r.role===key+'_'+phase&&r.method==='eth_getBlockByNumber'&&eq(r.params,[EXPECTED_HEADS[key][0],false]);
  if(chain.role!=='chain'||chain.method!=='eth_chainId'||!eq(chain.params,[])||!header(pp,'parent','pre')||!header(ep,'event','pre')||!header(m.requests[15],'parent','post')||!header(m.requests[16],'event','post'))return false;
  for(const [key,offset] of [['parent',3],['event',9]]){
   if(m.heads[key].numberHex!==EXPECTED_HEADS[key][0]||m.heads[key].hash!==EXPECTED_HEADS[key][1])return false;
   if(!EXPECTED_CALLS.every(([role,to,data],i)=>{const r=m.requests[offset+i];return r.role===role&&r.headRole===key&&r.method==='eth_call'&&eq(r.params,[{to,data},EXPECTED_HEADS[key][1]])}))return false;
  }
  return true;
 }catch{return false}
}

function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validateCostScope(m)&&m.requests.length===17&&m.limits.maxOriginReads===17&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc==='2026-12-31T11:03:00.000Z'&&m.endUtc==='2026-12-31T11:18:00.000Z'&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_call'].includes(r.method)),'transport_manifest_scope');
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
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}


// Root alone may activate this with the exact actual completed positive quote
// archive digests, reviewed after collection. No fixture or absent archive
// can authorize production acquisition.
const POSITIVE_QUOTE_PIN=Object.freeze({manifest:'086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f',rg:'14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326',rr:'3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4',jg:'1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef',jr:'50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6'});
export function verifyPositivePrecedingQuotes(now=Date.now()){
 const p=POSITIVE_QUOTE_PIN;ok(p&&['manifest','rg','rr','jg','jr'].every(k=>/^[a-f0-9]{64}$/.test(p[k])),'positive_quote_actual_pin_required');
 const prev=verifyPrecedingQuoteCycle(now),f=n=>new URL('../docs/evidence/base-2026-12-31-v4-published-cycle-quotes-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'quote_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'quote_lock_mismatch');
 const a=replayQuotes(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_v4_published_cycle_nominal_quotes'&&a.status==='observed_v4_published_cycle_nominal_quotes'&&a.failure===null&&a.manifestSHA256===p.manifest&&a.projection?.canonicalRecheckMatched===true&&a.projection.fixture===false&&a.projection.positiveGrossRows>0&&a.projection.rows.some(r=>r.status==='historical_three_leg_nominal_outputs'&&r.costProjection&&BigInt(r.costProjection.grossDeltaUnits)>0n),'positive_quote_actual_required');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt)&&Date.parse(a.startedAt)-Date.parse(prev.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'quote_overlap_or_pace');
 return {manifestSHA256:p.manifest,requests:a.requests,positiveGrossRows:a.projection.positiveGrossRows,finishedAt:a.finishedAt};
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
   verifyPositivePrecedingQuotes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['result.json','result.json.gz','journal.jsonl','journal.jsonl.gz','acquisition.lock'].every(n=>!existsSync(file(n))),'sample_already_retained');
   const lockRecord={profile:m.profile,manifestSHA256:process.argv[3],startedAt:new Date().toISOString(),pid:process.pid};
   const release=acquireOwnedLock(SHARED_LOCK,lockRecord);
   try{
    verifyPositivePrecedingQuotes(Date.now());
    ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
    // The persistent attempt lock is never automatically removed, even if
    // acquisition or archive verification fails. Root decides next steps.
    const attempt=openSync(file('acquisition.lock'),'wx',0o600);
    try{writeFileSync(attempt,JSON.stringify(lockRecord)+'\n');fsyncSync(attempt);}finally{closeSync(attempt)}
    const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
    try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
    const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
    const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
    const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
    readVerifiedEvidence(r,rg,rr,jp,jg,jr);
    console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
    if(a.failure)process.exitCode=1;
   }finally{release()}
  }
 }catch{console.error('Fixed historical V4 receipt-subset oracle cost reference unavailable');process.exitCode=1;}
}
