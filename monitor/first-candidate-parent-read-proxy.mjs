// Parent-only source read gate for a disposable local research fork.
// Current finite storage policy is intentionally INCOMPLETE; actual startup
// remains blocked until separately reviewed historical dependency witnesses.
import http from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,fstatSync,lstatSync,unlinkSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {AbiCoder,getCreateAddress,keccak256,toBeHex} from 'ethers';
import {readVerifiedEvidence as replayNominal} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {readVerifiedEvidence as replayUSDC} from './base-parent-usdc-identity-runner.mjs';
import {readSevenTransferObservations} from './base-seven-candidate-transfer-observations.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';

const ok=(v,r)=>{if(!v)throw Error(r)},sha=x=>createHash('sha256').update(x).digest('hex');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const clone=x=>JSON.parse(JSON.stringify(x)),bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const HASH=/^0x[0-9a-f]{64}$/,ADDR=/^0x[0-9a-f]{40}$/,QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/;
const EP=/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]{8,128}$/;
const E=new URL('../docs/evidence/',import.meta.url),read=n=>readFileSync(new URL(n,import.meta.url));
const PREFIX='base-2027-01-01-first-candidate-parent-local-settlement-';
export const START='2027-01-01T01:45:00.000Z',END='2027-01-01T02:15:00.000Z';
export const LIMITS=Object.freeze({port:38551,maxReads:240,reservedPostflightOrigins:1,maxTimeMs:480000,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxResponseBytes:4*1024*1024,maxAuditBytes:4*1024*1024,maxCachedBytes:32*1024*1024,maxLocalRequests:500,maxBodyBytes:65536,maxBatch:16,maxQueued:32,maxEarlyWakes:5,maxProofKeys:16});
export const PARENT=Object.freeze({number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',parentHash:'0xd91db0d3be8b5175eab36c2e55d821972bbd1f1e6605d3b95cc19232baa1e529',stateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b',timestamp:'0x6b359e8e',baseFeePerGas:'0x4c4b40',transactionsRoot:'0x80b3c37266cabe9b7f20d5cd601f2142f2045b2be11db4b2b6a9bfe82e571366',receiptsRoot:'0xea08c0b04ef66a5b0a2efe1129217d6317ca19b2e5c36741f7de2ad5c88a33c3'});
export const CONTRACTS=Object.freeze({v3:'0xe1bfc5ada1125718b53b2affc638ba9981f6070f',factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',manager:'0x498581ff718922c3f8e6a244956af099b2652b2b',hook:'0xb0b24b89db0dafbe43c5b40226b63a179f592880',axis:'0x5be75e3b0aff5d1a042a5363ae36acb1d6d755ea',axisImplementation:'0x24eb5084f83bea9f0eda8d53130bad9b62e08788',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',usdcImplementation:'0x2ce6311ddae708829bc0784c967b7d77d19fd779'});
const ORIGINAL_ACTORS=Object.freeze(['0xae5ec713342b07ede21643615309a3f776776593','0x563203867b12cf2405f415042db11f6fa9fb937b']);
const USDC_ADMIN='0x4fc7850364958d97b4d3f5a08f79db2493f8ca44',USDC_IMPL_SLOT='0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3',USDC_ADMIN_SLOT='0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b';
const AXIS_SLOT='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',POOL_ID='0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa';
const POOL_STORAGE_BASE=keccak256(AbiCoder.defaultAbiCoder().encode(['bytes32','uint256'],[POOL_ID,6]));
const AXIS_NAMESPACE='0x52c63247e1f47db19d5ce0460030c497f067ca4cebf71ba98eeadabe20bace00';
const FIRST_STATIC_PIN='d0b2bb44a2d879929f6bdf82ca679f2871faf7b7947bf36547adf54abd3fd5cc';
const STATIC_LAYOUT_PIN='6f75e18b0d294c4d4e3a3ae58a60b8151784d710748e634fd3a8e30469b77def';
const USDC_STATIC_PIN='6b7d18899c49c2e15e83eb265c670761459b8da4ae469072ec5d37fe1eae16ee';
const USDC_PIN=Object.freeze({prefix:'base-2027-01-01-parent-usdc-identity-',manifest:'565976253df77ab87da71a75b87532fc341db5f221cde2723179af9c10380076',rg:'bf8946a9c49d4bcdca9e7049cd012aea789a04df8acd294dc7c6c630724d3f41',rr:'ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a',jg:'6adea17b1af5235087455dd9c5713f200358236a5b9661c1574b8305a83eff51',jr:'67ae7c875b7fa09deaccd55dedd61ad5131d03ebe4a906032afc5919919e7af3'});
const ABSENT=['actual_parent_v4_slot0_liquidity_bitmap_and_conditional_path','factory_getter_storage_layout_if_required','denim_system_startup_and_predecessor_header_if_required','independent_combined_scope_review'];
const ABI=AbiCoder.defaultAbiCoder(),word=n=>toBeHex(BigInt(n),32),offset=(k,n)=>word(BigInt(k)+BigInt(n));
const addressSlot=(account,slot)=>keccak256(ABI.encode(['address','uint256'],[account,BigInt(slot)]));
const signedSlot=(type,value,slot)=>keccak256(ABI.encode([type,'uint256'],[value,BigInt(slot)]));
const exactJSON=(u,v)=>JSON.stringify(u)===JSON.stringify(v);
const PIN=Object.freeze({prefix:'base-2027-01-01-first-candidate-hooked-nominal-quote-',manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'});
const SOURCE_PINS=Object.freeze({'./header-log-bloom.mjs':'35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5','./candidate-first-hooked-nominal-quote-runner.mjs':'a31c728d3e0dc7d1882378f54fbf8995a42918953e91e0e1065b53bf4cb5e02c','./candidate-first-hooked-nominal-quote.mjs':'fa0588a1ae2583343a5a417df5555a89802de15cb455228bc9137d726a98a1e9','./v4-identity-state.mjs':'63bac124d029fafe66206532ea342433202ff5416ab092038fc63d3f52c64d9d','./base-seven-candidate-transfer-observations.mjs':'69ce519909d40eb5b3688d364d693ae805a2018f96bc66ed86837b9bfe46c4b6','./base-parent-usdc-identity.mjs':'25f9a01d5d1d02faf7969ec8295b5632ed81ff65379e88f59065daa2221d659e','./base-parent-usdc-identity-runner.mjs':'b828a615ea04d4b7c76d3763b64d3a3a192831a768b5be34f9721d257f74e25a'});
let cached=null;
const priorFile=s=>new URL(PIN.prefix+s,E);
let finiteSourceCache=null;
export function readFiniteSourceWitness(){
 const storageFile=new URL('base-2027-01-01-first-candidate-storage-source-witness.json',E),usdcFile=new URL('base-2027-01-01-parent-usdc-identity-public-source-pins.json',E);
 const sb=readFileSync(storageFile),ub=readFileSync(usdcFile),fb=readFileSync(new URL('base-2026-12-31-first-candidate-static-source-review.json',E));ok(sha(sb)===STATIC_LAYOUT_PIN&&sha(ub)===USDC_STATIC_PIN&&sha(fb)===FIRST_STATIC_PIN,'storage_source_digest');
 for(const n of ['./base-parent-usdc-identity.mjs','./base-parent-usdc-identity-runner.mjs'])ok(sha(read(n))===SOURCE_PINS[n],'usdc_source_changed');
 const f=n=>new URL(USDC_PIN.prefix+n,E);
 for(const [n,h] of [['manifest.json',USDC_PIN.manifest],['result.json.gz',USDC_PIN.rg],['journal.jsonl.gz',USDC_PIN.jg]])ok(sha(readFileSync(f(n)))===h,'usdc_archive_digest');
 if(!finiteSourceCache){
  const layout=JSON.parse(sb),usdc=JSON.parse(ub),first=JSON.parse(fb),u=usdc.storageInterpretation;
  for(const [record,origin] of [['pool','pool'],['manager','manager'],['hook','hook'],['axis','implementation']])ok(layout.records[record].responseSHA256===first.staticRecords[origin].responseSHA256&&first.staticRecords[origin].recompiledTransformedRuntimeExact===true,'layout_original_static_binding');
  ok(layout.parentBlockHash===PARENT.hash&&layout.scope.poolId===POOL_ID&&layout.storageProofVerified===false&&layout.executable===false,'layout_scope');
  ok(usdc.proxy.address.toLowerCase()===CONTRACTS.usdc&&usdc.implementation.address.toLowerCase()===CONTRACTS.usdcImplementation&&usdc.proxy.recompiledMatchesAfterDeclaredLibraryLinks===true&&usdc.implementation.recompiledMatchesAfterDeclaredLibraryLinks===true,'usdc_source_scope');
  ok(u.legacyImplementationSlot===USDC_IMPL_SLOT&&u.legacyAdminSlot===USDC_ADMIN_SLOT&&u.pausedWordSlot===1&&u.pausedByteOffset===20&&u.decimalsWordSlot===6&&u.balanceMappingSlot===9&&u.balanceLowBits===255&&u.blacklistBit===255&&u.allowanceMappingSlot===10,'usdc_storage_source');
  const cols=usdc.implementation.storageLayout;
  for(const [name,slot,ofs] of [['pauser','1',0],['paused','1',20],['decimals','6',0],['balanceAndBlacklistStates','9',0],['allowed','10',0]])ok(cols.some(c=>c.label===name&&c.slot===slot&&c.offset===ofs),'usdc_layout_field');
  const a=replayUSDC(f('result.json.gz'),USDC_PIN.rg,USDC_PIN.rr,f('journal.jsonl.gz'),USDC_PIN.jg,USDC_PIN.jr),r=a.projection?.projectionRows;
  ok(a.fixture===false&&a.requests===6&&a.failure===null&&a.manifestSHA256===USDC_PIN.manifest&&a.projection.canonicalRecheckMatched===true&&r.pre_header.hash===PARENT.hash&&r.post_header.hash===PARENT.hash&&r.implementation_slot.implementation===CONTRACTS.usdcImplementation&&r.admin_slot.admin===USDC_ADMIN,'usdc_identity_actual');
  ok(r.bound_implementation_code.bytes===usdc.implementation.runtime.bytes&&r.bound_implementation_code.keccak===usdc.implementation.runtime.keccak&&r.bound_implementation_code.sha256===usdc.implementation.runtime.sha256,'usdc_impl_actual');
  for(const key of ['transactionPrestateVerified','tokenTransferBehaviorVerified','tokenBalancesVerified','storageProofVerified','executionAdmitted','allInProfitVerified','candidateEligible','executable'])ok(a[key]===false,'usdc_boundary');
  finiteSourceCache={layout,usdc,first,identity:{implementation:r.implementation_slot.implementation,admin:r.admin_slot.admin,implementationWord:r.implementation_slot.word,adminWord:r.admin_slot.word,implementationRuntime:{bytes:r.bound_implementation_code.bytes,keccak256:r.bound_implementation_code.keccak}}};
 }
 return clone(finiteSourceCache);
}
function derivedStoragePolicy(sender,probe,source){
 const l=source.layout.scope,v=l.v3,d=l.manager,x=l.axis;
 ok(x.proxy===CONTRACTS.axis&&x.implementation===CONTRACTS.axisImplementation&&x.namespace===AXIS_NAMESPACE&&x.namespaceBalanceSlot===AXIS_NAMESPACE&&x.namespaceAllowanceSlot===offset(AXIS_NAMESPACE,1)&&x.implementationSlot===AXIS_SLOT,'axis_layout_scope');
 const fixed=[0,1,2,3,4].map(word),obs=[246,247].map(index=>({index,key:word(index+8)}));
 const bitmap=[-119,-118].map(n=>({word:n,key:signedSlot('int16',n,6)}));
 const ticks=[-302100,-302090,-302080].map(tick=>({tick,keys:[0,1,2,3].map(i=>offset(signedSlot('int24',tick,5),i))}));
 ok(exactJSON(v.fixed,fixed)&&exactJSON(v.observations,obs)&&exactJSON(v.bitmap,bitmap)&&exactJSON(v.explicitTickViewKeys,ticks),'v3_derived_keys');
 const base=POOL_STORAGE_BASE,managerFixed=[0,1,2,3].map(i=>({offset:i,key:offset(base,i)})),mb=[-1180,-1181].map(n=>({word:n,key:signedSlot('int16',n,offset(base,5))}));
 ok(d.poolBase===base&&exactJSON(d.fixed,managerFixed)&&d.bitmapMappingSeed===offset(base,5)&&d.tickMappingSeed===offset(base,4)&&exactJSON(d.bitmap,mb),'manager_derived_keys');
 // Exact compiler layout places owner in slot 0 and protocolFeesAccrued in slot 1.
 ok(source.layout.records.manager.storageLayout.storage.some(c=>c.label==='protocolFeesAccrued'&&c.slot==='1'&&c.offset===0),'manager_protocol_fee_layout');
 const protocolFees=[CONTRACTS.axis,CONTRACTS.usdc].map(a=>addressSlot(a,1));ok(protocolFees[0]===d.protocolFeesCurrency0&&protocolFees[1]===d.protocolFeesCurrency1,'manager_protocol_fee_keys');
 const hookKey=keccak256(ABI.encode(['bytes32','uint256'],[POOL_ID,2]));ok(l.hook.startTimestampKey===hookKey,'hook_derived_key');
 const accounts=[sender,probe,CONTRACTS.v3,CONTRACTS.manager,CONTRACTS.hook],spenders=[CONTRACTS.v3,CONTRACTS.manager];
 const axisBalances=accounts.map(a=>addressSlot(a,AXIS_NAMESPACE)),axisAllow=spenders.map(s=>addressSlot(s,addressSlot(probe,offset(AXIS_NAMESPACE,1))));
 const usdcBalances=accounts.map(a=>addressSlot(a,9)),usdcAllow=spenders.map(s=>addressSlot(s,addressSlot(probe,10)));
 const storageKeys={
  [CONTRACTS.axis]:[AXIS_SLOT,...axisBalances,...axisAllow],
  [CONTRACTS.usdc]:[USDC_IMPL_SLOT,USDC_ADMIN_SLOT,word(1),word(6),...usdcBalances,...usdcAllow],
  [CONTRACTS.v3]:[...fixed,...obs.map(o=>o.key),...bitmap.map(o=>o.key),...ticks.flatMap(t=>t.keys)],
  [CONTRACTS.manager]:[base,offset(base,3)],
  [CONTRACTS.hook]:[hookKey]
 };
 const pendingStorageKeys={[CONTRACTS.manager]:[offset(base,1),offset(base,2),...mb.map(o=>o.key),...protocolFees]};
 for(const [address,keys] of Object.entries(storageKeys))ok(Object.values(CONTRACTS).includes(address)&&new Set(keys).size===keys.length&&keys.every(s=>HASH.test(s)),'duplicate_or_invalid_keys');
 ok(Object.values(pendingStorageKeys).flat().every(k=>HASH.test(k)&&!storageKeys[CONTRACTS.manager].includes(k)),'pending_key_scope');
 return {storageKeys,pendingStorageKeys,derivedPolicy:{tokenAccounts:accounts,allowanceOwner:probe,allowanceSpenders:spenders,axisNamespace:AXIS_NAMESPACE,usdcBalanceSlot:9,usdcAllowanceSlot:10,usdcBlacklistBit:255,usdcPauserPausedWord:word(1),usdcDecimalsWord:word(6),managerPendingReason:'source-derived but not admitted before actual parent V4 path witness',factoryStorageKeysAdmitted:false}};
}
export function readParentWitness(){
 for(const [n,h] of Object.entries(SOURCE_PINS))ok(sha(read(n))===h,'prior_source_changed');
 for(const [s,h] of [['manifest.json',PIN.manifest],['result.json.gz',PIN.rg],['journal.jsonl.gz',PIN.jg]])ok(sha(readFileSync(priorFile(s)))===h,'prior_archive_changed');
 if(!cached){
  const a=replayNominal(priorFile('result.json.gz'),PIN.rg,PIN.rr,priorFile('journal.jsonl.gz'),PIN.jg,PIN.jr);
  ok(a.fixture===false&&a.requests===40&&a.failure===null&&a.projection.canonicalRecheckMatched===true,'prior_nominal_unavailable');
  const rows=a.journal.filter(r=>['parent_pre','parent_post'].includes(r.role));
  ok(rows.length===2&&rows.every(r=>r.method==='eth_getBlockByNumber'&&JSON.stringify(r.params)===JSON.stringify([PARENT.number,false])),'parent_scope');
  const h=rows[0].result,other=rows[1].result,txs=h.transactions;
  ok(Object.entries(PARENT).every(([k,v])=>h[k]===v&&other[k]===v)&&reconstructHeaderHash(h)===PARENT.hash&&reconstructHeaderHash(other)===PARENT.hash&&Array.isArray(txs)&&txs.length===14&&txs.every(x=>HASH.test(x))&&JSON.stringify(txs)===JSON.stringify(other.transactions),'parent_header_witness');
  // Pin observed historic runtimes at the exact parent. These are not all
  // the necessary code dependencies of an actual token settlement.
  const role={v3:'parent_v3_pool_code',factory:'parent_v3_factory_code',manager:'parent_v4_manager_code',hook:'parent_v4_hook_code',axis:'parent_axis_proxy_code',axisImplementation:'parent_axis_bound_implementation_code',usdc:'parent_usdc_code'};
  const code={};
  for(const [name,r] of Object.entries(role)){
   const x=a.journal.find(j=>j.role===r);ok(x?.method==='eth_getCode'&&x.params[0]===CONTRACTS[name]&&x.params[1]===PARENT.hash&&typeof x.result==='string'&&/^0x(?:[0-9a-f]{2})+$/.test(x.result),'parent_code_scope');
   code[CONTRACTS[name]]={bytes:(x.result.length-2)/2,keccak256:keccak256(x.result)};
  }
  const slot=a.journal.find(j=>j.role==='parent_axis_historical_implementation_slot');
  ok(slot?.method==='eth_getStorageAt'&&slot.params[0]===CONTRACTS.axis&&slot.params[1]===AXIS_SLOT&&slot.params[2]===PARENT.hash&&slot.result==='0x'+'0'.repeat(24)+CONTRACTS.axisImplementation.slice(2),'axis_implementation_scope');
  const original=readSevenTransferObservations().rows[0];
  ok(original?.transactionHash==='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891'&&JSON.stringify([original.providerOuterFrom,original.providerOuterTo])===JSON.stringify(ORIGINAL_ACTORS),'original_actor_scope');
  cached={header:clone(h),transactionListSHA256:sha(Buffer.from(JSON.stringify(txs))),code};
 }
 return clone(cached);
}
export function buildProxyManifest(localSender,probeAddress){
 ok(typeof localSender==='string'&&ADDR.test(localSender)&&localSender!=='0x'+'0'.repeat(40),'local_sender_scope');
 const derived=getCreateAddress({from:localSender,nonce:0}).toLowerCase();ok(probeAddress===derived&&!Object.values(CONTRACTS).includes(localSender)&&!Object.values(CONTRACTS).includes(derived)&&localSender!==derived&&!ORIGINAL_ACTORS.includes(localSender)&&!ORIGINAL_ACTORS.includes(derived)&&localSender!==USDC_ADMIN&&derived!==USDC_ADMIN,'local_probe_scope');
 const p=readParentWitness(),source=readFiniteSourceWitness(),policy=derivedStoragePolicy(localSender,probeAddress,source);
 for(const [scope,addr] of [['pool',CONTRACTS.v3],['manager',CONTRACTS.manager],['hook',CONTRACTS.hook],['implementation',CONTRACTS.axisImplementation]]){
  const rec=source.first.staticRecords[scope];ok(rec.address.toLowerCase()===addr&&rec.runtimeBytes===p.code[addr].bytes&&rec.runtimeKeccak256===p.code[addr].keccak256,'layout_parent_runtime_binding');
 }
 ok(source.usdc.proxy.runtime.bytes===p.code[CONTRACTS.usdc].bytes&&source.usdc.proxy.runtime.keccak===p.code[CONTRACTS.usdc].keccak256,'usdc_parent_proxy_binding');
 p.code[CONTRACTS.usdcImplementation]=source.identity.implementationRuntime;
 return {schemaVersion:1,profile:'first_candidate_parent_local_fork_upstream_read_policy_v1',chainId:8453,localExecutionChainId:31337,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:clone(LIMITS),parent:{...PARENT},priorArchive:{...PIN},usdcActualArchive:{...USDC_PIN},priorStaticSourceSHA256:FIRST_STATIC_PIN,staticStorageSourceSHA256:STATIC_LAYOUT_PIN,usdcStaticSourceSHA256:USDC_STATIC_PIN,usdcHistoricalIdentity:clone(source.identity),priorHeaderTransactionListSHA256:p.transactionListSHA256,sourcePins:{...SOURCE_PINS,proxy:sha(read('./first-candidate-parent-read-proxy.mjs'))},localSender,probeAddress,createNonce:0,excludedOriginalActors:[...ORIGINAL_ACTORS],excludedUSDCAdmin:USDC_ADMIN,freshAccountPreflight:{required:true,methods:['eth_getCode','eth_getTransactionCount','eth_getBalance'],addresses:[localSender,probeAddress]},knownContracts:{...CONTRACTS},historicalRuntimePins:p.code,storageKeys:clone(policy.storageKeys),pendingStorageKeys:clone(policy.pendingStorageKeys),derivedPolicy:clone(policy.derivedPolicy),startupPredecessorAdmitted:false,storageProofCryptographicallyVerified:false,localMetadataOnly:['eth_blockNumber','eth_gasPrice'],unresolvedDependencies:[...ABSENT],productionProxyReady:false,localSettlementReady:false,policy:'Parent-only read gate, canonical EIP-1898 upstream state; no latest/pending/header bodies/unknown address/unknown key, no fallback. Account/code reads only for reviewed contracts and bound fresh local addresses. Finite currently witnessed keys do not cover settlement: no actual gate startup authorized by this incomplete manifest.'};
}
export const manifestBytes=bytes;
export const manifestSHA256=m=>sha(bytes(m));
function fixedManifest(m){const x=buildProxyManifest(m?.localSender,m?.probeAddress);ok(JSON.stringify(x)===JSON.stringify(m),'manifest_scope');return x;}
const safeMethod=x=>['eth_chainId','net_version','eth_blockNumber','eth_gasPrice','eth_getBlockByNumber','eth_getBlockByHash','eth_getBalance','eth_getTransactionCount','eth_getCode','eth_getStorageAt','eth_getProof','anvil_nodeInfo','eth_getAccountInfo'].includes(x)?x:'other_or_invalid';
const stateTag=t=>{
 ok(t===PARENT.number||t===PARENT.hash||(exact(t,['blockHash'])&&t.blockHash===PARENT.hash)||(exact(t,['blockHash','requireCanonical'])&&t.blockHash===PARENT.hash&&t.requireCanonical===true)||(exact(t,['blockNumber'])&&t.blockNumber===PARENT.number),'unpinned_state');
 return {blockHash:PARENT.hash,requireCanonical:true};
};
const storageKey=k=>{ok(typeof k==='string'&&(HASH.test(k)||QUANTITY.test(k)),'invalid_storage_key');return toBeHex(BigInt(k),32)};
function qualifyFixed(req,m){
 const kinds=['eth_chainId','net_version','eth_blockNumber','eth_gasPrice'];
 ok(req&&typeof req.method==='string'&&req.jsonrpc==='2.0'&&Number.isSafeInteger(req.id)&&req.id>=0,'invalid_request');
 const method=req.method,omitted=exact(req,['jsonrpc','id','method']);
 ok(exact(req,['jsonrpc','id','method','params'])||(omitted&&kinds.includes(method)),'invalid_request');
 const p=omitted||req.params===null&&kinds.includes(method)?[]:req.params;ok(Array.isArray(p),'invalid_params');
 const base={id:req.id,method,params:[],synthetic:false};
 if(kinds.includes(method)){ok(p.length===0,'invalid_params');return {...base,synthetic:['eth_blockNumber','eth_gasPrice'].includes(method)};}
 if(method==='eth_getBlockByNumber'||method==='eth_getBlockByHash'){
  ok(p.length===2&&p[1]===false,'header_bodies_refused');ok(p[0]===(method==='eth_getBlockByNumber'?PARENT.number:PARENT.hash),'unpinned_header');return {...base,params:clone(p),expectedHeader:true};
 }
 ok(['eth_getBalance','eth_getTransactionCount','eth_getCode','eth_getStorageAt','eth_getProof'].includes(method),'method_not_allowed');
 const storage=method==='eth_getStorageAt'||method==='eth_getProof';
 ok(p.length===(storage?3:2)&&typeof p[0]==='string'&&/^0x[0-9a-fA-F]{40}$/.test(p[0]),'invalid_params');
 const address=p[0].toLowerCase(),allowed=[...Object.values(CONTRACTS),m.localSender,m.probeAddress];ok(allowed.includes(address),'unknown_address');
 const tag=stateTag(p.at(-1));
 if(!storage)return {...base,params:[address,tag]};
 const keys=m.storageKeys[address]??[];
 if(method==='eth_getStorageAt'){const k=storageKey(p[1]);ok(keys.includes(k),'unknown_storage_key');return {...base,params:[address,k,tag]};}
 ok(Array.isArray(p[1])&&p[1].length<=LIMITS.maxProofKeys,'proof_key_count');
 const wanted=p[1].map(storageKey);ok(new Set(wanted).size===wanted.length&&wanted.every(x=>keys.includes(x)),'unknown_storage_key');
 return {...base,params:[address,wanted,tag]};
}
export function qualifyRequest(req,m){return qualifyFixed(req,fixedManifest(m));}
function checkHeader(h,parent){
 return h&&Object.entries(PARENT).every(([k,v])=>h[k]===v)&&reconstructHeaderHash(h)===PARENT.hash&&Array.isArray(h.transactions)&&h.transactions.length===14&&h.transactions.every(x=>HASH.test(x))&&sha(Buffer.from(JSON.stringify(h.transactions)))===parent.transactionListSHA256;
}
const proofArray=x=>Array.isArray(x)&&x.length<=128&&x.every(s=>typeof s==='string'&&/^0x(?:[0-9a-f]{2})+$/.test(s));
function checkKnownStorage(address,k,raw){
 const v=BigInt(raw);
 if(address===CONTRACTS.axis&&k===AXIS_SLOT)return v===BigInt(CONTRACTS.axisImplementation);
 if(address===CONTRACTS.usdc){
  if(k===USDC_IMPL_SLOT)return v===BigInt(CONTRACTS.usdcImplementation);
  if(k===USDC_ADMIN_SLOT)return v===BigInt(USDC_ADMIN);
  if(k===word(1))return ((v>>160n)&255n)<=1n; // observed pause flag only, not inferred permission
  if(k===word(6))return (v&255n)===6n;
 }
 return true;
}
function checkResult(s,r,w,m){
 if(s.method==='eth_chainId')return r==='0x2105';
 if(s.method==='net_version')return r==='8453';
 if(s.expectedHeader)return checkHeader(r,w);
 if(s.method==='eth_getBalance'||s.method==='eth_getTransactionCount')return typeof r==='string'&&QUANTITY.test(r);
 if(s.method==='eth_getStorageAt')return typeof r==='string'&&HASH.test(r)&&checkKnownStorage(s.params[0],s.params[1],r);
 if(s.method==='eth_getCode'){
  if(typeof r!=='string'||!/^0x(?:[0-9a-f]{2})*$/.test(r))return false;
  const pin=w.code[s.params[0]];return pin?pin.bytes===(r.length-2)/2&&pin.keccak256===keccak256(r):r==='0x';
 }
 if(s.method==='eth_getProof'){
  if(!exact(r,['address','accountProof','balance','codeHash','nonce','storageHash','storageProof'])||r.address?.toLowerCase()!==s.params[0]||!proofArray(r.accountProof)||!QUANTITY.test(r.balance)||!HASH.test(r.codeHash)||!QUANTITY.test(r.nonce)||!HASH.test(r.storageHash)||!Array.isArray(r.storageProof)||r.storageProof.length!==s.params[1].length)return false;
  const pin=w.code[s.params[0]];if(r.codeHash!==(pin?.keccak256??keccak256('0x')))return false;
  const byKey=new Set();for(const p of r.storageProof){if(!exact(p,['key','value','proof'])||!QUANTITY.test(p.value)||!proofArray(p.proof))return false;let k;try{k=storageKey(p.key)}catch{return false;}if(byKey.has(k)||!s.params[1].includes(k))return false;byKey.add(k);
   if(!checkKnownStorage(s.params[0],k,p.value))return false;
  }
  return true; // shape/key binding only; never storage trie proof.
 }
 return false;
}
const RPC_ERROR=id=>({jsonrpc:'2.0',id:Number.isSafeInteger(id)?id:null,error:{code:-32000,message:'fixed historical read withheld'}});
const REASONS=new Set(['invalid_request','invalid_params','header_bodies_refused','unpinned_header','method_not_allowed','unknown_address','unpinned_state','invalid_storage_key','unknown_storage_key','proof_key_count','time_budget','scope_closed','origin_cap','local_cap','batch_cap','credential_echo_refused','response_limit','provider_http_error','response_shape','response_invalid','inconsistent_parent_state','invalid_utf8','upstream_failure','audit_limit','audit_failure','not_preflighted','post_header_mismatch']);
const safeError=x=>REASONS.has(x)?x:'upstream_failure';
const nowDate=t=>new Date(t).toISOString();
export const originBudgetAllows=(used,phase)=>Number.isInteger(used)&&used>=0&&used<(phase==='postflight_parent'?LIMITS.maxReads:LIMITS.maxReads-LIMITS.reservedPostflightOrigins);
function privateReadGate({m,endpoint,audit,fetcher=fetch,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 m=fixedManifest(m);ok(typeof endpoint==='string'&&EP.test(endpoint),'dedicated_endpoint_required');
 const key=endpoint.split('/').at(-1),w=readParentWitness(),start=now(),end=Date.parse(m.endUtc);w.code[CONTRACTS.usdcImplementation]=clone(m.usdcHistoricalIdentity.implementationRuntime);
 ok(Number.isSafeInteger(start)&&start>=Date.parse(m.startUtc)&&start<end,'start_window_closed');
 let origins=0,locals=0,lastFinish=null,closed=false,failure=null,preflighted=false,finishing=false,finalHeaderMatched=false,queued=0,tail=Promise.resolve(),auditSize=0;
 const cache=new Map(),observedFields=new Map();let cacheBytes=0,activeAbort=null;
 const stamp=()=>nowDate(now()),state=()=>({origins,localRequests:locals,closed,failure,preflighted,finalHeaderMatched,productionProxyReady:m.productionProxyReady});
 function record(x){
  const b=Buffer.from(JSON.stringify(x)+'\n');
  if(b.length+auditSize>LIMITS.maxAuditBytes){stop('audit_limit');throw Error(failure);}
  ok(!b.includes(Buffer.from(key))&&!b.includes(Buffer.from(endpoint)),'credential_echo_refused');
  try{audit(clone(x));auditSize+=b.length;}catch{stop('audit_failure');throw Error(failure);}
 }
 function stop(reason){if(!closed){closed=true;failure=safeError(reason);}activeAbort?.abort();return failure;}
 const timeOK=t=>!closed&&Number.isSafeInteger(t)&&t>=start&&t<end&&t-start<LIMITS.maxTimeMs&&(lastFinish===null||t>=lastFinish);
 async function origin(s,phase){
  ok(!closed,'scope_closed');
  ok(originBudgetAllows(origins,phase),'origin_cap');
  let t=now(),wakes=0;ok(timeOK(t),'time_budget');
  // Completion-to-next-start, never a start-to-start approximation.
  while(lastFinish!==null&&t-lastFinish<LIMITS.paceMs){
   ok(wakes++<LIMITS.maxEarlyWakes,'time_budget');const before=t,delay=LIMITS.paceMs-(t-lastFinish);
   ok(t+delay<end&&t+delay-start<LIMITS.maxTimeMs,'time_budget');await sleep(delay);ok(!closed,'scope_closed');t=now();ok(timeOK(t)&&t>=before,'time_budget');
  }
  ok(timeOK(t)&&(lastFinish===null||t-lastFinish>=LIMITS.minPaceMs),'time_budget');
  ok(!closed&&originBudgetAllows(origins,phase),'scope_closed');
  const begun=t,id=++origins,limit=Math.min(LIMITS.timeoutMs,LIMITS.maxTimeMs-(t-start),end-t);
  const entry={origin:id,phase,method:s.method,params:s.params,startedAt:nowDate(begun),synthetic:false};
  try{
   // Record attempted safe scope before contacting provider. A crash cannot
   // hide an origin behind a missing success row.
   record({...entry,status:'attempted'});
   const preSend=now();ok(!closed&&timeOK(preSend)&&preSend>=begun&&preSend-begun<limit,'scope_closed');
   activeAbort=new AbortController();
   const response=await fetcher(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.any([activeAbort.signal,AbortSignal.timeout(Math.max(1,limit-(preSend-begun)))])});
   ok(!closed,'scope_closed');
   if(response?.status!==200){try{await response?.body?.cancel()}catch{}throw Error('provider_http_error');}
   const declared=Number(response.headers?.get('content-length'));ok(!Number.isFinite(declared)||declared<=LIMITS.maxResponseBytes,'response_limit');ok(response.body,'response_shape');
   let n=0;const chunks=[];
   for await(const chunk of response.body){ok(!closed,'scope_closed');ok(chunk instanceof Uint8Array,'response_shape');n+=chunk.byteLength;ok(n<=LIMITS.maxResponseBytes,'response_limit');chunks.push(Buffer.from(chunk));}
   ok(!closed,'scope_closed');const raw=Buffer.concat(chunks);let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw);}catch{throw Error('invalid_utf8');}
   ok(!text.includes(key)&&!text.includes(endpoint),'credential_echo_refused');
   let v;try{v=JSON.parse(text)}catch{throw Error('response_shape');}
   const serial=JSON.stringify(v);ok(!serial.includes(key)&&!serial.includes(endpoint),'credential_echo_refused');
   ok(exact(v,['id','jsonrpc','result'])&&v.id===id&&v.jsonrpc==='2.0'&&checkResult(s,v.result,w,m),'response_invalid');
   const f=now();ok(timeOK(f)&&f>=begun&&f-begun<=limit,'time_budget');
   // Bound genuinely fresh sender/probe historical state. No source token
   // state or balance edits performed by this read proxy.
   if([m.localSender,m.probeAddress].includes(s.params[0])){
    if(s.method==='eth_getBalance'||s.method==='eth_getTransactionCount')ok(v.result==='0x0','response_invalid');
    if(s.method==='eth_getProof')ok(v.result.balance==='0x0'&&v.result.nonce==='0x0'&&v.result.codeHash===keccak256('0x'),'response_invalid');
   }
   acceptConsistentFields(s,v.result);
   ok(!closed,'scope_closed');lastFinish=f;record({...entry,status:'observed',finishedAt:nowDate(f),resultSHA256:sha(raw)});
   ok(!closed,'scope_closed');return clone(v.result);
  }catch(e){stop(e?.message);try{record({...entry,status:'withheld',finishedAt:stamp(),reason:failure});}catch{}throw Error(failure||'upstream_failure');}
  finally{activeAbort=null;}
 }
 // Cross-bind the scalar observations from separate RPC methods at the
 // exact same parent. This detects inconsistencies, not Merkle proof validity.
 function acceptConsistentFields(s,r){
  const address=s.params[0],prefix=address+':',fields=[];
  if(s.method==='eth_getBalance')fields.push(['balance',String(BigInt(r))]);
  else if(s.method==='eth_getTransactionCount')fields.push(['nonce',String(BigInt(r))]);
  else if(s.method==='eth_getCode')fields.push(['codehash',keccak256(r)]);
  else if(s.method==='eth_getStorageAt')fields.push(['storage:'+s.params[1],String(BigInt(r))]);
  else if(s.method==='eth_getProof'){
   fields.push(['balance',String(BigInt(r.balance))],['nonce',String(BigInt(r.nonce))],['codehash',r.codeHash],['storagehash',r.storageHash]);
   for(const p of r.storageProof)fields.push(['storage:'+storageKey(p.key),String(BigInt(p.value))]);
  }
  for(const [k,v] of fields)ok(!observedFields.has(prefix+k)||observedFields.get(prefix+k)===v,'inconsistent_parent_state');
  for(const [k,v] of fields)observedFields.set(prefix+k,v);
 }
 const cacheKey=s=>JSON.stringify([s.method,s.params]);
 function seeded(s,result){const k=cacheKey(s);if(cache.has(k))return;const n=Buffer.byteLength(JSON.stringify(result));ok(cacheBytes+n<=LIMITS.maxCachedBytes,'response_limit');cacheBytes+=n;cache.set(k,clone(result));}
 async function prepare(){
  ok(!preflighted&&!closed&&origins===0,'scope_closed');
  try{
   const c={method:'eth_chainId',params:[]},h={method:'eth_getBlockByNumber',params:[PARENT.number,false],expectedHeader:true};
   const chain=await origin(c,'preflight_chain');ok(!closed,'scope_closed');seeded(c,chain);
   const header=await origin(h,'preflight_parent');ok(!closed,'scope_closed');seeded(h,header);
   seeded({...h,method:'eth_getBlockByHash',params:[PARENT.hash,false]},header);
   // A local CREATE address must not be assumed empty merely because it was
   // generated offline. Check both bound addresses before opening the listener.
   for(const address of [m.localSender,m.probeAddress]){
    for(const method of m.freshAccountPreflight.methods){
     const req={method,params:[address,{blockHash:PARENT.hash,requireCanonical:true}]};
     const result=await origin(req,'preflight_fresh_account');ok(!closed,'scope_closed');seeded(req,result);
    }
   }
   preflighted=true;return state();
  }catch(e){stop(e?.message);return state();}
 }
 async function one(req){
  if(closed||finishing)return RPC_ERROR(req?.id);
  try{
   ok(preflighted,'not_preflighted');ok(++locals<=LIMITS.maxLocalRequests,'local_cap');ok(timeOK(now()),'time_budget');
   const s=qualifyFixed(req,m);
   if(s.synthetic){const result=s.method==='eth_blockNumber'?PARENT.number:PARENT.baseFeePerGas;
    record({localRequest:locals,method:s.method,status:'fixed_metadata',synthetic:true,basis:s.method==='eth_gasPrice'?'parent_base_fee_not_market_gas_price':'fixed_parent_number',resultSHA256:sha(Buffer.from(JSON.stringify(result))),time:stamp()});ok(!closed,'scope_closed');return {jsonrpc:'2.0',id:s.id,result};}
   const k=cacheKey(s);
   if(cache.has(k)){const result=clone(cache.get(k));record({localRequest:locals,method:s.method,params:s.params,status:'same_anchor_cache',synthetic:false,time:stamp(),resultSHA256:sha(Buffer.from(JSON.stringify(result)))});ok(!closed,'scope_closed');return {jsonrpc:'2.0',id:s.id,result};}
   const result=await origin(s,'lazy_state');ok(!closed,'scope_closed');seeded(s,result);return {jsonrpc:'2.0',id:s.id,result};
  }catch(e){stop(e?.message);try{record({localRequest:locals,method:safeMethod(req?.method),status:'request_withheld',reason:failure,time:stamp()});}catch{}return RPC_ERROR(req?.id);}
 }
 function handle(input){
  const batch=Array.isArray(input),items=batch?input:[input];
  if(closed||finishing)return Promise.resolve(RPC_ERROR(null));
  if(items.length<1||items.length>LIMITS.maxBatch||queued+items.length>LIMITS.maxQueued){stop('batch_cap');return Promise.resolve(RPC_ERROR(null));}
  // Pre-qualify all items in a batch: no earlier otherwise-valid origin can
  // proceed when a forbidden method/address is hidden later in the batch.
  try{for(const req of items)qualifyFixed(req,m);}catch(e){stop(e?.message);try{record({method:'other_or_invalid',status:'batch_scope_withheld',reason:failure,time:stamp()});}catch{}return Promise.resolve(RPC_ERROR(null));}
  queued+=items.length;
  const task=tail.then(async()=>{
   const out=[];let size=0;
   for(const req of items){const row=await one(req);size+=Buffer.byteLength(JSON.stringify(row));if(size>LIMITS.maxResponseBytes){stop('response_limit');return RPC_ERROR(null);}out.push(row);}
   return batch?out:out[0];
  });
  tail=task.catch(()=>stop('upstream_failure')).finally(()=>queued-=items.length);
  return task.catch(()=>RPC_ERROR(null));
 }
 async function finalize(){
  if(finishing)return state();finishing=true;await tail;
  if(!closed&&preflighted){
   try{await origin({method:'eth_getBlockByNumber',params:[PARENT.number,false],expectedHeader:true},'postflight_parent');ok(!closed,'scope_closed');finalHeaderMatched=true;closed=true;}catch(e){stop(e?.message);}
  }
  return state();
 }
 return {prepare,handle,finalize,state,stop:()=>stop('scope_closed')};
}
// Fixture-only injection; a caller cannot obtain the real default transport.
export function createMockParentReadGate(options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch&&typeof options.now==='function'&&typeof options.sleep==='function'&&typeof options.audit==='function','fixture_transport_required');
 return privateReadGate(options);
}
export function createLocalProxyServer(gate){
 return http.createServer({requestTimeout:LIMITS.timeoutMs,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
  const reply=(v,status=200)=>{res.statusCode=status;res.setHeader('content-type','application/json');res.end(JSON.stringify(v));};
  if(req.method!=='POST'||req.url!=='/'||req.socket.remoteAddress!=='127.0.0.1'||req.headers['content-type']?.split(';')[0].trim()!=='application/json'){gate.stop();reply(RPC_ERROR(null),400);return;}
  try{let n=0;const parts=[];for await(const data of req){n+=data.length;if(n>LIMITS.maxBodyBytes){gate.stop();reply(RPC_ERROR(null),413);return;}parts.push(data);}
   const input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));reply(await gate.handle(input));
  }catch{gate.stop();reply(RPC_ERROR(null),400);}
 });
}
const SHARED=new URL('base-2026-12-31-market-read-exclusive.lock',E);
function ownedLock(path,metadata){
 const fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let done=false;
 const release=()=>{if(done)return;done=true;try{const current=lstatSync(path);if(!current.isSymbolicLink()&&current.dev===owned.dev&&current.ino===owned.ino)unlinkSync(path);}catch(e){if(e?.code!=='ENOENT')throw e;}finally{closeSync(fd);}};
 try{writeFileSync(fd,JSON.stringify(metadata)+'\n');fsyncSync(fd);}catch(e){release();throw e;}return release;
}
async function main(){
 const [cmd,a,b,c,...extra]=process.argv.slice(2);ok(extra.length===0,'usage');
 if(cmd==='--manifest'){ok(typeof a==='string'&&typeof b==='string'&&c===undefined,'usage');process.stdout.write(bytes(buildProxyManifest(a,b)));return;}
 ok(cmd==='--run'&&typeof a==='string'&&/^[a-f0-9]{64}$/.test(b)&&typeof c==='string','approved_manifest_required');
 const raw=readFileSync(a);ok(raw.length<=1024*1024&&sha(raw)===b,'approved_manifest_changed');const m=fixedManifest(JSON.parse(raw));ok(bytes(m).equals(raw),'approved_manifest_changed');
 // BLOCKED BY DESIGN: require a new independently reviewed source/manifest
 // and exact dependency/slot coverage before enabling any actual origin.
 ok(m.productionProxyReady===true&&m.localSettlementReady===true&&m.unresolvedDependencies.length===0,'incomplete_lazy_state_scope');
 ok(Date.now()>=Date.parse(START)&&Date.now()<Date.parse(END),'start_window_closed');
 const attempt=new URL(PREFIX+'proxy-acquisition.lock',E);ok(!existsSync(attempt),'sample_already_retained');
 const metadata={profile:m.profile,manifestSHA256:b,startedAt:new Date().toISOString(),pid:process.pid};
 const release=ownedLock(SHARED,metadata);let fd=null,server=null,gate=null,closing=false;
 const close=async()=>{if(closing)return;closing=true;
  try{if(server)await new Promise(r=>{server.close(r);server.closeAllConnections();});if(gate){const result=await gate.finalize();console.log(JSON.stringify(result));if(result.failure||!result.finalHeaderMatched)process.exitCode=1;}}
  finally{if(fd!==null)closeSync(fd);release();}
 };
 try{
  const x=openSync(attempt,'wx',0o600);try{writeFileSync(x,JSON.stringify(metadata)+'\n');fsyncSync(x);}finally{closeSync(x);}
  fd=openSync(c,'wx',0o600);
  gate=privateReadGate({m,endpoint:process.env.BASE_RPC_URL||'',audit:row=>{writeFileSync(fd,JSON.stringify(row)+'\n');fsyncSync(fd);}});
  const prep=await gate.prepare();ok(prep.preflighted&&!prep.closed,'preflight_failed');
  server=createLocalProxyServer(gate);server.once('error',()=>{gate.stop();void close();process.exitCode=1;});
  server.listen(LIMITS.port,'127.0.0.1',()=>console.log(JSON.stringify({ready:true,port:LIMITS.port,parent:PARENT.hash,manifestSHA256:b})));
  process.once('SIGTERM',()=>void close());process.once('SIGINT',()=>void close());setTimeout(()=>void close(),LIMITS.maxTimeMs).unref();
 }catch(e){gate?.stop();await close();throw e;}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(()=>{console.error('Fixed first-candidate parent proxy unavailable or incomplete');process.exitCode=1;});
