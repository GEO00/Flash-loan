// Six fixed historical read-only origins. No quote, route eligibility, or transaction.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {buildManifest as buildPriorManifest,replay as replayPrior} from './v4-identity-observation.mjs';

export const PREFIX='base-2026-12-31-v4-quoter-identity-';
export const START='2026-12-31T08:23:00.000Z', END='2026-12-31T08:30:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:6,paceMs:530,minPaceMs:520,timeoutMs:12000,maxResponseBytes:1000000,maxElapsedMs:120000,maxArchiveBytes:4000000});
export const ANCHOR=Object.freeze({number:'77557043',hash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',parentHash:'0x8cea2179ec35101ed4f20f4ad970fcffbdc692f5f6e1984d0c57c036b05a7eaf',timestamp:'0x6b3602d8'});
export const MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b', QUOTER='0xe1a6c5803e3c44368b171bd680c7d32dfc92ca47';
export const RUNTIME=Object.freeze({
 manager_code:Object.freeze({bytes:24009,sha256:'b08ceda0478797f4a64fa9a089a97290411d71ce00131ccf599412210c191868',keccak256:'0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6'}),
 quoter_code:Object.freeze({bytes:6118,sha256:'b71b01a939b032fb6e96942e99842c0f219da9fef5d5d6f9098272d187341367',keccak256:'0x0db83a28f61d9261b79cefd2217ab6fa26fe355a066ff609c9f606edc4bcf4f5'})
});
const evidence=new URL('../docs/evidence/',import.meta.url);
const priorPrefix='base-2026-12-31-v4-hookless-identity-';
export const PRIOR=Object.freeze({prefix:priorPrefix,manifestSHA256:'67b11365bcd318d7241941fcad2ca499e21912ad10c04a90039224ddf3b72bf6',resultGzipSHA256:'ba952a3977931d2cdc773c96c1831c2402d05da79f59153f0fa87d0778e7bc9f',resultRawSHA256:'df6e647121b38f9237b3aa8d6ec837fb889a686684f2000b3a394b47ed16789a',journalGzipSHA256:'3d0e716d07be3fe65e4b326572ed41cc300d95fd6147a82b5f9e309651ea2819',journalRawSHA256:'0fb0b44718b066e1acb3c6fd7cebd93f2cdf70142f359f807bb0453d6f3722c5'});
const SOURCE_SHA='cea8cbc03285b8505109617ce689cfcf42e48bba42444bf51336fc68317f25c5';
const MANAGER_SOURCE_SHA='a281228f7fca43a2eb264baceaf7eba9756be2a77216904de4a3f4f89606f518';
const abi=new Interface(['function poolManager() view returns(address)']);
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(x,r)=>{if(!x)throw Error(r)};
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','code_unavailable_or_invalid','public_verifier_runtime_mismatch','invalid_manager_binding','manager_binding_mismatch']);
const transportReasons=new Set(['fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed']);
const safeReason=e=>reasons.has(e?.message)?e.message:'validation_failed';
const safeTransport=e=>transportReasons.has(e?.safeCode)||/^http_[1-5][0-9]{2}$/.test(e?.safeCode||'')?e.safeCode:'transport_failed';
const exactHex=(value,n)=>typeof value==='string'&&value.length===2+n*2&&/^0x[0-9a-f]+$/.test(value);
function headerCheck(h){
 ensure(h&&h.hash===ANCHOR.hash&&h.parentHash===ANCHOR.parentHash&&h.number==='0x'+BigInt(ANCHOR.number).toString(16)&&h.timestamp===ANCHOR.timestamp,'header_identity_mismatch');
 let got;try{got=reconstructHeaderHash(h);}catch{throw Error('header_reconstruction_mismatch');}
 ensure(got===h.hash,'header_reconstruction_mismatch');
}
function verifyPrior(){
 const read=n=>readFileSync(new URL(priorPrefix+n,evidence));
 const manifest=read('manifest.json');ensure(sha(manifest)===PRIOR.manifestSHA256&&bytes(buildPriorManifest()).equals(manifest),'prior_manifest_changed');
 const zipResult=read('result.json.gz'),zipJournal=read('journal.jsonl.gz');
 ensure(sha(zipResult)===PRIOR.resultGzipSHA256&&sha(zipJournal)===PRIOR.journalGzipSHA256,'prior_gzip_changed');
 const raw=gunzipSync(zipResult,{maxOutputLength:LIMITS.maxArchiveBytes}),jraw=gunzipSync(zipJournal,{maxOutputLength:LIMITS.maxArchiveBytes});
 ensure(sha(raw)===PRIOR.resultRawSHA256&&sha(jraw)===PRIOR.journalRawSHA256,'prior_raw_changed');
 const a=JSON.parse(raw),j=jraw.toString('utf8').trimEnd().split('\n').map(JSON.parse);
 ensure(bytes(a).equals(raw)&&journalBytes(j).equals(jraw),'prior_archive_noncanonical');
 const b=replayPrior(a,JSON.parse(manifest),j);
 ensure(b.status==='historical_identity_observed'&&b.failure===null&&b.requests===28&&b.projection.canonicalRecheckMatched&&b.projection.runtime.manager_code.runtimeMatchesPublicVerifierArchive&&b.anchor.hash===ANCHOR.hash,'prior_unavailable');
 const manager=b.journal.find(r=>r.role==='manager_code');ensure(manager&&exactHex(manager.result,RUNTIME.manager_code.bytes),'prior_manager_missing');
 ensure(sha(Buffer.from(manager.result.slice(2),'hex'))===RUNTIME.manager_code.sha256&&keccak256(manager.result)===RUNTIME.manager_code.keccak256,'prior_manager_runtime_mismatch');
 headerCheck(b.journal[1].result);headerCheck(b.journal.at(-1).result);
 return true;
}
function steps(){
 const number='0x'+BigInt(ANCHOR.number).toString(16),head=[number,false];
 const requests=[
  {role:'chain',method:'eth_chainId',params:[]},
  {role:'pre_header',method:'eth_getBlockByNumber',params:head},
  {role:'manager_code',method:'eth_getCode',params:[MANAGER,ANCHOR.hash]},
  {role:'quoter_code',method:'eth_getCode',params:[QUOTER,ANCHOR.hash]},
  {role:'manager_binding',method:'eth_call',params:[{to:QUOTER,data:'0xdc4c90d3'},ANCHOR.hash]},
  {role:'post_header',method:'eth_getBlockByNumber',params:[number,false]}
 ];ensure(abi.encodeFunctionData('poolManager')===requests[4].params[0].data,'getter_selector_mismatch');return requests.map((s,i)=>({id:i+1,...s}));
}
export function buildManifest(){
 verifyPrior();
 const hashFile=n=>sha(readFileSync(new URL(n,import.meta.url)));
 ensure(hashFile('../docs/V4_QUOTER_SOURCE_REFERENCE.md')===SOURCE_SHA&&hashFile('../docs/V4_HOOKLESS_SOURCE_REFERENCE.md')===MANAGER_SOURCE_SHA,'source_reference_changed');
 return {schemaVersion:1,profile:'v4_quoter_fixed_historical_identity_only_v1',purpose:'Verify two archived runtime fingerprints and the historical Quoter manager binding at the previous exact block. Six fixed identities only; no quote, registration verification, or route admission.',
  source:{prior:PRIOR,quoterSourceReferenceSHA256:SOURCE_SHA,managerSourceReferenceSHA256:MANAGER_SOURCE_SHA,collectorSHA256:hashFile('./v4-quoter-identity.mjs'),runnerSHA256:hashFile('./v4-quoter-identity-runner.mjs'),priorCollectorSHA256:hashFile('./v4-identity-observation.mjs'),headerSHA256:hashFile('./header-log-bloom.mjs')},
  chainId:8453,anchor:ANCHOR,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:LIMITS,manager:MANAGER,quoter:QUOTER,publicVerifierRuntime:RUNTIME,requests:steps(),quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
export function validateManagerBinding(raw){
 ensure(exactHex(raw,32),'invalid_manager_binding');
 let decoded;try{decoded=abi.decodeFunctionResult('poolManager',raw);ensure(abi.encodeFunctionResult('poolManager',decoded)===raw,'invalid_manager_binding');}catch{throw Error('invalid_manager_binding');}
 ensure(decoded[0].toLowerCase()===MANAGER,'manager_binding_mismatch');return true;
}
function initial(){return {chainMatched:false,preHeaderMatched:false,runtime:{},managerBinding:false,canonicalRecheckMatched:false,identityComplete:false};}
function apply(p,s,raw){
 switch(s.role){
 case 'chain':ensure(raw==='0x2105','wrong_chain');p.chainMatched=true;return;
 case 'pre_header':headerCheck(raw);p.preHeaderMatched=true;return;
 case 'post_header':headerCheck(raw);p.canonicalRecheckMatched=true;return;
 case 'manager_code':
 case 'quoter_code':{
  ensure(typeof raw==='string'&&raw.length<=131074&&/^0x(?:[0-9a-f]{2})+$/.test(raw),'code_unavailable_or_invalid');
  const observed={bytes:(raw.length-2)/2,sha256:sha(Buffer.from(raw.slice(2),'hex')),keccak256:keccak256(raw)};
  const match=eq(observed,RUNTIME[s.role]);p.runtime[s.role]={...observed,runtimeMatchesPublicVerifierArchive:match,sourceBytecodeEquivalence:false};
  ensure(match,'public_verifier_runtime_mismatch');return;
 }
 case 'manager_binding':{
  p.managerBinding=validateManagerBinding(raw);return;
 }
 default:throw Error('validation_failed');
 }
}
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s?Date.parse(s):NaN;
function result(m,j,startedAt,finishedAt,final=true){
 const p=initial();let failure=null,last=null;
 const st0=time(startedAt),en0=time(finishedAt);
 ensure(st0>=Date.parse(START)&&st0<Date.parse(END)&&en0>=st0,'archive_timing');
 ensure(Array.isArray(j)&&j.length<=m.requests.length,'journal_scope');
 for(let i=0;i<j.length;i++){
  const r=j[i],s=m.requests[i],st=time(r.startedAt),en=time(r.finishedAt);
  const hasResult=Object.hasOwn(r,'result'),hasError=Object.hasOwn(r,'error');
  ensure(!failure&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params)&&Object.keys(r).sort().join(',')===(hasResult?'finishedAt,id,method,params,result,role,startedAt':'error,finishedAt,id,method,params,role,startedAt'),'journal_scope');
  ensure(Number.isFinite(st)&&Number.isFinite(en)&&en>=st&&st>=st0&&en<=en0&&(last===null||st-last>=LIMITS.minPaceMs)&&st-st0<=LIMITS.maxElapsedMs&&st<Date.parse(END),'journal_timing');
  ensure(hasResult!==hasError,'journal_result');last=en;
  if(hasError){
   ensure(transportReasons.has(r.error)||/^http_[1-5][0-9]{2}$/.test(r.error),'journal_error');failure={role:r.role,reason:r.error};
  }else{
   ensure(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
   if(en-st>LIMITS.timeoutMs||en-st0>LIMITS.maxElapsedMs||en>=Date.parse(END)){failure={role:r.role,reason:'response_time_budget'};continue;}
   try{apply(p,s,r.result);}catch(e){failure={role:r.role,reason:safeReason(e)};}
  }
 }
 if(final&&!failure&&j.length!==m.requests.length)failure={role:m.requests[j.length].role,reason:'fixed_acquisition_incomplete'};
 p.identityComplete=Boolean(p.chainMatched&&p.preHeaderMatched&&p.runtime.manager_code?.runtimeMatchesPublicVerifierArchive&&p.runtime.quoter_code?.runtimeMatchesPublicVerifierArchive&&p.managerBinding&&p.canonicalRecheckMatched&&!failure&&j.length===6);
 const status=p.identityComplete?'historical_quoter_identity_observed':'partial_or_unavailable';
 return {schemaVersion:1,sourceType:'historical_v4_quoter_identity_only',manifestSHA256:sha(bytes(m)),anchor:m.anchor,startedAt,finishedAt,status,requests:j.length,failure,projection:p,journalSHA256:sha(journalBytes(j)),journal:j,sourceBytecodeEquivalence:false,initializationEventVerified:false,quoteAttempted:false,candidateEligible:false,currentVerified:false,executable:false};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ensure(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),journal=[],start=Date.parse(startedAt);
 ensure(start>=Date.parse(START)&&start<Date.parse(END),'start_window_closed');
 for(const s of m.requests){
  if(journal.length)await wait(LIMITS.paceMs);
  const t=now();if(t>=Date.parse(END)||t-start>LIMITS.maxElapsedMs||t<start||journal.length&&t-Date.parse(journal.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  const r={id:s.id,role:s.role,method:s.method,params:structuredClone(s.params),startedAt:new Date(t).toISOString()};
  try{
   const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)});
   const serialized=JSON.stringify(raw);if(serialized===undefined||Buffer.byteLength(serialized)>LIMITS.maxResponseBytes)throw Object.assign(Error('response_too_large'),{safeCode:'response_too_large'});
   r.result=JSON.parse(serialized);
  }catch(e){r.error=safeTransport(e);}
  r.finishedAt=new Date(now()).toISOString();journal.push(r);onJournal(structuredClone(r));
  if(result(m,journal,startedAt,r.finishedAt,false).failure)break;
 }
 return result(m,journal,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),separateJournal=a.journal){
 const fixed=buildManifest();
 ensure(eq(m,fixed)&&a.manifestSHA256===sha(bytes(fixed))&&eq(a.journal,separateJournal)&&a.journalSHA256===sha(journalBytes(separateJournal)),'archive_identity');
 const b=result(fixed,separateJournal,a.startedAt,a.finishedAt);ensure(eq(a,b),'archive_replay_mismatch');return b;
}
