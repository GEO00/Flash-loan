// Fixed low-fee WETH/native-USDC controls at one historical header.
// No quotes, dynamic targets, balance/holdings, depth or profit admission.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';

export const PREFIX='base-2026-12-31-weth-usdc-lowfee-control-state-';
export const START='2026-12-31T10:15:00.000Z',END='2026-12-31T10:40:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:26,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEAD=Object.freeze({number:'77557033',numberHex:'0x49f6d29',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'});
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',ZERO='0x'+'0'.repeat(40);
const fingerprint=(address,bytes,sha256,keccak256)=>Object.freeze({address,bytes,sha256,keccak256});
const FACTORIES=Object.freeze({
 'uniswap-v3':fingerprint('0x33128a8fc17869897dce68ed026d694621f6fdfd',24535,'8545609892cc8d7d608dd4420ee110ab98448730570824fb029228e33846d28c','0x95707a4ac71f20181a63ef7d180e3c625be5d20fc8f6f980befa966bad568132'),
 'pancakeswap-v3':fingerprint('0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865',5151,'d897214b5c44a04cf1e9be8546eaa60afd4bf29ad9ab17c16db40fa6c2c89d00','0x8191d3ab1d55d3da9822199f28865415c99566b6f1aee4a4b16713f57930678c')
});
const POOLS=Object.freeze([
 Object.freeze({poolId:'0xb4cb800910b228ed3d0834cf79d697127bbb00e5',venue:'uniswap-v3',feePips:100,tickSpacing:1,factory:FACTORIES['uniswap-v3'].address,token0:WETH,token1:USDC,runtime:fingerprint('0xb4cb800910b228ed3d0834cf79d697127bbb00e5',22142,'b4643ef0a8e246ba6eee72c60cc51bed63a9d2f56057e6f28a6e16e10c1015b6','0xc4cf5547246c44150ee6b531697f4b80171a18ce116dcffd894d91ad81d7ad1d')}),
 Object.freeze({poolId:'0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38',venue:'pancakeswap-v3',feePips:100,tickSpacing:1,factory:FACTORIES['pancakeswap-v3'].address,token0:WETH,token1:USDC,runtime:fingerprint('0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38',22962,'fdaebdedd78f343e53474dfdcfb7ed46a88257aabf424802b66a19794476effb','0xa7148c289366d3a41d1761f623df1fd29d317f03d0377023fd58d49942043e60')})
]);
const ABI=new Interface(['function decimals() view returns(uint8)','function getPool(address,address,uint24) view returns(address)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function liquidity() view returns(uint128)','function lmPool() view returns(address)']);
const SLOT=venue=>new Interface([`function slot0() view returns(uint160,int24,uint16,uint16,uint16,${venue==='pancakeswap-v3'?'uint32':'uint8'},bool)`]);
const GETTERS=Object.freeze([['factory','factory'],['token0','token0'],['token1','token1'],['fee','fee'],['tick_spacing','tickSpacing'],['slot0','slot0'],['liquidity','liquidity']].map(Object.freeze));
const PINS=Object.freeze({
 '../docs/V3_SHOCK_SOURCE_PROVENANCE.md':'8f7f080b9fa0d39ccf6dd303ea1deb5e04ed80bb0533e398187e179869ff864c',
 '../docs/evidence/base-2026-12-31-v3-shock-sourcify-provenance.json':'ddda0526497155889f11f8e55836d480136c6a777a437c6526e5db9cbe2ccd90',
 '../docs/evidence/base-2026-12-31-v3-four-pool-quote-local-v2-parity.json':'dabddc056d0622f5cc814ecb7ff1f10ba830392ed791c14b989168bb6ebb1f66',
 '../docs/evidence/base-2026-12-31-v3-four-pool-quote-declaration.json':'1c9aa6894c35e2effbb47284b7ab10dbcf8e89caa5b745bc927af8dc57c52346',
 '../docs/evidence/base-2026-12-31-v3-four-pool-quote-result.json.gz':'45ef076a86743763310f36da9738b5daa731cbdcf7fbdbe02f0a874fa71cecc1',
 '../docs/evidence/base-2026-12-31-v3-four-pool-quote-journal.jsonl.gz':'4fb46b9959e1b7e9f65ec2d342990d094ddb64abcc191b8a8c5c7ff77b551008',
 '../docs/evidence/base-2026-12-31-weth-prospective-spot-journal.jsonl.gz':'5d823ff01ca0588f6e3641b444b1981572b8cdaf9ca664b4925d3c9d38192141',
 '../docs/evidence/base-2026-12-31-hydrex-pool-state-manifest.json':'bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c',
 '../docs/evidence/base-2026-12-31-hydrex-pool-state-result.json.gz':'fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e',
 '../docs/evidence/base-2026-12-31-hydrex-pool-state-journal.jsonl.gz':'dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3'
});
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,externalLmHookVerified:false,feeContextIndependentlyVerified:false,tradableDepthVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,quoteAttempted:false,candidateEligible:false,executable:false});
function headerCheck(raw){
 ok(raw&&raw.number===HEAD.numberHex&&raw.hash===HEAD.hash&&raw.parentHash===HEAD.parentHash&&raw.timestamp===HEAD.timestamp,'header_identity_mismatch');
 let r;try{r=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(r===HEAD.hash,'header_reconstruction_mismatch');
}
function checkRuntime(raw,f){
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');
 const b=Buffer.from(raw.slice(2),'hex');ok(b.length===f.bytes&&sha(b)===f.sha256&&keccak256(raw)===f.keccak256,'runtime_fingerprint_mismatch');
 return {...f,priorRuntimeFingerprintMatched:true};
}
function sourceCheck(){
 const files=Object.fromEntries(Object.entries(PINS).map(([f,h])=>{const b=read(f);ok(sha(b)===h,'source_pin_mismatch');return [f,b]}));
 const prefix='../docs/evidence/base-2026-12-31-',plain=n=>JSON.parse(files[prefix+n+'.json']),unzip=(n,d)=>{const b=gunzipSync(files[prefix+n+'.gz'],{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(b)===d,'prior_raw_pin_mismatch');return b};
 const journal=(n,d)=>unzip(n+'-journal.jsonl',d).toString().trimEnd().split('\n').map(JSON.parse);
 const provenance=plain('v3-shock-sourcify-provenance'),parity=plain('v3-four-pool-quote-local-v2-parity'),decl=plain('v3-four-pool-quote-declaration');
 const direct=JSON.parse(unzip('v3-four-pool-quote-result.json','b3a782874471a14fb2b2f375027eac18cdd8512dd24f338e84374aaa96f664a6')),j=journal('v3-four-pool-quote','cda3e66899d0f385c73170da82f5af2474670757a9242e1369c4d6350bf0847f');
 const spotJ=journal('weth-prospective-spot','e34b04392f5581ff2063908c934d54cc99646439dd2ad710d680695f61be4af0');
 const anchor=JSON.parse(unzip('hydrex-pool-state-result.json','b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb')),anchorJ=journal('hydrex-pool-state','420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55');
 ok(anchor.status==='observed_historical_pool_state_only'&&anchor.requests===30&&anchor.failure===null&&anchor.projection.canonicalRecheckMatched&&eq(anchor.head,HEAD)&&eq(anchor.journal,anchorJ)&&anchor.manifestSHA256===PINS[prefix+'hydrex-pool-state-manifest.json'],'prior_anchor_mismatch');
 for(const role of ['pre_header','post_header']){const h=anchorJ.find(r=>r.role===role);ok(h?.method==='eth_getBlockByNumber'&&eq(h.params,[HEAD.numberHex,false]),'prior_anchor_mismatch');headerCheck(h.result);}
 ok(direct.status==='observed'&&direct.failure===null&&direct.canonicalRecheckMatched===true&&direct.requests===77&&eq(direct.journal,j)&&direct.declarationSHA256===PINS[prefix+'v3-four-pool-quote-declaration.json'],'prior_direct_mismatch');
 ok(provenance.coverage.historicalCodeReceiptMatches===16&&provenance.coverage.publicExactMatches===0&&parity.coverage.direct100Legs.exact===16&&parity.coverage.direct100Legs.total===16&&parity.quoteResultSHA256==='b3a782874471a14fb2b2f375027eac18cdd8512dd24f338e84374aaa96f664a6','prior_parity_mismatch');
 for(const p of POOLS){
  const d=decl.pools.find(q=>q.poolId===p.poolId),v=provenance.pools.find(q=>q.poolId===p.poolId),m=direct.poolMeta[p.poolId];
  ok(d?.venue===p.venue&&d.feePips===100&&lower(d.factory)===p.factory&&d.token0===WETH&&d.token1===USDC&&v?.publicMatch==='match'&&v.immutableTransformsMatch===true&&v.storedCompilationRuntimeMatchesHistoricalBytes===true&&v.runtimeKeccak256===p.runtime.keccak256&&v.runtimeBytes===p.runtime.bytes&&m?.runtimeKeccak256===p.runtime.keccak256&&m.feePips===100&&m.tickSpacing===1,'prior_pool_identity_mismatch');
  const proof=parity.directLegs.filter(q=>q.actual.poolId===p.poolId);ok(proof.length===8&&proof.every(q=>q.status==='exact_numeric_parity'&&q.actual.feePips===100&&q.actual.amountOutUnits===q.local.amountOutUnits&&q.actual.amountInUnits===q.local.consumedInputUnits),'prior_parity_mismatch');
  const raw=j.find(q=>q.method==='eth_getCode'&&lower(q.params[0])===p.poolId);
  const f=spotJ.find(q=>q.method==='eth_getCode'&&lower(q.params[0])===p.factory);checkRuntime(raw?.result,p.runtime);checkRuntime(f?.result,FACTORIES[p.venue]);
 }
}
function schedule(){
 const header=role=>({role,method:'eth_getBlockByNumber',params:[HEAD.numberHex,false]});
 const code=(role,f,meta)=>({role,method:'eth_getCode',params:[f.address,HEAD.hash],...meta});
 const call=(role,to,fn,args,meta={},abi=ABI)=>({role,method:'eth_call',params:[{to,data:abi.encodeFunctionData(fn,args)},HEAD.hash],...meta});
 return [
  {role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
  ...POOLS.map(p=>code('factory_code',FACTORIES[p.venue],{venue:p.venue})),
  ...POOLS.map(p=>code('pool_code',p.runtime,{poolId:p.poolId,venue:p.venue})),
  call('decimals',WETH,'decimals',[],{token:WETH,expectedDecimals:18}),call('decimals',USDC,'decimals',[],{token:USDC,expectedDecimals:6}),
  ...POOLS.map(p=>call('registration',p.factory,'getPool',[WETH,USDC,100],{poolId:p.poolId,venue:p.venue})),
  ...POOLS.flatMap(p=>GETTERS.map(([role,fn])=>call(role,p.poolId,fn,[],{poolId:p.poolId,venue:p.venue},fn==='slot0'?SLOT(p.venue):ABI))),
  call('lm_pool',POOLS[1].poolId,'lmPool',[],{poolId:POOLS[1].poolId,venue:POOLS[1].venue}),header('post_header')
 ].map((s,i)=>({id:i+1,...s}));
}
export function buildManifest(){
 sourceCheck();const requests=schedule();ok(requests.length===26,'fixed_scope_changed');
 return {schemaVersion:1,profile:'weth_usdc_fixed_lowfee_control_state_v1',purpose:'Two predeclared lowest-fee prior source/runtime-qualified WETH/native USDC standard V3 controls. Raw state only.',source:{referenceSHA256:structuredClone(PINS),observerSHA256:sha(read('./weth-usdc-lowfee-control-state.mjs')),runnerSHA256:sha(read('./weth-usdc-lowfee-control-state-runner.mjs')),priorSequencingRunnerSHA256:sha(read('./aero-token-basic-fee-aware-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,head:structuredClone(HEAD),provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),pools:structuredClone(POOLS),factories:structuredClone(FACTORIES),requests,policy:'Fixed fee100 controls not selected by price. Exact factory/pool runtime, registration, token identity/precision and canonical venue ABI. Pancake lmPool pointer opaque; no unknown address followup. Raw state only; require final canonical header.',...FALSE_FLAGS};
}
const codes=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','runtime_invalid','runtime_fingerprint_mismatch','abi_invalid','precision_mismatch','registration_mismatch','pool_identity_mismatch','slot0_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safeCode=x=>typeof x==='string'&&(codes.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');
 const text=JSON.stringify(r.result);ok(typeof text==='string','provider_rpc_error');ok(Buffer.byteLength(text)<=LIMITS.maxResponseBytes,'response_too_large');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function decode(fn,raw,abi=ABI){
 const n=abi.getFunction(fn).outputs.length;ok(typeof raw==='string'&&raw.length===2+64*n&&/^0x[0-9a-f]+$/i.test(raw),'abi_invalid');
 try{const v=abi.decodeFunctionResult(fn,raw);ok(lower(abi.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return v}catch{throw Error('abi_invalid')}
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=26,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),gates={chainMatched:false,preHeaderMatched:false,matchedFactoryRuntimeCount:0,matchedPoolRuntimeCount:0,verifiedTokenPrecisionCount:0,verifiedRegistrationCount:0,verifiedIdentityCount:0,canonicalRecheckMatched:false},rows=POOLS.map(p=>({poolId:p.poolId,venue:p.venue,status:'raw_state_observed',lmPoolAddress:null}));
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
   else if(s.role==='factory_code'){checkRuntime(r.result,FACTORIES[s.venue]);gates.matchedFactoryRuntimeCount++;}
   else if(s.role==='decimals'){ok(Number(decode('decimals',r.result)[0])===s.expectedDecimals,'precision_mismatch');gates.verifiedTokenPrecisionCount++;}
   else{
    const p=POOLS.find(q=>q.poolId===s.poolId),row=rows.find(q=>q.poolId===s.poolId);ok(p&&row,'fixed_scope_refused');
    if(s.role==='pool_code'){row.runtime=checkRuntime(r.result,p.runtime);gates.matchedPoolRuntimeCount++;}
    else if(s.role==='registration'){ok(lower(decode('getPool',r.result)[0])===p.poolId,'registration_mismatch');gates.verifiedRegistrationCount++;}
    else{
     ok(gates.matchedFactoryRuntimeCount===2&&gates.matchedPoolRuntimeCount===2&&gates.verifiedRegistrationCount===2&&gates.verifiedTokenPrecisionCount===2,'fixed_scope_refused');rawGetterReads++;
     if(s.role==='lm_pool'){row.lmPoolAddress=lower(decode('lmPool',r.result)[0]);continue;}
     const fn=GETTERS.find(([role])=>role===s.role)?.[1];ok(fn,'fixed_scope_refused');const v=decode(fn,r.result,fn==='slot0'?SLOT(p.venue):ABI);
     switch(s.role){
      case 'factory':case 'token0':case 'token1':ok(lower(v[0])===p[s.role],'pool_identity_mismatch');row[s.role]=lower(v[0]);break;
      case 'fee':ok(Number(v[0])===p.feePips,'pool_identity_mismatch');row.feePips=Number(v[0]);break;
      case 'tick_spacing':ok(Number(v[0])===p.tickSpacing,'pool_identity_mismatch');row.tickSpacing=Number(v[0]);gates.verifiedIdentityCount++;break;
      case 'slot0':ok(v[0]===0n||(v[0]>=4295128739n&&v[0]<1461446703485210103287273052203988822378723970342n&&v[1]>=-887272n&&v[1]<=887272n),'slot0_invalid');
       row.slot0={sqrtPriceX96:String(v[0]),tick:Number(v[1]),observationIndex:Number(v[2]),observationCardinality:Number(v[3]),observationCardinalityNext:Number(v[4]),feeProtocol:Number(v[5]),unlocked:v[6]};break;
      case 'liquidity':row.activeLiquidity=String(v[0]);break;
      default:throw Error('fixed_scope_refused');
     }
    }
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'};}
 }
 const full=!failure&&j.length===26&&gates.chainMatched&&gates.preHeaderMatched&&gates.matchedFactoryRuntimeCount===2&&gates.matchedPoolRuntimeCount===2&&gates.verifiedRegistrationCount===2&&gates.verifiedTokenPrecisionCount===2&&gates.verifiedIdentityCount===2&&gates.canonicalRecheckMatched&&rawGetterReads===15;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 if(full)for(const r of rows){r.standardMarginalInputsPresent=r.slot0.sqrtPriceX96!=='0'&&r.slot0.unlocked&&r.activeLiquidity!=='0';r.externalLmHookPointerPresent=r.venue==='pancakeswap-v3'?r.lmPoolAddress!==ZERO:null;}
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedPools:2,plannedGetterReads:15,rawRetainedGetterReads:rawGetterReads,reconciledPools:full?2:0,rows:full?rows:null}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_weth_usdc_lowfee_control_state',manifestSHA256:sha(bytes(m)),head:structuredClone(HEAD),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_lowfee_control_state_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<26;i++){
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
