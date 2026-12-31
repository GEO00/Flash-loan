// One frozen historical Aero Basic variable-fee nominal quote study, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {AERO_ABI} from './aero-cbbtc-cross-venue-plan.mjs';
import {verifyPrecedingLanes,readVerifiedEvidence as replayHydrexActivity} from './hydrex-pool-activity-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope} from './aero-token-basic-fee-aware.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('aero-token-basic-fee-aware-transport-local-failure');

const ROLES=Object.freeze(['base_fee','direct_fee','metaquoter_fee','base_quote','total_quote','metaquoter_quote']);
const ZERO='0x'+'0'.repeat(40);
// Source-qualified mapping read independently from the exact accepted raw
// fee-module word. 420 is an explicit zero sentinel, not 420 basis points;
// raw zero inherits the independently gated factory default of 30 bps.
function mappedFee(raw,m){
 if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw)||m.expectedFactoryConfig.defaultFee!=='30')return null;
 const n=BigInt(raw);
 if(n===420n)return 0n;if(n===0n)return 30n;if(n>=1n&&n<=300n)return n;return null;
}
const getFixed=(m,j,role,poolId)=>j[m.fixedPreQuoteRequests.find(r=>r.role===role&&r.poolId===poolId)?.id-1]?.result;
function independentOutput(rin,rout,gross,fee){
 const max=(1n<<256n)-1n,mul=(a,b)=>a*b<=max?a*b:null;
 if(rin<=0n||rout<=0n||gross<=0n||gross*10n>rin||rin+gross>max||gross>max||rout>max||fee<0n||fee>300n)return null;
 const numerator=mul(gross,fee);if(numerator===null)return null;
 const net=gross-numerator/10000n,denom=rin+net,n=mul(net,rout),before=mul(rin,rout);
 if(net<=0n||denom>max||n===null||before===null)return null;
 const out=n/denom;if(out<=0n||out>=rout)return null;
 const after=mul(denom,rout-out);if(after===null||after<before)return null;
 return out;
}
function judgedDynamicResult(s,m,j,raw){
 const pool=m.pools.find(p=>p.poolId===s.poolId),fee=mappedFee(getFixed(m,j,'raw_override',s.poolId),m);
 if(!pool||fee===null||typeof raw!=='string')return false;
 const expectedWord=n=>BigInt(n).toString(16).padStart(64,'0');
 if(s.role==='base_fee')return raw.toLowerCase()==='0x'+expectedWord(fee);
 if(s.role==='direct_fee'||s.role==='metaquoter_fee')return raw.toLowerCase()==='0x'+expectedWord(fee)+expectedWord(0)+expectedWord(0);
 const reserves=getFixed(m,j,'reserves',s.poolId);if(typeof reserves!=='string'||!/^0x[0-9a-f]{192}$/i.test(reserves))return false;
 const r0=BigInt('0x'+reserves.slice(2,66)),r1=BigInt('0x'+reserves.slice(66,130)),gross=BigInt(s.inputUnits),in0=s.tokenIn===pool.token0;
 const rin=in0?r0:r1,rout=in0?r1:r0;
 // Independently recompute the documented fee-first checked integer
 // formula, rather than derive any economics from the provider output.
 const output=independentOutput(rin,rout,gross,fee);
 return output!==null&&raw.toLowerCase()==='0x'+expectedWord(output);
}
// Independent ABI reconstruction of the journal-derived context. No caller
// metadata, arbitrary sender, provider-supplied address, or arbitrary amount
// enters the wire. A successful preceding metaquoter word is the only
// permitted noninitial input.
function dynamicMatches(s,m,j,history){
 const ri=m.rows.findIndex(r=>r.rowId===s.rowId),row=m.rows[ri],l=s.legIndex,c=s.contextIndex;
 if(!row||!Number.isInteger(l)||l<0||l>2||!Number.isInteger(c)||c<0||c>5||s.role!==ROLES[c])return false;
 const pool=m.pools.find(p=>p.poolId===row.poolIds[l]),tokenIn=row.tokenOrder[l],tokenOut=row.tokenOrder[l+1];
 if(mappedFee(getFixed(m,j,'raw_override',s.poolId),m)===null||!pool?.quoteEligible||s.poolId!==pool.poolId||s.tokenIn!==tokenIn||s.tokenOut!==tokenOut||!/^[0-9]+$/.test(s.inputUnits)||BigInt(s.inputUnits)<=0n)return false;
 const prev=history.at(-1);
 if(c){
  if(!prev||prev.spec.rowId!==row.rowId||prev.spec.legIndex!==l||prev.spec.contextIndex!==c-1||prev.spec.inputUnits!==s.inputUnits)return false;
 }else if(prev){
  if(prev.spec.contextIndex!==5)return false;
  const pi=m.rows.findIndex(r=>r.rowId===prev.spec.rowId);
  if(ri<pi||ri===pi&&l!==prev.spec.legIndex+1||ri>pi&&l!==0)return false;
 }else if(l!==0)return false;
 let input;
 if(l===0)input=BigInt(row.principalUnits);
 else{
  const z=history.find(x=>x.spec.rowId===row.rowId&&x.spec.legIndex===l-1&&x.spec.contextIndex===5);
  if(!z||!/^0x[0-9a-f]{64}$/i.test(z.result))return false;
  input=BigInt(z.result);
 }
 if(input<=0n||String(input)!==s.inputUnits)return false;
 const reserveSpec=m.fixedPreQuoteRequests.find(r=>r.role==='reserves'&&r.poolId===pool.poolId);
 const raw=j[reserveSpec?.id-1]?.result;
 if(typeof raw!=='string'||!/^0x[0-9a-f]{192}$/i.test(raw))return false;
 const r0=BigInt('0x'+raw.slice(2,66)),r1=BigInt('0x'+raw.slice(66,130)),is0=tokenIn===pool.token0;
 if(!is0&&tokenIn!==pool.token1||independentOutput(is0?r0:r1,is0?r1:r0,input,mappedFee(getFixed(m,j,'raw_override',s.poolId),m))===null)return false;
 const feeArgs=sender=>[pool.address,sender,is0?input:0n,is0?0n:input,r0,r1];
 const specs=[
  [m.contracts.factory,'getBaseFee',feeArgs(ZERO),false],
  [m.contracts.factory,'getFee',feeArgs(ZERO),false],
  [m.contracts.factory,'getFee',feeArgs(m.contracts.metaquoter),false],
  [pool.address,'getAmountOut',[input,tokenIn],true],
  [pool.address,'getAmountOutWithTotalFee',[input,tokenIn],true],
  [m.contracts.metaquoter,'quoteExactInputSingleV2',[pool.address,tokenIn,input],true]
 ];
 const [to,fn,args,from]=specs[c],expected=[{to,data:AERO_ABI.encodeFunctionData(fn,args),...(from?{from:ZERO}:{})},m.head.hash];
 return s.method==='eth_call'&&s.fn===fn&&eq(s.params,expected);
}

