// Fixed address-qualified historical Aero registry observation. Read-only.
// New and legacy token controls share modern factories; never merge by symbol.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayV4} from './v4-event-census.mjs';

export const PREFIX='base-2026-12-31-aero-token-registry-';
export const START='2026-12-31T09:25:00.000Z',END='2026-12-31T09:33:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:51,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const h=Object.freeze({number:'77557033',numberHex:'0x49f6d29',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'});
const TOKENS=Object.freeze([
 Object.freeze({tokenId:'new_aero',address:'0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',displayName:'New AERO (source-identified)',expectedDecimals:null}),
 Object.freeze({tokenId:'legacy_aero',address:'0x940181a94a35a4569e4529a3cdfb74e38fd98631',displayName:'Legacy AERO (address control)',expectedDecimals:null}),
 Object.freeze({tokenId:'usdc',address:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',displayName:'USDC',expectedDecimals:6}),
 Object.freeze({tokenId:'weth',address:'0x4200000000000000000000000000000000000006',displayName:'WETH',expectedDecimals:18})
]);
const FACTORIES=Object.freeze([
 Object.freeze({factoryRole:'stable',address:'0x78589e876edcebdce72ee3436ab3c9ad3a7cef2d',keccak256:'0x3b34cd7ed303be01986b097c49f1a29d211783ef63f5e920db0ffb9291396cc2'}),
 Object.freeze({factoryRole:'volatile',address:'0x8e6a9fcd1d638cc760ffba397605fe3355de76d2',keccak256:'0x975417bdbc8e5df051479a271f5a03582df5f09f179771c68e2708dddeb56ef0'}),
 Object.freeze({factoryRole:'cl',address:'0x9cb220581b91b0c83223012fe69688b92ad07a76',keccak256:'0x6c09090837ace0aefe6bfa24a3bc772d13a9775b7e3109c9fece534a0ce053a6'})
]);
const SPACINGS=Object.freeze([1,10,50,100,150,200,250]);
const registryReserved='0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e',metaReserved='0x1ddfec5058180c207f55bb77d95acdd0d8227868';
const zero='0x'+'0'.repeat(40);
const ABI=new Interface(['function decimals() view returns(uint8)','function tickSpacings() view returns(int24[])','function getPool(address,address) view returns(address)','function getPool(address,address,int24) view returns(address)']);
const V4=Object.freeze({prefix:'base-2026-12-31-v4-event-census-',manifestFile:'manifest.json',manifestSHA256:'966ee6c13a785ea827d0bbbed1fddbdf18a105ef8981f32503518caa25f1e2c8',resultGzipSHA256:'ac9937aace4a465d1d03eb61a616bb542aea6b935565328145f1bc191575e073',resultRawSHA256:'e8b854f6a3204d2a7ebbee1f3f21df7cf2e6ba543cd832d205c10d436aaeca83',journalGzipSHA256:'87f7f7f2c1524121ab19d75949a9f6ec0281bd9d69df4245d1a7cf2181cafec8',journalRawSHA256:'6151ad2108e467254d0c536396015286bd46bef64e87c81a3073dd46e0f521ba'});
const REG=Object.freeze({prefix:'base-2026-12-31-aero-new-registry-discovery-',manifestFile:'declaration.json',manifestSHA256:'447d232d0c391cd94f3d572a3364a7b0af59b2f5e1a89403c88d020b40d5f733',resultGzipSHA256:'8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62',resultRawSHA256:'c0c6e7da9eebda4656e9bdd7c1164251be80842a4aa40ace0eebf8bab16dfaf7',journalGzipSHA256:'72afecb8c045c8a92b194c4a4aa7caad41c17e0c260dcbab4e4f5e70c9ec0290',journalRawSHA256:'4440d9d139c53591bd18f1916558537c1f750590c53b8c2885145c114d714c25'});
const DOCS=Object.freeze({
 '../docs/AERO_TOKEN_REGISTRY_SCOPE.md':'89fff381df943a55d09e3be29de0abda11acaf6f28aedf8301be95b54452a817',
 '../docs/DEPTH_SOURCE_REVIEW.md':'dcdf1fa12e2f1ed1b29e4b2b68828f9254e1e121efe611fc8ad37a8722f62859',
 '../docs/AERO_UPGRADE_RESEARCH.md':'4233b6fc8e626873f657992063649fc98991382557143012cd9a43cc4c163c91',
 '../docs/AERO_NEW_REGISTRY_DISCOVERY_RESEARCH.md':'079255c5f6bbb413406e19b91ad5ac49c9be6593ab186560df2d1c9e262a593d',
 '../docs/evidence/base-2026-12-30-aero-sourcify-abi-reference.json':'ea2852c2efb83d9e1f8dc75999de0bf63aef69d381363c06fd5a31aeb64481b3'
});
const FALSE_FLAGS=Object.freeze({poolRuntimeVerified:false,registryMembershipVerified:false,sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,tokenSymbolVerified:false,feeContextVerified:false,hookSemanticsVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,currentVerified:false,quoteAttempted:false,candidateEligible:false,executable:false});
function headerCheck(raw){
 ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');
 let reconstructed;try{reconstructed=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}
 ok(reconstructed===h.hash,'header_reconstruction_mismatch');
}
function decode(fn,raw,words){
 ok(typeof raw==='string'&&raw.length===2+64*words&&/^0x[0-9a-f]+$/i.test(raw),'abi_invalid');
 try{const r=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,r))===lower(raw),'abi_noncanonical');return r}catch{throw Error('abi_invalid')}
}
function spacingObservation(raw){
 const [r]=decode('tickSpacings',raw,2+SPACINGS.length);
 ok(r.length===SPACINGS.length&&r.every(x=>x>0n&&x<2n**23n),'spacing_scope_changed');
 const original=r.map(Number),sorted=[...original].sort((a,b)=>a-b);
 ok(eq(sorted,SPACINGS),'spacing_scope_changed');
 return {original,sorted,count:r.length};
}
function codeFingerprint(raw){
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');
 const b=Buffer.from(raw.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak256:keccak256(raw)};
}
function readArchive(pin){
 const path=(f)=>'../docs/evidence/'+pin.prefix+f;
 const m=read(path(pin.manifestFile));
 ok(sha(m)===pin.manifestSHA256,'prior_archive_mismatch');
 function unpack(file,gzip,raw){const b=read(path(file));ok(b.length<=LIMITS.maxArchiveBytes&&sha(b)===gzip,'prior_archive_mismatch');const z=gunzipSync(b,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(z)===raw,'prior_archive_mismatch');return z}
 const b=unpack('result.json.gz',pin.resultGzipSHA256,pin.resultRawSHA256),j=unpack('journal.jsonl.gz',pin.journalGzipSHA256,pin.journalRawSHA256);
 const a=JSON.parse(b),lines=j.toString('utf8').trimEnd().split('\n').map(JSON.parse);
 ok(bytes(a).equals(b)&&journalBytes(lines).equals(j)&&eq(a.journal,lines),'prior_archive_noncanonical');
 return {a,j:lines,m:JSON.parse(m)};
}
let priorProof;
function checkPriorPins(){
 // Re-read all pinned bytes on every manifest construction; the expensive
 // semantic replay is cached only after immutable digest verification.
 for(const p of [V4,REG])for(const [filename,hash] of [[p.manifestFile,p.manifestSHA256],['result.json.gz',p.resultGzipSHA256],['journal.jsonl.gz',p.journalGzipSHA256]])ok(sha(read('../docs/evidence/'+p.prefix+filename))===hash,'prior_archive_mismatch');
 for(const [file,digest] of Object.entries(DOCS))ok(sha(read(file))===digest,'source_reference_changed');
 if(priorProof)return priorProof;
 const v=readArchive(V4),vq=replayV4(v.a,v.m,v.j);
 ok(vq.status==='observed_historical_v4_event_census'&&vq.failure===null&&vq.requests===109&&vq.projection.rangeEndpointsMatched,'prior_v4_unavailable');
 headerCheck(v.j.find(x=>x.role==='last_pre')?.result);headerCheck(v.j.find(x=>x.role==='last_post')?.result);
 const r=readArchive(REG);
 ok(r.a.status==='observed_registry_only'&&r.a.failure===null&&r.a.canonicalRecheckMatched&&r.a.coverage.allEnabledSlotsObserved&&r.a.requests===59&&r.a.declarationSHA256===REG.manifestSHA256,'prior_registry_unavailable');
 for(const role of ['pre_header','post_header']){
  const rr=r.j.find(x=>x.role===role),rh=rr?.result,p=r.a.head;
  ok(rr?.method==='eth_getBlockByNumber'&&eq(rr.params,['0x'+BigInt(p.number).toString(16),false])&&rh?.hash===p.hash&&rh.parentHash===p.parentHash&&BigInt(rh.number)===BigInt(p.number)&&BigInt(rh.timestamp)===BigInt(p.timestampSeconds)&&reconstructHeaderHash(rh)===p.hash,'prior_registry_header_mismatch');
 }
 const receiptHash=rr=>sha(Buffer.from(JSON.stringify({method:rr.method,params:rr.params,result:rr.result})));
 const sp=r.j.find(x=>x.role==='enabled_spacings');ok(sp&&sp.method==='eth_call'&&lower(sp.params[0].to)===FACTORIES[2].address&&sp.params[0].data===ABI.encodeFunctionData('tickSpacings')&&sp.params[1]===r.a.head.hash,'prior_spacing_scope_mismatch');
 const spDecoded=spacingObservation(sp.result);ok(eq(spDecoded.original,r.a.enabled.original)&&eq(spDecoded.sorted,r.a.enabled.sorted)&&sp.id===r.a.enabled.receiptJournalId&&receiptHash(sp)===r.a.enabled.receiptSHA256,'prior_spacing_mismatch');
 const factories=FACTORIES.map(f=>{
  const row=r.a.runtimes.find(x=>x.role===f.factoryRole),rr=r.j.find(x=>x.id===row?.receiptJournalId);
  ok(row&&row.address===f.address&&row.observedKeccak256===f.keccak256&&rr&&rr.role==='runtime'&&rr.method==='eth_getCode'&&lower(rr.params[0])===f.address&&rr.params[1]===r.a.head.hash&&receiptHash(rr)===row.receiptSHA256,'prior_factory_scope_mismatch');
  const fp=codeFingerprint(rr.result);ok(fp.keccak256===f.keccak256,'prior_factory_runtime_mismatch');
  return {...f,...fp,priorReceiptId:rr.id};
 });
 for(const t of TOKENS.slice(2)){ok(r.a.precision.some(x=>x.address===t.address&&x.decimals===t.expectedDecimals),'prior_precision_unavailable')}
 const depth=read('../docs/DEPTH_SOURCE_REVIEW.md').toString('utf8').toLowerCase(),up=read('../docs/AERO_UPGRADE_RESEARCH.md').toString('utf8').toLowerCase();
 ok(depth.includes(TOKENS[0].address)&&depth.includes(TOKENS[1].address)&&FACTORIES.every(f=>up.includes(f.address)),'source_scope_mismatch');
 const a=JSON.parse(read('../docs/evidence/base-2026-12-30-aero-sourcify-abi-reference.json'));
 for(const f of FACTORIES.slice(0,2)){
  const row=a.contracts.find(x=>x.role===f.factoryRole);ok(lower(row?.address)===f.address&&row.runtimeMatch==='match'&&row.selectedPublicABI.some(fn=>fn.name==='getPool'&&fn.inputs?.map(i=>i.type).join(',')==='address,address'&&fn.outputs?.map(i=>i.type).join(',')==='address'),'source_abi_mismatch');
 }
 ok(up.includes('tickspacings()')&&up.includes('getpool(address,address,int24)'),'source_cl_abi_mismatch');
 priorProof={factories,priorRegistryHead:r.a.head,priorSpacingReceiptId:sp.id};
 return priorProof;
}
const code=(to,role,meta)=>({role,method:'eth_getCode',params:[to,h.hash],...meta});
const call=(to,fn,args,role,meta={})=>({role,method:'eth_call',params:[{to,data:ABI.encodeFunctionData(fn,args)},h.hash],...meta});
const header=role=>({role,method:'eth_getBlockByNumber',params:[h.numberHex,false]});
function slots(){
 return TOKENS.slice(0,2).flatMap(t=>TOKENS.slice(2).flatMap(r=>FACTORIES.flatMap(f=>(f.factoryRole==='cl'?SPACINGS:[null]).map(n=>{
  const pair=t.tokenId+'/'+r.tokenId,addresses=[t.address,r.address].sort(),fn=n===null?'getPool(address,address)':'getPool(address,address,int24)';
  const meta={slotId:pair+'|'+f.factoryRole+(n===null?'':':'+n),pairId:pair,tokenId:t.tokenId,tokenAddress:t.address,referenceTokenId:r.tokenId,referenceTokenAddress:r.address,factoryRole:f.factoryRole,factoryAddress:f.address,tickSpacing:n};
  return call(f.address,fn,n===null?addresses:[...addresses,n],'lookup',meta);
 }))));
}
function schedule(){return [
 {role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
 ...FACTORIES.map(f=>code(f.address,'factory_code',{factoryRole:f.factoryRole})),
 ...TOKENS.map(t=>code(t.address,'token_code',{tokenId:t.tokenId})),
 ...TOKENS.map(t=>call(t.address,'decimals',[],'precision',{tokenId:t.tokenId})),
 call(FACTORIES[2].address,'tickSpacings',[],'enabled_spacings'),...slots(),header('post_header')
 ].map((s,i)=>({id:i+1,...s}));}
export function buildManifest(){
 const p=checkPriorPins(),requests=schedule();
 ok(requests.length===51&&requests.filter(x=>x.role==='lookup').length===36&&new Set(TOKENS.map(x=>x.address)).size===4,'fixed_scope_changed');
 return {schemaVersion:1,profile:'aero_address_qualified_registry_v1',purpose:'Fixed historical modern Aero lookup matrix with distinct legacy AERO same-factory address controls. Registry response, not pool identity or quote.',source:{historicalWindow:structuredClone(V4),priorModernRegistry:structuredClone(REG),priorModernRegistryHead:structuredClone(p.priorRegistryHead),priorEnabledSpacingReceiptId:p.priorSpacingReceiptId,sourceReferenceSHA256:structuredClone(DOCS),observerSHA256:sha(read('./aero-token-registry-observation.mjs')),runnerSHA256:sha(read('./aero-token-registry-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,head:structuredClone(h),provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),tokens:structuredClone(TOKENS),factories:structuredClone(p.factories),enabledSpacingScope:[...SPACINGS],requests,policy:'No economic selection or expansion: same modern factories for all four fixed address-pairs; old token is a separate address control, not old venues. Exact canonical current historical-header enabled set must agree with prior set. No retry. Withhold all qualified projection without full reconciliation.',...FALSE_FLAGS};
}
const codes=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','runtime_invalid','factory_runtime_mismatch','abi_invalid','precision_mismatch','spacing_scope_changed','pool_address_alias','invalid_pool_address','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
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
const datum=(s,key)=>Object.fromEntries(key.map(k=>[k,s[k]]));
const reserved=new Set([...TOKENS.map(x=>x.address),...FACTORIES.map(x=>x.address),registryReserved,metaReserved]);
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=51,'journal_scope');
 ok(validDate(startedAt)&&validDate(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const source=priorProof??checkPriorPins(),requests=schedule();
 const gates={chainMatched:false,preHeaderMatched:false,matchedFactoryCodes:0,observedTokenCodes:0,observedTokenPrecisions:0,enabledSpacingSetMatched:false,canonicalRecheckMatched:false};
 const factories=[],tokenMap=new Map(),lookups=[],seenPools=new Set();
 let enabled=null,failure=null,prev=null,rawLookups=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(validDate(r.startedAt)&&validDate(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   switch(s.role){
   case 'chain':ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;break;
   case 'pre_header':headerCheck(r.result);gates.preHeaderMatched=true;break;
   case 'post_header':headerCheck(r.result);gates.canonicalRecheckMatched=true;break;
   case 'factory_code':{
    const f=source.factories.find(x=>x.factoryRole===s.factoryRole),fp=codeFingerprint(r.result);
    ok(fp.bytes===f.bytes&&fp.sha256===f.sha256&&fp.keccak256===f.keccak256,'factory_runtime_mismatch');
    factories.push({factoryRole:f.factoryRole,address:f.address,priorReceiptId:f.priorReceiptId,...fp,receiptJournalId:s.id,priorRuntimeFingerprintMatched:true,sourceBytecodeEquivalence:false});gates.matchedFactoryCodes++;break;
   }
   case 'token_code':{
    const t=TOKENS.find(x=>x.tokenId===s.tokenId),fp=codeFingerprint(r.result);
    tokenMap.set(t.tokenId,{...t,runtime:fp,codeReceiptJournalId:s.id,decimals:null,precisionReceiptJournalId:null,tokenBehaviorVerified:false,tokenSymbolVerified:false,sourceBytecodeEquivalence:false});gates.observedTokenCodes++;break;
   }
   case 'precision':{
    const t=tokenMap.get(s.tokenId),[n]=decode('decimals',r.result,1);
    ok(t&&n>=0n&&n<=255n&&(t.expectedDecimals===null||n===BigInt(t.expectedDecimals)),'precision_mismatch');
    t.decimals=Number(n);t.precisionReceiptJournalId=s.id;gates.observedTokenPrecisions++;break;
   }
   case 'enabled_spacings':enabled={...spacingObservation(r.result),receiptJournalId:s.id};gates.enabledSpacingSetMatched=true;break;
   case 'lookup':{
    rawLookups++;const fn=s.tickSpacing===null?'getPool(address,address)':'getPool(address,address,int24)',[address]=decode(fn,r.result,1),pool=lower(address);
    ok(pool===zero||!reserved.has(pool),'invalid_pool_address');
    ok(pool===zero||!seenPools.has(pool),'pool_address_alias');
    if(pool!==zero)seenPools.add(pool);
    lookups.push({...datum(s,['slotId','pairId','tokenId','tokenAddress','referenceTokenId','referenceTokenAddress','factoryRole','factoryAddress','tickSpacing']),status:pool===zero?'zero_address_observed':'nonzero_factory_lookup_observed',poolAddress:pool===zero?null:pool,receiptJournalId:s.id,poolRuntimeVerified:false,registryMembershipVerified:false});break;
   }
   default:throw Error('fixed_scope_refused');
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'}}
 }
 const complete=!failure&&j.length===51&&gates.canonicalRecheckMatched&&gates.matchedFactoryCodes===3&&gates.observedTokenCodes===4&&gates.observedTokenPrecisions===4&&gates.enabledSpacingSetMatched&&lookups.length===36;
 if(!complete&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!complete&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 const nonzero=complete?lookups.filter(x=>x.poolAddress!==null).length:null;
 const perToken=complete?TOKENS.slice(0,2).map(t=>{
  const rows=lookups.filter(x=>x.tokenId===t.tokenId),present=rows.filter(x=>x.poolAddress!==null).length;
  return {tokenId:t.tokenId,address:t.address,plannedSlots:18,nonzeroLookupRows:present,zeroAddressRows:18-present};
 }):null;
 return {gates,failure,next:!complete&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:complete,plannedSlots:36,rawRetainedLookupSlots:rawLookups,reconciledSlots:complete?36:0,nonzeroLookupRows:nonzero,zeroAddressRows:complete?36-nonzero:null,perToken,lookups:complete?lookups:null,tokens:complete?TOKENS.map(t=>tokenMap.get(t.tokenId)):null,factories:complete?factories:null,enabledSpacings:complete?enabled:null}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_aero_address_qualified_registry',manifestSHA256:sha(bytes(m)),head:structuredClone(h),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_registry_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<51;i++){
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
