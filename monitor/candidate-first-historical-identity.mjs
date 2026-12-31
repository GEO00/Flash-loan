// One immutable historical end-block identity observation; not a swap, quote, trade, or tx prestate.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {AbiCoder,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {verifyPriorCandidate} from './candidate-first-cycle-fee-reference.mjs';

export const PREFIX='base-2026-12-31-first-candidate-historical-identity-';
export const START='2026-12-31T23:42:00.000Z',END='2026-12-31T23:58:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:25,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const STATIC_PATH='../docs/evidence/base-2026-12-31-first-candidate-static-source-review.json';
const STATIC_SHA='d0b2bb44a2d879929f6bdf82ca679f2871faf7b7947bf36547adf54abd3fd5cc';
const PRIOR_SHA='10502664dcb4438947e7bf23333db9c556723621d0ac1d84e28d2a3520efc0d8';
const FACTORY={name:'base-2026-12-31-v3-weth-two-pool-interval-result.json.gz',gzip:'91b0224a93fb5fed701480f00c90a62cb01bca3e8580fa00576c8c8faf3c2200',raw:'0c5ff32bd3f777e04fcfd6ca271021e8e4b7d3dcd6ba03ccd50fbc5ecd35a3c4',id:5,length:24535};
const TX='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891';
const HEADER_LIST_SHA='84ef645ff4cf36179c46ba72a18218737c2bcbcb0c4878ee4927a77c942d429d';
const ABI=AbiCoder.defaultAbiCoder();
const STATIC_BYTES=read(STATIC_PATH);ok(sha(STATIC_BYTES)===STATIC_SHA,'static_review_digest');
const S=JSON.parse(STATIC_BYTES),H=S.head;ok(S.chainId===8453&&S.candidateTransactionHash===TX&&String(S.transactionIndex)==='47'&&H.numberHex==='0x49d77c4'&&H.hash==='0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1','static_scope');
const PLAN=S.historicalPlan.requests;
const ROLES=['chain','pre_header','v3_pool_code','v3_factory_code','v4_manager_code','v4_hook_code','axis_proxy_code','axis_historical_implementation_slot','axis_bound_implementation_code','usdc_code','pool_factory','pool_token0','pool_token1','pool_fee','pool_tickSpacing','factory_registration','factory_fee_spacing','hook_manager','hook_start','hook_enabled','hook_started','hook_key_hash','axis_decimals','usdc_decimals','post_header'];
ok(PLAN.length===25&&PLAN.every((r,i)=>r.id===i+1&&r.role===ROLES[i]&&['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getStorageAt','eth_call'].includes(r.method)),'static_schedule');
ok(PLAN.filter(r=>['eth_getCode','eth_getStorageAt','eth_call'].includes(r.method)).every(r=>r.params.at(-1)===H.hash),'static_block_binding');
const codeRecords={v3_pool_code:S.staticRecords.pool,v4_manager_code:S.staticRecords.manager,v4_hook_code:S.staticRecords.hook,axis_proxy_code:S.staticRecords.token,axis_bound_implementation_code:S.staticRecords.implementation};
const runtimePins=Object.fromEntries(Object.entries(codeRecords).map(([role,r])=>[role,{length:r.runtimeBytes,sha256:r.runtimeSHA256,keccak:r.runtimeKeccak256}]));
runtimePins.v3_factory_code={length:FACTORY.length,sha256:null,keccak:S.staticFactoryWitness.hash};
for(const r of PLAN.filter(r=>r.method==='eth_getCode'&&r.role!=='usdc_code'))ok(runtimePins[r.role].keccak===r.expected.runtimeKeccak256,'static_code_pin_conflict');
const FALSE_FLAGS=Object.freeze({historicalIdentityVerified:false,transactionPrestateVerified:false,transactionBodyRootVerified:false,receiptSettlementVerified:false,usdcHistoricalProxyBehaviorVerified:false,tokenTransferBehaviorVerified:false,hooklessEligible:false,allInProfitVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
function headerCheck(raw){
 ok(raw&&raw.number===H.numberHex&&raw.hash===H.hash&&raw.parentHash===H.parentHash&&raw.timestamp===H.timestamp,'header_identity_mismatch');
 let hash;try{hash=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(hash===H.hash,'header_reconstruction_mismatch');
 ok(Array.isArray(raw.transactions)&&raw.transactions.length===49&&raw.transactions[47]===TX&&sha(Buffer.from(JSON.stringify(raw.transactions)))===HEADER_LIST_SHA,'header_transaction_list_mismatch');
}
let factoryWitness=null;
export function verifyPriorIdentity(now=Date.now()){
 ok(sha(read(STATIC_PATH))===STATIC_SHA&&sha(read('./candidate-first-cycle-fee-reference.mjs'))===PRIOR_SHA,'prior_source_changed');
 const prior=verifyPriorCandidate(now);ok(prior.transactionHash===TX&&prior.receiptBlockHash===H.hash&&prior.emittedResidualUsdcUnits==='2529','prior_candidate_mismatch');
 if(!factoryWitness){
  const gzip=read('../docs/evidence/'+FACTORY.name);ok(sha(gzip)===FACTORY.gzip,'factory_prior_digest');
  const raw=gunzipSync(gzip,{maxOutputLength:16*1024*1024});ok(sha(raw)===FACTORY.raw,'factory_prior_digest');
  const a=JSON.parse(raw),r=a.journal.find(x=>x.id===FACTORY.id);
  ok(a.sourceType==='actual_historical_corrected_bounded_interval'&&a.failure===null&&a.coverage?.canonicalRecheckMatched===true&&r?.method==='eth_getCode'&&lower(r.params[0])===S.staticFactoryWitness.address&&typeof r.result==='string'&&r.result.length===2+FACTORY.length*2&&keccak256(r.result)===S.staticFactoryWitness.hash,'factory_prior_identity');
  factoryWitness={...FACTORY,keccak256:keccak256(r.result),sha256:sha(Buffer.from(r.result.slice(2),'hex'))};
 }
 return {candidate:TX,blockHash:H.hash,staticReviewSHA256:STATIC_SHA,priorFeeObserverSHA256:PRIOR_SHA,transactionListSHA256:HEADER_LIST_SHA,factoryPrior:structuredClone(factoryWitness)};
}
function schedule(){return structuredClone(PLAN);}
export function buildManifest(){
 const prior=verifyPriorIdentity(Date.parse(START));
 const dep=read('../package-lock.json');ok(sha(dep)==='6723b7a4f9eda074a46799b2cbb34e26083a1edb0113215c6edbee6ff4de111d','dependency_lock_changed');
 return {schemaVersion:1,profile:'first_broad_candidate_historical_identity_endblock_v1',purpose:'Block-end historical runtime, fixed proxy binding, V3 factory registration, nonzero hook key and state getter witness; never a transaction prestate, quote or executable identity admission.',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),head:structuredClone(H),prior,sourcePins:{observer:sha(read('./candidate-first-historical-identity.mjs')),runner:sha(read('./candidate-first-historical-identity-runner.mjs')),header:sha(read('./header-log-bloom.mjs')),packageLock:sha(dep)},runtimePins:{...structuredClone(runtimePins),v3_factory_code:{...runtimePins.v3_factory_code,sha256:prior.factoryPrior.sha256}},requests:schedule(),policy:'One immutable end-block scope. No substitution, retry, or alternate implementation. Nonempty USDC code and decimal getters do not prove USDC identity/behavior. Hook start/enabled/started are unobserved; validate strict gate conditions, retain raw only and withhold on false or malformed. Complete final exact header and transaction hash list required for any projection. No raw transaction replay or trading.',...FALSE_FLAGS};
}
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','header_transaction_list_mismatch','invalid_code','runtime_length_mismatch','runtime_keccak_mismatch','runtime_sha_mismatch','axis_implementation_mismatch','abi_invalid','getter_mismatch','hook_start_withheld','hook_enabled_withheld','hook_started_withheld','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function decodeOne(types,raw){
 ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'abi_invalid');
 try{const v=ABI.decode(types,raw);ok(lower(ABI.encode(types,v))===lower(raw),'abi_invalid');return typeof v[0]==='bigint'?String(v[0]):typeof v[0]==='string'?lower(v[0]):v[0];}
 catch{throw Error('abi_invalid')}
}
function validateResultFixed(s,raw){
 if(s.role==='chain'){ok(raw==='0x2105','wrong_chain');return{chainId:8453}}
 if(s.method==='eth_getBlockByNumber'){headerCheck(raw);return{hash:H.hash,number:H.numberHex,transactionListMatched:true};}
 if(s.method==='eth_getCode'){
  ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'invalid_code');
  const b=Buffer.from(raw.slice(2),'hex'),length=b.length,k=keccak256(raw),h=sha(b);
  if(s.role==='usdc_code')return{bytes:length,sha256:h,keccak256:k,nonempty:true,identityOrBehaviorNotProven:true};
  const pin=runtimePins[s.role];ok(pin&&length===pin.length,'runtime_length_mismatch');ok(k===pin.keccak,'runtime_keccak_mismatch');
  const expectedSha=s.role==='v3_factory_code'?factoryWitness.sha256:pin.sha256;ok(h===expectedSha,'runtime_sha_mismatch');
  return{bytes:length,sha256:h,keccak256:k,matchesReviewedStaticOrPriorFactoryWitness:true};
 }
 if(s.method==='eth_getStorageAt'){ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw)&&lower(raw)===s.expected.exactWord,'axis_implementation_mismatch');return{implementation:'0x'+lower(raw).slice(-40),exactWord:lower(raw),matchesSpecificallyReviewedStaticImplementation:true};}
 ok(s.method==='eth_call','fixed_scope_refused');const v=decodeOne(s.expected.outputTypes,raw);
 // State was not observed when the static manifest was built. Valid responses
 // disagreeing with the hypothesized started/enabled gate remain raw, and stop.
 if(s.role==='hook_start'){ok(BigInt(v)>0n&&BigInt(v)<=BigInt(H.timestamp),'hook_start_withheld');}
 else if(s.role==='hook_enabled'){ok(v===true,'hook_enabled_withheld');}
 else if(s.role==='hook_started'){ok(v===true,'hook_started_withheld');}
 else ok(eq(v,s.expected.decodedExpected),'getter_mismatch');
 return{decoded:v};
}
// Public helper is read-only validation of one exact frozen response. No transport.
export function validateIdentityResult(id,raw){verifyPriorIdentity(Date.parse(START));const s=PLAN[id-1];ok(s?.id===id,'fixed_scope_refused');return validateResultFixed(s,raw);}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=25,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),rows={},gates={chainMatched:false,preHeaderMatched:false,postHeaderMatched:false,matchedRuntimeCodes:0,validatedGetters:0,axisImplementationSlotMatched:false,usdcNonemptyCodeObserved:false};
 let failure=null,prev=null;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   rows[s.role]=validateResultFixed(s,r.result);
   if(s.role==='chain')gates.chainMatched=true;
   else if(s.role==='pre_header')gates.preHeaderMatched=true;
   else if(s.role==='post_header')gates.postHeaderMatched=true;
   else if(s.role==='axis_historical_implementation_slot')gates.axisImplementationSlotMatched=true;
   else if(s.role==='usdc_code')gates.usdcNonemptyCodeObserved=true;
   else if(s.method==='eth_getCode')gates.matchedRuntimeCodes++;
   else if(s.method==='eth_call')gates.validatedGetters++;
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'abi_invalid'};}
 }
 const full=!failure&&j.length===25&&gates.chainMatched&&gates.preHeaderMatched&&gates.postHeaderMatched&&gates.matchedRuntimeCodes===6&&gates.validatedGetters===14&&gates.axisImplementationSlotMatched&&gates.usdcNonemptyCodeObserved;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedOrigins:25,rawRetainedOrigins:j.length,projectionRows:full?rows:null,interpretation:'Exact block-end code/implementation/config getter response matches to reviewed static or prior factory witness, not transaction prestate. Hook getter states observed only at this end-block. USDC code/decimals do not verify behavior or historical identity; no token balance/settlement/all-in profit/quote/execution claim.'}};
}
export function nextRequest(j,startedAt,finishedAt){if(!factoryWitness)verifyPriorIdentity(Date.parse(START));return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_historical_endblock_identity':'historical_first_candidate_endblock_identity',manifestSHA256:sha(bytes(m)),head:structuredClone(H),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_identity_reference':'observed_historical_identity_reference_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutFinalHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<25;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
  catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.fixture);ok(eq(a,b),'archive_replay_mismatch');return b;
}