function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(Array.isArray(m.fixedPreQuoteRequests)&&m.fixedPreQuoteRequests.length===46&&Array.isArray(m.rows)&&m.rows.length===4&&m.postHeader&&m.limits.maxOriginReads===119&&m.limits.paceMs===535&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc==='2026-12-31T10:10:00.000Z'&&m.endUtc==='2026-12-31T10:40:00.000Z'&&m.fixedPreQuoteRequests.every((r,i)=>r.id===i+1&&['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call'].includes(r.method)),'transport_manifest_scope');
 const allowedTargets=new Set(m.fixedPreQuoteRequests.filter(r=>r.method==='eth_call'||r.method==='eth_getCode').map(r=>(r.method==='eth_call'?r.params[0].to:r.params[0]).toLowerCase()));
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.startUtc),end=Date.parse(m.endUtc);
 let stopped=false,busy=false,first=null,last=null,journalSize=0;const privateJournal=[],dynamicHistory=[];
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
   if(privateJournal.length<m.fixedPreQuoteRequests.length){
    if(!eq(s,m.fixedPreQuoteRequests[privateJournal.length]))fail('fixed_scope_refused');
   }else if(s.role===m.postHeader.role){
    if(s.method!==m.postHeader.method||!eq(s.params,m.postHeader.params))fail('fixed_scope_refused');
   }else{
    // Only journal-derived dynamic calls to previously frozen targets are
    // admitted; all other methods, selectors, arguments and headers are
    // refused by exact nextRequest reconstruction.
    if(s.method!=='eth_call'||s.params.length!==2||!allowedTargets.has(s.params[0]?.to?.toLowerCase())||!/^0x[0-9a-f]{8}(?:[0-9a-f]{64})*$/i.test(s.params[0]?.data)||s.params[1]!==m.head.hash||!dynamicMatches(s,m,privateJournal,dynamicHistory))fail('fixed_scope_refused');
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
  // Detached raw-response evidence. Malformed quote/context/header content remains
  // visible to the collector's journal; its nextRequest replay cannot advance
  // on invalid evidence. The returned object cannot mutate the private journal.
  let row;try{row=normalizeJournalEntry(s,detach(response),st,fi);}
  catch{fail('provider_rpc_error');}
  const rowBytes=journalBytes([row]).length;
  // Reserve a bounded final error-row slot; never permit a retained result
  // to push the independent journal over its frozen archive allowance.
  if(journalSize+rowBytes+4096>m.limits.maxJournalBytes)fail('response_too_large');
  journalSize+=rowBytes;privateJournal.push(row);
  if(ROLES.includes(s.role)){
   dynamicHistory.push({spec:detach(s),result:detach(response.result)});
   if(!judgedDynamicResult(s,m,privateJournal,response.result))stopped=true;
  }else if(s.role==='raw_override'&&mappedFee(response.result,m)===null)stopped=true;
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Separate new acquisition, never a retry of the failed zero-override
// assumption. Replay the exact earlier Hydrex state, Basic partial and CL25
// terminal receipts; optionally wait for the separate Hydrex event census.
const PRIOR_HYDREX_ACTIVITY=Object.freeze({manifest:'9b6e7958f7a00300f42ebb7761b0c274be7e109da83434b5c6cce1eed33622d1',rg:'8ff0f1cfcc72429ee77c5ff1d4c56a12ee15266cdbd36987bc2dd66c5f81572e',rr:'3070024dacab820685ea43a0ce5de7e76a9797736c7e57f33eb1948b43a5101c',jg:'9c29735b943f5bfee2f8c6179fc227b26ad2085aee3463717bc886a0be23400e',jr:'86b4b29385db83bd099b160329a73435179cf2d766c99a43c25268e408e18334'});
export function verifyPriorFeeAwareLanes(now=Date.now()){
 const prior=verifyPrecedingLanes(now);
 const dir=new URL('../docs/evidence/',import.meta.url),f=n=>new URL('base-2026-12-31-hydrex-pool-activity-'+n,dir);
 {
  ok(PRIOR_HYDREX_ACTIVITY!==null,'hydrex_activity_terminal_not_frozen');
  const p=PRIOR_HYDREX_ACTIVITY;
  ok(sha(readFileSync(f('manifest.json')))===p.manifest,'hydrex_activity_manifest_mismatch');
  const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'hydrex_activity_lock_mismatch');
  const a=replayHydrexActivity(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
  ok(a.sourceType==='historical_hydrex_fixed_pool_activity'&&a.status==='observed_historical_hydrex_pool_activity'&&a.failure===null&&a.requests===105&&a.manifestSHA256===p.manifest&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'hydrex_activity_not_complete');
  ok(Date.parse(a.startedAt)-Date.parse(prior.finishedAt)>=535&&Number.isSafeInteger(now)&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'hydrex_activity_overlap_or_pace');
  return {...prior,hydrexActivityRequests:105,finishedAt:a.finishedAt};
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
   verifyPriorFeeAwareLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'aero-basic-fee-aware',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   verifyPriorFeeAwareLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_aero_basic_variable_fee_conditional_triangle','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical Aero Basic variable-fee quote study unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
