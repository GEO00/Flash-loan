// Historical fee scenario closure for seven settled disposable local V4 fork rows.
// Documented Isthmus implementation identity; no live transaction or fee charge.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
import {analyzeFixedForkCosts,ceilUsdc} from './v4-fork-cost-analysis.mjs';
export const PREFIX='base-2026-12-31-v4-historical-fee-reference-';
export const START='2026-12-31T11:35:00.000Z',END='2026-12-31T11:50:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:22,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const hex=(x,n)=>typeof x==='string'&&new RegExp('^0x[0-9a-f]{'+2*n+'}$','i').test(x);
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...k].sort());
const read=n=>readFileSync(new URL(n,import.meta.url));
export const PROXY='0x420000000000000000000000000000000000000f',IMPL='0x93e57a196454cb919193fa9946f14943cf733845',IMPL_HASH='0x4d195a9d7caf9fb6d4beaf80de252c626c853afd5868c4f4f8d19c9d301c2679',IMPL_SLOT='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
export const ABI=new Interface(['function isFjord() view returns(bool)','function isIsthmus() view returns(bool)','function getL1FeeUpperBound(uint256 unsignedTxSize) view returns(uint256)','function getOperatorFee(uint256 gasUsed) view returns(uint256)']);
export const GAS=Object.freeze({parent:Object.freeze(['367916','367923','367900']),event:Object.freeze(['367942','367923'])});
const HEADS=Object.freeze({event:Object.freeze({numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',parentHash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',timestampSeconds:'1749054449',baseFeeWei:'2401255'}),parent:Object.freeze({numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',parentHash:'0x31fbcb8b15712bbbe5eb6b7b2b7aa30366f84bf93780c50b1b030db2a4f5ce7c',timestampSeconds:'1749054447',baseFeeWei:'2415544'})});
const FLAGS=Object.freeze({proxySourceRuntimeVerified:false,independentSourceRecompiled:false,headerConsensusIndependentlyVerified:false,feedFreshnessVerified:false,actualUnsignedTxByteLengthVerified:false,actualRouteL1FeeVerified:false,actualRouteOperatorFeeVerified:false,actualAllInCostVerified:false,actualLiveProfitDetermined:false,candidateEligible:false,executable:false,currentVerified:false});
function prior(){
 ok(sha(read('./v4-fork-cost-analysis.mjs'))==='1b57c858d3129a4126d55b36f321581578b2898bea3abdf2cbc2169243941a96'&&sha(read('../docs/V4_LOCAL_FORK_BENCHMARK_ACTUAL.md'))==='58c3efb0db2c9d2d1574949373ffd69261c103f2fe84b2fb2e9cd51d152717d0','prior_reference_changed');
 const x=analyzeFixedForkCosts();ok(x.localSuccessfulRows===7&&x.allSevenBaseFeeOnlyReferenceNegative&&x.externalTransactionsSent===0,'prior_scope_mismatch');
 for(const h of ['parent','event'])ok(x.historicalOracleHeads[h].blockHash===HEADS[h].hash&&x.historicalOracleHeads[h].historicalBaseFeePerGasWei===HEADS[h].baseFeeWei&&eq([...new Set(x.rows.filter(r=>r.headRole===h).map(r=>r.localGasUsedUnits))],GAS[h]),'prior_head_mismatch');
 return x;
}
function steps(){
 const a=[],add=(role,method,params,extra={})=>a.push({id:a.length+1,role,method,params,...extra});
 const header=(role,h)=>add(role,'eth_getBlockByNumber',[HEADS[h].numberHex,false],{headRole:h});
 add('chain','eth_chainId',[]);header('event_pre','event');header('parent_pre','parent');
 for(const headRole of ['parent','event']){
  const at=HEADS[headRole].hash,call=(role,fn,args,extra={})=>add(role,'eth_call',[{to:PROXY,data:ABI.encodeFunctionData(fn,args)},at],{headRole,...extra});
  add('proxy_code','eth_getCode',[PROXY,at],{headRole});
  add('implementation_slot','eth_getStorageAt',[PROXY,IMPL_SLOT,at],{headRole});
  add('implementation_code','eth_getCode',[IMPL,at],{headRole});
  call('fjord_flag','isFjord',[]);call('isthmus_flag','isIsthmus',[]);
  call('l1_upper_bound','getL1FeeUpperBound',[128],{assumedUnsignedBytes:128});
  for(const gasUnits of GAS[headRole])call('operator_fee','getOperatorFee',[gasUnits],{gasUnits});
 }
 header('event_post','event');header('parent_post','parent');ok(a.length===22,'manifest_count');return a;
}
export function buildManifest(){
 const x=prior();
 return {schemaVersion:1,profile:'v4_historical_fee_reference_v1',source:{priorForkCostProjectorSHA256:'1b57c858d3129a4126d55b36f321581578b2898bea3abdf2cbc2169243941a96',priorInputs:x.pins,priorReportSHA256:'58c3efb0db2c9d2d1574949373ffd69261c103f2fe84b2fb2e9cd51d152717d0',observerSHA256:sha(read('./v4-historical-fee-reference.mjs')),runnerSHA256:sha(read('./v4-historical-fee-reference-runner.mjs')),officialSource:{baseIsthmusActivation:'https://docs.base.org/upgrades/isthmus/overview',baseDerivation:'https://docs.base.org/upgrades/isthmus/derivation',baseContractAddresses:'https://docs.base.org/specifications/reference/base-contracts',fjordFeeMethod:'https://specs.optimism.io/protocol/fjord/predeploys.html',isthmusFeeMethod:'https://specs.optimism.io/protocol/isthmus/predeploys.html',documentedActivationTimestamp:'1746806401',documentedImplementationBuildCommit:'9436dba8c4c906e36675f5922e57d1b55582889e',documentedImplementationRuntimeKeccak256:IMPL_HASH}},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:{...LIMITS},heads:structuredClone(HEADS),proxy:PROXY,implementation:IMPL,implementationSlot:IMPL_SLOT,expectedImplementationRuntimeKeccak256:IMPL_HASH,assumedUnsignedBytes:128,gasUnits:structuredClone(GAS),requests:steps(),policy:'Exact historical proxy and slot, documented implementation runtime fingerprint and true fork flags before fee calls. Proxy bytes retained and matched across heads but source equivalence unknown. 128 is an unsigned-byte scenario input, not measured transaction length. Fee upper bound is a size-based reference; operator getter uses actual local gas, not actual public execution fee. Both terminal headers required. No raw signed bytes, quote, transaction or live profit.',...FLAGS};
}
const reasons=new Set(['wrong_chain','header_mismatch','header_reconstruction_mismatch','proxy_runtime_invalid','proxy_runtime_changed','implementation_slot_mismatch','implementation_runtime_mismatch','fork_flag_mismatch','abi_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const x=JSON.stringify(r.result);ok(typeof x==='string','provider_rpc_error');ok(Buffer.byteLength(x)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
function headerCheck(h,role){
 const e=HEADS[role];ok(h&&h.number===e.numberHex&&lower(h.hash)===e.hash&&lower(h.parentHash)===e.parentHash&&String(BigInt(h.timestamp))===e.timestampSeconds&&String(BigInt(h.baseFeePerGas))===e.baseFeeWei,'header_mismatch');ok(reconstructPublishedHeaderHash(h)===e.hash,'header_reconstruction_mismatch');
}
function fp(x){ok(typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x)&&x.length<=131074,'proxy_runtime_invalid');const b=Buffer.from(x.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak256:keccak256(x)}}
function strict(fn,x){ok(hex(x,32),'abi_invalid');try{const v=ABI.decodeFunctionResult(fn,x);ok(lower(ABI.encodeFunctionResult(fn,v))===lower(x),'abi_invalid');return v[0]}catch{throw Error('abi_invalid')}}
const initial=()=>({proxyRuntime:null,implementationSlotMatched:false,implementationRuntime:null,fjord:false,isthmus:false,l1UpperBoundWei:null,operatorFeesWei:{},preMatched:false,postMatched:false});
function apply(s,x,heads){
 const h=heads[s.headRole];
 if(s.role==='proxy_code'){h.proxyRuntime=fp(x);if(s.headRole==='event')ok(eq(h.proxyRuntime,heads.parent.proxyRuntime),'proxy_runtime_changed');return}
 if(s.role==='implementation_slot'){ok(lower(x)==='0x'+'0'.repeat(24)+IMPL.slice(2),'implementation_slot_mismatch');h.implementationSlotMatched=true;return}
 if(s.role==='implementation_code'){const f=fp(x);ok(f.keccak256===IMPL_HASH,'implementation_runtime_mismatch');h.implementationRuntime=f;return}
 if(s.role==='fjord_flag'||s.role==='isthmus_flag'){ok(h.proxyRuntime&&h.implementationSlotMatched&&h.implementationRuntime,'fixed_scope_refused');const f=s.role==='fjord_flag'?'fjord':'isthmus';ok(strict(f==='fjord'?'isFjord':'isIsthmus',x)===true,'fork_flag_mismatch');h[f]=true;return}
 ok(h.fjord&&h.isthmus,'fixed_scope_refused');
 if(s.role==='l1_upper_bound'){h.l1UpperBoundWei=String(strict('getL1FeeUpperBound',x));return}
 ok(s.role==='operator_fee'&&GAS[s.headRole].includes(s.gasUnits),'fixed_scope_refused');h.operatorFeesWei[s.gasUnits]=String(strict('getOperatorFee',x));
}
export function feeScenarioRows(priorCosts,heads){
 return priorCosts.rows.map(r=>{
  const h=heads[r.headRole],ref=priorCosts.historicalOracleHeads[r.headRole],u=x=>{ok(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),'invalid_fee_reference');return BigInt(x)};
  const l1=u(h.l1UpperBoundWei),operator=u(h.operatorFeesWei[r.localGasUsedUnits]),base=u(r.historicalBaseOnlyWei),priority=u(r.historicalPublishedPriorityScenarioWei),gross=u(r.grossDeltaUnits);
  const usdc=x=>ceilUsdc(String(x),ref.wethPrice,ref.usdcPrice),b=usdc(base+l1+operator),p=usdc(priority+l1+operator);
  return {rowId:r.rowId,headRole:r.headRole,localGasUsedUnits:r.localGasUsedUnits,grossDeltaUnits:r.grossDeltaUnits,l1UpperBound128ScenarioWei:String(l1),operatorGetterReferenceWei:String(operator),historicalBaseOnlyWei:String(base),historicalBasePlusFeeScenarioWei:String(base+l1+operator),historicalBasePlusFeeScenarioUsdcUnits:String(b),historicalBasePlusFeeScenarioDeltaUnits:String(gross-b),historicalPriorityPlusFeeScenarioWei:String(priority+l1+operator),historicalPriorityPlusFeeScenarioUsdcUnits:String(p),historicalPriorityPlusFeeScenarioDeltaUnits:String(gross-p),actualL1FeeWei:null,actualOperatorFeeWei:null,actualAllInCostWei:null};
 });
}
function project(j,startedAt,finishedAt,final){
 const requests=steps(),heads={parent:initial(),event:initial()};
 ok(Array.isArray(j)&&j.length<=22,'journal_scope');ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 let failure=null,prev=null;const gates={chainMatched:false,eventPreMatched:false,parentPreMatched:false,parentDataReadsMatched:0,eventDataReadsMatched:0,eventPostMatched:false,parentPostMatched:false,bothHeadersReconciled:false};
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&s&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');prev=en;
  if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role.endsWith('_pre')||s.role.endsWith('_post')){headerCheck(r.result,s.headRole);const post=s.role.endsWith('_post');heads[s.headRole][post?'postMatched':'preMatched']=true;gates[s.headRole+(post?'PostMatched':'PreMatched')]=true}
   else{ok(gates.parentPreMatched&&gates.eventPreMatched,'fixed_scope_refused');apply(s,r.result,heads);gates[s.headRole+'DataReadsMatched']++}
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'abi_invalid'}}
 }
 const complete=!failure&&j.length===22&&gates.eventPostMatched&&gates.parentPostMatched&&gates.parentDataReadsMatched===9&&gates.eventDataReadsMatched===8;gates.bothHeadersReconciled=complete;
 let next=!failure&&!complete?requests[j.length]:null;
 if(next&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes){failure={id:next.id,role:next.role,reason:'journal_archive_budget'};next=null}
 if(final&&next&&!failure){failure={id:next.id,role:next.role,reason:'fixed_acquisition_incomplete'};next=null}
 // Do not run prior archive replay on every transport prefix.
 return {failure,gates,next,heads,complete};
}
export function nextRequest(j,startedAt,finishedAt){return project(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture=false){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=project(j,startedAt,finishedAt,true);
 const projection=r.complete?{canonicalRecheckMatched:true,assumedUnsignedBytes:128,headViews:r.heads,rows:feeScenarioRows(prior(),r.heads),documentedImplementationFingerprintMatched:true,proxyRuntimeSameAtBothHeads:true,fixture,interpretation:'Same historical fee getter outputs with assumed unsigned size and measured local gas. These are reference scenarios, not actual route L1/operator or all-in transaction fees.'}:null;
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_v4_local_fork_fee_reference',manifestSHA256:sha(bytes(m)),heads:m.heads,startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_v4_fee_scenario_only',requests:j.length,failure:r.failure,gates:r.gates,projection,projectionWithheldWithoutBothHeaders:!r.gates.bothHeadersReconciled,journalSHA256:sha(journalBytes(j)),journal:j,...FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<22;i++){const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const x=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,x,st,new Date(en).toISOString())}catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');ok(['historical_v4_local_fork_fee_reference','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b}
