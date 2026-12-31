// New prospective historical Basic volatile triangle research with source-bounded per-pool fee overrides. No execution or unknown targets.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256,encodeBytes32String} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayIdentity} from './aero-token-pool-identity.mjs';
import {replay as replayRegistry} from './aero-token-registry-observation.mjs';
import {AERO_ABI,aeroQuoteSpecs,verifyAeroQuote} from './aero-cbbtc-cross-venue-plan.mjs';
import {volatileInputArithmetic} from './aero-volatile-arithmetic.mjs';
import {replay as replayFailedPredecessor} from './aero-token-basic-triangle.mjs';
export const PREFIX='base-2026-12-31-aero-token-basic-fee-aware-';
export const START='2026-12-31T10:10:00.000Z',END='2026-12-31T10:40:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:119,paceMs:535,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const h=Object.freeze({number:'77557033',numberHex:'0x49f6d29',hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'});


const PINS=Object.freeze({
 failed:Object.freeze({prefix:'base-2026-12-31-aero-token-basic-triangle-',manifestSHA:'beddbbcf77412eba544c31bc57c40660ce11fdb559d54920292ea1d467a25187',resultGzip:'10deef16d2bfb0e9e857e2385cff6b4f7c0eef26077f55ba4b4353ef77524fee',resultRaw:'c8bf23d3281a8c52b07ec4dc3af6d3e29e87b8671bbb3f9a8ce57fd74986490a',journalGzip:'f8019aaa0f8297d02b2a585313c6e6dcd66ec83a94663b26ab664466a3115364',journalRaw:'42cb540c8e7c2cb86f2e566c7f8b1b124ab94fa8d38d612c494ca058f69c58c5'}),
 identity:Object.freeze({prefix:'base-2026-12-31-aero-token-pool-identity-',manifestSHA:'335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860',resultGzip:'224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a',resultRaw:'3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e',journalGzip:'513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882',journalRaw:'de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a'}),
 registry:Object.freeze({prefix:'base-2026-12-31-aero-token-registry-',manifestSHA:'2a59a71d3b363e2aeab5682e31a6c2efe6bcbb72163698d66a43de208d0e86b7',resultGzip:'747dfd237c47e22bf3c9e85abcab958f5c26dbcb7fef28b3ddd8763445388449',resultRaw:'0c71b12c1204edc2da95b11f5f82e1718009daad3d26041ebaa88190f5193e3a',journalGzip:'440aa11e7da8b7f0bf57831d16bdb5eb80896c4609633c425624cffaedeb3d1d',journalRaw:'8a1d2bb956cf1d892b17b7504c2416e0cfc718a524046764c61b89a36af7a0e2'}),
 basic:Object.freeze({prefix:'base-2026-12-31-aero-basic-identity-stage-b-',manifestSHA:'2dd1c9045f9e6629c61f4ac5433ef26c7566572b38e77594db8ee9ec5bcc6e38',resultGzip:'c11ce25f0d60acb4c668affe3b451f1cdb9618e0dabee78d1beac546bca59cf4',resultRaw:'e84fa4e8fdfd3a7042462971da096eefca68e8bd09a91bc33d93a598a7247f6f',journalGzip:'0f34e69164c4eea9120e97a1991f6fab7c43974b1fab012ed5c0ec88f3d39996',journalRaw:'5216c4fe181f870975be902af9ea4cf035fa1f25d00510bea222b408473f8d34'}),
 priorParity:Object.freeze({prefix:'base-2026-12-31-aero-cbbtc-cross-venue-',manifestSHA:'3783355a615f15176e1e6f9fbe7af56aec1bdc8c9037f0968382e355f4837635',resultGzip:'131cf8e4bb24c1086b694c8788f41d92bc30547e3043cc47396ead59f7c12b12',resultRaw:'17559c1382cb05329239ba9c32f5dbaaf9227881036829a3c9b6440487547990',journalGzip:'57e3d83a31588e8e413569a9b133b368c7152e934a9127af6cfdce504c6e4b7c',journalRaw:'e7a0a058a768ce52dfbcff8abeaa12b61c0bfbb49b6171119ccb22593f1e862f'})
});
const DOCS=Object.freeze({'../docs/evidence/AERO_BASIC_VARIABLE_FEE_SOURCE_REFERENCE.json':'20048cb9df17f80312db25003da0f3c2d6b3e2c7ebb5a086fcae59c265936bb0','../docs/AERO_CBBTC_CROSS_VENUE_PLAN.md':'7fe869cfe89488d32303e9cd18c3fdf6ebc3cab5e0c5d08d9898ebcb0d9e9786','../docs/AERO_BASIC_IDENTITY_STAGE_B.md':'24f9aab36869cbce91c5542d5fbb98a0d0308211aee4596cf5b33f8902572503','./aero-cbbtc-cross-venue-plan.mjs':'f46681f112fd150c7e3bd21f9f3a2431eca7452ad2ea78fc53699bb327470380','./aero-volatile-arithmetic.mjs':'75bbae46d496dcf9cf5f74b43918b7141e0d9cf8f6d09b74b53a627adb114907'});
export function mapRawOverride(raw,verifiedDefault){ok(typeof raw==='bigint'&&typeof verifiedDefault==='bigint'&&verifiedDefault>=0n&&verifiedDefault<=1000n&&((raw>=0n&&raw<=300n)||raw===420n),'raw_override_mismatch'); return raw===0n?verifiedDefault:raw===420n?0n:raw;}
const ZERO='0x'+'0'.repeat(40),AERO='0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',WETH='0x4200000000000000000000000000000000000006';
const CONTRACTS=Object.freeze({factory:'0x8e6a9fcd1d638cc760ffba397605fe3355de76d2',implementation:'0x0526cf035c1156b5c598b0d3c2445e38af2e8bde',registry:'0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e',metaquoter:'0x1ddfec5058180c207f55bb77d95acdd0d8227868',feeModule:'0x7949de8d67e4f6b8509bdbb43ff0503af1247a7a',discountRegistry:'0xaa48aaef655fb7cd7acc04717f66022a4771a345'});
const EXPECTED_CONFIG=Object.freeze({factoryRegistry:CONTRACTS.registry,isPaused:false,defaultFee:'30',MAX_FEE:'2000',feeModule:CONTRACTS.feeModule,feeModuleGasLimit:'60000',discountRegistry:CONTRACTS.discountRegistry,mevTaxModule:ZERO,mevTaxModuleGasLimit:'15000'});
const MODELED=Object.freeze({loanFeeBps:'5',loanFeeBasis:'Illustrative historical reference from a different block; not same-header Aave observation',feeRounding:'conservative integer ceiling only',reserveUsdcUnits:'50000',reserveBasis:'Assumed $0.05 USDC reserve, not measured execution gas or entire actual costs'});
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,actualConsumedInputVerified:false,actualReceivedBalancesVerified:false,actualExecutionFeeVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false,atomicSettlementVerified:false,profitDetermined:false});
const STATIC_ABI=new Interface(['function getPool(address,address) view returns(address)','function isPool(address) view returns(bool)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function POOL_TYPE() view returns(bytes32)','function targetToFactory(address) view returns(address)','function factoryRegistry() view returns(address)','function isPaused() view returns(bool)','function defaultFee() view returns(uint256)','function MAX_FEE() view returns(uint256)','function feeModule() view returns(address)','function feeModuleGasLimit() view returns(uint32)','function discountRegistry() view returns(address)','function mevTaxModule() view returns(address)','function mevTaxModuleGasLimit() view returns(uint32)','function metadata() view returns(uint256,uint256,uint256,uint256,address,address)','function getReserves() view returns(uint256,uint256,uint256)','function balanceOf(address) view returns(uint256)','function customFee(address) view returns(uint24)']);
function fingerprint(raw){ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');const b=Buffer.from(raw.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak256:keccak256(raw)}}
function decode(iface,fn,raw){const f=iface.getFunction(fn);ok(typeof raw==='string'&&raw.length===2+64*f.outputs.length&&/^0x[0-9a-f]+$/i.test(raw),'abi_invalid');try{const v=iface.decodeFunctionResult(fn,raw);ok(lower(iface.encodeFunctionResult(fn,v))===lower(raw),'abi_noncanonical');return v}catch{throw Error('abi_invalid')}}
function headerCheck(raw){ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');let x;try{x=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(x===h.hash,'header_reconstruction_mismatch')}
const evidence=n=>read('../docs/evidence/'+n);
function unzip(b,g,r){ok(b.length<=LIMITS.maxArchiveBytes&&sha(b)===g,'prior_archive_mismatch');const x=gunzipSync(b,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(x)===r,'prior_archive_mismatch');return x}
function checkPins(){for(const p of Object.values(PINS))for(const [f,d] of [['manifest.json',p.manifestSHA],['result.json.gz',p.resultGzip],['journal.jsonl.gz',p.journalGzip]])ok(sha(evidence(p.prefix+f))===d,'prior_archive_mismatch');for(const [f,d] of Object.entries(DOCS))ok(sha(read(f))===d,'source_reference_changed')}
function archived(p){
 const raw=unzip(evidence(p.prefix+'result.json.gz'),p.resultGzip,p.resultRaw),jr=unzip(evidence(p.prefix+'journal.jsonl.gz'),p.journalGzip,p.journalRaw),a=JSON.parse(raw),m=JSON.parse(evidence(p.prefix+'manifest.json')),j=jr.toString('utf8').trimEnd().split('\n').map(JSON.parse);
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');return {a,m,j};
}
let priorProof;
function proof(){
 if(priorProof)return priorProof;
 checkPins();const i=archived(PINS.identity),r=archived(PINS.registry),b=archived(PINS.basic),q=archived(PINS.priorParity),f=archived(PINS.failed);
 const predecessor=replayFailedPredecessor(f.a,f.m,f.j),w=JSON.parse(read('../docs/evidence/AERO_BASIC_VARIABLE_FEE_SOURCE_REFERENCE.json'));
 ok(predecessor.status==='partial_or_unavailable'&&predecessor.requests===44&&eq(predecessor.failure,{id:44,role:'raw_override',reason:'raw_override_mismatch'})&&!predecessor.gates.canonicalRecheckMatched&&predecessor.projection.pools===null&&predecessor.projection.quotedRows===null&&eq(predecessor.head,h),'predecessor_scope_unverified');
 ok(w.feeModule.address===CONTRACTS.feeModule&&w.feeModule.immutableFactoryBinding.factory===CONTRACTS.factory&&w.feeModule.match==='match'&&w.feeModule.matchesPartialOrigin5Bytes&&w.feeModule.archivedRecompiledTransformationsMatch&&eq(w.head,h)&&w.partialPredecessor.manifestSHA256===PINS.failed.manifestSHA&&w.partialPredecessor.rawOrigin44.qualified===false&&w.partialPredecessor.rawOrigin44.raw===f.j[43].result&&w.partialPredecessor.rawOrigin44.decoded==='31'&&f.j[43].params[0].to===CONTRACTS.feeModule&&f.j[43].params[0].data===STATIC_ABI.encodeFunctionData('customFee',[w.partialPredecessor.rawOrigin44.pool]),'fee_source_unverified');
 const fp=fingerprint(f.j[4].result);ok(fp.bytes===w.feeModule.archivedRuntimeBytes&&fp.sha256===w.feeModule.archivedRuntimeSHA256&&fp.keccak256===w.feeModule.archivedRuntimeKeccak256,'fee_source_runtime_mismatch');
 const id=replayIdentity(i.a,i.m,i.j),reg=replayRegistry(r.a,r.m,r.j);
 ok(id.status==='observed_pool_identity_only'&&!id.failure&&id.requests===68&&id.projection.canonicalRecheckMatched&&id.projection.reconciledPools===8&&id.head.hash===h.hash&&reg.status==='observed_registry_only'&&!reg.failure&&reg.projection.canonicalRecheckMatched&&reg.head.hash===h.hash,'prior_identity_unavailable');
 headerCheck(i.j.find(x=>x.role==='pre_header')?.result);headerCheck(i.j.find(x=>x.role==='post_header')?.result);
 const tokens=[AERO,USDC,WETH].map(address=>{const t=reg.projection.tokens.find(x=>x.address===address);ok(t&&t.decimals===(address===USDC?6:18)&&t.runtime?.bytes>0,'prior_token_precision_changed');return {address,decimals:t.decimals,codeReceiptJournalId:t.codeReceiptJournalId,precisionReceiptJournalId:t.precisionReceiptJournalId,source:'actual_same_hash_registry_observation'}});
 const bf=b.a.factoryStates.volatile;
 ok(b.a.status==='observed_identity_only'&&b.a.canonicalRecheckMatched&&!b.a.failure&&b.a.requests===89&&bf&&bf.config.implementation.toLowerCase()===CONTRACTS.implementation&&Object.entries(EXPECTED_CONFIG).every(([k,v])=>(typeof v==='boolean'?bf.config[k]:typeof bf.config[k]==='string'?bf.config[k].toLowerCase():bf.config[k])===v),'prior_basic_context_unavailable');
 const sameFactory=id.projection.factories.find(x=>x.factoryRole==='volatile');
 ok(sameFactory?.factoryAddress===CONTRACTS.factory&&sameFactory.implementationAddress===CONTRACTS.implementation&&sameFactory.priorFactoryRuntimeFingerprint.keccak256===bf.runtime.factory.hash&&sameFactory.priorFactoryRuntimeFingerprint.bytes===bf.runtime.factory.bytes&&sameFactory.implementationRuntime.keccak256===bf.runtime.implementation.hash&&sameFactory.implementationRuntime.bytes===bf.runtime.implementation.bytes,'prior_same_head_volatile_runtime_mismatch');
 const dependencies=[['registry','registry_code'],['metaquoter','metaquoter_code'],['feeModule','published_fee_module_code'],['discountRegistry','published_discount_registry_code']].map(([name,role])=>{
  const rr=b.j.find(x=>x.role===role&&lower(x.params[0])===CONTRACTS[name]);ok(rr?.method==='eth_getCode'&&rr.params[1]===b.a.head.hash,'prior_dependency_unavailable');return {role:name,address:CONTRACTS[name],runtime:fingerprint(rr.result),priorReceiptId:rr.id,priorBlockHash:b.a.head.hash};
 });
 ok(dependencies.find(x=>x.role==='feeModule').runtime.keccak256===fp.keccak256&&dependencies.find(x=>x.role==='feeModule').runtime.sha256===fp.sha256,'fee_source_runtime_mismatch');
 const priorControl=b.a.pools.find(x=>lower(x.poolAddress)==='0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2');
 const priorControlCode=b.j.find(x=>x.role==='pool_code'&&lower(x.params[0])===lower(priorControl?.poolAddress));
 const expectedClone='0x363d3d373d3d3d363d73'+CONTRACTS.implementation.slice(2)+'5af43d82803e903d91602b57fd5bf3';
 ok(priorControl?.status==='observed_identity_only'&&lower(priorControl.factoryAddress)===CONTRACTS.factory&&eq(priorControl.tokenAddresses.map(lower),[WETH,USDC])&&lower(priorControlCode?.result)===expectedClone,'prior_control_identity_unavailable');
 const targets=[
  ['aero_usdc_volatile','0xf634058dc94e6bf8e828e27621320c423bc8b18e',[AERO,USDC],'volatile'],
  ['aero_weth_volatile','0xc04ba378e83ff61cdb542ee4da88e1241cc54e60',[AERO,WETH],'volatile'],
  ['weth_usdc_volatile','0x800eb395b577b234c5065c8e0ccb0f3a1401b2c2',[WETH,USDC],'volatile'],
  ['aero_weth_stable_control','0x39033ae7ed1e4f38c579f5e0691c0bfb3f915431',[AERO,WETH],'stable']
 ].map(([poolId,address,t,role])=>{
  const historical=id.projection.pools.find(x=>x.poolAddress===address);
  if(poolId==='weth_usdc_volatile')return {poolId,address,factoryRole:role,factoryAddress:CONTRACTS.factory,implementationAddress:CONTRACTS.implementation,token0:t[0],token1:t[1],expectedClone,identityEvidence:'older_control_requires_direct_recheck',priorIdentityReceiptId:priorControlCode.id,quoteEligible:true};
  ok(historical&&historical.factoryRole===role&&historical.isPool===true&&historical.observedToken0===t[0]&&historical.observedToken1===t[1]&&historical.cloneRuntime.bytes===45&&historical.poolType===(role==='stable'?'V2_STABLE':'V2_VOLATILE')&&historical.poolFactory===historical.factoryAddress,'prior_pool_identity_unavailable');
  return {poolId,address,factoryRole:role,factoryAddress:historical.factoryAddress,implementationAddress:historical.implementationAddress,token0:t[0],token1:t[1],expectedClone:historical.expectedClone,identityEvidence:'actual_same_hash_pool_identity',priorIdentityReceiptId:historical.cloneCodeReceiptId,quoteEligible:role==='volatile'};
 });
 // Re-use the prior exact approved six-view parity verifier on every actual
 // distinct Aero context; no generic V3 or stable arithmetic imported.
 ok(q.a.status==='observed_conditional_view_chains'&&q.a.canonicalRecheckMatched&&q.a.requests===143&&!q.a.failure&&q.a.coverage.conditionalQuotedRows===16&&q.a.coverage.uniqueAero===10,'prior_parity_unavailable');
 const previousPlan=q.m.plan,seen=new Set();
 for(const row of q.a.rows)for(const leg of row.legs.filter(l=>l.poolId===previousPlan.aeroContext.poolId)){
  const ids=leg.receiptIds,k=ids.join('|');if(seen.has(k))continue;seen.add(k);
  const specs=aeroQuoteSpecs(previousPlan,leg.tokenIn,leg.inputUnits),receipts=ids.map(n=>q.j.find(x=>x.id===n));
  ok(ids.length===6&&receipts.every((rr,k)=>rr?.method===specs[k].method&&eq(rr.params,specs[k].params)&&rr.role===specs[k].role),'prior_parity_receipt_mismatch');
  const verified=verifyAeroQuote(previousPlan,leg.tokenIn,leg.inputUnits,receipts.map(x=>x.result));ok(verified.outputUnits===leg.amountOutUnits,'prior_parity_receipt_mismatch');
 }
 ok(seen.size===10,'prior_parity_receipt_mismatch');
 priorProof={tokens,dependencies,pools:targets};return priorProof;
}
const code=(to,role,meta={})=>({role,method:'eth_getCode',params:[to,h.hash],...meta});
const call=(to,fn,args,role,meta={},iface=STATIC_ABI,from=false)=>({role,method:'eth_call',params:[{to,data:iface.encodeFunctionData(fn,args),...(from?{from:ZERO}:{})},h.hash],fn,...meta});
const header=role=>({role,method:'eth_getBlockByNumber',params:[h.numberHex,false]});
function fixed(p=proof()){
 const control=p.pools.find(x=>x.poolId==='weth_usdc_volatile'),tag={poolId:control.poolId},D=Object.fromEntries(p.dependencies.map(x=>[x.role,x]));
 return [{role:'chain',method:'eth_chainId',params:[]},header('pre_header'),
 code(D.registry.address,'code_registry'),code(D.metaquoter.address,'code_metaquoter'),code(D.feeModule.address,'code_fee_module'),code(D.discountRegistry.address,'code_discount_registry'),
 ...Object.keys(EXPECTED_CONFIG).map(fn=>call(CONTRACTS.factory,fn,[],'config_'+fn)),
 call(CONTRACTS.metaquoter,'factoryRegistry',[],'metaquoter_registry'),
 call(CONTRACTS.factory,'getPool',[control.token0,control.token1],'control_lookup',tag),code(control.address,'control_code',tag),call(CONTRACTS.factory,'isPool',[control.address],'control_membership',tag),
 ...[['factory','control_factory'],['token0','control_token0'],['token1','control_token1'],['POOL_TYPE','control_pool_type']].map(([fn,role])=>call(control.address,fn,[],role,tag)),
 ...p.pools.map(x=>call(CONTRACTS.registry,'targetToFactory',[x.address],'registry_membership',{poolId:x.poolId})),
 ...p.pools.flatMap(x=>[
  call(x.address,'metadata',[],'metadata',{poolId:x.poolId}),call(x.address,'getReserves',[],'reserves',{poolId:x.poolId}),
  call(x.token0,'balanceOf',[x.address],'balance0',{poolId:x.poolId}),call(x.token1,'balanceOf',[x.address],'balance1',{poolId:x.poolId})
 ]),
 ...p.pools.filter(x=>x.quoteEligible).map(x=>call(CONTRACTS.feeModule,'customFee',[x.address],'raw_override',{poolId:x.poolId}))
 ].map((s,i)=>({id:i+1,...s}));
}
const rowPlans=()=>['10000000','1000000000'].flatMap((principalUnits,i)=>[
 {rowId:(i?'1000':'10')+'_usdc_forward',principalUnits,poolIds:['aero_usdc_volatile','aero_weth_volatile','weth_usdc_volatile'],tokenOrder:[USDC,AERO,WETH,USDC]},
 {rowId:(i?'1000':'10')+'_usdc_reverse',principalUnits,poolIds:['weth_usdc_volatile','aero_weth_volatile','aero_usdc_volatile'],tokenOrder:[USDC,WETH,AERO,USDC]}
]);
export function buildManifest(){
 checkPins();const p=proof(),f=fixed(p),rows=rowPlans();ok(f.length===46&&rows.length===4&&46+4*3*6+1===119,'fixed_scope_changed');
 return {schemaVersion:1,profile:'aero_token_basic_variable_fee_triangle_v1',purpose:'New prospective four same-header historical Basic volatile view chains with source-bounded per-pool fee overrides and independently checked context; no stable/CL economics or execution.',source:{priorEvidence:structuredClone(PINS),sourceReferenceSHA256:structuredClone(DOCS),observerSHA256:sha(read('./aero-token-basic-fee-aware.mjs')),runnerSHA256:sha(read('./aero-token-basic-fee-aware-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,head:structuredClone(h),provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),contracts:structuredClone(CONTRACTS),expectedFactoryConfig:structuredClone(EXPECTED_CONFIG),dependencies:structuredClone(p.dependencies),tokens:structuredClone(p.tokens),pools:structuredClone(p.pools),fixedPreQuoteRequests:f,rows,postHeader:header('post_header'),quoteContext:{maxContexts:12,readsPerContext:6,feeRoles:['base_fee','direct_fee','metaquoter_fee','base_quote','total_quote','metaquoter_quote'],expectedBaseAndTotalBps:'per_pool_exact_source_mapped_raw_override',rawOverridePolicy:{ordinaryRange:[0,300],sentinel:420,rawZero:'verified_defaultFee',sentinel420:'zero',other:'reject'},maxGrossInputShareOfReserve:'1/10',expectedMevFeeBps:'0',expectedToxic:false,directQuoteFrom:ZERO,feeSenderArgument:ZERO,metaquoterFeeSenderArgument:CONTRACTS.metaquoter},modeledCosts:structuredClone(MODELED),policy:'Every next input from prior accepted six-context raw output. No retry or unknown target; unavailable reserve/arithmetic rows stay in denominator. Any provider/ABI/identity/fee/parity contradiction stops; all qualified market projection withheld without terminal header. Costs are explicit hypothetical scenarios, not actual net.',...FALSE_FLAGS};
}
const codes=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','runtime_invalid','dependency_runtime_mismatch','factory_config_mismatch','metaquoter_registry_mismatch','control_identity_mismatch','registry_membership_mismatch','abi_invalid','pool_metadata_mismatch','reserve_metadata_mismatch','reserve_timestamp_invalid','raw_override_mismatch','fee_context_mismatch','quote_parity_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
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


const quoteRoles=['base_fee','direct_fee','metaquoter_fee','base_quote','total_quote','metaquoter_quote'];
function quoteContext(row,leg,state,amount){
 const pool=state.find(x=>x.poolId===row.poolIds[leg]),tokenIn=row.tokenOrder[leg],tokenOut=row.tokenOrder[leg+1],i=tokenIn===pool.token0?0:1;
 ok(pool.quoteEligible&&[pool.token0,pool.token1].includes(tokenIn)&&[pool.token0,pool.token1].includes(tokenOut)&&tokenIn!==tokenOut,'fixed_scope_refused');
 const gross=BigInt(amount),r0=BigInt(pool.reserve0),r1=BigInt(pool.reserve1),math=volatileInputArithmetic({reserve0:r0,reserve1:r1,tokenInIndex:i,grossInput:gross,feeBps:BigInt(pool.mappedBaseFeeBps)});
 if(gross*10n>(i===0?r0:r1))return null;
 if(math.formulaOutputUnits===0n)return null;
 const args=sender=>[pool.address,sender,i===0?gross:0n,i===1?gross:0n,r0,r1],meta={rowId:row.rowId,legIndex:leg,inputUnits:String(gross),poolId:pool.poolId,tokenIn,tokenOut};
 const make=(to,fn,args,role,from=false)=>call(to,fn,args,role,meta,AERO_ABI,from);
 const specs=[make(CONTRACTS.factory,'getBaseFee',args(ZERO),'base_fee'),make(CONTRACTS.factory,'getFee',args(ZERO),'direct_fee'),make(CONTRACTS.factory,'getFee',args(CONTRACTS.metaquoter),'metaquoter_fee'),make(pool.address,'getAmountOut',[gross,tokenIn],'base_quote',true),make(pool.address,'getAmountOutWithTotalFee',[gross,tokenIn],'total_quote',true),make(CONTRACTS.metaquoter,'quoteExactInputSingleV2',[pool.address,tokenIn,gross],'metaquoter_quote',true)].map((s,contextIndex)=>({...s,contextIndex}));
 return {specs,meta,math,feeBps:BigInt(pool.mappedBaseFeeBps),rawOverride:pool.rawOverride,received:[],receipts:[]};
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=119,'journal_scope');
 ok(validDate(startedAt)&&validDate(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const p=proof(),pre=fixed(p),state=p.pools.map(x=>({...x,metadata:null,reserve0:null,reserve1:null,reserveTimestamp:null,balance0:null,balance1:null,rawOverride:null,mappedBaseFeeBps:null,status:'not_observed',receiptIds:{}})),
 rows=rowPlans().map(x=>({...x,status:'not_attempted',legs:[],reason:null,returnedUnits:null,grossConditionalUsdcUnits:null,modeledLoanFeeUsdcUnits:null,modeledAfterFeeUsdcUnits:null,modeledAfterFeeAndReserveUsdcUnits:null,actualConsumedInputVerified:false}));
 let rowIndex=0,context=null,failure=null,prev=null,preComplete=false,canonical=false,rawQuoteReads=0,verifiedContexts=0,rawStateReads=0;
 const gate={chainMatched:false,preHeaderMatched:false,dependencyCodesMatched:0,configFieldsMatched:0,metaquoterRegistryMatched:false,controlIdentityReadsMatched:0,registryMembershipReadsMatched:0,rawOverridesMatched:0,canonicalRecheckMatched:false};
 function finishState(){
  if(preComplete)return;preComplete=true;
  for(const x of state){
   ok(x.metadata&&x.reserve0!==null&&x.reserve1!==null&&x.balance0!==null&&x.balance1!==null&&(x.quoteEligible?x.rawOverride!==null&&x.mappedBaseFeeBps!==null:true),'fixed_scope_refused');
   if(x.reserve0!==x.balance0||x.reserve1!==x.balance1)x.status='unavailable_reserve_balance_mismatch';
   else if(BigInt(x.reserve0)===0n||BigInt(x.reserve1)===0n||BigInt(x.reserveTimestamp)===0n)x.status='unavailable_empty_or_uninitialized';
   else x.status=x.quoteEligible?'positive_matched_historical_reserve_views':'stable_control_reserve_views_only';
  }
 }
 function finishRow(row){
  const n=BigInt(row.principalUnits),ret=BigInt(row.legs.at(-1).amountOutUnits),gross=ret-n,fee=(n*5n+9999n)/10000n;
  Object.assign(row,{status:'conditional_historical_view_chain',returnedUnits:String(ret),grossConditionalUsdcUnits:String(gross),modeledLoanFeeUsdcUnits:String(fee),modeledAfterFeeUsdcUnits:String(gross-fee),modeledAfterFeeAndReserveUsdcUnits:String(gross-fee-50000n)});
 }
 function next(i){
  if(i<pre.length)return pre[i];if(canonical)return null;
  finishState();
  while(rowIndex<rows.length){
   const row=rows[rowIndex];
   if(row.legs.length===3){finishRow(row);rowIndex++;continue}
   if(!context){
    const blocked=row.poolIds.map(id=>state.find(x=>x.poolId===id)).filter(x=>x.status!=='positive_matched_historical_reserve_views');
    if(blocked.length){row.status='unavailable_state';row.reason=blocked.map(x=>({poolId:x.poolId,status:x.status}));rowIndex++;continue}
    const amount=row.legs.length?row.legs.at(-1).amountOutUnits:row.principalUnits;
    try{context=quoteContext(row,row.legs.length,state,amount)}catch{row.status='unavailable_arithmetic';row.reason='bounded_arithmetic_refused';rowIndex++;continue}
    if(!context){row.status='unavailable_arithmetic';row.reason='arithmetic_zero_output_or_input_share_limit';rowIndex++;continue}
    row.status='attempting';
   }
   return {id:i+1,...context.specs[context.received.length]};
  }
  return {id:i+1,...header('post_header')};
 }
 function applyFixed(s,raw){
  if(s.role==='chain'){ok(raw==='0x2105','wrong_chain');gate.chainMatched=true;return}
  if(s.role==='pre_header'){headerCheck(raw);gate.preHeaderMatched=true;return}
  if(s.role.startsWith('code_')){
   const d=p.dependencies.find(x=>x.address===s.params[0]);ok(d&&eq(fingerprint(raw),d.runtime),'dependency_runtime_mismatch');gate.dependencyCodesMatched++;return;
  }
  if(s.role==='control_code'){ok(lower(raw)===state.find(x=>x.poolId===s.poolId).expectedClone,'control_identity_mismatch');gate.controlIdentityReadsMatched++;return}
  const v=decode(STATIC_ABI,s.fn,raw),x=state.find(x=>x.poolId===s.poolId);
  if(s.role.startsWith('config_')){const expected=EXPECTED_CONFIG[s.fn],got=typeof v[0]==='boolean'?v[0]:typeof v[0]==='bigint'?String(v[0]):lower(v[0]);ok(got===expected,'factory_config_mismatch');gate.configFieldsMatched++;return}
  if(s.role==='metaquoter_registry'){ok(lower(v[0])===CONTRACTS.registry,'metaquoter_registry_mismatch');gate.metaquoterRegistryMatched=true;return}
  if(s.role.startsWith('control_')){
   const expected={control_lookup:x.address,control_membership:true,control_factory:x.factoryAddress,control_token0:x.token0,control_token1:x.token1,control_pool_type:lower(encodeBytes32String('V2_VOLATILE'))}[s.role];
   ok((typeof v[0]==='boolean'?v[0]:lower(v[0]))===expected,'control_identity_mismatch');gate.controlIdentityReadsMatched++;return
  }
  if(s.role==='registry_membership'){ok(lower(v[0])===x.factoryAddress,'registry_membership_mismatch');gate.registryMembershipReadsMatched++;x.receiptIds.registryMembership=s.id;return}
  if(s.role==='metadata'){
   const d0=p.tokens.find(t=>t.address===x.token0).decimals,d1=p.tokens.find(t=>t.address===x.token1).decimals;
   ok(v[0]===10n**BigInt(d0)&&v[1]===10n**BigInt(d1)&&lower(v[4])===x.token0&&lower(v[5])===x.token1,'pool_metadata_mismatch');x.metadata={scale0:String(v[0]),scale1:String(v[1]),reserve0:String(v[2]),reserve1:String(v[3])};rawStateReads++;
  }else if(s.role==='reserves'){
   ok(x.metadata.reserve0===String(v[0])&&x.metadata.reserve1===String(v[1]),'reserve_metadata_mismatch');
   ok(v[2]<=BigInt(h.timestamp)&&(v[2]!==0n||v[0]===0n&&v[1]===0n),'reserve_timestamp_invalid');
   x.reserve0=String(v[0]);x.reserve1=String(v[1]);x.reserveTimestamp=String(v[2]);rawStateReads++;
  }else if(s.role==='balance0'||s.role==='balance1'){x[s.role]=String(v[0]);rawStateReads++}
  else if(s.role==='raw_override'){ok(x.quoteEligible,'fixed_scope_refused');x.mappedBaseFeeBps=String(mapRawOverride(v[0],BigInt(EXPECTED_CONFIG.defaultFee)));x.rawOverride=String(v[0]);gate.rawOverridesMatched++}
  else throw Error('fixed_scope_refused');
  x.receiptIds[s.role]=s.id;
 }
 function applyQuote(s,raw){
  ok(context&&s.role===quoteRoles[context.received.length],'fixed_scope_refused');rawQuoteReads++;
  const v=decode(AERO_ABI,s.fn,raw);
  if(s.role==='base_fee')ok(v[0]===context.feeBps,'fee_context_mismatch');
  else if(s.role==='direct_fee'||s.role==='metaquoter_fee')ok(v[0]===context.feeBps&&v[1]===0n&&v[2]===false,'fee_context_mismatch');
  else ok(v[0]===context.math.formulaOutputUnits&&v[0]>0n,'quote_parity_mismatch');
  context.received.push(raw);context.receipts.push(s.id);
  if(context.received.length===6){
   const row=rows[rowIndex];row.legs.push({...context.meta,amountOutUnits:String(v[0]),feeUnits:String(context.math.feeUnits),rawOverride:context.rawOverride,mappedBaseFeeBps:String(context.feeBps),baseFeeBps:String(context.feeBps),totalFeeBps:String(context.feeBps),mevFeeBps:'0',toxic:false,receiptIds:context.receipts,status:'historical_read_only_context_parity',actualConsumedInputVerified:false});verifiedContexts++;context=null;
  }
 }
 for(let i=0;i<j.length;i++){
  const r=j[i],s=next(i),st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&s&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(validDate(r.startedAt)&&validDate(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{if(s.role==='post_header'){headerCheck(r.result);canonical=true;gate.canonicalRecheckMatched=true}else if(i<pre.length)applyFixed(s,r.result);else applyQuote(s,r.result)}catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'}}
 }
 let remaining=!failure&&!canonical?next(j.length):null;
 if(remaining&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes){failure={id:remaining.id,role:remaining.role,reason:'journal_archive_budget'};remaining=null}
 if(final&&remaining&&!failure){failure={id:remaining.id,role:remaining.role,reason:'fixed_acquisition_incomplete'};remaining=null}
 const qualified=canonical&&!failure,quoted=qualified?rows.filter(r=>r.status==='conditional_historical_view_chain'):null;
 const publicRows=qualified?rows:rowPlans().map(x=>({...x,status:'withheld_without_terminal_header',legs:[],reason:null,returnedUnits:null,grossConditionalUsdcUnits:null,modeledLoanFeeUsdcUnits:null,modeledAfterFeeUsdcUnits:null,modeledAfterFeeAndReserveUsdcUnits:null,actualConsumedInputVerified:false}));
 return {failure,next:remaining,gates:gate,projection:{canonicalRecheckMatched:qualified,plannedRows:4,plannedMaxQuoteReads:72,rawRetainedStateReads:rawStateReads,rawRetainedQuoteReads:rawQuoteReads,reconciledContexts:qualified?verifiedContexts:0,quotedRows:qualified?quoted.length:null,unavailableRows:qualified?4-quoted.length:null,grossPositiveRows:qualified?quoted.filter(r=>BigInt(r.grossConditionalUsdcUnits)>0n).length:null,modeledAfterFeeAndReservePositiveRows:qualified?quoted.filter(r=>BigInt(r.modeledAfterFeeAndReserveUsdcUnits)>0n).length:null,pools:qualified?state:null,rows:publicRows,modeledCosts:structuredClone(MODELED)}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture=false){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_aero_basic_variable_fee_conditional_triangle',manifestSHA256:sha(bytes(m)),head:structuredClone(h),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':r.projection.quotedRows?'observed_conditional_historical_triangles':'observed_state_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<119;i++){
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
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b;
}
