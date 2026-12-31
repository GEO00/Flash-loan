// One frozen historical V4 published hookless finite nominal quote study, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {keccak256} from 'ethers';
import {V4_QUOTER_ABI} from './v4-quote-study.mjs';
import {expectedOuterLiquidityRevert} from './v4-quote-study-observation.mjs';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
import {verifyPrecedingPublishedCycle,readVerifiedEvidence as replayCycleState} from './v4-published-cycle-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,START,END} from './v4-published-cycle-quotes.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('v4-published-cycle-quotes-transport-local-failure');

const HEADS=Object.freeze({parent:{numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde'},event:{numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d'}});
const ZERO='0x'+'0'.repeat(40),USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bdA02913'.toLowerCase(),USDT='0xfde4c96c8593536e31f229ea8f37b2ada2699bb2',QUOTER='0xe1a6c5803e3c44368b171bd680c7d32dfc92ca47';
const KEYS=Object.freeze([
 {poolId:'0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a',tuple:[ZERO,USDC,500,10,ZERO],zeroForOne:false},
 {poolId:'0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0',tuple:[ZERO,USDT,200,4,ZERO],zeroForOne:true},
 {poolId:'0xd3020570106c58635ff7f549659c4c310409c9a5d698cb826842bc8a39e3ce81',tuple:[USDC,USDT,20,1,ZERO],zeroForOne:false}
]);
const MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b',QUOTER_SHA='b71b01a939b032fb6e96942e99842c0f219da9fef5d5d6f9098272d187341367',QUOTER_KECCAK='0x0db83a28f61d9261b79cefd2217ab6fa26fe355a066ff609c9f606edc4bcf4f5';
const SIZES=['25000','50000','122875','250000','500000','1000000'],CAPS=[1000000000000000000n,1000000000n,1000000000n],MAX128=(1n<<128n)-1n;
const expectedRows=['parent','event'].flatMap(headRole=>SIZES.map(principalUnits=>({rowId:headRole+':'+principalUnits,headRole,principalUnits,order:KEYS.map(k=>k.poolId)})));
export function validateQuoteScope(m){
 try{
  if(!m||!Array.isArray(m.preGates)||m.preGates.length!==7||!Array.isArray(m.postGates)||m.postGates.length!==2||!Array.isArray(m.rows)||m.rows.length!==12||!Array.isArray(m.keys)||m.keys.length!==3)return false;
  for(const head of ['parent','event'])if(m.heads[head].numberHex!==HEADS[head].numberHex||m.heads[head].hash!==HEADS[head].hash)return false;
  if(!m.rows.every((r,i)=>eq({rowId:r.rowId,headRole:r.headRole,principalUnits:r.principalUnits,order:r.order},expectedRows[i])))return false;
  if(!KEYS.every(k=>m.keys.some(x=>x.poolId===k.poolId&&eq([x.currency0,x.currency1,x.fee,x.tickSpacing,x.hooks],k.tuple))))return false;
  const pair=(g,role,method,params)=>g.role===role&&g.method===method&&eq(g.params,params);
  if(!pair(m.preGates[0],'chain','eth_chainId',[])||!pair(m.preGates[1],'event_pre','eth_getBlockByNumber',[HEADS.event.numberHex,false])||!pair(m.preGates[2],'parent_pre','eth_getBlockByNumber',[HEADS.parent.numberHex,false]))return false;
  for(const [i,head] of ['parent','event'].entries()){if(!pair(m.preGates[3+2*i],'quoter_code','eth_getCode',[QUOTER,HEADS[head].hash])||!pair(m.preGates[4+2*i],'manager_binding','eth_call',[{to:QUOTER,data:'0xdc4c90d3',gas:'0x4c4b40'},HEADS[head].hash]))return false;}
  return pair(m.postGates[0],'event_post','eth_getBlockByNumber',[HEADS.event.numberHex,false])&&pair(m.postGates[1],'parent_post','eth_getBlockByNumber',[HEADS.parent.numberHex,false]);
 }catch{return false}
}
function exactHeader(raw,head){
 try{return raw.number===HEADS[head].numberHex&&raw.hash===HEADS[head].hash&&reconstructPublishedHeaderHash(raw)===HEADS[head].hash&&(head!=='event'||raw.parentHash===HEADS.parent.hash)}catch{return false}
}
function quoteOutput(raw,leg){
 if(typeof raw!=='string'||!/^0x[0-9a-f]{128}$/i.test(raw))return null;
 const output=BigInt('0x'+raw.slice(2,66)),gas=BigInt('0x'+raw.slice(66,130));
 return output>0n&&output<=CAPS[leg]&&gas>0n&&gas<=5000000n?output:null;
}
function expectedQuote(s,m,history){
 const rowIndex=m.rows.findIndex(r=>r.rowId===s.rowId),row=m.rows[rowIndex],l=s.legIndex,prev=history.at(-1);
 if(!row||!Number.isInteger(l)||l<0||l>2||s.headRole!==row.headRole||s.poolId!==KEYS[l].poolId)return null;
 if(prev){
  const pi=m.rows.findIndex(r=>r.rowId===prev.spec.rowId),ended=prev.tag.kind==='not_enough_liquidity'||prev.spec.legIndex===2;
  if(ended?rowIndex!==pi+1||l!==0:rowIndex!==pi||l!==prev.spec.legIndex+1)return null;
 }else if(rowIndex!==0||l!==0)return null;
 let input=l===0?BigInt(row.principalUnits):quoteOutput(prev?.tag.result,l-1);
 if(input===null||input<=0n||input>MAX128||String(input)!==s.amountInUnits)return null;
 const k=KEYS[l],data=V4_QUOTER_ABI.encodeFunctionData('quoteExactInputSingle',[[k.tuple,k.zeroForOne,input,'0x']]);
 return [{to:QUOTER,data,gas:'0x4c4b40'},HEADS[row.headRole].hash];
}
function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validateQuoteScope(m)&&m.limits.maxOriginReads===45&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc==='2026-12-31T10:58:00.000Z'&&m.endUtc==='2026-12-31T11:12:00.000Z'&&m.startUtc===START&&m.endUtc===END,'transport_manifest_scope');
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.startUtc),end=Date.parse(m.endUtc);
 let stopped=false,busy=false,first=null,last=null,journalSize=0;const privateJournal=[],quoteHistory=[];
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
   if(privateJournal.length<7){if(!eq(s,{id:privateJournal.length+1,...m.preGates[privateJournal.length]}))fail('fixed_scope_refused');}
   else if(s.role==='quote'){
    const p=expectedQuote(s,m,quoteHistory);if(s.method!=='eth_call'||!p||!eq(s.params,p))fail('fixed_scope_refused');
   }else{
    const n=privateJournal.filter(r=>r.role==='event_post'||r.role==='parent_post').length,last=quoteHistory.at(-1);
    if(!last||last.spec.rowId!==m.rows.at(-1).rowId||last.tag.kind!=='not_enough_liquidity'&&last.spec.legIndex!==2||n>=2||!eq(s,{id:privateJournal.length+1,...m.postGates[n]}))fail('fixed_scope_refused');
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
  try{response=classifyRpcEnvelope(v,s);}catch(e){fail(['provider_rpc_error','provider_direct_inner_error_unverified','invalid_nominal_quote'].includes(e?.message)?e.message:'provider_rpc_error');}
  if(response?.kind==='result'){if(Object.keys(response).sort().join(',')!=='kind,result'||Buffer.byteLength(JSON.stringify(response.result))>m.limits.maxResponseBytes)fail('provider_rpc_error');}
  else if(response?.kind==='not_enough_liquidity'){
   if(s.role!=='quote'||Object.keys(response).sort().join(',')!=='error,kind'||!response.error||Object.keys(response.error).sort().join(',')!=='code,data'||response.error.code!==3||response.error.data!==expectedOuterLiquidityRevert(s.poolId))fail('provider_rpc_error');
  }else fail('provider_rpc_error');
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
  if(s.role==='quote'){quoteHistory.push({spec:detach(s),tag:detach(response)});if(response.kind==='result'&&quoteOutput(response.result,s.legIndex)===null)stopped=true;}
  if(['event_pre','event_post'].includes(s.role)&&!exactHeader(response.result,'event'))stopped=true;
  if(['parent_pre','parent_post'].includes(s.role)&&!exactHeader(response.result,'parent'))stopped=true;
  if(s.role==='quoter_code'){const x=response.result;if(typeof x!=='string'||x.length!==2+6118*2||!/^0x[0-9a-f]+$/i.test(x)||sha(Buffer.from(x.slice(2),'hex'))!==QUOTER_SHA||keccak256(x)!==QUOTER_KECCAK)stopped=true;}
  if(s.role==='manager_binding'&&(typeof response.result!=='string'||response.result.toLowerCase()!=='0x'+'0'.repeat(24)+MANAGER.slice(2)))stopped=true;
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Exact actual prior state cohort, then recursively replay the earlier
// published receipt cohort and every preceding terminal acquisition.
const PRIOR_STATE=Object.freeze({manifest:'0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367',rg:'d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019',rr:'1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0',jg:'55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265',jr:'3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'});
export function verifyPrecedingQuoteCycle(now=Date.now()){
 const prior=verifyPrecedingPublishedCycle(now),p=PRIOR_STATE;
 const f=n=>new URL('../docs/evidence/base-2026-12-31-v4-published-cycle-state-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'state_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'state_lock_mismatch');
 const a=replayCycleState(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_v4_published_cycle_state_only'&&a.status==='observed_v4_published_cycle_raw_state_only'&&a.failure===null&&a.requests===43&&a.manifestSHA256===p.manifest&&a.projection.canonicalRecheckMatched===true&&a.projection.fixture===false&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'state_terminal_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(prior.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'state_overlap_or_pace');
 return {...prior,publishedCycleStateRequests:43,finishedAt:a.finishedAt};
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
   verifyPrecedingQuoteCycle(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'v4-published-cycle-quotes',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   verifyPrecedingQuoteCycle(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_v4_published_cycle_nominal_quotes','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical V4 published hookless cycle quotes unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
