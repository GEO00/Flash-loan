// Fixed same-hash Basic identity/configuration observation only. No provider
// transport, CLI, quote math, execution, or runtime registry imports.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,getAddress,keccak256,ZeroAddress,encodeBytes32String} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(v,e)=>{if(!v)throw Error(e)},lower=a=>a.toLowerCase(),addr=a=>lower(getAddress(a)),Z=lower(ZeroAddress),bytes32=/^0x[0-9a-f]{64}$/;
const ZERO_HASH='0x'+'0'.repeat(64);
const dir=new URL('../docs/evidence/',import.meta.url);
const archiveRefs={
 'base-2026-12-30-aero-runtime-reference-declaration.json':'08f95f70f0c59abc5f429f6d40c03f6f1ff8f6912e4f80ce8a4031332056ebb0',
 'base-2026-12-30-aero-runtime-reference-result.json':'2e992e769c083e73fa2da69c8517b9b6d0183956dcad8a845f82b2522448c3cb',
 'base-2026-12-30-aero-sourcify-abi-reference.json':'ea2852c2efb83d9e1f8dc75999de0bf63aef69d381363c06fd5a31aeb64481b3',
 'base-2026-12-30-aero-volatile-config-result.json':'b4bed41490d8613ae7e81b2499caf0cabf228cc5ca2fb9a234cad60bb49d0816',
 'base-2026-12-30-aero-volatile-fee-reference-declaration.json':'125c4c225533dd24ba8f6a7cc122272cf64300d6e133c81bb7503b2b5a328e26',
 'base-2026-12-30-aero-volatile-fee-reference-result.json':'da999e74e8ba0c7ef9a0a6fb518e0d01f8ae4dc546d83c14bb87a156477e8e13',
 'base-2026-12-30-aero-volatile-fee-source-reference.json':'40b3a3988b9103dc9b425edcfd4250323a91c6779cfb9ccd13278225bc5e8130',
 'base-2026-12-30-aero-metaquoter-source-reference.json':'ffcdd1a6f66ebce6a754133389d1e20e23bae7ac52be8d1053b26a5e3ccc73c1',
 'base-2026-12-30-aero-volatile-parity-result.json':'516332b4a98e4fa81c246b1365b319f60a52193d56233b198f4746c0f25219eb'
};
const readRefs=()=>Object.fromEntries(Object.entries(archiveRefs).map(([name,h])=>{const b=readFileSync(new URL(name,dir));ensure(sha(b)===h,'prior_evidence_changed');return [name,JSON.parse(b)]}));
const refs=readRefs(),R=refs['base-2026-12-30-aero-runtime-reference-declaration.json'].contracts;
const config=refs['base-2026-12-30-aero-volatile-config-result.json'].result;
const fee=refs['base-2026-12-30-aero-volatile-fee-reference-declaration.json'].contracts;
const REG='0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e',META='0x1ddfec5058180c207f55bb77d95acdd0d8227868',DISC='0xaa48aaef655fb7cd7acc04717f66022a4771a345';
const expectedFactory=role=>{const d=R.find(r=>r.role===role);return {address:addr(d.address),hash:d.storedRuntimeKeccak256,bytes:d.runtimeBytes};};
const factories=['stable','volatile'].map(role=>({role,...expectedFactory(role),implementation:role==='stable'?'0xf525988f88b7d8b64631d86070fec5bfdc50c174':addr(fee[0].address),implementationExpectedHash:role==='stable'?null:fee[0].storedRuntimeKeccak256,implementationExpectedBytes:role==='stable'?null:fee[0].runtimeBytes,publishedFeeModule:role==='stable'?'0x0195fc76da986d66b2a468133a1be41e90893da6':addr(fee[1].address),feeModuleExpectedHash:role==='stable'?null:fee[1].storedRuntimeKeccak256,feeModuleExpectedBytes:role==='stable'?null:fee[1].runtimeBytes}));
const tokens=[{symbol:'USDC',address:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',decimals:6},{symbol:'EURC',address:'0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',decimals:6},{symbol:'USDbC',address:'0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',decimals:6},{symbol:'WETH',address:'0x4200000000000000000000000000000000000006',decimals:18},{symbol:'cbBTC',address:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',decimals:8}];
const pairNames=['USDC/EURC','USDC/USDbC','EURC/USDbC','USDC/WETH','USDC/cbBTC'];
const pairTokens=p=>p.split('/').map(s=>tokens.find(t=>t.symbol===s).address).sort();
const fixedStageASHA='8a919f487dc6021e474d449011286cf03232308dd6cd288de5104af37ea11a62',fixedStageASourceSHA='b9a682e2be350be3e2aa552ba81e19d2353d22a164f75064a702f5eb9ed8a850',fixedStageADeclarationSHA='447d232d0c391cd94f3d572a3364a7b0af59b2f5e1a89403c88d020b40d5f733';
const paceMs=525,minimumObservedPaceMs=520;
export const ABI=new Interface([
 'function decimals() view returns(uint8)','function balanceOf(address) view returns(uint256)',
 'function factoryRegistry() view returns(address)','function implementation() view returns(address)','function isPaused() view returns(bool)','function defaultFee() view returns(uint256)','function MAX_FEE() view returns(uint256)','function feeModule() view returns(address)','function feeModuleGasLimit() view returns(uint32)','function discountRegistry() view returns(address)','function mevTaxModule() view returns(address)','function mevTaxModuleGasLimit() view returns(uint32)',
 'function getPool(address,address) view returns(address)','function isPool(address) view returns(bool)','function targetToFactory(address) view returns(address)','function factory() view returns(address)','function POOL_TYPE() view returns(bytes32)','function token0() view returns(address)','function token1() view returns(address)','function metadata() view returns(uint256,uint256,uint256,uint256,address,address)','function getReserves() view returns(uint256,uint256,uint256)','function customFee(address) view returns(uint24)'
]);
const cfgFns=['factoryRegistry','implementation','isPaused','defaultFee','MAX_FEE','feeModule','feeModuleGasLimit','discountRegistry','mevTaxModule','mevTaxModuleGasLimit'];
const decode=(fn,x)=>{ensure(typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x),'abi_bytes_invalid');const f=ABI.getFunction(fn);ensure(x.length===2+64*f.outputs.length,'abi_length_invalid');let r;try{r=ABI.decodeFunctionResult(f,x);ensure(lower(ABI.encodeFunctionResult(f,r))===lower(x),'abi_noncanonical')}catch{throw Error('abi_invalid')}return r};
const clone=i=>'0x363d3d373d3d3d363d73'+i.slice(2)+'5af43d82803e903d91602b57fd5bf3';
const stateDigest=(x)=>sha(Buffer.from(JSON.stringify(x,null,2)+'\n'));
const sourceSHA=()=>sha(readFileSync(new URL('./aero-basic-identity-stage-b.mjs',import.meta.url)));
const runnerSHA=()=>sha(readFileSync(new URL('./aero-basic-identity-stage-b-runner.mjs',import.meta.url)));
const headerSHA=()=>sha(readFileSync(new URL('./header-log-bloom.mjs',import.meta.url)));
const headCheck=(h)=>ensure(h?.number==='77486951'&&h.hash==='0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb'&&bytes32.test(h.parentHash)&&h.parentHash!==ZERO_HASH&&Number.isSafeInteger(h.timestampSeconds),'head_scope');
const call=(h,to,fn,args=[],role=fn,extra={})=>({method:'eth_call',params:[{to:getAddress(to),data:ABI.encodeFunctionData(fn,args)},h.hash],fn,role,...extra});
const code=(h,to,role,extra={})=>({method:'eth_getCode',params:[getAddress(to),h.hash],role,...extra});
function plan(h,fs,rows){
 const header=(role)=>({method:'eth_getBlockByNumber',params:['0x'+BigInt(h.number).toString(16),false],role});
 const p=[{method:'eth_chainId',params:[],role:'chain'},header('pre_header'),code(h,REG,'registry_code'),code(h,META,'metaquoter_code'),call(h,META,'factoryRegistry',[],'metaquoter_registry'),...tokens.map(t=>call(h,t.address,'decimals',[],'precision',{token:t.symbol}))];
 for(const f of fs){const tag={factoryRole:f.role};p.push(code(h,f.address,'factory_code',tag),...cfgFns.map(fn=>call(h,f.address,fn,[],fn,tag)),code(h,f.implementation,'implementation_code',tag),code(h,f.publishedFeeModule,'published_fee_module_code',tag));}
 p.push(code(h,DISC,'published_discount_registry_code'));
 for(const r of rows){const f=fs.find(f=>f.role===r.factoryRole),tag={slotId:r.slotId};
  p.push(call(h,f.address,'getPool',r.tokenAddresses,'pair_lookup',tag),call(h,f.address,'isPool',[r.poolAddress],'factory_membership',tag),call(h,REG,'targetToFactory',[r.poolAddress],'registry_membership',tag),code(h,r.poolAddress,'pool_code',tag),...['factory','POOL_TYPE','token0','token1','metadata','getReserves'].map(fn=>call(h,r.poolAddress,fn,[],fn,tag)),...r.tokenAddresses.map((t,i)=>call(h,t,'balanceOf',[r.poolAddress],'token_balance',{...tag,tokenIndex:i})));
  if(f.role==='volatile')p.push(call(h,f.publishedFeeModule,'customFee',[r.poolAddress],'raw_published_volatile_fee_override',tag));
 }
 return [...p,header('post_header')];
}
function build(a,provenance,{fixture=false}={}){
 headCheck(a.head);ensure(a.schemaVersion===1&&a.status==='observed_registry_only'&&a.canonicalRecheckMatched===true&&a.coverage?.allEnabledSlotsObserved===true&&a.coverage?.basicPlannedSlots===10&&a.currentVerified===false&&a.candidateEligible===false&&a.executable===false,'stage_a_incomplete');
 ensure(fixture?a.sourceType==='synthetic_transport_fixture':a.sourceType==='historical_exact_hash_registry_discovery','stage_a_origin');
 ensure(a.precision.length===5&&tokens.every(t=>a.precision.some(x=>x.token===t.symbol&&x.address===t.address&&x.decimals===t.decimals)),'stage_a_precision');
 const expected={registry:config.registryRuntime.keccak256,metaquoter:expectedFactory('metaquoter').hash,...Object.fromEntries(factories.map(f=>[f.role,f.hash]))};
 for(const [role,hash] of Object.entries(expected))ensure(a.runtimes.some(r=>r.role===role&&r.observedKeccak256===hash&&r.priorFingerprintMatched===true),'stage_a_runtime');
 const slots=a.lookups.filter(r=>['stable','volatile'].includes(r.factoryRole));ensure(slots.length===10,'stage_a_basic_denominator');
 const all=pairNames.flatMap(pair=>factories.map(f=>{const rs=slots.filter(r=>r.pair===pair&&r.factoryRole===f.role);ensure(rs.length===1,'slot_duplicate');const r=rs[0];ensure(eq(r.tokenAddresses,pairTokens(pair))&&r.factoryAddress===f.address&&r.tickSpacing===null&&Number.isSafeInteger(r.receiptJournalId)&&bytes32.test('0x'+r.receiptSHA256),'slot_scope');
  ensure(r.status==='zero_address_observed'&&r.poolAddress===null||r.status==='nonzero_factory_lookup_observed'&&r.poolAddress!==Z&&addr(r.poolAddress)===r.poolAddress,'slot_status');
  return {slotId:pair+'|'+f.role,pair,role:pairNames.indexOf(pair)<3?'stable_triangle':'control',factoryRole:f.role,factoryAddress:f.address,tokenAddresses:r.tokenAddresses,stageAReceiptId:r.receiptJournalId,stageAReceiptSHA256:r.receiptSHA256,poolAddress:r.poolAddress};}));
 const selected=all.filter(r=>r.poolAddress!==null);ensure(new Set(selected.map(r=>r.poolAddress)).size===selected.length,'pool_alias');const reserved=[REG,META,DISC,...tokens.map(t=>t.address),...factories.flatMap(f=>[f.address,f.implementation,f.publishedFeeModule])];ensure(selected.every(r=>!reserved.includes(r.poolAddress)),'reserved_pool_alias');
 const active=factories.filter(f=>selected.some(r=>r.factoryRole===f.role)),requests=plan(a.head,active,selected);ensure(requests.length<=168,'request_cap');
 return {schemaVersion:1,purpose:'Same-hash fixed Basic registry/identity/configuration/reserve observations; no pricing or execution. All nonzero Basic slots selected; no economics filter.',fixture,head:a.head,chainId:8453,source:{...provenance,stageADeclarationSHA256:a.declarationSHA256,engineSHA256:sourceSHA(),runnerSHA256:runnerSHA(),headerSourceSHA256:headerSHA(),priorArchiveSHA256:archiveRefs},registry:REG,metaquoter:META,discountRegistryReference:DISC,tokens,factories:active,slots:all,selectedSlots:selected,coverage:{stableTrianglePlanned:6,controlPlanned:4,basicNonzero:selected.length,stableTriangleNonzero:selected.filter(r=>r.role==='stable_triangle').length,controlNonzero:selected.filter(r=>r.role==='control').length},requests,exactReadCap:requests.length,maximumPossibleReadCap:168,paceMs,minimumObservedPaceMs,quoteAttempted:false,feeContextVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};
}
// For test fixtures only. Real manifests must replay exact Stage A source.
export function buildFixtureManifest(a){return build(a,{stageAArchiveSHA256:stateDigest(a),stageASourceSHA256:null},{fixture:true});}
export async function buildManifest({archivePath,archiveSHA256,stageASourceSHA256}){
 ensure(archiveSHA256===fixedStageASHA&&stageASourceSHA256===fixedStageASourceSHA,'stage_a_fixed_digest_mismatch');
 const url=new URL('./aero-new-registry-discovery.mjs',import.meta.url);ensure(sha(readFileSync(url))===stageASourceSHA256,'stage_a_source_changed');const {readVerifiedEvidence}=await import(url);const a=await readVerifiedEvidence(archivePath,archiveSHA256);ensure(a.declarationSHA256===fixedStageADeclarationSHA,'stage_a_declaration_mismatch');
 return build(a,{stageAArchiveSHA256:archiveSHA256,stageASourceSHA256});
}
function fingerprint(raw,hash=null,bytes=null){ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');const observed=keccak256(raw),length=(raw.length-2)/2;ensure(hash===null||hash===observed,'runtime_hash_changed');ensure(bytes===null||bytes===length,'runtime_length_changed');return {hash:observed,bytes:length,priorFingerprintMatched:hash===null?null:true,sourceBytecodeEquivalence:false};}
export async function observe(rpc,{manifest,approvedManifestSHA256,stageASource,fixtureArchive,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 ensure(typeof rpc==='function'&&typeof wait==='function'&&typeof now==='function'&&typeof onJournal==='function','transport_required');ensure(approvedManifestSHA256===stateDigest(manifest)&&manifest.source.engineSHA256===sourceSHA()&&manifest.source.runnerSHA256===runnerSHA()&&manifest.source.headerSourceSHA256===headerSHA(),'manifest_not_approved_or_changed');
 ensure(eq(manifest.requests,plan(manifest.head,manifest.factories,manifest.selectedSlots))&&manifest.exactReadCap===manifest.requests.length&&manifest.exactReadCap<=168,'scope_changed');
 const regenerated=manifest.fixture?buildFixtureManifest(fixtureArchive):await buildManifest(stageASource);ensure(eq(regenerated,manifest),'manifest_regeneration_mismatch');
 // No network transport implementation in this research module.
 const j=[],started=now(),factoryStates={},pools=manifest.selectedSlots.map(r=>({...r,status:'not_attempted',data:{},blockers:[]}));let failure=null,canonical=false,active=null;
 const one=async spec=>{if(j.length)await wait(paceMs);const r={id:j.length+1,method:spec.method,params:spec.params,role:spec.role,startedAt:new Date(now()).toISOString()};ensure(!j.length||Date.parse(r.startedAt)-Date.parse(j.at(-1).finishedAt)>=minimumObservedPaceMs,'pace_violation');j.push(r);try{r.result=await rpc({jsonrpc:'2.0',id:r.id,method:r.method,params:r.params});return r;}catch(e){r.error=typeof e?.safeCode==='string'&&/^[a-z0-9_]{1,80}$/.test(e.safeCode)?e.safeCode:'transport_or_provider_error';throw Error(r.error);}finally{r.finishedAt=new Date(now()).toISOString();onJournal(r);}};
 try{for(const s of manifest.requests){active=s;const f=s.factoryRole?manifest.factories.find(x=>x.role===s.factoryRole):null,p=s.slotId?pools.find(x=>x.slotId===s.slotId):null;
  if(p&&p.status==='not_attempted')p.status='attempting';
  if(f&&!factoryStates[f.role])factoryStates[f.role]={role:f.role,config:{},runtime:{},blockers:[]};
  const fs=f?factoryStates[f.role]:null,r=await one(s),raw=r.result;
  if(s.role==='chain'){ensure(raw==='0x2105','wrong_chain');continue;}
  if(s.role==='pre_header'||s.role==='post_header'){ensure(raw.hash===manifest.head.hash&&raw.parentHash===manifest.head.parentHash&&BigInt(raw.number)===BigInt(manifest.head.number)&&BigInt(raw.timestamp)===BigInt(manifest.head.timestampSeconds)&&reconstructHeaderHash(raw)===raw.hash,'canonical_header_mismatch');if(s.role==='post_header')canonical=true;continue;}
  if(s.role==='registry_code'){fingerprint(raw,config.registryRuntime.keccak256,config.registryRuntime.bytes);continue;}
  if(s.role==='metaquoter_code'){const q=expectedFactory('metaquoter');fingerprint(raw,q.hash,q.bytes);continue;}
  if(s.role==='published_discount_registry_code'){fingerprint(raw);continue;}
  if(s.role==='factory_code'){fs.runtime.factory=fingerprint(raw,f.hash,f.bytes);continue;}
  if(s.role==='implementation_code'){fs.runtime.implementation=fingerprint(raw,f.implementationExpectedHash,f.implementationExpectedBytes);if(!f.implementationExpectedHash)fs.blockers.push('stable_implementation_source_runtime_unverified');continue;}
  if(s.role==='published_fee_module_code'){fs.runtime.publishedFeeModule=fingerprint(raw,f.feeModuleExpectedHash,f.feeModuleExpectedBytes);if(!f.feeModuleExpectedHash)fs.blockers.push('stable_fee_module_source_runtime_unverified');continue;}
  if(s.role==='pool_code'){p.data.runtime=fingerprint(raw);ensure(lower(raw)===clone(manifest.factories.find(x=>x.role===p.factoryRole).implementation),'pool_clone_mismatch');continue;}
  const values=decode(s.fn,raw),v=values[0];
  if(s.role==='precision'){ensure(v===BigInt(tokens.find(t=>t.symbol===s.token).decimals),'precision_mismatch');continue;}
  if(s.role==='metaquoter_registry'){ensure(addr(v)===REG,'metaquoter_registry_mismatch');continue;}
  if(fs){fs.config[s.role]=typeof v==='bigint'?String(v):typeof v==='string'?addr(v):v;
   if(s.role==='factoryRegistry')ensure(addr(v)===REG,'factory_registry_mismatch');
   if(s.role==='implementation')ensure(addr(v)===f.implementation,'factory_implementation_mismatch');
   if(s.role==='feeModule'&&addr(v)!==f.publishedFeeModule)fs.blockers.push('configured_fee_module_not_published_reference');
   if(s.role==='discountRegistry'&&addr(v)!==DISC)fs.blockers.push('configured_discount_registry_not_published_reference');
   if(s.role==='mevTaxModule'&&addr(v)!==Z)fs.blockers.push('nonzero_mev_module_unreviewed');
   if(s.role==='isPaused'&&v===true)fs.blockers.push('factory_paused');
   if(s.role==='MAX_FEE')ensure(BigInt(fs.config.defaultFee)<=v&&v<=10000n,'fee_configuration_invalid');
   continue;
  }
  ensure(p,'unexpected_observation');const pf=manifest.factories.find(x=>x.role===p.factoryRole),cfg=factoryStates[p.factoryRole];
  switch(s.role){
   case 'pair_lookup':ensure(addr(v)===p.poolAddress,'pair_lookup_changed');break;
   case 'factory_membership':ensure(v===true,'pool_membership_false');break;
   case 'registry_membership':case 'factory':ensure(addr(v)===p.factoryAddress,'pool_factory_binding_mismatch');break;
   case 'POOL_TYPE':p.data.poolTypeRaw=v; if(p.factoryRole==='volatile')ensure(v===encodeBytes32String('V2_VOLATILE'),'volatile_pool_type_mismatch');else p.blockers.push('stable_pool_type_semantics_unverified');break;
   case 'token0':case 'token1':ensure(addr(v)===p.tokenAddresses[s.role==='token0'?0:1],'pool_token_mismatch');break;
   case 'metadata':{const [d0,d1,r0,r1,t0,t1]=values;ensure(addr(t0)===p.tokenAddresses[0]&&addr(t1)===p.tokenAddresses[1]&&d0===10n**BigInt(tokens.find(t=>t.address===addr(t0)).decimals)&&d1===10n**BigInt(tokens.find(t=>t.address===addr(t1)).decimals),'metadata_token_scale_mismatch');p.data.metadata={scale0:String(d0),scale1:String(d1),reserve0:String(r0),reserve1:String(r1)};break;}
   case 'getReserves':{const [r0,r1,t]=values;ensure(String(r0)===p.data.metadata.reserve0&&String(r1)===p.data.metadata.reserve1&&t<=BigInt(manifest.head.timestampSeconds),'stored_reserve_mismatch');p.data.reserves={reserve0:String(r0),reserve1:String(r1),lastTimestamp:String(t)};if(r0===0n||r1===0n||t===0n)p.blockers.push('empty_or_uninitialized_reserves');break;}
   case 'token_balance':p.data.balances??=[];p.data.balances[s.tokenIndex]=String(v);if(v!==BigInt(p.data.reserves['reserve'+s.tokenIndex]))p.blockers.push('stored_reserve_actual_balance_differ');if(s.tokenIndex===1&&p.factoryRole==='stable')p.status='observed_identity_only';break;
   case 'raw_published_volatile_fee_override':ensure(v<=300n||v===420n,'published_override_out_of_source_bounds');p.data.publishedModuleRawOverride=String(v);p.data.overrideAppliesToActiveConfiguration=cfg.config.feeModule===pf.publishedFeeModule; p.status='observed_identity_only';break;
   default:throw Error('unexpected_observation');
  }
  }
 }catch(e){failure={role:active?.role??null,slotId:active?.slotId??null,reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'validation_error'};}
 for(const p of pools){if(!canonical&&p.status!=='not_attempted'){p.rawStatus=p.status;p.status='withheld_no_canonical_recheck';}p.blockers.push(...(factoryStates[p.factoryRole]?.blockers??[]),'effective_fee_not_observed','consumed_input_not_verified','no_quote_or_execution_admission');p.currentVerified=false;p.executable=false;p.candidateEligible=false;}
 return {schemaVersion:1,sourceType:manifest.fixture?'synthetic_transport_fixture':'historical_basic_identity_only',manifestSHA256:approvedManifestSHA256,head:manifest.head,startedAt:new Date(started).toISOString(),finishedAt:new Date(now()).toISOString(),status:canonical&&!failure?'observed_identity_only':'partial_or_unavailable',canonicalRecheckMatched:canonical,failure,requests:j.length,factoryStates,pools,journal:j,quoteAttempted:false,feeContextVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};
}
export const manifestSHA256=stateDigest;

export async function replayEvidence(a,manifest,{stageASource,fixtureArchive}={}){
 ensure(a.manifestSHA256===stateDigest(manifest)&&a.requests===a.journal.length&&a.requests<=manifest.exactReadCap&&a.currentVerified===false&&a.executable===false&&a.candidateEligible===false,'archive_scope_mismatch');
 let i=0,clock=Date.parse(a.startedAt),last=null,invalid=false;
 const b=await observe(async req=>{const r=a.journal[i++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params)&&r.role===manifest.requests[req.id-1].role,'journal_scope_mismatch');const s=Date.parse(r.startedAt),e=Date.parse(r.finishedAt);ensure(Number.isFinite(s)&&Number.isFinite(e)&&e>=s&&s>=Date.parse(a.startedAt)&&e<=Date.parse(a.finishedAt)&&(last===null||s-last>=minimumObservedPaceMs),'journal_time_mismatch');last=e;ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z0-9_]{1,80}$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=600000,'journal_result_invalid');}catch{invalid=true;throw Error('journal_invalid');}if(r.error)throw Object.assign(Error(r.error),{safeCode:r.error});return r.result;},{manifest,approvedManifestSHA256:a.manifestSHA256,stageASource,fixtureArchive,wait:async()=>{clock+=paceMs},now:()=>clock});
 ensure(!invalid&&i===a.journal.length&&['sourceType','head','status','canonicalRecheckMatched','failure','requests','factoryStates','pools','quoteAttempted','feeContextVerified','sourceBytecodeEquivalence','currentVerified','candidateEligible','executable'].every(k=>eq(a[k],b[k])),'replay_mismatch');return b;
}
