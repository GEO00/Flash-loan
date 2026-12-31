// Fixed historical Hydrex Algebra default-pool registry observation. No pool,
// quoter, custom deployer, dynamic target, market, or economic query.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {AbiCoder,Interface,getCreate2Address,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';

export const PREFIX='base-2026-12-31-hydrex-registry-identity-';
export const START='2026-12-31T09:48:00.000Z',END='2026-12-31T10:10:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:13,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEAD=Object.freeze({number:'77557033',numberHex:'0x49f6d29',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'});
const FACTORY='0x36077d39cdc65e1e3fb65810430e5b2c4d5fa29e',DEPLOYER='0x1595a5d101d69d2a2bab2976839cc8eeeb13ab94',INIT='0xa18736c3ee97fe3c96c9428c0cc2a9116facec18e84f95f9da30543f8238a782';
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',CBBTC='0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf';
const ZERO='0x'+'0'.repeat(40),coder=AbiCoder.defaultAbiCoder();
const ABI=new Interface(['function poolDeployer() view returns(address)','function POOL_INIT_CODE_HASH() view returns(bytes32)','function poolByPair(address,address) view returns(address)']);
const prediction=(a,b)=>lower(getCreate2Address(DEPLOYER,keccak256(coder.encode(['address','address'],[a,b].sort())),INIT));
const PAIRS=Object.freeze([['weth_usdc',WETH,USDC],['usdc_cbbtc',USDC,CBBTC],['weth_cbbtc',WETH,CBBTC]].map(([pairId,token0,token1])=>Object.freeze({pairId,token0,token1,predictedAddress:prediction(token0,token1)})));
const runtime=(address,bytes,sha256,keccak256,offsets,boundAddress)=>Object.freeze({address,bytes,sha256,keccak256,offsets:Object.freeze(offsets),boundAddress});
const RUNTIME=Object.freeze({
 factory:runtime(FACTORY,10699,'b974b6292db06d29efc3aa3a9c453ca69c499e91daacf740c1a2986f37e7f05f','0x6f54720c3eb4326e8cf846308b98ab0c0d070a441ca11ba8cd00be0256af7084',[1133,1951,3859,6118],DEPLOYER),
 deployer:runtime(DEPLOYER,24137,'697b2dbcec0789daf5a824ac118a422581002d0b9260504344526bcb0315793a','0x9f665cc715ae27ee5b54fb1801a9fa70b6ee209da364dd9caa155d4b63ee4331',[276,332],FACTORY)
});
const PINS=Object.freeze({
 '../docs/evidence/HYDREX_FACTORY_SOURCE_REFERENCE.json':'14013be3f0f067545b5dd2721f26dd2f07a0570433d38b8d95d9d1f3acf0466d',
 '../docs/DEPTH_DISCOVERY_SOURCE_FOLLOWUP.md':'cc6ed57eb8ac03af7065b1df0c7dff18a7519062838168f67593ac76b9f6cf63',
 '../docs/evidence/base-2026-12-31-aero-token-registry-manifest.json':'2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7',
 '../docs/evidence/base-2026-12-31-aero-token-registry-result.json.gz':'747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449',
 '../docs/evidence/base-2026-12-31-aero-token-registry-journal.jsonl.gz':'440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d'
});
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,poolRuntimeVerified:false,poolMembershipIndependentlyVerified:false,tokenBehaviorVerified:false,customRegistryObserved:false,feeContextVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,quoteAttempted:false,candidateEligible:false,executable:false});
function headerCheck(raw){
 ok(raw&&raw.number===HEAD.numberHex&&raw.hash===HEAD.hash&&raw.parentHash===HEAD.parentHash&&raw.timestamp===HEAD.timestamp,'header_identity_mismatch');
 let r;try{r=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}
 ok(r===HEAD.hash,'header_reconstruction_mismatch');
}
function sourceCheck(){
 const entries=Object.fromEntries(Object.entries(PINS).map(([f,h])=>{const b=read(f);ok(sha(b)===h,'source_pin_mismatch');return [f,b]}));
 const src=JSON.parse(entries['../docs/evidence/HYDREX_FACTORY_SOURCE_REFERENCE.json']);
 ok(src.chainId==='8453'&&lower(src.officialDeployment.factory)===FACTORY&&lower(src.officialDeployment.poolDeployer)===DEPLOYER&&lower(src.sdk.poolDeployer)===DEPLOYER&&src.sdk.poolInitCodeHash===INIT,'source_binding_mismatch');
 for(const [role,r] of Object.entries(RUNTIME)){
  const c=src.contracts.find(x=>x.role===role),t=c?.runtime;
  ok(lower(c?.address)===r.address&&c.verification.match==='match'&&t.archivedOnchainBytes===r.bytes&&t.archivedOnchainSha256===r.sha256&&t.archivedOnchainKeccak256===r.keccak256&&t.transformedArchiveRecompiledEqualsArchiveOnchainByteForByte===true&&t.auxdataTransformations===0,'source_binding_mismatch');
  ok(eq(t.immutableTransformations.map(x=>x.offsetBytes),r.offsets)&&t.immutableTransformations.every(x=>x.lengthBytes===32&&x.replacementWord==='0x'+'0'.repeat(24)+r.boundAddress.slice(2)),'source_immutable_mismatch');
 }
 const p='../docs/evidence/base-2026-12-31-aero-token-registry-',aRaw=gunzipSync(entries[p+'result.json.gz'],{maxOutputLength:LIMITS.maxArchiveBytes}),jRaw=gunzipSync(entries[p+'journal.jsonl.gz'],{maxOutputLength:LIMITS.maxArchiveBytes});
 ok(sha(aRaw)==='0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a'&&sha(jRaw)==='8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2','prior_header_archive_mismatch');
 const a=JSON.parse(aRaw),j=jRaw.toString().trimEnd().split('\n').map(JSON.parse);
 ok(bytes(a).equals(aRaw)&&journalBytes(j).equals(jRaw)&&eq(a.journal,j)&&a.requests===51&&a.failure===null&&a.status==='observed_registry_only'&&a.projection.canonicalRecheckMatched===true&&a.manifestSHA256===PINS[p+'manifest.json'],'prior_header_archive_mismatch');
 for(const role of ['pre_header','post_header']){
  const r=j.find(q=>q.role===role);
  ok(r?.method==='eth_getBlockByNumber'&&eq(r.params,[HEAD.numberHex,false]),'prior_header_archive_mismatch');headerCheck(r.result);
 }
}
function schedule(){
 const header=role=>({role,method:'eth_getBlockByNumber',params:[HEAD.numberHex,false]});
 const call=(role,fn,args,meta={})=>({role,method:'eth_call',params:[{to:FACTORY,data:ABI.encodeFunctionData(fn,args)},HEAD.hash],...meta});
 return [
  {role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
  {role:'factory_code',method:'eth_getCode',params:[FACTORY,HEAD.hash]},
  {role:'deployer_code',method:'eth_getCode',params:[DEPLOYER,HEAD.hash]},
  call('pool_deployer','poolDeployer',[]),call('init_code_hash','POOL_INIT_CODE_HASH',[]),
  ...PAIRS.flatMap(p=>[['forward',p.token0,p.token1],['reverse',p.token1,p.token0]].map(([direction,a,b])=>call('lookup','poolByPair',[a,b],{...p,direction}))),
  header('post_header')
 ].map((s,i)=>({id:i+1,...s}));
}
export function buildManifest(){
 sourceCheck();const requests=schedule();
 ok(requests.length===13&&new Set(PAIRS.map(p=>p.predictedAddress)).size===3,'fixed_scope_changed');
 return {schemaVersion:1,profile:'hydrex_algebra_default_registry_identity_v1',purpose:'Identifies default registry mappings only. Does not qualify pools, custom deployers, hooks, fees or economics.',source:{referenceSHA256:structuredClone(PINS),observerSHA256:sha(read('./hydrex-registry-identity.mjs')),runnerSHA256:sha(read('./venue-identity-batch-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,head:structuredClone(HEAD),provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),factory:FACTORY,deployer:DEPLOYER,poolInitCodeHash:INIT,runtime:structuredClone(RUNTIME),pairs:structuredClone(PAIRS),requests,policy:'Exact fixed scope, no dynamic targets or retry. Both directional default mappings must agree, any nonzero address must match sorted CREATE2 prediction. No canonical projection without final historical header.',...FALSE_FLAGS};
}
const codes=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','runtime_invalid','archive_runtime_mismatch','reciprocal_immutable_mismatch','abi_invalid','deployer_binding_mismatch','init_code_hash_mismatch','mapping_prediction_mismatch','mapping_asymmetry','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safeCode=x=>typeof x==='string'&&(codes.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){
 ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};
}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');
 const text=JSON.stringify(r.result);ok(typeof text==='string','provider_rpc_error');ok(Buffer.byteLength(text)<=LIMITS.maxResponseBytes,'response_too_large');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function checkRuntime(raw,r){
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');
 const b=Buffer.from(raw.slice(2),'hex'),word='0'.repeat(24)+r.boundAddress.slice(2);
 ok(b.length===r.bytes,'archive_runtime_mismatch');
 ok(r.offsets.every(o=>b.subarray(o,o+32).toString('hex')===word),'reciprocal_immutable_mismatch');
 ok(sha(b)===r.sha256&&keccak256(raw)===r.keccak256,'archive_runtime_mismatch');
 return {address:r.address,bytes:r.bytes,sha256:r.sha256,keccak256:r.keccak256,reciprocalImmutableBindingMatched:true,archivedRuntimeFingerprintMatched:true};
}
function decode(fn,raw){
 ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'abi_invalid');
 try{const v=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return lower(v[0])}catch{throw Error('abi_invalid')}
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=LIMITS.maxOriginReads,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),gates={chainMatched:false,preHeaderMatched:false,factoryRuntimeMatched:false,deployerRuntimeMatched:false,poolDeployerMatched:false,initCodeHashMatched:false,canonicalRecheckMatched:false},runtimes=[],pairs=[],seen=new Map();
 let failure=null,prev=null,rawLookupReads=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   switch(s.role){
    case 'chain':ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;break;
    case 'pre_header':case 'post_header':headerCheck(r.result);gates[s.role==='pre_header'?'preHeaderMatched':'canonicalRecheckMatched']=true;break;
    case 'factory_code':case 'deployer_code':{const role=s.role==='factory_code'?'factory':'deployer';runtimes.push({role,...checkRuntime(r.result,RUNTIME[role])});gates[role+'RuntimeMatched']=true;break;}
    case 'pool_deployer':ok(decode('poolDeployer',r.result)===DEPLOYER,'deployer_binding_mismatch');gates.poolDeployerMatched=true;break;
    case 'init_code_hash':ok(decode('POOL_INIT_CODE_HASH',r.result)===INIT,'init_code_hash_mismatch');gates.initCodeHashMatched=true;break;
    case 'lookup':{
     rawLookupReads++;const address=decode('poolByPair',r.result);
     ok(address===ZERO||address===s.predictedAddress,'mapping_prediction_mismatch');
     if(s.direction==='forward')seen.set(s.pairId,{address,receipt:s.id});
     else{
      const f=seen.get(s.pairId);ok(f?.address===address,'mapping_asymmetry');
      pairs.push({pairId:s.pairId,token0:s.token0,token1:s.token1,predictedAddress:s.predictedAddress,address:address===ZERO?null:address,status:address===ZERO?'zero_default_mapping_observed':'nonzero_default_mapping_observed',forwardReceiptJournalId:f.receipt,reverseReceiptJournalId:s.id,poolRuntimeVerified:false});
     }
     break;
    }
    default:throw Error('fixed_scope_refused');
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'};}
 }
 const full=!failure&&j.length===13&&Object.values(gates).every(x=>x===true)&&pairs.length===3&&runtimes.length===2;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 const nonzero=full?pairs.filter(p=>p.address!==null).length:null;
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedPairs:3,plannedLookupReads:6,rawRetainedLookupReads:rawLookupReads,reconciledPairs:full?3:0,nonzeroDefaultMappings:nonzero,zeroDefaultMappings:full?3-nonzero:null,pairs:full?pairs:null,runtimes:full?runtimes:null}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_hydrex_default_registry_identity',manifestSHA256:sha(bytes(m)),head:structuredClone(HEAD),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_default_registry_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<13;i++){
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
