// Independent, fixed historical nominal quote research. No execution or route admission.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {buildManifest as buildPriorManifest,replay as replayPrior} from './v4-identity-observation.mjs';
import {buildManifest as buildIdentityManifest,replay as replayIdentity,PRIOR,ANCHOR,MANAGER,QUOTER,RUNTIME} from './v4-quoter-identity.mjs';
import {V4_QUOTER,V4_QUOTE_HEAD,V4_QUOTE_ROWS,V4_ASSUMPTIONS,V4_QUOTE_MAX_GAS_UNITS,V4_QUOTE_MAX_CBBTC_INPUT_UNITS,v4QuoteSpec,decodeV4QuoteOutput,projectV4QuoteStudy} from './v4-quote-study.mjs';

export const PREFIX='base-2026-12-31-v4-fixed-quote-study-';
export const START='2026-12-31T08:30:00.000Z', END='2026-12-31T08:38:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:38,maxQuoteReads:32,paceMs:530,minPaceMs:520,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:1000000,maxArchiveBytes:8000000});
const NOT_ENOUGH_LIQUIDITY='0x7a5ed734', UNEXPECTED_REVERT_BYTES='0x6190b2b0';
const word=n=>BigInt(n).toString(16).padStart(64,'0');
export const expectedOuterLiquidityRevert=poolId=>UNEXPECTED_REVERT_BYTES+word(32)+word(36)+NOT_ENOUGH_LIQUIDITY.slice(2)+poolId.slice(2)+'0'.repeat(56);
const evidence=new URL('../docs/evidence/',import.meta.url);
// Actual independent six-read historical identity evidence, digest pinned.
export const QUOTER_IDENTITY_PINS=Object.freeze({prefix:'base-2026-12-31-v4-quoter-identity-',manifestSHA256:'6ea27621fadc6644186152891b8a82479dacac1e7aed07db8eed30ff3cbd2839',resultGzipSHA256:'097f218e1fabdeed3aa67bd5acb281c41637e34436744a1ecd544bca96592e19',resultRawSHA256:'470abbf176b8d1f8d590e4418fccad077c71125565899a88d8f6b2055793c335',journalGzipSHA256:'f25be10aec1b544edc674902482f70dc5e62126d799b70eb3962a5992f21179d',journalRawSHA256:'59f25b039bbbc593bcdddd55b19a4bc8d06d803e2c30c82cb08204c69cd4af0b'});
const PLAN_SHA='30133be315c3158d281f304d5f19b4cf990e32650f8c7f646d801f91bf2eb4cc';
const SOURCE_SHA='cea8cbc03285b8505109617ce689cfcf42e48bba42444bf51336fc68317f25c5';
const MANAGER_SOURCE_SHA='a281228f7fca43a2eb264baceaf7eba9756be2a77216904de4a3f4f89606f518';
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(x,r)=>{if(!x)throw Error(r)};
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&eq(Object.keys(o).sort(),keys.slice().sort());
const safeReasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','code_unavailable_or_invalid','public_verifier_runtime_mismatch','manager_binding_mismatch','invalid_nominal_quote','invalid_liquidity_error','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','provider_direct_inner_error_unverified','transport_failed','fixed_acquisition_incomplete']);
const safeReason=(e,fallback='validation_failed')=>safeReasons.has(e?.message)?e.message:fallback;
const safeTransport=e=>safeReasons.has(e?.safeCode)||/^http_[1-5][0-9]{2}$/.test(e?.safeCode||'')?e.safeCode:'transport_failed';
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const exactHex=(v,n)=>typeof v==='string'&&v.length===2+2*n&&/^0x[0-9a-f]+$/.test(v);
const ZERO_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,independentlyVerifiedInitialized:false,initializationEventVerified:false,tokenBehaviorVerified:false,settledInputVerified:false,realExecutionFeesVerified:false,loanAvailabilityVerified:false,currentVerified:false,candidateEligible:false,executable:false});
function headerCheck(h){
 ensure(h&&h.hash===ANCHOR.hash&&h.parentHash===ANCHOR.parentHash&&h.number==='0x'+BigInt(ANCHOR.number).toString(16)&&h.timestamp===ANCHOR.timestamp,'header_identity_mismatch');
 let reconstructed;try{reconstructed=reconstructHeaderHash(h);}catch{throw Error('header_reconstruction_mismatch');}
 ensure(reconstructed===h.hash,'header_reconstruction_mismatch');
}
function checkedArchive(pin,build,replay){
 ensure(pin&&shape(pin,['prefix','manifestSHA256','resultGzipSHA256','resultRawSHA256','journalGzipSHA256','journalRawSHA256']),'identity_pin_required');
 ensure(Object.entries(pin).every(([k,v])=>k==='prefix'?typeof v==='string'&&/^base-2026-12-31-v4-[a-z-]+-$/.test(v):/^[0-9a-f]{64}$/.test(v)),'identity_pin_invalid');
 const read=n=>readFileSync(new URL(pin.prefix+n,evidence));
 const manifest=read('manifest.json');ensure(sha(manifest)===pin.manifestSHA256&&bytes(build()).equals(manifest),'prior_manifest_mismatch');
 const readZip=(file,g,r)=>{const z=read(file);ensure(z.length<=LIMITS.maxArchiveBytes&&sha(z)===g,'prior_gzip_mismatch');const b=gunzipSync(z,{maxOutputLength:LIMITS.maxArchiveBytes});ensure(sha(b)===r,'prior_raw_mismatch');return b;};
 const raw=readZip('result.json.gz',pin.resultGzipSHA256,pin.resultRawSHA256),jr=readZip('journal.jsonl.gz',pin.journalGzipSHA256,pin.journalRawSHA256);
 const a=JSON.parse(raw),j=jr.toString('utf8').trimEnd().split('\n').map(JSON.parse);
 ensure(bytes(a).equals(raw)&&journalBytes(j).equals(jr),'prior_archive_noncanonical');
 return replay(a,JSON.parse(manifest),j);
}
function verifyGates(){
 const p=checkedArchive(PRIOR,buildPriorManifest,replayPrior);
 ensure(p.status==='historical_identity_observed'&&p.failure===null&&p.requests===28&&p.anchor.hash===ANCHOR.hash&&p.projection.canonicalRecheckMatched,'prior_state_unavailable');
 for(const id of V4_QUOTE_ROWS[0].order){
  const k=p.projection.keys.find(k=>k.key.poolId===id);
  ensure(k?.status==='parity_state_observation'&&k.state?.status==='initialized-state-observation'&&BigInt(k.state.liquidity)>0n&&k.state.storageViewParity&&!k.state.independentlyVerifiedInitialized,'prior_key_state_unavailable');
 }
 const i=checkedArchive(QUOTER_IDENTITY_PINS,buildIdentityManifest,replayIdentity);
 ensure(i.status==='historical_quoter_identity_observed'&&i.failure===null&&i.requests===6&&i.anchor.hash===ANCHOR.hash&&i.projection.identityComplete&&i.projection.canonicalRecheckMatched&&i.projection.managerBinding&&i.projection.runtime.manager_code.runtimeMatchesPublicVerifierArchive&&i.projection.runtime.quoter_code.runtimeMatchesPublicVerifierArchive,'prior_quoter_unavailable');
}
const baseGates=()=>[
 {role:'chain',method:'eth_chainId',params:[]},
 {role:'pre_header',method:'eth_getBlockByNumber',params:['0x'+BigInt(ANCHOR.number).toString(16),false]},
 {role:'manager_code',method:'eth_getCode',params:[MANAGER,ANCHOR.hash]},
 {role:'quoter_code',method:'eth_getCode',params:[QUOTER,ANCHOR.hash]},
 {role:'manager_binding',method:'eth_call',params:[{to:QUOTER,data:'0xdc4c90d3',gas:'0x4c4b40'},ANCHOR.hash]}
];
const postGate=()=>({role:'post_header',method:'eth_getBlockByNumber',params:['0x'+BigInt(ANCHOR.number).toString(16),false]});
export function buildManifest(){
 verifyGates();
 const hashFile=n=>sha(readFileSync(new URL(n,import.meta.url)));
 ensure(hashFile('../docs/V4_QUOTER_SOURCE_REFERENCE.md')===SOURCE_SHA&&hashFile('../docs/V4_HOOKLESS_SOURCE_REFERENCE.md')===MANAGER_SOURCE_SHA&&hashFile('../docs/V4_FINITE_SIZE_SIMULATION_PLAN.md')===PLAN_SHA,'source_reference_changed');
 ensure(V4_QUOTER===QUOTER&&V4_QUOTE_HEAD.hash===ANCHOR.hash&&V4_QUOTE_ROWS.length===16,'quote_plan_changed');
 return {schemaVersion:1,profile:'v4_fixed_historical_nominal_quote_study_v1',purpose:'Two fixed historical hookless cbBTC/USDC route orders, independent nominal simulation legs only; not settled input or executable profit.',source:{priorState:PRIOR,priorQuoterIdentity:QUOTER_IDENTITY_PINS,quoterSourceReferenceSHA256:SOURCE_SHA,managerSourceReferenceSHA256:MANAGER_SOURCE_SHA,collectorSHA256:hashFile('./v4-quote-study-observation.mjs'),runnerSHA256:hashFile('./v4-quote-study-runner.mjs'),quoteContractSHA256:hashFile('./v4-quote-study.mjs'),finiteSizePlanSHA256:PLAN_SHA,priorCollectorSHA256:hashFile('./v4-identity-observation.mjs'),identityCollectorSHA256:hashFile('./v4-quoter-identity.mjs'),headerSHA256:hashFile('./header-log-bloom.mjs')},chainId:8453,anchor:ANCHOR,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:LIMITS,manager:MANAGER,quoter:QUOTER,publicVerifierRuntime:RUNTIME,preGates:baseGates(),postGate:postGate(),rows:V4_QUOTE_ROWS,quoteGasLimitUnits:V4_QUOTE_MAX_GAS_UNITS,maxChainedCbBTCInputUnits:V4_QUOTE_MAX_CBBTC_INPUT_UNITS,assumptions:V4_ASSUMPTIONS,policy:'A first positive canonical result alone admits its fixed second leg; valid exact outer UnexpectedRevertBytes(NotEnoughLiquidity(poolId)) reverts with expected poolId skip that leg and allow the remaining predeclared rows. Any other RPC, validation or transport error stops the entire acquisition. No retries, replacement, live requests or route expansion.',...ZERO_FLAGS};
}
function gateApply(p,s,raw){
 if(s.role==='chain'){ensure(raw==='0x2105','wrong_chain');p.chainMatched=true;return;}
 if(s.role==='pre_header'||s.role==='post_header'){headerCheck(raw);p[s.role==='pre_header'?'preHeaderMatched':'canonicalRecheckMatched']=true;return;}
 if(s.role==='manager_code'||s.role==='quoter_code'){
  const e=RUNTIME[s.role];ensure(exactHex(raw,e.bytes),'code_unavailable_or_invalid');
  const observed={bytes:e.bytes,sha256:sha(Buffer.from(raw.slice(2),'hex')),keccak256:keccak256(raw)};
  ensure(eq(observed,e),'public_verifier_runtime_mismatch');p.runtime[s.role]={...observed,runtimeMatchesPublicVerifierArchive:true,sourceBytecodeEquivalence:false};return;
 }
 ensure(s.role==='manager_binding'&&raw==='0x'+'0'.repeat(24)+MANAGER.slice(2),'manager_binding_mismatch');p.managerBinding=true;
}
const initial=()=>({chainMatched:false,preHeaderMatched:false,runtime:{},managerBinding:false,canonicalRecheckMatched:false});
const quotePhase=(i,observations)=> {
 const p=projectV4QuoteStudy(observations);
 for(const row of p.rows){
  if(row.status==='not_observed')return {id:i+1,role:'quote',...v4QuoteSpec(row.rowId,0)};
  if(row.status==='second_leg_not_observed')return {id:i+1,role:'quote',...v4QuoteSpec(row.rowId,1,row.firstLeg.outputUnits)};
 }
 return {id:i+1,...postGate()};
};
const specOnly=s=>Object.fromEntries(Object.entries(s).filter(([k])=>k!=='id'&&k!=='role'));
const next=(i,obs)=>i<5?{id:i+1,...baseGates()[i]}:quotePhase(i,obs);
function exactLiquidity(s,e){
 return s.role==='quote'&&shape(e,['code','data'])&&e.code===3&&e.data===expectedOuterLiquidityRevert(s.poolId);
}
// Convert bounded provider response to a tagged normalized envelope; never retain provider message,
// arbitrary error payloads, raw endpoint URLs, or unknown nested revert data.
export function classifyRpcEnvelope(v,s){
 ensure(v?.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');
 if(shape(v,['jsonrpc','id','result'])){
  if(s.role==='quote')ensure(typeof v.result==='string'&&/^0x[0-9a-fA-F]{128}$/.test(v.result),'invalid_nominal_quote');
  return {kind:'result',result:v.result};
 }
 if(shape(v,['jsonrpc','id','error'])&&shape(v.error,['code','message','data'])&&typeof v.error.message==='string'&&/^execution reverted(?::[ -~]{0,1000})?$/.test(v.error.message)){
  const e={code:v.error.code,data:v.error.data};if(exactLiquidity(s,e))return {kind:'not_enough_liquidity',error:e};
  if(s.role==='quote'&&e.code===3&&e.data===NOT_ENOUGH_LIQUIDITY+s.poolId.slice(2))throw Error('provider_direct_inner_error_unverified');
 }
 throw Error('provider_rpc_error');
}
function entryFor(s,r,startedAt,finishedAt){
 const base={id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt};
 if(s.role==='quote')base.spec=specOnly(s);
 if(shape(r,['kind','result'])&&r.kind==='result')return {...base,result:r.result};
 if(shape(r,['kind','error'])&&r.kind==='not_enough_liquidity'&&exactLiquidity(s,r.error))return {...base,notEnoughLiquidity:r.error};
 throw Error('provider_rpc_error');
}
function reduce(j,startedAt,finishedAt,final=true){
 ensure(Array.isArray(j)&&j.length<=LIMITS.maxOriginReads,'journal_scope');
 ensure(validDate(startedAt)&&validDate(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const p=initial(),obs=[];let failure=null,last=null,completed=false,liquidityRejects=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=next(i,obs),st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt);
  ensure(!failure&&!completed&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  const outcome=['result','error','notEnoughLiquidity'].filter(k=>Object.hasOwn(r,k));ensure(outcome.length===1,'journal_result');
  ensure(shape(r,['id','role','method','params','startedAt','finishedAt',...(s.role==='quote'?['spec']:[]),outcome[0]]),'journal_shape');
  if(s.role==='quote')ensure(eq(r.spec,specOnly(s)),'journal_quote_spec');
  ensure(validDate(r.startedAt)&&validDate(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(!last||st-last>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  // Success and canonical revert observations cannot outlive the same strict
  // deadline used by wire transport; an overlong transport error is retained
  // solely as a failed lane, never as a complete archive.
  if(outcome[0]!=='error')ensure(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  last=en;
  if(outcome[0]==='error'){
   ensure(safeReasons.has(r.error)||/^http_[1-5][0-9]{2}$/.test(r.error),'journal_error');
   if(s.role==='quote')obs.push({spec:specOnly(s),error:'rpc_error'});
   failure={id:s.id,role:s.role,reason:r.error};continue;
  }
  if(outcome[0]==='notEnoughLiquidity'){
   ensure(exactLiquidity(s,r.notEnoughLiquidity),'invalid_liquidity_error');
   obs.push({spec:specOnly(s),error:'revert'});liquidityRejects++;continue;
  }
  ensure(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  if(s.role==='quote'){
   // Retain canonical return bytes even if the amount/gas fails validation. A
   // noncanonical result is withheld; any invalid nominal result stops.
   const canonical=typeof r.result==='string'&&/^0x[0-9a-fA-F]{128}$/.test(r.result);
   obs.push(canonical?{spec:specOnly(s),result:r.result}:{spec:specOnly(s),error:'malformed_result'});
   try{decodeV4QuoteOutput(r.result,s.legIndex);}catch{failure={id:s.id,role:s.role,reason:'invalid_nominal_quote'};}
  }else{
   try{gateApply(p,s,r.result);if(s.role==='post_header')completed=true;}
   catch(e){failure={id:s.id,role:s.role,reason:safeReason(e)};}
  }
 }
 const remaining=!failure&&!completed?next(j.length,obs):null;
 if(final&&!completed&&!failure)failure={id:remaining.id,role:remaining.role,reason:'fixed_acquisition_incomplete'};
 // Do not expose qualified outputs if the post header was not revalidated.
 const diagnostic=projectV4QuoteStudy(obs,{quoterIdentityVerified:completed&&p.canonicalRecheckMatched});
 const projection=completed&&p.canonicalRecheckMatched?diagnostic:{...diagnostic,rows:diagnostic.rows.map(r=>({
  rowId:r.rowId,principalUnits:r.principalUnits,order:r.order,status:r.status==='not_observed'?'not_observed':'withheld_no_final_header',
  firstLeg:null,secondLeg:null,costProjection:null,eligible:false,executable:false
 }))};

 return {gates:p,projection,failure,completed,remaining:failure?null:remaining,liquidityRejects};
}
function result(m,j,startedAt,finishedAt,final=true){
 const r=reduce(j,startedAt,finishedAt,final);
 return {schemaVersion:1,sourceType:'historical_v4_fixed_nominal_quote_study',manifestSHA256:sha(bytes(m)),anchor:ANCHOR,startedAt,finishedAt,status:r.completed&&!r.failure?'historical_nominal_quotes_observed':'partial_or_unavailable',requests:j.length,quoteAttempts:r.projection.observedQuoteReads,explicitNotEnoughLiquidityCount:r.liquidityRejects,completedRows:r.projection.rows.filter(k=>k.status==='historical_two_leg_nominal_outputs').length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.gates.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...ZERO_FLAGS};
}
// The runner independently reconstructs the exact next call from private prior responses.
export function nextRequest(j,startedAt,finishedAt){const r=reduce(j,startedAt,finishedAt,false);return r.failure?null:r.remaining;}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){return entryFor(s,r,startedAt,finishedAt);}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ensure(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),journal=[];
 ensure(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<LIMITS.maxOriginReads;i++){
  const s=nextRequest(journal,startedAt,new Date(now()).toISOString());if(!s)break;
  if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>LIMITS.maxElapsedMs||journal.length&&t-Date.parse(journal.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let r;try{const v=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});r=entryFor(s,v,st,new Date(now()).toISOString());}
  catch(e){r={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),...(s.role==='quote'?{spec:specOnly(s)}:{}),error:safeTransport(e)};}
  journal.push(r);onJournal(r);
 }
 return result(m,journal,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),separateJournal=a.journal){
 ensure(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,separateJournal)&&a.journalSHA256===sha(journalBytes(separateJournal)),'archive_identity');
 const b=result(m,separateJournal,a.startedAt,a.finishedAt);ensure(eq(a,b),'archive_replay_mismatch');return b;
}
