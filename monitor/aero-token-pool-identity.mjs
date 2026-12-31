// Frozen prospective same-header modern Aero pool identity study, no economics or execution.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256,encodeBytes32String} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayRegistry} from './aero-token-registry-observation.mjs';
export const PREFIX='base-2026-12-31-aero-token-pool-identity-';
export const START='2026-12-31T09:48:00.000Z',END='2026-12-31T10:10:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:68,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const h=Object.freeze({number:'77557033',numberHex:'0x49f6d29',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'});

const REG=Object.freeze({prefix:'base-2026-12-31-aero-token-registry-',manifestSHA256:'2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7',resultGzipSHA256:'747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449',resultRawSHA256:'0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a',journalGzipSHA256:'440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d',journalRawSHA256:'8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2'});
const IMPL_PRIORS=Object.freeze({
 'base-2026-12-31-aero-basic-identity-stage-b-journal.jsonl.gz':Object.freeze({gzip:'0f34e69164c4eea9120e97a1991f6fab7c43974b1fab012ed5c0ec88f3d39996',raw:'5216c4fe181f870975be902af9ea4cf035fa1f25d00510bea222b408473f8d34'}),
 'base-2026-12-31-aero-new-cl-qualification-journal.jsonl.gz':Object.freeze({gzip:'9f5677933400e05390add1c8a426b889ed6c983c97cac4cf0cd78f7661340843',raw:'c4048c655c70898e9e6b612373efdcf05e54806bb3db6dbe3e884d6675fa6054'})
});
const SOURCE='811c0bbbd1a4a3568b3dbfdc8f45948357cef812e7327a57114a486dd1f59953',FOLLOWUP='cc6ed57eb8ac03af7065b1df0c7dff18a7519062838168f67593ac76b9f6cf63';
const zero='0x'+'0'.repeat(40);
const ROLE=Object.freeze({stable:['basicStableFactory','basicStableImpl'],volatile:['basicVolatileFactory','basicVolatileImpl'],cl:['clFactory','clImpl']});
const ABI=new Interface(['function implementation() view returns(address)','function poolImplementation() view returns(address)','function defaultSwapHook() view returns(address)','function isPool(address) view returns(bool)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function POOL_TYPE() view returns(bytes32)','function tickSpacing() view returns(int24)','function poolSwapHook(address) view returns(address)','function getPoolSwapHook(address) view returns(address)']);
const FALSE_FLAGS=Object.freeze({registryMembershipVerified:false,sourceBytecodeEquivalence:false,sourceCompilationIndependent:false,tokenBehaviorVerified:false,feeContextVerified:false,hookSemanticsVerified:false,hookInvoked:false,activityObserved:false,liquidityObserved:false,depthVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,quoteAttempted:false,candidateEligible:false,executable:false});
const clone=a=>'0x363d3d373d3d3d363d73'+a.slice(2)+'5af43d82803e903d91602b57fd5bf3';
function headerCheck(raw){
 ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');
 let reconstructed;try{reconstructed=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}
 ok(reconstructed===h.hash,'header_reconstruction_mismatch');
}
function decode(fn,raw){
 ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'abi_invalid');
 try{const r=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,r))===lower(raw),'abi_noncanonical');return r[0]}catch{throw Error('abi_invalid')}
}
function fingerprint(raw){
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');
 const b=Buffer.from(raw.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak256:keccak256(raw)};
}
const evidence=n=>read('../docs/evidence/'+n);
function unzip(raw,g,r){ok(raw.length<=LIMITS.maxArchiveBytes&&sha(raw)===g,'prior_archive_mismatch');const b=gunzipSync(raw,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(b)===r,'prior_archive_mismatch');return b;}
function journal(b){const j=b.toString('utf8').trimEnd().split('\n').map(JSON.parse);ok(journalBytes(j).equals(b),'prior_archive_noncanonical');return j}
let priorProof;
function checkPins(){
 const mraw=evidence(REG.prefix+'manifest.json'),z=evidence(REG.prefix+'result.json.gz'),jz=evidence(REG.prefix+'journal.jsonl.gz'),source=evidence('AERO_TOKEN_POOL_SOURCE_REFERENCE.json'),followup=read('../docs/DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md');
 ok(sha(mraw)===REG.manifestSHA256&&sha(z)===REG.resultGzipSHA256&&sha(jz)===REG.journalGzipSHA256&&sha(source)===SOURCE&&sha(followup)===FOLLOWUP,'prior_archive_mismatch');
 for(const [f,p] of Object.entries(IMPL_PRIORS))ok(sha(evidence(f))===p.gzip,'prior_archive_mismatch');
 return {mraw,z,jz,source};
}
function proof(){
 if(priorProof)return priorProof;
 const {mraw,z,jz,source}=checkPins(),r=unzip(z,REG.resultGzipSHA256,REG.resultRawSHA256),j=journal(unzip(jz,REG.journalGzipSHA256,REG.journalRawSHA256)),a=JSON.parse(r),m=JSON.parse(mraw);
 ok(bytes(a).equals(r)&&eq(a.journal,j),'prior_archive_noncanonical');
 const prior=replayRegistry(a,m,j),w=JSON.parse(source);
 ok(prior.status==='observed_registry_only'&&!prior.failure&&prior.requests===51&&prior.projection.canonicalRecheckMatched&&prior.projection.reconciledSlots===36&&prior.projection.nonzeroLookupRows===8&&prior.head.hash===h.hash&&w.historicalAnchor.chainId===8453&&w.historicalAnchor.blockNumber===h.number&&w.historicalAnchor.blockHash===h.hash&&w.actualRegistryJournal.file===REG.prefix+'journal.jsonl.gz'&&w.actualRegistryJournal.gzipSHA256===REG.journalGzipSHA256&&w.actualRegistryJournal.rawSHA256===REG.journalRawSHA256&&w.prospective68ReadScope.maxOriginReads===68,'prior_scope_changed');
 headerCheck(j.find(x=>x.role==='pre_header')?.result);headerCheck(j.find(x=>x.role==='post_header')?.result);
 const fallback=Object.fromEntries(Object.entries(IMPL_PRIORS).map(([f,p])=>[f,journal(unzip(evidence(f),p.gzip,p.raw))]));
 const factories=Object.entries(ROLE).map(([role,[fkey,ikey]])=>{
  const f=w.staticWitness[fkey],i=w.staticWitness[ikey],pr=prior.projection.factories.find(x=>x.factoryRole===role),rr=j.find(x=>x.id===f.actualJournalId);
  ok(f&&i&&pr&&f.address===pr.address&&f.actualJournalId===pr.receiptJournalId&&rr?.method==='eth_getCode'&&lower(rr.params[0])===f.address&&rr.params[1]===h.hash&&f.actualBlockHash===h.hash&&f.runtimeSHA256Parity&&f.sourceCompilationIndependent===false&&f.match==='match'&&f.runtimeMatch==='match','factory_witness_mismatch');
  const fp=fingerprint(rr.result);
  ok(fp.sha256===pr.sha256&&fp.keccak256===pr.keccak256&&fp.bytes===pr.bytes&&fp.sha256===f.verifierRuntimeSHA256&&fp.sha256===f.actualRuntimeSHA256&&fp.bytes===f.verifierRuntimeBytes,'factory_witness_mismatch');
  const ptr=f.implementationPointerEvidence;
  ok(ptr.expectedImplementationAddress===i.address&&ptr.matchesBothObservedWords===true&&ptr.actualArchivedRuntimeOffsets.length===2,'implementation_pointer_witness_mismatch');
  for(const o of f.immutableOffsetsCompared){ok(Number.isSafeInteger(o.offset)&&o.offset>=0&&lower('0x'+rr.result.slice(2+2*o.offset,2+2*(o.offset+32)))===o.value,'immutable_word_mismatch')}
  for(const off of ptr.actualArchivedRuntimeOffsets)ok('0x'+rr.result.slice(2+2*off,2+2*(off+32))===ptr.verifierDeclaredValue&&ptr.verifierDeclaredValue==='0x'+'0'.repeat(24)+i.address.slice(2),'implementation_pointer_witness_mismatch');
  const ip=fallback[i.actualJournal]?.find(x=>x.id===i.actualJournalId);
  ok(ip?.method==='eth_getCode'&&lower(ip.params[0])===i.address&&ip.params[1]===i.actualBlockHash&&i.runtimeSHA256Parity&&i.match==='match'&&i.runtimeMatch==='match'&&i.sourceCompilationIndependent===false,'prior_implementation_mismatch');
  const impl=fingerprint(ip.result);
  ok(impl.sha256===i.actualRuntimeSHA256&&impl.sha256===i.verifierRuntimeSHA256&&impl.bytes===i.actualRuntimeBytes&&impl.bytes===i.verifierRuntimeBytes,'prior_implementation_mismatch');
  return {factoryRole:role,factoryAddress:f.address,factoryRuntime:fp,factoryPriorReceiptId:rr.id,implementationAddress:i.address,implementationRuntime:impl,implementationPriorJournal:i.actualJournal,implementationPriorReceiptId:ip.id,implementationPriorBlockHash:i.actualBlockHash};
 });
 const mappings=prior.projection.lookups.filter(x=>x.status==='nonzero_factory_lookup_observed');
 ok(mappings.length===8&&w.poolStaticAvailability.length===8&&new Set(mappings.map(x=>x.poolAddress)).size===8&&mappings.every((x,i)=>i===0||x.receiptJournalId>mappings[i-1].receiptJournalId),'fixed_pool_scope_changed');
 const pools=mappings.map((p,n)=>{
  const f=factories.find(x=>x.factoryRole===p.factoryRole),s=w.poolStaticAvailability[n],row=j.find(x=>x.id===p.receiptJournalId);
  ok(f&&p.factoryAddress===f.factoryAddress&&s.factoryRole===ROLE[p.factoryRole][0]&&s.expectedImplementationRole===ROLE[p.factoryRole][1]&&s.journalId===p.receiptJournalId&&s.factoryReturnedAddress===p.poolAddress&&s.tickSpacing===p.tickSpacing&&s.httpStatus===404&&s.staticSourceRecordAvailable===false&&s.chainCodeOrProxyVerified===false&&row?.role==='lookup'&&row.result==='0x'+'0'.repeat(24)+p.poolAddress.slice(2),'fixed_pool_scope_changed');
  const tokens=[p.tokenAddress,p.referenceTokenAddress].sort();
  ok(tokens[0]!==tokens[1]&&p.poolAddress!==f.factoryAddress&&p.poolAddress!==f.implementationAddress&&!tokens.includes(p.poolAddress),'fixed_pool_scope_changed');
  return {slotId:p.slotId,pairId:p.pairId,tokenId:p.tokenId,poolAddress:p.poolAddress,factoryRole:p.factoryRole,factoryAddress:p.factoryAddress,implementationAddress:f.implementationAddress,token0:tokens[0],token1:tokens[1],tickSpacing:p.tickSpacing,priorRegistryReceiptId:p.receiptJournalId,expectedClone:clone(f.implementationAddress),expectedPoolType:p.factoryRole==='cl'?null:p.factoryRole==='stable'?'V2_STABLE':'V2_VOLATILE'};
 });
 ok(pools.filter(p=>p.factoryRole==='cl').length===5&&pools.filter(p=>p.tokenId==='new_aero').length===7&&pools.filter(p=>p.factoryRole!=='cl').length===3,'fixed_pool_scope_changed');
 // Confirm source witness factual selector signatures against local ABI.
 const abiW={...w.abi.bothBasicAndClPools,...w.abi.clOnly,...w.abi.bothFactories,...w.abi.basicFactories,...w.abi.clFactory};
 for(const name of ABI.fragments.map(f=>f.format('sighash')))ok(abiW[name]?.[0]===ABI.getFunction(name).selector,'selector_source_mismatch');
 priorProof={factories,pools};return priorProof;
}
const code=(to,role,meta)=>({role,method:'eth_getCode',params:[to,h.hash],...meta});
const call=(to,fn,args,role,meta={})=>({role,method:'eth_call',params:[{to,data:ABI.encodeFunctionData(fn,args)},h.hash],...meta});
const header=role=>({role,method:'eth_getBlockByNumber',params:[h.numberHex,false]});
function schedule(p=proof()){
 const tag=x=>({slotId:x.slotId,factoryRole:x.factoryRole});
 return [{role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
 ...p.factories.map(f=>code(f.implementationAddress,'implementation_code',{factoryRole:f.factoryRole})),
 ...p.pools.map(x=>code(x.poolAddress,'pool_code',tag(x))),
 ...p.factories.map(f=>call(f.factoryAddress,f.factoryRole==='cl'?'poolImplementation':'implementation',[],'factory_implementation',{factoryRole:f.factoryRole})),
 call(p.factories.find(f=>f.factoryRole==='cl').factoryAddress,'defaultSwapHook',[],'cl_default_hook'),
 ...p.pools.flatMap(x=>[
  call(x.factoryAddress,'isPool',[x.poolAddress],'is_pool',tag(x)),
  call(x.poolAddress,'factory',[],'pool_factory',tag(x)),
  call(x.poolAddress,'token0',[],'token0',tag(x)),
  call(x.poolAddress,'token1',[],'token1',tag(x)),
  ...(x.factoryRole==='cl'?[
   call(x.poolAddress,'tickSpacing',[],'tick_spacing',tag(x)),
   call(x.factoryAddress,'poolSwapHook',[x.poolAddress],'raw_hook',tag(x)),
   call(x.factoryAddress,'getPoolSwapHook',[x.poolAddress],'resolved_hook',tag(x))
  ]:[call(x.poolAddress,'POOL_TYPE',[],'pool_type',tag(x))])
 ]),header('post_header')].map((s,i)=>({id:i+1,...s}));
}
export function buildManifest(){
 checkPins();const p=proof(),requests=schedule(p);
 ok(requests.length===68,'fixed_scope_changed');
 return {schemaVersion:1,profile:'aero_token_pool_identity_v1',purpose:'Historical same-header identity-only qualification of all eight pre-observed modern factory addresses, including legacy-token control. No market data or trade.',source:{priorRegistry:structuredClone(REG),priorImplementationJournals:structuredClone(IMPL_PRIORS),sourceWitnessSHA256:SOURCE,sourceFollowupSHA256:FOLLOWUP,observerSHA256:sha(read('./aero-token-pool-identity.mjs')),runnerSHA256:sha(read('./venue-identity-batch-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,head:structuredClone(h),provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),factories:structuredClone(p.factories),pools:structuredClone(p.pools),requests,policy:'All eight expected clone runtimes must match before any getter. No hook calls except the three fixed CL factory pointer getters, no unknown target, pricing or market depth; any contradiction stops and full public outcome withheld.',...FALSE_FLAGS};
}
const codes=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','runtime_invalid','implementation_runtime_mismatch','clone_runtime_mismatch','abi_invalid','factory_implementation_mismatch','membership_mismatch','pool_factory_mismatch','token_identity_mismatch','pool_type_mismatch','tick_spacing_mismatch','hook_resolution_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safeCode=x=>typeof x==='string'&&(codes.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){
 ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');
 return {kind:'result',result:v.result};
}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');
 const text=JSON.stringify(r.result);ok(typeof text==='string','provider_rpc_error');ok(Buffer.byteLength(text)<=LIMITS.maxResponseBytes,'response_too_large');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}

function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=68,'journal_scope');
 ok(validDate(startedAt)&&validDate(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const p=proof(),requests=schedule(p),gates={chainMatched:false,preHeaderMatched:false,implementationCodesMatched:0,cloneCodesMatched:0,factoryImplementationsMatched:0,clDefaultHookObserved:false,identityReadsMatched:0,canonicalRecheckMatched:false};
 let failure=null,prev=null,defaultHook=null,rawPoolCodes=0,rawIdentities=0;
 const factories=p.factories.map(f=>({factoryRole:f.factoryRole,factoryAddress:f.factoryAddress,implementationAddress:f.implementationAddress,implementationRuntime:null,implementationCodeReceiptId:null,implementationGetterReceiptId:null,priorFactoryRuntimeFingerprint:f.factoryRuntime,priorFactoryCodeReceiptId:f.factoryPriorReceiptId,sourceBytecodeEquivalence:false}));
 const pools=p.pools.map(x=>({...x,cloneRuntime:null,cloneCodeReceiptId:null,isPool:null,poolFactory:null,observedToken0:null,observedToken1:null,observedTickSpacing:null,poolType:null,rawHook:null,resolvedHook:null,receiptIds:{},hookInvoked:false,hookSemanticsVerified:false,registryMembershipVerified:false}));
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(validDate(r.startedAt)&&validDate(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role==='pre_header'){headerCheck(r.result);gates.preHeaderMatched=true}
   else if(s.role==='post_header'){headerCheck(r.result);gates.canonicalRecheckMatched=true}
   else if(s.role==='implementation_code'){
    const expected=p.factories.find(f=>f.factoryRole===s.factoryRole),f=factories.find(f=>f.factoryRole===s.factoryRole),fp=fingerprint(r.result);
    ok(eq(fp,expected.implementationRuntime),'implementation_runtime_mismatch');
    f.implementationRuntime=fp;f.implementationCodeReceiptId=s.id;gates.implementationCodesMatched++;
   }else if(s.role==='pool_code'){
    rawPoolCodes++;const x=pools.find(x=>x.slotId===s.slotId);ok(lower(r.result)===x.expectedClone,'clone_runtime_mismatch');x.cloneRuntime=fingerprint(r.result);x.cloneCodeReceiptId=s.id;gates.cloneCodesMatched++;
   }else{
    ok(gates.implementationCodesMatched===3&&gates.cloneCodesMatched===8,'fixed_scope_refused');
    if(s.role==='factory_implementation'){
     const f=factories.find(f=>f.factoryRole===s.factoryRole),got=lower(decode(s.factoryRole==='cl'?'poolImplementation':'implementation',r.result));
     ok(got===f.implementationAddress,'factory_implementation_mismatch');f.implementationGetterReceiptId=s.id;gates.factoryImplementationsMatched++;
    }else if(s.role==='cl_default_hook'){
     defaultHook={address:lower(decode('defaultSwapHook',r.result)),receiptJournalId:s.id,hookInvoked:false,hookSemanticsVerified:false};gates.clDefaultHookObserved=true;
    }else{
     ok(gates.factoryImplementationsMatched===3&&gates.clDefaultHookObserved,'fixed_scope_refused');
     rawIdentities++;const x=pools.find(x=>x.slotId===s.slotId);
     switch(s.role){
      case 'is_pool':ok(decode('isPool',r.result)===true,'membership_mismatch');x.isPool=true;break;
      case 'pool_factory':x.poolFactory=lower(decode('factory',r.result));ok(x.poolFactory===x.factoryAddress,'pool_factory_mismatch');break;
      case 'token0':x.observedToken0=lower(decode('token0',r.result));ok(x.observedToken0===x.token0,'token_identity_mismatch');break;
      case 'token1':x.observedToken1=lower(decode('token1',r.result));ok(x.observedToken1===x.token1,'token_identity_mismatch');break;
      case 'pool_type':ok(lower(decode('POOL_TYPE',r.result))===lower(encodeBytes32String(x.expectedPoolType)),'pool_type_mismatch');x.poolType=x.expectedPoolType;break;
      case 'tick_spacing':x.observedTickSpacing=Number(decode('tickSpacing',r.result));ok(x.observedTickSpacing===x.tickSpacing,'tick_spacing_mismatch');break;
      case 'raw_hook':x.rawHook=lower(decode('poolSwapHook',r.result));break;
      case 'resolved_hook':x.resolvedHook=lower(decode('getPoolSwapHook',r.result));ok(x.rawHook!==null&&x.resolvedHook===(x.rawHook===zero?defaultHook.address:x.rawHook),'hook_resolution_mismatch');break;
      default:throw Error('fixed_scope_refused');
     }
     x.receiptIds[s.role]=s.id;gates.identityReadsMatched++;
    }
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'}}
 }
 const complete=!failure&&j.length===68&&gates.canonicalRecheckMatched&&gates.implementationCodesMatched===3&&gates.cloneCodesMatched===8&&gates.factoryImplementationsMatched===3&&gates.clDefaultHookObserved&&gates.identityReadsMatched===50;
 if(!complete&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!complete&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!complete&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:complete,plannedPools:8,plannedIdentityReads:50,rawRetainedPoolCodeRows:rawPoolCodes,rawRetainedIdentityReads:rawIdentities,reconciledPools:complete?8:0,pools:complete?pools:null,factories:complete?factories:null,clDefaultHook:complete?defaultHook:null}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_aero_pool_identity',manifestSHA256:sha(bytes(m)),head:structuredClone(h),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_pool_identity_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<68;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;
  if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{
   const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();
   ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');
   entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());
  }catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safeCode(e.safeCode)?e.safeCode:safeCode(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 const b=result(m,j,a.startedAt,a.finishedAt);ok(eq(a,b),'archive_replay_mismatch');return b;
}
