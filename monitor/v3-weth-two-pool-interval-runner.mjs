// Fixed corrected historical research acquisition, not a live scanner.
// Narrow interval proof and raw getter byte equality; no transaction methods.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';import {resolve,sep} from 'node:path';
import {performance} from 'node:perf_hooks';import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,keccak256} from 'ethers';
import {boundedIntervalPlan,boundedRequestPlan,verifyCorrectedRawResults} from './v3-weth-two-pool-interval-plan.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(b,r)=>{if(!b)throw Error(r)};
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-weth-two-pool-interval-',file=n=>new URL(prefix+n,dir);
const START='2026-12-31T23:10:00.000Z',END='2026-12-31T23:40:00.000Z';
const within=t=>Number.isSafeInteger(t)&&t>=Date.parse(START)&&t<Date.parse(END);
const limits={maxOrigins:10,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxResponseBytes:1024*1024,maxJournalBytes:12*1024*1024,maxArchiveBytes:16*1024*1024,maxElapsedMs:180000};
const pinned={
 'v3-weth-two-pool-interval-plan.mjs':'d2d82ceed84c0bcea5d3619ed999621090e1581db34129a1ab351747ad26f178',
 'v3-weth-bounded-active-interval.mjs':'b2ccc9ee906679f020ec77eb26110b99d422c3354aa8e5e137fca35431df6de4',
 'v3-weth-two-pool-aggregate.mjs':'1671e7cb0980d5b5676ccfbf581d5da37e8cfa99d1a77e994a076c864f0f1e79',
 'header-log-bloom.mjs':'35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5'
};
for(const [f,h] of Object.entries(pinned))ensure(sha(readFileSync(new URL(f,import.meta.url)))===h,'source_changed');
const planSHA='4ecdb2a6684a181e60e069ccfec915ccf6c5a017d0d376cb57e4d266b553aec5',planFile=readFileSync(file('plan.json')),p=boundedIntervalPlan();
ensure(sha(planFile)===planSHA&&planFile.toString('utf8')===JSON.stringify(p,null,2)+'\n','fixed_plan_changed');
const plan=boundedRequestPlan(),H=p.head;
ensure(plan.length===10&&eq(plan.map(s=>s.role),['chain','pre_header','runtime','runtime','runtime','runtime','runtime','phase_a','phase_b_bounded_interval','post_header']),'plan_scope_changed');
const oldGz=readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-aggregate-result.json.gz',dir));
ensure(sha(oldGz)===p.previousAttempt.pins.resultGzip,'previous_actual_changed');
const oldRaw=gunzipSync(oldGz,{maxOutputLength:limits.maxArchiveBytes});ensure(sha(oldRaw)===p.previousAttempt.pins.resultRaw,'previous_actual_changed');
const old=JSON.parse(oldRaw);
const ABI=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const [originalA]=ABI.decodeFunctionData('multicall',old.journal[7].params[0].data),[originalB]=ABI.decodeFunctionData('multicall',old.journal[8].params[0].data);
const [,priorA]=ABI.decodeFunctionResult('multicall',old.journal[7].result),[,priorB]=ABI.decodeFunctionResult('multicall',old.journal[8].result),chosen=[2,3,4,5,8];
const expectedA=priorA.map((r,i)=>({bytes:r.returnData,limit:originalA[i].gasLimit})),expectedB=chosen.map(i=>({bytes:priorB[i].returnData,limit:originalB[i].gasLimit}));
function validateHeader(r){ensure(r?.hash===H.hash&&r.parentHash===H.parentHash&&BigInt(r.number)===BigInt(H.number)&&BigInt(r.timestamp)===BigInt(H.timestampSeconds)&&reconstructHeaderHash(r)===H.hash,'canonical_header_mismatch');}
function validateBatch(raw,expected){
 ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'abi_bytes_missing');
 let decoded;try{decoded=ABI.decodeFunctionResult('multicall',raw);ensure(ABI.encodeFunctionResult('multicall',decoded).toLowerCase()===raw.toLowerCase(),'abi_noncanonical');}catch{throw Error('abi_invalid')}
 const [n,r]=decoded;ensure(n===BigInt(H.number)&&r.length===expected.length,'aggregate_block_or_count');
 for(let i=0;i<r.length;i++)ensure(r[i].success&&r[i].gasUsed>0n&&r[i].gasUsed<=expected[i].limit+100000n&&r[i].returnData===expected[i].bytes,'aggregate_child_mismatch');
}
function validateResult(i,result){
 if(i===0)ensure(result==='0x2105','wrong_chain');
 else if(i===1||i===9)validateHeader(result);
 else if(i>=2&&i<=6)ensure(typeof result==='string'&&result===old.journal[i].result&&keccak256(result)===keccak256(old.journal[i].result),'runtime_byte_mismatch');
 else if(i===7)validateBatch(result,expectedA);
 else if(i===8)validateBatch(result,expectedB);
 else throw Error('origin_out_of_scope');
}
export function manifest(){return structuredClone({schemaVersion:1,purpose:'Distinct corrected fixed historical WETH/native-USDC getter acquisition with narrow no-crossing U500 proof; not retrying failed dense enumeration',provider:'alchemy_base_mainnet_api_key',chainId:8453,startUtc:START,endUtc:END,limits,planSHA256:planSHA,sourcePins:{...pinned,self:sha(readFileSync(new URL(import.meta.url)))},previousAttempt:p.previousAttempt,head:H,phaseCounts:[20,5],requests:plan.map((r,i)=>({id:i+1,...r})),currentVerified:false,executable:false,candidateEligible:false});}
const manifestBytes=()=>JSON.stringify(manifest(),null,2)+'\n',manifestSHA=()=>sha(manifestBytes());
const safe=e=>/^[a-z0-9_]+$/.test(e?.message)?e.message:'validation_error';
async function collect(read,{wait=sleep,now=Date.now,mono=()=>performance.now(),onJournal=()=>{},actual=false}={}){
 const start=now(),monoStart=mono(),journal=[];let failure=null,projection=null,validatedRuntime=0,matchedChildren=0,postHeader=false;
 try{
  for(let i=0;i<plan.length;i++){
   if(i)await wait(limits.paceMs);
   ensure(mono()-monoStart<limits.maxElapsedMs,'elapsed_budget');
   const s=plan[i],t=now(),row={id:i+1,method:s.method,params:structuredClone(s.params),role:s.role,startedAt:new Date(t).toISOString()};
   ensure(i===0||t-Date.parse(journal.at(-1).finishedAt)>=limits.minPaceMs,'observed_pace_violation');
   journal.push(row);
   try{row.result=await read({jsonrpc:'2.0',id:i+1,method:s.method,params:structuredClone(s.params)});ensure(Object.hasOwn(row,'result')&&Buffer.byteLength(JSON.stringify(row.result))<=limits.maxResponseBytes,'response_too_large');}
   catch(e){delete row.result;row.error=typeof e?.safeCode==='string'&&/^[a-z0-9_]+$/.test(e.safeCode)?e.safeCode:'transport_or_provider_error';throw Error(row.error);}
   finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
   validateResult(i,row.result);
   if(i>=2&&i<=6)validatedRuntime++;
   if(i===7)matchedChildren+=20;
   if(i===8)matchedChildren+=5;
   if(i===9)postHeader=true;
  }
  ensure(journal.length===10&&matchedChildren===25&&validatedRuntime===5&&postHeader,'observation_incomplete');
  projection=verifyCorrectedRawResults(journal.map(r=>r.result));
 }catch(e){failure={reason:safe(e)};}
 return {schemaVersion:1,sourceType:actual?'actual_historical_corrected_bounded_interval':'synthetic_transport_fixture',manifestSHA256:manifestSHA(),startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':'observed_historical_corrected_interval_only',failure,requests:journal.length,journal,coverage:{plannedOrigins:10,validatedRuntime,plannedChildren:25,rawChildrenMatched:matchedChildren,canonicalRecheckMatched:postHeader,exactRows:projection?.exactRows??0,exactLegs:projection?.exactLegs??0},projection:failure?null:projection,providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};
}
export const collectFixture=(read,options)=>collect(read,{...options,actual:false});
export async function replayEvidence(a,journal=a.journal,{actualOnly=false}={}){
 ensure(a?.schemaVersion===1&&a.manifestSHA256===manifestSHA()&&['actual_historical_corrected_bounded_interval','synthetic_transport_fixture'].includes(a.sourceType)&&(!actualOnly||a.sourceType==='actual_historical_corrected_bounded_interval')&&a.requests===a.journal.length&&a.requests<=10&&eq(journal,a.journal),'archive_scope_mismatch');
 const isActual=a.sourceType==='actual_historical_corrected_bounded_interval',start=Date.parse(a.startedAt),end=Date.parse(a.finishedAt);
 ensure(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&end>=start&&(!isActual||within(start)&&within(end)&&end-start<=limits.maxElapsedMs),'archive_time_invalid');
 let i=0,last=null,clock=start,invalid=false;
 const b=await collect(async req=>{
  const r=journal[i++];try{
   ensure(r?.id===req.id&&r.method===req.method&&r.role===plan[i-1].role&&eq(r.params,req.params),'journal_scope');
   const st=Date.parse(r.startedAt),fi=Date.parse(r.finishedAt);ensure(Number.isSafeInteger(st)&&Number.isSafeInteger(fi)&&st>=start&&fi>=st&&fi<=end&&(last===null||st-last>=limits.minPaceMs)&&(!isActual||within(st)&&within(fi)),'journal_timing');last=fi;
   ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z0-9_]+$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=limits.maxResponseBytes,'journal_result');
  }catch{invalid=true;throw Error('journal_validation');}
  if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;
 },{wait:async()=>{clock+=limits.paceMs},now:()=>clock,actual:isActual});
 ensure(!invalid&&i===journal.length&&['status','failure','requests','coverage','projection','providerCompletenessProven','sourceBytecodeEquivalence','currentVerified','candidateEligible','executable'].every(k=>eq(a[k],b[k])),'archive_replay_mismatch');return a;
}
// Reader uses caller-frozen exact raw SHA256 of a previously retained result
// and journal. It rejects labelled fixtures; raw parity cannot authenticate a
// fabricated archive whose digest was fabricated by the caller.
export async function readVerifiedActual(resultPath,resultSHA,journalPath,journalSHA){
 ensure(typeof resultSHA==='string'&&/^[a-f0-9]{64}$/.test(resultSHA)&&typeof journalSHA==='string'&&/^[a-f0-9]{64}$/.test(journalSHA),'archive_pin_required');
 const raw=readFileSync(resultPath),j=readFileSync(journalPath);
 ensure(raw.length<=limits.maxArchiveBytes&&j.length<=limits.maxJournalBytes&&sha(raw)===resultSHA&&sha(j)===journalSHA,'archive_digest_mismatch');
 const a=JSON.parse(raw),lines=j.toString('utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
 return replayEvidence(a,lines,{actualOnly:true});
}
const sharedLock=new URL('base-2026-12-31-market-read-exclusive.lock',dir);
function acquireLock(path,contents){
 const fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let closed=false;
 const release=()=>{if(closed)return;closed=true;try{const a=lstatSync(path);if(!a.isSymbolicLink()&&a.dev===owned.dev&&a.ino===owned.ino)unlinkSync(path);}catch(e){if(e?.code!=='ENOENT')throw e;}finally{closeSync(fd);}};
 try{writeFileSync(fd,JSON.stringify(contents)+'\n');fsyncSync(fd);}catch(e){release();throw e;}return release;
}
export function fixtureExclusiveLock(path){ensure(typeof path==='string'&&resolve(path).startsWith(resolve(tmpdir())+sep)&&resolve(path).endsWith(sep+'fixture-market-read-exclusive.lock'),'fixture_lock_path_required');return acquireLock(path,{fixture:true});}
function privateTransport(endpoint,{fetcher=fetch,now=Date.now}={}){
 ensure(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 const u=new URL(endpoint),secret=u.pathname.slice(4);let i=0,stopped=false,busy=false,first=null,last=null;
 const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r});};
 return async req=>{
  const s=plan[i];if(stopped||busy||!s||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==i+1||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  const t=now();if(!within(t))fail('start_window_closed');if(first===null)first=t;
  if(t<first||t-first>=limits.maxElapsedMs||last!==null&&t-last<limits.minPaceMs)fail('transport_time_budget');
  busy=true;const id=++i,remaining=Math.min(limits.timeoutMs,limits.maxElapsedMs-(t-first),Date.parse(END)-t);
  let res;try{res=await fetcher(u.href,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.timeout(remaining)});}catch{fail('transport_error');}
  if(!res?.ok){try{await res?.body?.cancel()}catch{}const st=res?.status;fail(Number.isInteger(st)&&st>=100&&st<=599?'http_'+st:'transport_error');}
  let n=0,parts=[];try{for await(const c of res.body){if(!(c instanceof Uint8Array))fail('response_read_error');n+=c.length;if(n>limits.maxResponseBytes)fail('response_too_large');parts.push(c);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(secret)||raw.includes(u.href))fail('credential_echo_refused');
  let m;try{m=JSON.parse(raw);}catch{fail('malformed_json');}
  const parsed=JSON.stringify(m);if(parsed.includes(secret)||parsed.includes(u.href))fail('credential_echo_refused');
  if(m?.jsonrpc!=='2.0'||m.id!==id||Object.hasOwn(m,'error')||!Object.hasOwn(m,'result')||Buffer.byteLength(JSON.stringify(m.result))>limits.maxResponseBytes)fail('provider_rpc_error');
  const finish=now();if(stopped||!within(finish)||finish<t||finish-t>remaining||finish-first>limits.maxElapsedMs)fail('transport_time_budget');
  busy=false;last=finish;
  // Preserve the exact failed result for the independently validated journal;
  // private transport cannot be used to continue after an invalid child.
  try{validateResult(id-1,m.result);}catch{stopped=true;}
  return m.result;
 };
}
export function fixtureTransport(endpoint,opts){ensure(typeof opts?.fetcher==='function'&&opts.fetcher!==fetch,'fixture_fetcher_required');return privateTransport(endpoint,opts);}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--manifest')console.log(manifestBytes().trimEnd());
  else{
   ensure(process.argv.length===4&&process.argv[2]==='--run'&&process.argv[3]===manifestSHA()&&readFileSync(file('manifest.json'),'utf8')===manifestBytes(),'approved_manifest_required');
   ensure(within(Date.now()),'start_window_closed');
   ensure(['acquisition.lock','journal.jsonl','journal.jsonl.gz','result.json','result.json.gz'].every(n=>!existsSync(file(n))),'distinct_attempt_already_retained');
   const record={profile:'weth-two-pool-bounded-interval',manifestSHA256:manifestSHA(),startedAt:new Date().toISOString(),pid:process.pid};
   const release=acquireLock(sharedLock,record);
   try{
    ensure(within(Date.now()),'start_window_closed');
    const rpc=privateTransport(process.env.BASE_RPC_URL||'');
    const af=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(af,JSON.stringify(record)+'\n');fsyncSync(af);}finally{closeSync(af);}
    const jf=openSync(file('journal.jsonl'),'wx',0o600);let total=0,a;
    try{a=await collect(rpc,{actual:true,onJournal:r=>{const line=JSON.stringify(r)+'\n';total+=Buffer.byteLength(line);ensure(total<=limits.maxJournalBytes,'journal_limit');writeFileSync(jf,line);fsyncSync(jf);}});}finally{closeSync(jf);}
    const raw=JSON.stringify(a,null,2)+'\n';ensure(Buffer.byteLength(raw)<=limits.maxArchiveBytes,'archive_limit');writeFileSync(file('result.json'),raw,{flag:'wx',mode:0o600});
    const resultSHA=sha(raw),journalSHA=sha(readFileSync(file('journal.jsonl')));
    await readVerifiedActual(file('result.json'),resultSHA,file('journal.jsonl'),journalSHA);
    console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,coverage:a.coverage,resultSHA256:resultSHA,journalSHA256:journalSHA,routeRows:a.projection?.routeRows??[]}));
    if(a.failure)process.exitCode=1;
   }finally{release();}
  }
 }catch{console.error('Corrected fixed historical bounded-interval observation unavailable');process.exitCode=1;}
}
