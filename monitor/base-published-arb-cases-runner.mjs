// One frozen published Base arbitrage case receipt census, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {verifyPrecedingEventLanes,readVerifiedEvidence as replayEvent} from './aero-active-cl-event-screen-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('base-published-arb-cases-transport-local-failure');

// Only the fixed published IDs, in independent witness order, are admitted.
// Witness SHA256 a30fd1e37737558f45b47ee0ecf3ca6eebf31b830b6a4f5ca265254276383282.
const PUBLISHED_IDS=Object.freeze(["0x1d93f62a009974da3ae575e7c623d88f09693b3e4e64ff0eabbac821f3fa091e","0x47a91fe3b9c31818f6c7f6699f6675297a8b926af48084e0c17cf8504a44df14","0xc020e534c39e203e9f3a42ea5f89ca023e486c38e15ca55e2a183ead1f4c885d","0x2edd5bba978fbc4ded358f6f54f20643389c2dd02fd389ba55d06ab98e5ce358","0x2ec4dbff9f3dd9f62ae648e32c49300283f742ef993b984fe2a92ec84ea24a22","0x11d2d594b738959a7be3ddb8bbc00f302e8d1414448c9821ed0e6e212e71e1dd","0xe97cd4871c8c0707ef38fe092db088daf035ce464865a5637b65bb63b3ebd7f2","0x05d5aeccc0ecc11013b62481ea92f47213c200e9ec6bad0c72598d306be40526","0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17","0x1d977d6867e2868b518a10803d64b414e428bd8e639d3c5054b2529cb55d18cb","0xb67825a6fa60e4bd9892076ead93c41f631460a53b8219036a5ace051f139bd7"]);
const validHash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0{64}$/i.test(x);
const quantity=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(x);
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x);
const bloom=x=>typeof x==='string'&&/^0x[0-9a-f]{512}$/i.test(x);
const qhex=x=>'0x'+BigInt(x).toString(16);
const sameQuantity=(a,b)=>quantity(a)&&quantity(b)&&BigInt(a)===BigInt(b);
export function validatePublishedScope(m){
 if(!PUBLISHED_IDS||!Array.isArray(m.cases)||m.cases.length!==11||!eq(m.cases.map(c=>lower(c.transactionHash)),PUBLISHED_IDS)||!Array.isArray(m.requests)||m.requests.length!==23||!m.requests.every((r,i)=>r.id===i+1))return false;
 if(m.requests[0].role!=='chain'||m.requests[0].method!=='eth_chainId'||!eq(m.requests[0].params,[]))return false;
 return PUBLISHED_IDS.every((id,i)=>{
  const t=m.requests[1+2*i],r=m.requests[2+2*i];
  return t.role==='tx'&&t.method==='eth_getTransactionByHash'&&eq(t.params,[id])&&r.role==='receipt'&&r.method==='eth_getTransactionReceipt'&&eq(r.params,[id]);
 });
}
// Pure independent matching of an exact case pair; no RPC authority.
export function matchPublishedPair(id,tx,receipt){
 if(!validHash(id)||!tx||!receipt||lower(tx.hash)!==id||lower(receipt.transactionHash)!==id||!validHash(tx.blockHash)||lower(tx.blockHash)!==lower(receipt.blockHash)||!sameQuantity(tx.blockNumber,receipt.blockNumber)||BigInt(tx.blockNumber)<=0n||!sameQuantity(tx.transactionIndex,receipt.transactionIndex)||!quantity(receipt.status)||![0n,1n].includes(BigInt(receipt.status))||BigInt(tx.transactionIndex)>=100000n||!address(tx.from)||!(tx.to===null||address(tx.to))||!quantity(receipt.gasUsed)||!quantity(receipt.effectiveGasPrice)||!bloom(receipt.logsBloom)||!Array.isArray(receipt.logs)||receipt.logs.length>8192||BigInt(receipt.status)===0n&&receipt.logs.length!==0||['from','to'].some(k=>Object.hasOwn(receipt,k)&&lower(receipt[k])!==lower(tx[k])))return null;
 return {transactionHash:id,blockHash:lower(tx.blockHash),blockNumber:qhex(tx.blockNumber),transactionIndex:qhex(tx.transactionIndex),logsBloom:lower(receipt.logsBloom)};
}
// A first-occurrence schedule of exact unique matched heads. Conflicting
// block number/hash or transaction index identities fail closed.
export function derivePublishedHeads(pairs){
 if(!Array.isArray(pairs)||pairs.length>11)return null;
 const heads=[],byNumber=new Map(),byHash=new Map(),txs=new Set(),indexes=new Set();
 for(const p of pairs){
  if(!p||!validHash(p.transactionHash)||!validHash(p.blockHash)||!quantity(p.blockNumber)||!quantity(p.transactionIndex)||!bloom(p.logsBloom)||txs.has(lower(p.transactionHash)))return null;
  const number=qhex(p.blockNumber),hash=lower(p.blockHash),k=hash+':'+qhex(p.transactionIndex);
  if(indexes.has(k)||byNumber.has(number)&&byNumber.get(number).hash!==hash||byHash.has(hash)&&byHash.get(hash)!==number)return null;
  txs.add(lower(p.transactionHash));indexes.add(k);byHash.set(hash,number);
  let group=byNumber.get(number);if(!group){group={number,hash,cases:[]};heads.push(group);byNumber.set(number,group);}
  group.cases.push({transactionHash:lower(p.transactionHash),transactionIndex:qhex(p.transactionIndex),logsBloom:lower(p.logsBloom)});
 }
 return heads;
}
function headerMatches(raw,group){
 try{
  return raw&&sameQuantity(raw.number,group.number)&&lower(raw.hash)===group.hash&&reconstructPublishedHeaderHash(raw)===group.hash&&validHash(raw.parentHash)&&quantity(raw.timestamp)&&bloom(raw.logsBloom)&&Array.isArray(raw.transactions)&&raw.transactions.length<=100000&&raw.transactions.every(validHash)&&new Set(raw.transactions.map(lower)).size===raw.transactions.length&&group.cases.every(c=>lower(raw.transactions[Number(BigInt(c.transactionIndex))])===c.transactionHash&&(BigInt(raw.logsBloom)&BigInt(c.logsBloom))===BigInt(c.logsBloom));
 }catch{return false}
}
function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validatePublishedScope(m)&&m.limits.maxOriginReads===45&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===48*1024*1024&&m.limits.maxJournalBytes===24*1024*1024&&m.startUtc==='2026-12-31T10:40:00.000Z'&&m.endUtc==='2026-12-31T11:15:00.000Z','transport_manifest_scope');
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.startUtc),end=Date.parse(m.endUtc);
 let stopped=false,busy=false,first=null,last=null,journalSize=0;const privateJournal=[],pairs=[];
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r,[LOCAL_FAILURE]:true})};
  if(stopped||busy||privateJournal.length>=m.limits.maxOriginReads)fail('fixed_scope_refused');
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
   if(!s||s.id!==privateJournal.length+1)fail('fixed_scope_refused');
   if(privateJournal.length<23){if(!eq(s,m.requests[privateJournal.length]))fail('fixed_scope_refused');}
   else{
    const heads=derivePublishedHeads(pairs),n=privateJournal.length-23;
    if(pairs.length!==11||!heads||n>=2*heads.length)fail('fixed_scope_refused');
    const group=heads[n%heads.length],expected={id:privateJournal.length+1,role:n<heads.length?'header_pre':'header_post',method:'eth_getBlockByNumber',params:[group.number,false]};
    if(!eq(s,expected))fail('fixed_scope_refused');
   }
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
  // A contradictory result remains in the raw journal, but independent
  // matching must not authorize any subsequent origin.
  const value=response.result;
  if(s.id>=2&&s.id<=23){
   const index=Math.floor((s.id-2)/2),id=PUBLISHED_IDS[index];
   if(s.role==='tx'){
    if(!value||lower(value.hash)!==id||!validHash(value.blockHash)||!quantity(value.blockNumber)||BigInt(value.blockNumber)<=0n||!quantity(value.transactionIndex)||BigInt(value.transactionIndex)>=100000n||!address(value.from)||!(value.to===null||address(value.to)))stopped=true;
   }else{
    const pair=matchPublishedPair(id,privateJournal[s.id-2]?.result,value);
    if(!pair)stopped=true;else{pairs.push(pair);if(!derivePublishedHeads(pairs))stopped=true;}
   }
  }else if(s.id>23){
   const heads=derivePublishedHeads(pairs),n=s.id-24,group=heads?.[n%heads.length];
   if(!group||!headerMatches(value,group))stopped=true;
  }
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Exact previous actual 85-read event screen, recursively replaying the
// older lowfee26, fee-aware119 and previous terminal lane chain.
const PRIOR_EVENT=Object.freeze({manifest:'7ee54a7dbe748589d982af6e9c590a667efdffa9f06d8caf187ede58b516b6a2',rg:'0f473acfd3d13eeb4dbe45d67b32e8e0e8f1386bafe7299ef624c74b6c195edc',rr:'41dcc5753ecba1ac08559c393c77ffcdf1f059a6ed40a7c13b9455d629ba7840',jg:'44282a86d66979bee7b0b59bd87556fd45d9ea1afab0fcd277dda92ee2e7be14',jr:'b9c626ab3bf4f764245b43f67207527d225a8f99272840314f110871958434f9'});
export function verifyPrecedingPublishedLanes(now=Date.now()){
 const preceding=verifyPrecedingEventLanes(now),p=PRIOR_EVENT;
 const f=n=>new URL('../docs/evidence/base-2026-12-31-aero-active-cl-event-screen-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'event_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'event_lock_mismatch');
 const a=replayEvent(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_aero_cl_event_screen'&&a.status==='observed_two_head_raw_marginal_screen'&&a.failure===null&&a.requests===85&&a.manifestSHA256===p.manifest&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'event_terminal_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(preceding.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'event_overlap_or_pace');
 return {...preceding,eventScreenRequests:85,finishedAt:a.finishedAt};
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
   verifyPrecedingPublishedLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'base-published-arb-cases',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   verifyPrecedingPublishedLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_base_published_arb_cases','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical Base published arbitrage cases unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
