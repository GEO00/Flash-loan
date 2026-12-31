// Fixed historical Hydrex pool identity and raw storage-derived views only.
// No quote, fee() call, plugin invocation, token balance or depth inference.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayRegistry} from './hydrex-registry-identity.mjs';

export const PREFIX='base-2026-12-31-hydrex-pool-state-';
export const START='2026-12-31T10:00:00.000Z',END='2026-12-31T10:25:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:30,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEAD=Object.freeze({number:'77557033',numberHex:'0x49f6d29',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'});
const FACTORY='0x36077d39cdc65e1e3fb65810430e5b2c4d5fa29e';
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',CBBTC='0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf';
const OFFSETS=Object.freeze({factory:Object.freeze([2192,7520,13126,16165]),token0:Object.freeze([596,3194,4354,5185,6163,6256,7055,10689,11261,12773,19306]),token1:Object.freeze([2334,3049,4422,5252,6107,6312,7134,10768,12161,12851,19359])});
const pool=(pairId,address,token0,token1,sha256,keccak256)=>Object.freeze({pairId,address,factory:FACTORY,token0,token1,runtimeBytes:22493,runtimeSHA256:sha256,runtimeKeccak256:keccak256});
const POOLS=Object.freeze([
 pool('weth_usdc','0x82dbe18346a8656dbb5e76f74bf3ae279cc16b29',WETH,USDC,'c6388d0b848af457ac2effab3794e9f54de8c07451326f5917e9093b4d8ffb03','0xc4a94d4fd43df1f3af7e65451fd4576b07af4f0bd73aeb9007902cf2696389df'),
 pool('usdc_cbbtc','0x0ba69825c4c033e72309f6ac0bde0023b15cc97c',USDC,CBBTC,'97af516496399003bad2ef8da368faf53952989e12cece99b68ecd1fdf3801d5','0xca00ec03427c03b96148913ed3ccaca45351189a9dd78b46d2bbd776ee255299'),
 pool('weth_cbbtc','0x3f9b863ef4b295d6ba370215bcca3785fcc44f44',WETH,CBBTC,'51ad2396cfa01a7a4e03731fbe125a87a897870fc8ba6e08e72854f8575c1faf','0xbb6f309a3696203c01a5046657b4ff3a06fbb246016ab59785b130359a59d151')
]);
const ABI=new Interface(['function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function globalState() view returns(uint160,int24,uint16,uint8,uint16,bool)','function liquidity() view returns(uint128)','function tickSpacing() view returns(int24)','function plugin() view returns(address)','function getReserves() view returns(uint128,uint128)']);
const GETTERS=Object.freeze([['factory','factory'],['token0','token0'],['token1','token1'],['global_state','globalState'],['liquidity','liquidity'],['tick_spacing','tickSpacing'],['plugin','plugin'],['stored_reserves','getReserves']].map(Object.freeze));
const PRIOR=Object.freeze({prefix:'base-2026-12-31-hydrex-registry-identity-',manifestSHA256:'e9467eed19539e642a5424c90ee51a92f2fa79fb94820ed501307147c68b907a',resultGzipSHA256:'febf8141f8494f2f0e4334eaa0b1a8e253c3b4d695db16212b45e44aa697cceb',resultRawSHA256:'39f6e510b60ea1f6e807301b3ac3f0b6d43ad9fb85299c76943a37f9845a1f27',journalGzipSHA256:'743c17bb514711e0cb5c9b6d3172383a05db140e321a299992f4c8e98d75b6be',journalRawSHA256:'b7cbf4198c91457c05de038d81f4d76d5e9a3ef96fb2f49b8c89b3b6f232daba'});
const SOURCE_SHA='ec9f9176b027e18a179711b7a4836bebb82151a8b50374ff63e545dc8bd737f7';
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,pluginRuntimeVerified:false,pluginConfigurationIndependentlyVerified:false,feeContextVerified:false,tokenHoldingsVerified:false,tradableDepthVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,quoteAttempted:false,candidateEligible:false,executable:false});
function headerCheck(raw){
 ok(raw&&raw.number===HEAD.numberHex&&raw.hash===HEAD.hash&&raw.parentHash===HEAD.parentHash&&raw.timestamp===HEAD.timestamp,'header_identity_mismatch');
 let r;try{r=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}
 ok(r===HEAD.hash,'header_reconstruction_mismatch');
}
function sourceCheck(){
 const base='../docs/evidence/'+PRIOR.prefix,manifest=read(base+'manifest.json'),rg=read(base+'result.json.gz'),jg=read(base+'journal.jsonl.gz'),witness=read('../docs/evidence/HYDREX_POOL_SOURCE_REFERENCE.json');
 ok(sha(manifest)===PRIOR.manifestSHA256&&sha(rg)===PRIOR.resultGzipSHA256&&sha(jg)===PRIOR.journalGzipSHA256&&sha(witness)===SOURCE_SHA,'source_pin_mismatch');
 const raw=gunzipSync(rg,{maxOutputLength:LIMITS.maxArchiveBytes}),jr=gunzipSync(jg,{maxOutputLength:LIMITS.maxJournalBytes});
 ok(sha(raw)===PRIOR.resultRawSHA256&&sha(jr)===PRIOR.journalRawSHA256,'prior_raw_pin_mismatch');
 const a=JSON.parse(raw),j=jr.toString().trimEnd().split('\n').map(JSON.parse),m=JSON.parse(manifest);
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');
 const prior=replayRegistry(a,m,j);
 ok(prior.status==='observed_default_registry_only'&&prior.requests===13&&prior.failure===null&&prior.projection.canonicalRecheckMatched&&prior.projection.nonzeroDefaultMappings===3&&eq(prior.head,HEAD),'prior_registry_mismatch');
 ok(eq(prior.projection.pairs.map(({pairId,address,token0,token1})=>({pairId,address,token0,token1})),POOLS.map(({pairId,address,token0,token1})=>({pairId,address,token0,token1}))),'prior_pool_identity_mismatch');
 // Static witness is exact root-reviewed SHA pinned. Match all fingerprints,
 // addresses and immutable bindings against its factual schema below.
 checkWitness(JSON.parse(witness));
}
function checkWitness(w){
 ok(w.chainId===8453&&w.historicalIdentityAnchor.blockNumber===HEAD.number&&w.historicalIdentityAnchor.blockHash===HEAD.hash&&w.factory===FACTORY&&w.pools.length===3&&w.sharedImmutablePositions.wordBytes===32,'source_binding_mismatch');
 const groups=w.sharedImmutablePositions.groups;
 ok(groups.length===3&&eq(groups.map(x=>x.role),Object.keys(OFFSETS))&&groups.every(g=>eq(g.offsetsBytes,OFFSETS[g.role])),'source_immutable_mismatch');
 for(const p of POOLS){
  const v=w.pools.find(x=>x.address===p.address),r=v?.runtime;
  ok(v?.token0===p.token0&&v.token1===p.token1&&v.verification.match==='match'&&r.archivedOnchainBytes===p.runtimeBytes&&r.archivedOnchainSha256===p.runtimeSHA256&&r.archivedOnchainKeccak256===p.runtimeKeccak256&&r.immutableTransformationCount===26&&r.transformedRecompiledEqualsArchivedOnchainByteForByte===true,'source_binding_mismatch');
  ok(v.immutableBindings.length===3&&groups.every(g=>v.immutableBindings.some(b=>b.immutableId===g.immutableId&&b.role===g.role&&b.address===p[g.role])),'source_immutable_mismatch');
 }
 for(const [,fn] of GETTERS){
  const fragment=ABI.getFunction(fn),v=w.abi.views[fn+'()'];
  ok(v.selector===fragment.selector&&eq(v.outputs.map(x=>x.type),fragment.outputs.map(x=>x.type)),'source_abi_mismatch');
 }
}
function schedule(){
 const header=role=>({role,method:'eth_getBlockByNumber',params:[HEAD.numberHex,false]});
 return [
  {role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
  ...POOLS.map(p=>({role:'pool_code',method:'eth_getCode',params:[p.address,HEAD.hash],pairId:p.pairId,address:p.address})),
  ...POOLS.flatMap(p=>GETTERS.map(([role,fn])=>({role,method:'eth_call',params:[{to:p.address,data:ABI.encodeFunctionData(fn,[])},HEAD.hash],pairId:p.pairId,address:p.address}))),
  header('post_header')
 ].map((s,i)=>({id:i+1,...s}));
}
export function buildManifest(){
 sourceCheck();const requests=schedule();ok(requests.length===30,'fixed_scope_changed');
 return {schemaVersion:1,profile:'hydrex_algebra_default_pool_state_v1',purpose:'Fixed historical pool identity and raw storage-derived state. No fees, plugins, holdings, quotes or depth certified.',source:{priorRegistry:structuredClone(PRIOR),poolWitnessSHA256:SOURCE_SHA,observerSHA256:sha(read('./hydrex-pool-state.mjs')),runnerSHA256:sha(read('./hydrex-pool-state-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,head:structuredClone(HEAD),provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),pools:structuredClone(POOLS),immutableOffsets:structuredClone(OFFSETS),requests,policy:'Check ALL three public-verifier archive runtime fingerprints and immutable bindings before any getter. Raw stored reserves are not token holdings or tradable depth. Do not follow plugin address. Require final canonical historical header; withhold partial projection.',...FALSE_FLAGS};
}
const codes=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','runtime_invalid','archive_runtime_mismatch','pool_immutable_mismatch','abi_invalid','pool_factory_mismatch','pool_token_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safeCode=x=>typeof x==='string'&&(codes.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');
 const text=JSON.stringify(r.result);ok(typeof text==='string','provider_rpc_error');ok(Buffer.byteLength(text)<=LIMITS.maxResponseBytes,'response_too_large');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function checkRuntime(raw,p){
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');
 const b=Buffer.from(raw.slice(2),'hex');
 ok(b.length===p.runtimeBytes,'archive_runtime_mismatch');
 for(const [k,offsets] of Object.entries(OFFSETS))ok(offsets.every(o=>b.subarray(o,o+32).toString('hex')==='0'.repeat(24)+p[k].slice(2)),'pool_immutable_mismatch');
 ok(sha(b)===p.runtimeSHA256&&keccak256(raw)===p.runtimeKeccak256,'archive_runtime_mismatch');
 return {bytes:p.runtimeBytes,sha256:p.runtimeSHA256,keccak256:p.runtimeKeccak256,archivedRuntimeFingerprintMatched:true,immutableBindingsMatched:true};
}
function decode(fn,raw){
 const n=ABI.getFunction(fn).outputs.length;
 ok(typeof raw==='string'&&raw.length===2+64*n&&/^0x[0-9a-f]+$/i.test(raw),'abi_invalid');
 try{const v=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return v}catch{throw Error('abi_invalid')}
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=30,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),gates={chainMatched:false,preHeaderMatched:false,matchedPoolRuntimeCount:0,verifiedIdentityCount:0,canonicalRecheckMatched:false},rows=POOLS.map(p=>({pairId:p.pairId,address:p.address,status:'raw_state_observed'}));
 let failure=null,prev=null,rawGetterReads=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;}
   else if(s.role==='pre_header'||s.role==='post_header'){headerCheck(r.result);gates[s.role==='pre_header'?'preHeaderMatched':'canonicalRecheckMatched']=true;}
   else{
    const p=POOLS.find(q=>q.pairId===s.pairId),row=rows.find(q=>q.pairId===s.pairId);
    if(s.role==='pool_code'){row.runtime=checkRuntime(r.result,p);gates.matchedPoolRuntimeCount++;}
    else{
     ok(gates.matchedPoolRuntimeCount===3,'fixed_scope_refused');rawGetterReads++;
     const fn=GETTERS.find(([role])=>role===s.role)?.[1];ok(fn,'fixed_scope_refused');const v=decode(fn,r.result);
     switch(s.role){
      case 'factory':case 'token0':case 'token1':
       ok(lower(v[0])===p[s.role],s.role==='factory'?'pool_factory_mismatch':'pool_token_mismatch');row[s.role]=lower(v[0]);if(s.role==='token1')gates.verifiedIdentityCount++;break;
      case 'global_state':row.globalState={sqrtPriceX96:String(v[0]),tick:Number(v[1]),lastFeePips:Number(v[2]),pluginConfig:Number(v[3]),communityFeeRaw:Number(v[4]),unlocked:v[5]};break;
      case 'liquidity':row.activeLiquidity=String(v[0]);break;
      case 'tick_spacing':row.tickSpacing=Number(v[0]);break;
      case 'plugin':row.pluginAddress=lower(v[0]);break;
      case 'stored_reserves':row.storedReserves={reserve0:String(v[0]),reserve1:String(v[1])};break;
      default:throw Error('fixed_scope_refused');
     }
    }
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'};}
 }
 const full=!failure&&j.length===30&&gates.chainMatched&&gates.preHeaderMatched&&gates.matchedPoolRuntimeCount===3&&gates.verifiedIdentityCount===3&&gates.canonicalRecheckMatched&&rawGetterReads===24;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedPools:3,plannedGetterReads:24,rawRetainedGetterReads:rawGetterReads,reconciledPools:full?3:0,rows:full?rows:null}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_hydrex_default_pool_state',manifestSHA256:sha(bytes(m)),head:structuredClone(HEAD),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_pool_state_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<30;i++){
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
