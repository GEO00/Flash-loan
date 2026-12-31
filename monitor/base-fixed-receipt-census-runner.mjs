// One frozen historical Base ten-head receipt census, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {verifyPrecedingHistoricalFee,readVerifiedEvidence as replayFee} from './v4-historical-fee-reference-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,START,END} from './base-fixed-receipt-census.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('base-fixed-receipt-census-transport-local-failure');

const SOURCE='b8386ae8fc8051d724384c54536699ff10172e6aea8ac531af3d4031b54f8075';
const HEADS=Object.freeze([
 ['77428676','0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1','0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',1798676110],
 ['77428677','0xf2144506b01304fac79e4f82ac10c24dc3d124e41c2e18bff9cbbabacfc621dc','0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1',1798676111],
 ['77428678','0x1690c93326e43c9ca28b21585b565e17116d8fa3c7d52669a8c22f8d662d6bca','0xf2144506b01304fac79e4f82ac10c24dc3d124e41c2e18bff9cbbabacfc621dc',1798676111],
 ['77428679','0xb18aac5db08546097749bd62a0fc370895f7ca18ba093bd19a2209c9ceec2b4a','0x1690c93326e43c9ca28b21585b565e17116d8fa3c7d52669a8c22f8d662d6bca',1798676111],
 ['77428680','0x018945956f4cefa0517f425367c755d626ece102274b8120021fe792aed21973','0xb18aac5db08546097749bd62a0fc370895f7ca18ba093bd19a2209c9ceec2b4a',1798676111],
 ['77428681','0xf48a5133a16dbd3457f98a8b5ef6c568ffe423efb65a4d3de15e15ec80446855','0x018945956f4cefa0517f425367c755d626ece102274b8120021fe792aed21973',1798676111],
 ['77428682','0xbd10e29c64133d5c013a83e3181110b3ee8206da32e85007dc31c32a0c78be4e','0xf48a5133a16dbd3457f98a8b5ef6c568ffe423efb65a4d3de15e15ec80446855',1798676112],
 ['77428683','0x8cb1b28efcae25e1bf1c9f1c6e9e2be0c97a9e75448cb21569918e6b7a1fb315','0xbd10e29c64133d5c013a83e3181110b3ee8206da32e85007dc31c32a0c78be4e',1798676112],
 ['77428684','0x586a8204c55d75c9850056442ad422a1e1879e3e768ca666167804f7b7bc1e51','0x8cb1b28efcae25e1bf1c9f1c6e9e2be0c97a9e75448cb21569918e6b7a1fb315',1798676112],
 ['77428685','0x365ca70f37853ae4a51fac79705ee8d0c7dc274e2202380d1ad67f55087ac126','0x586a8204c55d75c9850056442ad422a1e1879e3e768ca666167804f7b7bc1e51',1798676112]
].map(Object.freeze));
const hex=n=>'0x'+BigInt(n).toString(16);
export function validateReceiptCensusScope(m){
 try{
  const raw=readFileSync(new URL('../docs/evidence/base-2026-12-31-alchemy-head-sample.json',import.meta.url)),source=JSON.parse(raw);
  if(sha(raw)!==SOURCE||source.status!=='observed'||source.reason!==null||source.chainId!==8453||!eq(source.receipts.slice(0,10).map(h=>[h.number,h.hash,h.parentHash,h.timestampSeconds]),HEADS))return false;
  if(m?.requests?.length!==31||!m.requests.every((r,i)=>r.id===i+1)||!eq(m.heads?.map(h=>[h.number,h.hash,h.parentHash,h.timestampSeconds]),HEADS)||m.keys?.length!==24||m.scopeAddresses?.length!==21||m.limits?.maxReceiptsPerBlock!==512||m.limits?.maxLogsPerBlock!==4096)return false;
  const first=m.requests[0];if(first.role!=='chain'||first.method!=='eth_chainId'||!eq(first.params,[]))return false;
  for(let i=0;i<10;i++){
   const [num,hash]=HEADS[i],[pre,receipts,post]=m.requests.slice(1+3*i,4+3*i);
   if(!(pre.role==='pre_header'&&pre.blockHash===hash&&pre.method==='eth_getBlockByNumber'&&eq(pre.params,[hex(num),false])&&receipts.role==='receipts'&&receipts.blockHash===hash&&receipts.method==='eth_getBlockReceipts'&&eq(receipts.params,[hash])&&post.role==='post_header'&&post.blockHash===hash&&post.method==='eth_getBlockByNumber'&&eq(post.params,[hex(num),false])))return false;
  }
  return true;
 }catch{return false}
}
function exactHeader(raw,s){
 try{
  const h=HEADS[Math.floor((s.id-2)/3)];
  return raw.number===hex(h[0])&&raw.hash===h[1]&&raw.parentHash===h[2]&&BigInt(raw.timestamp)===BigInt(h[3])&&reconstructHeaderHash(raw)===h[1];
 }catch{return false}
}
function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validateReceiptCensusScope(m)&&m.requests.length===31&&m.limits.maxOriginReads===31&&m.limits.paceMs===1200&&m.limits.minPaceMs===1190&&m.limits.timeoutMs===20000&&m.limits.maxResponseBytes===4*1024*1024&&m.limits.maxElapsedMs===360000&&m.limits.maxArchiveBytes===128*1024*1024&&m.limits.maxJournalBytes===64*1024*1024&&m.startUtc==='2026-12-31T11:50:00.000Z'&&m.endUtc==='2026-12-31T12:15:00.000Z'&&m.startUtc===START&&m.endUtc===END&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getBlockReceipts'].includes(r.method)),'transport_manifest_scope');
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
  if(journalSize+rowBytes+8192>m.limits.maxJournalBytes)fail('response_too_large');
  journalSize+=rowBytes;privateJournal.push(row);
  if(['pre_header','post_header'].includes(s.role)&&!exactHeader(response.result,s))stopped=true;
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Exact actual historical fee-reference terminal and recursively pinned predecessors.
const FEE=Object.freeze({manifest:'bce71a260d42c8407c36496e42232fbc5112a2b7c17e0f6e08b53207097d11cf',rg:'bfb97aae1e6e587acb92e8a2f46112738979cb43ab40a57340bfec8becb97ed4',rr:'533c4d96613604bbc41be232833feb7ab316866164c06efc3f205045b1df8aa8',jg:'9b2f39867c3fc58d7ccd6315a0eb727fb4dd72cf70254612d75b71a4bba838a8',jr:'830b4fc2dff1a6b6278977477866b0fc75901107e17ad8cfccaaf4113985dbe3'});
export function verifyPrecedingReceiptCensus(now=Date.now()){
 const prev=verifyPrecedingHistoricalFee(now),p=FEE,f=n=>new URL('../docs/evidence/base-2026-12-31-v4-historical-fee-reference-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'fee_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'fee_lock_mismatch');
 const a=replayFee(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_v4_local_fork_fee_reference'&&a.status==='observed_historical_v4_fee_scenario_only'&&a.failure===null&&a.requests===22&&a.manifestSHA256===p.manifest&&a.projection.canonicalRecheckMatched===true&&a.projection.fixture===false&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'fee_terminal_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(prev.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=1190&&now-Date.parse(a.journal.at(-1).finishedAt)>=1190,'fee_overlap_or_pace');
 return {manifestSHA256:p.manifest,requests:a.requests,finishedAt:a.finishedAt};
}
function noLocalFork(){
 const ports=[38549,38550,38551].map(p=>p.toString(16).toUpperCase().padStart(4,'0'));
 for(const path of ['/proc/net/tcp','/proc/net/tcp6']){
  const table=readFileSync(path,'utf8');
  ok(!table.split('\n').some(l=>{const a=l.trim().split(/\s+/);return a[3]==='0A'&&ports.some(p=>a[1]?.toUpperCase().endsWith(':'+p))}),'fork_listener_present');
 }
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
 let sharedFd=null,sharedIdentity=null;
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
   noLocalFork();verifyPrecedingReceiptCensus(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'base-fixed-receipt-census',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   noLocalFork();verifyPrecedingReceiptCensus(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_fixed_receipt_census','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical Base receipt census unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
