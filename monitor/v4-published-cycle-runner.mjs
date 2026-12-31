// One frozen historical V4 published hookless cycle state study, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {Interface,toBeHex} from 'ethers';
import {V4_STATE_ABI} from './v4-identity-state.mjs';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
import {verifyPrecedingPublishedLanes,readVerifiedEvidence as replayPublished} from './base-published-arb-cases-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,START,END} from './v4-published-cycle-state.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('v4-published-cycle-transport-local-failure');

const HEADS=Object.freeze({parent:{numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde'},event:{numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d'}});
const C=Object.freeze({manager:'0x498581ff718922c3f8e6a244956af099b2652b2b',view:'0xa3c0c9b65bad0b08107aa264b0f3db444b867a71',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',usdt:'0xfde4c96c8593536e31f229ea8f37b2ada2699bb2'});
const POOLS=Object.freeze([
 ['0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0','0x52aa1dec7a0d5724a3d61964192f2e72901a3c27f487fd3d2f7fc9c60cd4279f'],
 ['0xd3020570106c58635ff7f549659c4c310409c9a5d698cb826842bc8a39e3ce81','0x973a57e39c92d97483510b5850429525060663fd362cad4b515b3a6d35d247a3'],
 ['0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a','0x13a3a697324ba564aa9497aa769e6a226bd6bfbabf96e0d0db3a141173b2893d']
]);
const ERC20=new Interface(['function decimals() view returns(uint8)']);
const codeKey=(role,to)=>JSON.stringify(['eth_getCode',role,to.toLowerCase()]);
const callKey=(role,to,data)=>JSON.stringify(['eth_call',role,to.toLowerCase(),data.toLowerCase()]);
function expectedHead(){
 const x=[codeKey('manager_code',C.manager),codeKey('state_view_code',C.view),codeKey('usdc_code',C.usdc),codeKey('usdt_code',C.usdt),callKey('manager_binding',C.view,V4_STATE_ABI.encodeFunctionData('poolManager')),callKey('usdc_decimals',C.usdc,ERC20.encodeFunctionData('decimals')),callKey('usdt_decimals',C.usdt,ERC20.encodeFunctionData('decimals'))];
 for(const [id,slot] of POOLS)x.push(callKey('slot0',C.view,V4_STATE_ABI.encodeFunctionData('getSlot0',[id])),callKey('liquidity',C.view,V4_STATE_ABI.encodeFunctionData('getLiquidity',[id])),callKey('rawSlot0',C.manager,V4_STATE_ABI.encodeFunctionData('extsload',[slot])),callKey('rawLiquidity',C.manager,V4_STATE_ABI.encodeFunctionData('extsload',[toBeHex(BigInt(slot)+3n,32)])));
 return x.sort();
}
export function validateCycleScope(m){
 try{
  if(!m?.requests||m.requests.length!==43||!m.requests.every((r,i)=>r.id===i+1)||!Array.isArray(m.keys)||m.keys.length!==3)return false;
  const zero='0x'+'0'.repeat(40),expectedKeys=[[zero,C.usdt,200,4],[C.usdc,C.usdt,20,1],[zero,C.usdc,500,10]];
  if(!m.keys.every((k,i)=>k.poolId===POOLS[i][0]&&k.hooks===zero&&eq([k.currency0,k.currency1,k.fee,k.tickSpacing],expectedKeys[i]))||m.excludedHistoricalHookedKey?.poolId!=='0xd840e12d89a5303b554a76c5915b86cf3d504b41bccd0b8c49190c942ea90a16'||m.excludedHistoricalHookedKey.hooks===zero)return false;
  for(const role of ['parent','event'])if(m.heads[role].numberHex!==HEADS[role].numberHex||m.heads[role].hash!==HEADS[role].hash)return false;
  const h=(r,role,head)=>r.role===role&&r.method==='eth_getBlockByNumber'&&eq(r.params,[HEADS[head].numberHex,false]);
  const first=m.requests[0];if(first.role!=='chain'||first.method!=='eth_chainId'||!eq(first.params,[])||!h(m.requests[1],'event_pre','event')||!h(m.requests[2],'parent_pre','parent')||!h(m.requests[41],'event_post','event')||!h(m.requests[42],'parent_post','parent'))return false;
  for(const [head,rows] of [['parent',m.requests.slice(3,22)],['event',m.requests.slice(22,41)]]){
   if(!rows.every(r=>r.headRole===head&&r.params[1]===HEADS[head].hash&&r.params.length===2&&(r.method==='eth_getCode'||r.method==='eth_call'&&eq(Object.keys(r.params[0]).sort(),['data','to']))))return false;
   const got=rows.map(r=>r.method==='eth_getCode'?codeKey(r.role,r.params[0]):callKey(r.role,r.params[0].to,r.params[0].data)).sort();if(!eq(got,expectedHead()))return false;
  }
  return true;
 }catch{return false}
}
function exactHeader(raw,head){
 try{return raw.number===HEADS[head].numberHex&&raw.hash===HEADS[head].hash&&reconstructPublishedHeaderHash(raw)===HEADS[head].hash&&(head!=='event'||raw.parentHash===HEADS.parent.hash)}catch{return false}
}

function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validateCycleScope(m)&&m.requests.length===43&&m.limits.maxOriginReads===43&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc==='2026-12-31T10:52:00.000Z'&&m.endUtc==='2026-12-31T11:10:00.000Z'&&m.startUtc===START&&m.endUtc===END&&m.requests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method)),'transport_manifest_scope');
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
  if(['event_pre','event_post'].includes(s.role)&&!exactHeader(response.result,'event'))stopped=true;
  if(['parent_pre','parent_post'].includes(s.role)&&!exactHeader(response.result,'parent'))stopped=true;
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Exact actual completed published receipt cohort; recursively replay its
// older evidence chain. No author label is promoted into quote evidence.
const PRIOR_PUBLISHED=Object.freeze({manifest:'2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5',rg:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rr:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb',jg:'70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94',jr:'21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'});
export function verifyPrecedingPublishedCycle(now=Date.now()){
 const prior=verifyPrecedingPublishedLanes(now),p=PRIOR_PUBLISHED;
 const f=n=>new URL('../docs/evidence/base-2026-12-31-published-arb-cases-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'published_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'published_lock_mismatch');
 const a=replayPublished(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_base_published_arb_cases'&&a.status==='observed_published_case_receipts_only'&&a.failure===null&&a.requests===45&&a.manifestSHA256===p.manifest&&a.gates.allHeadersReconciled===true&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'published_terminal_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(prior.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'published_overlap_or_pace');
 return {...prior,publishedCaseRequests:45,finishedAt:a.finishedAt};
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
   verifyPrecedingPublishedCycle(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'v4-published-cycle-state',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   verifyPrecedingPublishedCycle(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_v4_published_cycle_state_only','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical V4 published hookless cycle state unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
