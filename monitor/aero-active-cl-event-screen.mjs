// Fixed event-centered two-head raw CL state screen. No quote, active hook
// dispatch, token transfer, intra-block state, effective fee or executable claim.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replay as replayActivity,normalizeRange} from './aero-token-pool-activity.mjs';
import {replay as replayIdentity} from './aero-token-pool-identity.mjs';
import {replay as replayActive} from './aero-active-cl-state.mjs';
import {replay as replayUni} from './weth-usdc-lowfee-control-state.mjs';
import {marginalRatio} from './active-cl-hydrex-marginal.mjs';

export const PREFIX='base-2026-12-31-aero-active-cl-event-screen-';
export const START='2026-12-31T10:30:00.000Z',END='2026-12-31T10:55:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:85,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const hash=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)&&!/^0x0{64}$/i.test(s);
const address=s=>typeof s==='string'&&/^0x[0-9a-f]{40}$/i.test(s);
const quantity=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(x);
const read=n=>readFileSync(new URL(n,import.meta.url));
const EVENT=Object.freeze({number:'77556242',numberHex:'0x49f6a12',hash:'0xe892439d850f2a7aed242fe84fef5d157607c66ec44e1eea7cc59517d8aa90a0',timestamp:'0x6b360238'});
const PARENT=Object.freeze({number:'77556241',numberHex:'0x49f6a11',hash:null,binding:'reconstructed_event_parentHash'});
const LAST_HASH='0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e';
const AERO='0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',WETH='0x4200000000000000000000000000000000000006',ZERO='0x'+'0'.repeat(40);
const CONTRACTS=Object.freeze({aeroFactory:'0x9cb220581b91b0c83223012fe69688b92ad07a76',aeroImplementation:'0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8',hook:'0xc0ed888afe87ed1acf01d9f19bb850159e3ce434',uniFactory:'0x33128a8fc17869897dce68ed026d694621f6fdfd'});
const POOL_SCOPE=Object.freeze([
 Object.freeze({poolId:'aero_usdc_cl100',address:'0x422df9aa896e883c9cdcbad309c0785b7364a1cf',factory:CONTRACTS.aeroFactory,token0:AERO,token1:USDC,tickSpacing:100,venue:'aero-cl'}),
 Object.freeze({poolId:'aero_weth_cl200',address:'0xc85d5cb72d1aad6f152a8decad228ae4a59ac9b3',factory:CONTRACTS.aeroFactory,token0:AERO,token1:WETH,tickSpacing:200,venue:'aero-cl'}),
 Object.freeze({poolId:'weth_usdc_uni100',address:'0xb4cb800910b228ed3d0834cf79d697127bbb00e5',factory:CONTRACTS.uniFactory,token0:WETH,token1:USDC,tickSpacing:1,feePips:100,venue:'uniswap-v3'})
]);
const ANCHORS=Object.freeze([
 Object.freeze({poolAddress:POOL_SCOPE[0].address,transactionHash:'0x09632cd1bff0d462a3b91381e81e814af746c3f3bdeddb54b27fa3331179b6ea',transactionIndex:'2',logIndex:'2',referenceDeltaUnits:'-1603415205'}),
 Object.freeze({poolAddress:POOL_SCOPE[1].address,transactionHash:'0x084c24ed49be3db46654c50bb537f3953440f3d2d0140e7f1056b60ccd829ba2',transactionIndex:'3',logIndex:'5',referenceDeltaUnits:'-3831447635521324466'})
]);
const PINS=Object.freeze({
 active:Object.freeze({prefix:'base-2026-12-31-aero-active-cl-state-',manifest:'7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85',rg:'48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7',rr:'f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447',jg:'f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f',jr:'0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4'}),
 activity:Object.freeze({prefix:'base-2026-12-31-aero-token-pool-activity-',manifest:'fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c',rg:'3abf2591baddb693bb05772206fb719e6720b53f674888fa337e141043e17fa8',rr:'8dd76f0dc30a824f618d155c7023f0ba7e209618fa6ad111e84c84d823b4d00f',jg:'be5fa5f22ee3d1c57fd84c40b11187a5e424e5ce3269b40db122a7159a88eea1',jr:'26782499c311cc9a8e2fba912d920309afde14b5799c6ba84b566d1ba67b4d39'}),
 identity:Object.freeze({prefix:'base-2026-12-31-aero-token-pool-identity-',manifest:'335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860',rg:'224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a',rr:'3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e',jg:'513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882',jr:'de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a'}),
 uni:Object.freeze({prefix:'base-2026-12-31-weth-usdc-lowfee-control-state-',manifest:'12ea2a64fa2265ac5d48775809dcce3c3a44fb2adcf339a234c47a7f91f8cdef',rg:'f0171704ebedce5bef15be56b7e51907c183ff0023cc3c53615292da7a76fb70',rr:'10d408cb181d210d5c2ca7c4043690c7626e5837034dd72221d1ba3e724a43ad',jg:'1f7de5e01b21c7c06e654d78c2efc320a5c3cde37c465585a51b12039bf34e5a',jr:'fb1774df37497d72810de34a1c78aaf1bc5aac260704de9e3b339a100e4ffced'})
});
const SOURCE_PINS=Object.freeze({
 '../docs/evidence/AERO_TOKEN_POOL_SOURCE_REFERENCE.json':'811c0bbbd1a4a3568b3dbfdc8f45948357cef812e7327a57114a486dd1f59953',
 '../docs/evidence/base-2026-12-31-aero-cl-linked-library-hook-source.json':'f13493f735a4e345b1d75525c0dcafcd1d166a4402f6dc598ac521a4a822a5ca',
 '../docs/AERO_CL_EVENT_CONTEXT_AND_FEE_EVIDENCE.md':'1fb3c4141bd25250439af4f62f86e5f1370dcba66bfa86172df68b443447055b',
 '../docs/V3_SHOCK_SOURCE_PROVENANCE.md':'8f7f080b9fa0d39ccf6dd303ea1deb5e04ed80bb0533e398187e179869ff864c',
 './active-cl-hydrex-marginal.mjs':'0c14e709c6c81f85792db71a7e94806611316f28f0605f761c82b2bb40890316'
});
const ABI=new Interface(['function poolImplementation() view returns(address)','function defaultSwapHook() view returns(address)','function poolSwapHook(address) view returns(address)','function getPoolSwapHook(address) view returns(address)','function FACTORY() view returns(address)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function tickSpacing() view returns(int24)','function fee() view returns(uint24)','function liquidity() view returns(uint128)','function getPool(address,address,uint24) view returns(address)','function dynamicFeeConfig(address) view returns(uint24,uint24,uint64,bool,uint24)','function blockFee(address,uint256) view returns(uint256)']);
const AERO_SLOT=new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,bool)']);
const UNI_SLOT=new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']);
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionTrieInclusionIndependentlyVerified:false,receiptTrieInclusionIndependentlyVerified:false,intermediateTransactionStateVerified:false,intraBlockOrderingBeyondSelectedReceiptsVerified:false,synchronizedSelectedEventPricesVerified:false,tokenBehaviorVerified:false,actualTransfersVerified:false,activeHookDispatchInvoked:false,linkedLibraryAtTheseHeadsVerified:false,discountRegistryAtTheseHeadsVerified:false,feeContextVerified:false,effectiveFeeVerified:false,usableDepthVerified:false,finiteSizeVerified:false,quoteAttempted:false,loanAvailability:'unknown',currentVerified:false,candidateEligible:false,profitDetermined:false,executable:false});
const evidence=n=>read('../docs/evidence/'+n);
function checkPins(){for(const p of Object.values(PINS))for(const [f,d] of [['manifest.json',p.manifest],['result.json.gz',p.rg],['journal.jsonl.gz',p.jg]])ok(sha(evidence(p.prefix+f))===d,'prior_archive_mismatch');for(const [f,d] of Object.entries(SOURCE_PINS))ok(sha(read(f))===d,'source_reference_changed')}
function archived(p){
 const mraw=evidence(p.prefix+'manifest.json'),z=evidence(p.prefix+'result.json.gz'),jz=evidence(p.prefix+'journal.jsonl.gz');
 const unpack=(b,d)=>{ok(b.length<=LIMITS.maxArchiveBytes,'prior_archive_cap');const x=gunzipSync(b,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(x)===d,'prior_archive_mismatch');return x};
 const raw=unpack(z,p.rr),jr=unpack(jz,p.jr),a=JSON.parse(raw),m=JSON.parse(mraw),j=jr.toString().trimEnd().split('\n').map(JSON.parse);
 ok(bytes(m).equals(mraw)&&bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');return {a,m,j};
}
function fingerprint(raw){ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154,'runtime_invalid');const b=Buffer.from(raw.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak256:keccak256(raw)}}
let priorProof;
function proof(){
 if(priorProof)return priorProof;
 checkPins();const R=Object.fromEntries(Object.entries(PINS).map(([k,v])=>[k,archived(v)]));
 const a=replayActivity(R.activity.a,R.activity.m,R.activity.j),i=replayIdentity(R.identity.a,R.identity.m,R.identity.j),s=replayActive(R.active.a,R.active.m,R.active.j),u=replayUni(R.uni.a,R.uni.m,R.uni.j);
 ok(a.status==='observed_historical_aero_pool_activity'&&a.requests===105&&a.failure===null&&a.gates.rangeEndpointsMatched&&a.projection.returnedSwapLogs===153&&a.endpoints.last.hash===LAST_HASH,'prior_activity_unavailable');
 ok(i.status==='observed_pool_identity_only'&&i.requests===68&&i.failure===null&&i.projection.canonicalRecheckMatched&&i.projection.reconciledPools===8&&i.head.hash===LAST_HASH,'prior_identity_unavailable');
 ok(s.status==='observed_raw_state_and_configuration_only'&&s.requests===25&&s.failure===null&&s.canonicalRecheckMatched&&s.head.hash===LAST_HASH&&s.projection.observedRawGetters===19,'prior_active_state_unavailable');
 ok(u.status==='observed_historical_lowfee_control_state_only'&&u.requests===26&&u.failure===null&&u.projection.canonicalRecheckMatched&&u.head.hash===LAST_HASH,'prior_uni_state_unavailable');
 const selectedEvents=ANCHORS.map((k,n)=>{
  const pool=a.projection.perPool.find(x=>x.poolAddress===k.poolAddress),winner=a.projection.perPool.filter(x=>x.pairId===pool.pairId&&x.factoryRole==='cl').sort((x,y)=>y.classifiedSwaps-x.classifiedSwaps||x.poolAddress.localeCompare(y.poolAddress))[0];
  const anchor=pool.selectedAnchor;
  ok(winner.poolAddress===k.poolAddress&&pool.classifiedSwaps===(n?47:94)&&anchor.blockNumber===EVENT.number&&anchor.blockHash===EVENT.hash&&Object.entries(k).every(([x,y])=>anchor[x]===y),'anchor_selection_mismatch');
  const range=R.activity.j.find(x=>x.id===24),rows=range?.result;
  ok(range?.role==='range'&&Array.isArray(rows),'anchor_receipt_unavailable');
  const raw=rows.filter(x=>x.transactionHash===k.transactionHash&&BigInt(x.logIndex)===BigInt(k.logIndex));
  ok(raw.length===1&&raw[0].address===k.poolAddress&&raw[0].blockHash===EVENT.hash&&raw[0].blockTimestamp===EVENT.timestamp&&raw[0].removed===false,'anchor_receipt_mismatch');
  const decoded=normalizeRange(raw,Number(BigInt(range.params[0].fromBlock)),Number(BigInt(range.params[0].toBlock)))[0];
  ok(decoded.blockNumber===EVENT.number&&decoded.transactionIndex===k.transactionIndex&&decoded.referenceDeltaUnits===k.referenceDeltaUnits,'anchor_receipt_mismatch');
  return {...k,blockNumber:EVENT.number,blockHash:EVENT.hash,topics:decoded.topics,data:decoded.data,eventFields:decoded.fields,priorRangeReceiptId:range.id};
 });
 const f=i.projection.factories.find(x=>x.factoryRole==='cl');
 ok(f?.factoryAddress===CONTRACTS.aeroFactory&&f.implementationAddress===CONTRACTS.aeroImplementation&&i.projection.clDefaultHook.address===CONTRACTS.hook,'prior_factory_mismatch');
 const poolProof=POOL_SCOPE.slice(0,2).map(p=>{
  const row=i.projection.pools.find(x=>x.poolAddress===p.address),active=s.projection.selectedPools.find(x=>x.poolAddress===p.address);
  ok(row&&active&&row.isPool===true&&row.poolFactory===p.factory&&row.observedToken0===p.token0&&row.observedToken1===p.token1&&row.observedTickSpacing===p.tickSpacing&&row.rawHook===ZERO&&row.resolvedHook===CONTRACTS.hook&&row.cloneRuntime.bytes===45&&active.rawHook===ZERO&&active.resolvedHook===CONTRACTS.hook,'prior_aero_pool_mismatch');
  return {...p,expectedClone:row.expectedClone,cloneFingerprint:row.cloneRuntime,priorCloneReceiptId:row.cloneCodeReceiptId};
 });
 const up=u.projection.rows.find(x=>x.venue==='uniswap-v3'),uni=POOL_SCOPE[2];
 ok(up?.poolId===uni.address&&up.factory===uni.factory&&up.token0===WETH&&up.token1===USDC&&up.tickSpacing===1&&up.feePips===100&&up.runtime.priorRuntimeFingerprintMatched&&up.standardMarginalInputsPresent,'prior_uni_pool_mismatch');
 const runtimeFrom=(archive,receiptId,address,expected,role)=>{
  const q=archive.j.find(x=>x.id===receiptId);ok(q?.method==='eth_getCode'&&lower(q.params[0])===address&&q.params[1]===LAST_HASH,'prior_code_receipt_mismatch');
  const fp=fingerprint(q.result);ok(fp.bytes===expected.bytes&&fp.sha256===expected.sha256&&fp.keccak256===expected.keccak256,'prior_runtime_fingerprint_mismatch');
  return {codeRole:role,address,...fp,priorReceiptId:q.id};
 };
 // Aero factory runtime was directly observed in the prior same-head token
 // registry, and the replayed identity binds that exact fingerprint.
 const factoryFP=f.priorFactoryRuntimeFingerprint;
 const stateHook=R.active.m.knownCode.find(x=>x.role==='hook'),hookRow=R.active.j.find(x=>x.role==='hook');
 const hookFP=fingerprint(hookRow.result);
 ok(lower(hookRow.params[0])===CONTRACTS.hook&&hookRow.params[1]===LAST_HASH&&hookFP.keccak256===stateHook.keccak256&&hookFP.bytes===stateHook.bytes,'prior_hook_runtime_mismatch');
 const uf=R.uni.m.factories['uniswap-v3'];
 const ufEntry=R.uni.j.find(x=>x.role==='factory_code'&&lower(x.params[0])===CONTRACTS.uniFactory),upEntry=R.uni.j.find(x=>x.role==='pool_code'&&lower(x.params[0])===uni.address);
 const codes=[
  {codeRole:'aero_factory',address:CONTRACTS.aeroFactory,...factoryFP,priorReceiptId:f.priorFactoryCodeReceiptId,priorArchive:'aero-token-registry'},
  {...runtimeFrom(R.identity,f.implementationCodeReceiptId,CONTRACTS.aeroImplementation,f.implementationRuntime,'aero_implementation'),priorArchive:'aero-token-pool-identity'},
  ...poolProof.map((p,n)=>({...runtimeFrom(R.identity,p.priorCloneReceiptId,p.address,p.cloneFingerprint,n?'aero_weth_clone':'aero_usdc_clone'),expectedClone:p.expectedClone,priorArchive:'aero-token-pool-identity'})),
  {codeRole:'hook',address:CONTRACTS.hook,...hookFP,priorReceiptId:hookRow.id,priorArchive:'aero-active-cl-state'},
  {...runtimeFrom(R.uni,ufEntry.id,CONTRACTS.uniFactory,uf,'uni_factory'),priorArchive:'weth-usdc-lowfee-control-state'},
  {...runtimeFrom(R.uni,upEntry.id,uni.address,up.runtime,'uni_pool'),priorArchive:'weth-usdc-lowfee-control-state'}
 ];
 ok(codes.length===7&&new Set(codes.map(x=>x.address)).size===7,'prior_runtime_scope_mismatch');
 // Pin reviewed hook configuration ABI and source-qualified factory selectors.
 const w=JSON.parse(evidence('base-2026-12-31-aero-cl-linked-library-hook-source.json')),h=w.records.find(x=>x.role==='hook'),aeroW=JSON.parse(evidence('AERO_TOKEN_POOL_SOURCE_REFERENCE.json'));
 for(const fn of ['FACTORY','dynamicFeeConfig','blockFee']){
  const f=ABI.getFunction(fn),ref=h.verifiedViewABI.find(x=>x.name===fn);
  ok(ref&&ref.stateMutability==='view'&&ref.selector===f.selector&&ref.inputs===f.inputs.map(x=>x.type).join(',')&&ref.outputs===f.outputs.map(x=>x.type).join(','),'source_abi_mismatch');
 }
 for(const fn of ['poolImplementation','defaultSwapHook','poolSwapHook','getPoolSwapHook']){
  const f=ABI.getFunction(fn);ok(aeroW.abi.clFactory[f.format('sighash')]?.[0]===f.selector,'source_abi_mismatch');
 }
 priorProof={selectedEvents,pools:[...poolProof,uni],codes};return priorProof;
}
const productionHeads=()=>({event:structuredClone(EVENT),parent:structuredClone(PARENT)});
function fixedRequests(p,heads){
 const h=role=>({role,method:'eth_getBlockByNumber',params:[role.startsWith('event')?heads.event.numberHex:heads.parent.numberHex,false]});
 const at=headRole=>headRole==='parent'?'$parentHash':heads.event.hash;
 const code=(headRole,c)=>({role:'code',method:'eth_getCode',params:[c.address,at(headRole)],headRole,codeRole:c.codeRole});
 const call=(headRole,to,fn,args,role,meta={},iface=ABI)=>({role,method:'eth_call',params:[{to,data:iface.encodeFunctionData(fn,args)},at(headRole)],headRole,fn,...meta});
 const headReads=headRole=>{
  const aero=p.pools.slice(0,2),uni=p.pools[2],tag=x=>({poolId:x.poolId}),cl=CONTRACTS.aeroFactory,hook=CONTRACTS.hook;
  return [...p.codes.map(c=>code(headRole,c)),
   call(headRole,cl,'poolImplementation',[],'pool_implementation'),call(headRole,cl,'defaultSwapHook',[],'default_hook'),
   ...aero.flatMap(x=>[call(headRole,cl,'poolSwapHook',[x.address],'raw_hook',tag(x)),call(headRole,cl,'getPoolSwapHook',[x.address],'resolved_hook',tag(x))]),
   call(headRole,hook,'FACTORY',[],'hook_factory'),
   ...aero.flatMap(x=>[call(headRole,x.address,'factory',[],'pool_factory',tag(x)),call(headRole,x.address,'token0',[],'token0',tag(x)),call(headRole,x.address,'token1',[],'token1',tag(x)),call(headRole,x.address,'tickSpacing',[],'tick_spacing',tag(x)),call(headRole,x.address,'slot0',[],'slot0',tag(x),AERO_SLOT),call(headRole,x.address,'liquidity',[],'liquidity',tag(x))]),
   call(headRole,uni.factory,'getPool',[WETH,USDC,100],'uni_registration',tag(uni)),call(headRole,uni.address,'factory',[],'pool_factory',tag(uni)),call(headRole,uni.address,'token0',[],'token0',tag(uni)),call(headRole,uni.address,'token1',[],'token1',tag(uni)),call(headRole,uni.address,'fee',[],'fee',tag(uni)),call(headRole,uni.address,'tickSpacing',[],'tick_spacing',tag(uni)),call(headRole,uni.address,'slot0',[],'slot0',tag(uni),UNI_SLOT),call(headRole,uni.address,'liquidity',[],'liquidity',tag(uni)),
   ...aero.flatMap(x=>[call(headRole,hook,'dynamicFeeConfig',[x.address],'dynamic_fee_config',tag(x)),call(headRole,hook,'blockFee',[x.address,heads[headRole].number],'block_fee',tag(x))])];
 };
 const parent=headReads('parent'),event=headReads('event');ok(parent.length===38&&event.length===38,'fixed_scope_changed');
 return [{role:'chain',method:'eth_chainId',params:[]},h('event_pre'),h('parent_pre'),
 ...p.selectedEvents.flatMap((e,i)=>[{role:'selected_tx',method:'eth_getTransactionByHash',params:[e.transactionHash],anchorIndex:i},{role:'selected_receipt',method:'eth_getTransactionReceipt',params:[e.transactionHash],anchorIndex:i}]),
 ...parent,...event,h('event_post'),h('parent_post')].map((s,i)=>({id:i+1,...s}));
}
export function buildManifest(){
 checkPins();const p=proof(),heads=productionHeads(),requests=fixedRequests(p,heads);ok(requests.length===85,'fixed_scope_changed');
 return {schemaVersion:1,profile:'aero_active_cl_event_screen_v1',purpose:'Predetermined largest returned-accounting event block and its immediate parent: separate end-of-block fee-free marginal raw state comparisons, with selected outer receipts reconciled. No quote or intra-block price/fee proof.',source:{priorEvidence:structuredClone(PINS),sourceReferenceSHA256:structuredClone(SOURCE_PINS),observerSHA256:sha(read('./aero-active-cl-event-screen.mjs')),runnerSHA256:sha(read('./aero-active-cl-event-screen-runner.mjs')),headerSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),heads,contracts:structuredClone(CONTRACTS),selectedEvents:structuredClone(p.selectedEvents),pools:structuredClone(p.pools),knownCode:structuredClone(p.codes),requests,policy:'The sole unresolved parent hash template is resolved only after fixed event header reconstruction and adjacent parent reconstruction. Exact same-provider selected tx/receipt/raw logs, both head-specific runtime/config/state gates, all public results withheld without both final headers. No unknown hook calls, fee estimation, token transfers, actual costs, finite-size quote or execution.',...FALSE_FLAGS};
}
const safeReasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','parent_linkage_mismatch','header_selected_tx_mismatch','selected_tx_mismatch','selected_receipt_mismatch','selected_log_mismatch','selected_log_bloom_mismatch','runtime_invalid','runtime_fingerprint_mismatch','factory_binding_mismatch','hook_binding_mismatch','pool_identity_mismatch','abi_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safeCode=x=>typeof x==='string'&&(safeReasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');
 const encoded=JSON.stringify(r.result);ok(typeof encoded==='string','provider_rpc_error');ok(Buffer.byteLength(encoded)<=LIMITS.maxResponseBytes,'response_too_large');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function decode(fn,raw,iface=ABI){
 const n=iface.getFunction(fn).outputs.length;ok(typeof raw==='string'&&raw.length===2+64*n&&/^0x[0-9a-f]+$/i.test(raw),'abi_invalid');
 try{const v=iface.decodeFunctionResult(fn,raw);ok(lower(iface.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return v}catch{throw Error('abi_invalid')}
}
function equalQuantity(raw,n){return quantity(raw)&&BigInt(raw)===BigInt(n)}
function headerCheck(raw,expected,expectedHash){
 ok(raw&&hash(raw.hash)&&lower(raw.hash)===expectedHash&&raw.number===expected.numberHex&&hash(raw.parentHash)&&quantity(raw.timestamp)&&quantity(raw.baseFeePerGas)&&(expected.timestamp===undefined||raw.timestamp===expected.timestamp),'header_identity_mismatch');
 let reconstructed;try{reconstructed=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}
 ok(reconstructed===expectedHash,'header_reconstruction_mismatch');
}
function headerView(h){
 return {number:String(BigInt(h.number)),hash:lower(h.hash),parentHash:lower(h.parentHash),timestampSeconds:String(BigInt(h.timestamp)),baseFeePerGasWei:String(BigInt(h.baseFeePerGas)),headerHashReconstructed:true};
}
function bloomContains(bloom,value){
 ok(typeof bloom==='string'&&/^0x[0-9a-f]{512}$/i.test(bloom),'selected_log_bloom_mismatch');
 const d=keccak256(value).slice(2),b=BigInt(bloom);
 for(let i=0;i<12;i+=4){const bit=BigInt(parseInt(d.slice(i,i+4),16)&2047);if(!(b&(1n<<bit)))return false}return true;
}
function preEvent(h,scope){
 headerCheck(h,scope.heads.event,scope.heads.event.hash);
 ok(Array.isArray(h.transactions)&&h.transactions.length<=4096&&h.transactions.every(hash)&&new Set(h.transactions.map(lower)).size===h.transactions.length,'header_selected_tx_mismatch');
 for(const x of scope.p.selectedEvents){
  ok(lower(h.transactions[Number(x.transactionIndex)])===x.transactionHash,'header_selected_tx_mismatch');
  ok(bloomContains(h.logsBloom,x.poolAddress)&&x.topics.every(t=>bloomContains(h.logsBloom,t)),'selected_log_bloom_mismatch');
 }
}
function selectedTx(raw,e){
 ok(raw&&lower(raw.hash)===e.transactionHash&&lower(raw.blockHash)===e.blockHash&&equalQuantity(raw.blockNumber,e.blockNumber)&&equalQuantity(raw.transactionIndex,e.transactionIndex)&&address(raw.from)&&(raw.to===null||address(raw.to)),'selected_tx_mismatch');
 return {outerSender:lower(raw.from),outerRecipient:raw.to===null?null:lower(raw.to),transactionHash:e.transactionHash,transactionIndex:e.transactionIndex};
}
function selectedReceipt(raw,e,tx,eventHeader){
 ok(raw&&tx&&lower(raw.transactionHash)===e.transactionHash&&lower(raw.blockHash)===e.blockHash&&equalQuantity(raw.blockNumber,e.blockNumber)&&equalQuantity(raw.transactionIndex,e.transactionIndex)&&equalQuantity(raw.status,1n)&&quantity(raw.effectiveGasPrice)&&quantity(raw.gasUsed)&&Array.isArray(raw.logs)&&raw.logs.length<=1024,'selected_receipt_mismatch');
 if(Object.hasOwn(raw,'from'))ok(address(raw.from)&&lower(raw.from)===tx.outerSender,'selected_receipt_mismatch');
 if(Object.hasOwn(raw,'to'))ok((raw.to===null||address(raw.to))&&(raw.to===null?null:lower(raw.to))===tx.outerRecipient,'selected_receipt_mismatch');
 const hits=raw.logs.filter(l=>equalQuantity(l?.logIndex,e.logIndex));
 ok(hits.length===1,'selected_log_mismatch');
 const l=hits[0];
 ok(lower(l.address)===e.poolAddress&&lower(l.transactionHash)===e.transactionHash&&lower(l.blockHash)===e.blockHash&&equalQuantity(l.blockNumber,e.blockNumber)&&equalQuantity(l.transactionIndex,e.transactionIndex)&&(!Object.hasOwn(l,'removed')||l.removed===false)&&Array.isArray(l.topics)&&eq(l.topics.map(lower),e.topics)&&lower(l.data)===e.data,'selected_log_mismatch');
 for(const bloom of [raw.logsBloom,eventHeader.logsBloom])ok(bloomContains(bloom,e.poolAddress)&&e.topics.every(t=>bloomContains(bloom,t)),'selected_log_bloom_mismatch');
 return {...structuredClone(e),...tx,successfulReceipt:true,receiptLogMatched:true,receiptRemovedFlagPresent:Object.hasOwn(l,'removed'),receiptBloomMatched:true,outerEffectiveGasPriceWei:String(BigInt(raw.effectiveGasPrice)),outerGasUsedUnits:String(BigInt(raw.gasUsed)),eventBaseFeePerGasWei:String(BigInt(eventHeader.baseFeePerGas)),contextMeaning:'Same-provider outer transaction and exact selected accounting log only; no internal pool call, execution cost of candidate, or applied swap fee.'};
}
function newState(p){return {runtimeChecks:[],getterReceipts:{},factoryImplementation:null,defaultHook:null,hookFactory:null,uniRegistration:null,pools:p.pools.map(x=>({poolId:x.poolId,address:x.address,venue:x.venue,token0:null,token1:null,factory:null,tickSpacing:null,feePips:null,rawHook:null,resolvedHook:null,slot0:null,activeLiquidity:null,dynamicFeeConfig:null,blockFeeCacheRaw:null,receiptIds:{}})),completedReadCount:0}}
function applyHead(s,raw,state,p){
 const x=state.pools.find(x=>x.poolId===s.poolId),expected=p.pools.find(x=>x.poolId===s.poolId);
 if(s.role==='code'){
  const c=p.codes.find(x=>x.codeRole===s.codeRole),fp=fingerprint(raw);
  ok(c&&fp.bytes===c.bytes&&fp.sha256===c.sha256&&fp.keccak256===c.keccak256&&(!c.expectedClone||lower(raw)===c.expectedClone),'runtime_fingerprint_mismatch');
  state.runtimeChecks.push({codeRole:c.codeRole,address:c.address,...fp,priorRuntimeFingerprintMatched:true,receiptId:s.id});state.completedReadCount++;return;
 }
 ok(state.runtimeChecks.length===7,'fixed_scope_refused');
 const iface=s.role==='slot0'?(expected.venue==='aero-cl'?AERO_SLOT:UNI_SLOT):ABI,v=decode(s.fn,raw,iface);
 switch(s.role){
 case 'pool_implementation':
  ok(lower(v[0])===CONTRACTS.aeroImplementation,'factory_binding_mismatch');state.factoryImplementation=lower(v[0]);break;
 case 'default_hook':
  ok(lower(v[0])===CONTRACTS.hook,'hook_binding_mismatch');state.defaultHook=lower(v[0]);break;
 case 'raw_hook':
  x.rawHook=lower(v[0]);ok(x.rawHook===ZERO||x.rawHook===CONTRACTS.hook,'hook_binding_mismatch');break;
 case 'resolved_hook':
  x.resolvedHook=lower(v[0]);ok(x.rawHook!==null&&state.defaultHook===CONTRACTS.hook&&x.resolvedHook===(x.rawHook===ZERO?state.defaultHook:x.rawHook)&&x.resolvedHook===CONTRACTS.hook,'hook_binding_mismatch');break;
 case 'hook_factory':
  ok(lower(v[0])===CONTRACTS.aeroFactory,'factory_binding_mismatch');state.hookFactory=lower(v[0]);break;
 case 'uni_registration':
  ok(lower(v[0])===expected.address,'pool_identity_mismatch');state.uniRegistration=lower(v[0]);break;
 case 'pool_factory':
  ok(lower(v[0])===expected.factory,'pool_identity_mismatch');x.factory=lower(v[0]);break;
 case 'token0':
  ok(lower(v[0])===expected.token0,'pool_identity_mismatch');x.token0=lower(v[0]);break;
 case 'token1':
  ok(lower(v[0])===expected.token1,'pool_identity_mismatch');x.token1=lower(v[0]);break;
 case 'tick_spacing':
  ok(v[0]===BigInt(expected.tickSpacing),'pool_identity_mismatch');x.tickSpacing=Number(v[0]);break;
 case 'fee':
  ok(expected.venue==='uniswap-v3'&&v[0]===100n,'pool_identity_mismatch');x.feePips=Number(v[0]);break;
 case 'slot0':
  // Canonical exact venue ABI. Zero price, locked or empty state remains
  // raw state, not a usable positive marginal. No tick math imported into
  // this source-specific raw comparison.
  x.slot0={sqrtPriceX96:String(v[0]),tick:Number(v[1]),observationIndex:Number(v[2]),observationCardinality:Number(v[3]),observationCardinalityNext:Number(v[4]),...(expected.venue==='uniswap-v3'?{feeProtocol:Number(v[5]),unlocked:v[6]}:{unlocked:v[5]})};break;
 case 'liquidity':x.activeLiquidity=String(v[0]);break;
 case 'dynamic_fee_config':
  ok(expected.venue==='aero-cl'&&x.resolvedHook===CONTRACTS.hook&&state.hookFactory===CONTRACTS.aeroFactory,'hook_binding_mismatch');
  x.dynamicFeeConfig={baseFeePipsRaw:String(v[0]),feeCapPipsRaw:String(v[1]),scalingFactorRaw:String(v[2]),initialFeeEnabled:v[3],initialFeePipsRaw:String(v[4]),effectiveFeePips:null};break;
 case 'block_fee':
  ok(expected.venue==='aero-cl'&&x.dynamicFeeConfig!==null,'fixed_scope_refused');x.blockFeeCacheRaw=String(v[0]);break;
 default:throw Error('fixed_scope_refused');
 }
 if(x)x.receiptIds[s.role]=s.id;else state.getterReceipts[s.role]=s.id;
 state.completedReadCount++;
}
function finishState(state,p){
 ok(state.completedReadCount===38&&state.runtimeChecks.length===7&&state.factoryImplementation===CONTRACTS.aeroImplementation&&state.defaultHook===CONTRACTS.hook&&state.hookFactory===CONTRACTS.aeroFactory&&state.uniRegistration===p.pools[2].address,'fixed_scope_refused');
 for(const [i,x] of state.pools.entries()){
  const expected=p.pools[i];ok(x.factory===expected.factory&&x.token0===expected.token0&&x.token1===expected.token1&&x.tickSpacing===expected.tickSpacing&&x.slot0!==null&&x.activeLiquidity!==null,'pool_identity_mismatch');
  if(i<2)ok(x.resolvedHook===CONTRACTS.hook&&x.dynamicFeeConfig!==null&&x.blockFeeCacheRaw!==null,'hook_binding_mismatch');
  else ok(x.feePips===100,'pool_identity_mismatch');
 }
 const blocked=state.pools.filter(x=>BigInt(x.slot0.sqrtPriceX96)<=0n||BigInt(x.activeLiquidity)<=0n||x.slot0.unlocked!==true).map(x=>x.poolId);
 return {...state,marginal:blocked.length?{status:'unavailable_raw_state',blockedPoolIds:blocked,forward:null,reverse:null}:{status:'fee_free_infinitesimal_rate_product_only',blockedPoolIds:[],...marginalRatio(...state.pools.map(x=>x.slot0.sqrtPriceX96)),actualFeeIncluded:false,finiteSizeVerified:false}};
}
function gcd(a,b){a=a<0n?-a:a;while(b){[a,b]=[b,a%b]}return a}
function rationalChange(a,b){ // event minus parent, exact signed rational
 const x=BigInt(a.numerator)*BigInt(b.denominator)-BigInt(b.numerator)*BigInt(a.denominator),y=BigInt(a.denominator)*BigInt(b.denominator),g=gcd(x,y);
 return {numerator:String(x/g),denominator:String(y/g),deltaPartsPerBillion:String(x*1000000000n/y)};
}
function scopeProduction(){const p=proof(),heads=productionHeads();return {p,heads,requests:fixedRequests(p,heads),fixture:false}}
function resolvedSpec(scope,index,headers){
 const s=scope.requests[index];if(!s)return null;
 if(s.headRole==='parent'){
  ok(headers.event&&headers.parent&&lower(headers.event.parentHash)===lower(headers.parent.hash)&&s.params[1]==='$parentHash','parent_linkage_mismatch');
  return {...s,params:[s.params[0],lower(headers.parent.hash)]};
 }
 return s;
}
function project(j,startedAt,finishedAt,final,scope){
 ok(Array.isArray(j)&&j.length<=85,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const {p,heads}=scope,headers={},states={parent:newState(p),event:newState(p)},txs=[],receipts=[];
 let failure=null,prev=null,rawReceiptReads=0,rawStateReads=0;
 const gates={chainMatched:false,eventPreMatched:false,parentPreMatched:false,parentLinked:false,selectedTxMatched:0,selectedReceiptMatched:0,parentStateReadsMatched:0,eventStateReadsMatched:0,eventPostMatched:false,parentPostMatched:false,bothHeadersReconciled:false};
 for(let i=0;i<j.length;i++){
  const r=j[i],s=resolvedSpec(scope,i,headers),st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&s&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role==='event_pre'){preEvent(r.result,scope);headers.event=r.result;gates.eventPreMatched=true}
   else if(s.role==='parent_pre'){
    ok(headers.event&&hash(headers.event.parentHash)&&lower(headers.event.parentHash)!==lower(headers.event.hash),'parent_linkage_mismatch');
    headerCheck(r.result,heads.parent,lower(headers.event.parentHash));
    ok(BigInt(r.result.number)+1n===BigInt(headers.event.number)&&BigInt(r.result.timestamp)<=BigInt(headers.event.timestamp),'parent_linkage_mismatch');
    headers.parent=r.result;gates.parentPreMatched=true;gates.parentLinked=true;
   }else if(s.role==='selected_tx'){
    rawReceiptReads++;ok(gates.parentLinked,'fixed_scope_refused');txs[s.anchorIndex]=selectedTx(r.result,p.selectedEvents[s.anchorIndex]);gates.selectedTxMatched++;
   }else if(s.role==='selected_receipt'){
    rawReceiptReads++;receipts[s.anchorIndex]=selectedReceipt(r.result,p.selectedEvents[s.anchorIndex],txs[s.anchorIndex],headers.event);gates.selectedReceiptMatched++;
   }else if(s.role==='event_post'||s.role==='parent_post'){
    const which=s.role.startsWith('event')?'event':'parent',pre=headers[which];ok(pre,'fixed_scope_refused');
    headerCheck(r.result,heads[which],lower(pre.hash));
    ok(eq(headerView(r.result),headerView(pre)),'header_identity_mismatch');
    if(which==='event'){preEvent(r.result,scope);gates.eventPostMatched=true}else gates.parentPostMatched=true;
   }else{
    rawStateReads++;ok(gates.parentLinked&&gates.selectedReceiptMatched===2&&s.headRole&&(s.headRole==='parent'||gates.parentStateReadsMatched===38),'fixed_scope_refused');
    applyHead(s,r.result,states[s.headRole],p);gates[s.headRole==='parent'?'parentStateReadsMatched':'eventStateReadsMatched']++;
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'abi_invalid'}}
 }
 const complete=!failure&&j.length===85&&gates.eventPostMatched&&gates.parentPostMatched&&gates.parentLinked&&gates.selectedTxMatched===2&&gates.selectedReceiptMatched===2&&gates.parentStateReadsMatched===38&&gates.eventStateReadsMatched===38;
 let projection=null;
 if(complete){
  const parent=finishState(states.parent,p),event=finishState(states.event,p);
  const parentRatio=parent.marginal,eventRatio=event.marginal;
  projection={canonicalRecheckMatched:true,selectedReceipts:receipts,headViews:{parent:{head:headerView(headers.parent),...parent},event:{head:headerView(headers.event),...event}},marginalChange:eventRatio.forward&&parentRatio.forward?{forward:rationalChange(eventRatio.forward,parentRatio.forward),reverse:rationalChange(eventRatio.reverse,parentRatio.reverse),basis:'Event end minus immediate-parent end, exact fee-free marginal difference; not intra-block or realized price.'}:null,plannedStateReads:76,reconciledStateReads:76,fixture:scope.fixture,interpretation:'No applied fee, size, usable depth, synchronized event prices, token transfer, candidate execution cost, causation, or profit. Cache zero is not zero fee; raw fee configuration is not execution context.'};
 }
 gates.bothHeadersReconciled=complete;
 let remaining=!complete&&!failure?resolvedSpec(scope,j.length,headers):null;
 if(remaining&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes){failure={id:remaining.id,role:remaining.role,reason:'journal_archive_budget'};remaining=null}
 if(final&&remaining&&!failure){failure={id:remaining.id,role:remaining.role,reason:'fixed_acquisition_incomplete'};remaining=null}
 return {failure,gates,next:remaining,projection,rawRetainedReceiptReads:rawReceiptReads,rawRetainedStateReads:rawStateReads};
}
export function projectJournal(j,startedAt,finishedAt,final=true){return project(j,startedAt,finishedAt,final,scopeProduction())}
// Pure synthetic reducer, deliberately excludes the fixed production hash.
// No RPC callback, manifest approval, or route to the production transport.
export function projectFixtureJournal(j,startedAt,finishedAt,eventHash,final=true){
 ok(hash(eventHash)&&lower(eventHash)!==EVENT.hash,'fixture_hash_not_distinct');
 const p=structuredClone(proof()),heads=productionHeads();heads.event.hash=lower(eventHash);
 p.selectedEvents=p.selectedEvents.map(x=>({...x,blockHash:heads.event.hash}));
 return project(j,startedAt,finishedAt,final,{p,heads,requests:fixedRequests(p,heads),fixture:true});
}
export function nextRequest(j,startedAt,finishedAt){return projectJournal(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture=false){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=projectJournal(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_aero_cl_event_screen',manifestSHA256:sha(bytes(m)),heads:m.heads,startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_two_head_raw_marginal_screen',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection?{...r.projection,fixture}:null,rawRetainedReceiptReads:r.rawRetainedReceiptReads,rawRetainedStateReads:r.rawRetainedStateReads,projectionWithheldWithoutPostHeaders:!r.gates.bothHeadersReconciled,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<85;i++){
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
 ok(['historical_aero_cl_event_screen','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b;
}
