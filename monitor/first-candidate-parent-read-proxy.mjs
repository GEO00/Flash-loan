// Parent-only source read gate for a disposable local research fork.
// Current finite storage policy is intentionally INCOMPLETE; actual startup
// remains blocked until separately reviewed historical dependency witnesses.
import http from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,fstatSync,lstatSync,unlinkSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {AbiCoder,getCreateAddress,keccak256,toBeHex} from 'ethers';
import {readVerifiedEvidence as replayNominal} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {readVerifiedEvidence as replayDenimSystem} from './base-parent-denim-system-identity-runner.mjs';
import {readVerifiedEvidence as replayDenimContinuation} from './base-parent-denim-system-continuation-runner.mjs';
import {buildManifest as buildDenimContinuationManifest} from './base-parent-denim-system-continuation.mjs';
import {readVerifiedEvidence as replayDenimFinalCompletion} from './base-parent-denim-beneficiary-completion-runner.mjs';
import {buildManifest as buildDenimFinalCompletionManifest} from './base-parent-denim-beneficiary-completion.mjs';
import {readVerifiedEvidence as replayV4Parent} from './base-first-v4-parent-state-runner.mjs';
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
// Prospective only; no actual window approved or frozen before all dependencies.
export const START='2027-01-01T03:05:00.000Z',END='2027-01-01T03:35:00.000Z';
export const LIMITS=Object.freeze({port:38551,maxReads:240,reservedPostflightOrigins:1,maxTimeMs:480000,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxResponseBytes:4*1024*1024,maxAuditBytes:4*1024*1024,maxCachedBytes:32*1024*1024,maxLocalRequests:500,maxBodyBytes:65536,maxBatch:16,maxQueued:32,maxEarlyWakes:5,maxProofKeys:16});
export const PARENT=Object.freeze({number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',parentHash:'0xd91db0d3be8b5175eab36c2e55d821972bbd1f1e6605d3b95cc19232baa1e529',stateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b',timestamp:'0x6b359e8e',baseFeePerGas:'0x4c4b40',transactionsRoot:'0x80b3c37266cabe9b7f20d5cd601f2142f2045b2be11db4b2b6a9bfe82e571366',receiptsRoot:'0xea08c0b04ef66a5b0a2efe1129217d6317ca19b2e5c36741f7de2ad5c88a33c3'});
export const CONTRACTS=Object.freeze({v3:'0xe1bfc5ada1125718b53b2affc638ba9981f6070f',factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',manager:'0x498581ff718922c3f8e6a244956af099b2652b2b',hook:'0xb0b24b89db0dafbe43c5b40226b63a179f592880',axis:'0x5be75e3b0aff5d1a042a5363ae36acb1d6d755ea',axisImplementation:'0x24eb5084f83bea9f0eda8d53130bad9b62e08788',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',usdcImplementation:'0x2ce6311ddae708829bc0784c967b7d77d19fd779'});
// Proposed exact account-only companion scope for the pending amended Denim
// witness; these are NOT allowed upstream until actual source observations and
// a new independent review. No vault storage, implementation or proof.
const PENDING_SYSTEM_ACCOUNTS=Object.freeze({beneficiary:'0x0000000000000000000000000000000000000000',baseFeeVault:'0x4200000000000000000000000000000000000019',l1FeeVault:'0x420000000000000000000000000000000000001a',operatorFeeVault:'0x420000000000000000000000000000000000001b'});
const DENIM_ACTORS=Object.freeze({baseTime:'0x4200000000000000000000000000000000000030',baseTimeImplementation:'0xc0d3c0d3c0d3c0d3c0d3c0d3c0d3c0d3c0d30030',l1Block:'0x4200000000000000000000000000000000000015',l1BlockImplementation:'0x3ba4007f5c922fbb33c454b41ea7a1f11e83df2c',proxyAdmin:'0x4200000000000000000000000000000000000018',systemDepositor:'0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001',baseFeeVault:PENDING_SYSTEM_ACCOUNTS.baseFeeVault,l1FeeVault:PENDING_SYSTEM_ACCOUNTS.l1FeeVault,operatorFeeVault:PENDING_SYSTEM_ACCOUNTS.operatorFeeVault,localDefaultBeneficiary:PENDING_SYSTEM_ACCOUNTS.beneficiary});
const CORRECTED_DENIM_IMPL='0x8bde8f549f56d405f07e1aa15df9e1fc69839881';
const CORRECTED_DENIM_RUNTIME=Object.freeze({bytes:1813,sha256:'06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8',keccak256:'0x3828c878b385799d77f7a600108743e04ec8f049bfc778ecd3941c86cf0164bb'});
const CORRECTED_DENIM_ACTORS=Object.freeze({...DENIM_ACTORS,l1BlockImplementation:CORRECTED_DENIM_IMPL});
export const DENIM_CONTINUATION_MANIFEST='cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08';
const DENIM_CONTINUATION_SOURCE='a19fec916b7dc01e48cc8b494a4fdc65e0635621f3df6a253f54f6370fddd31b',DENIM_CONTINUATION_RUNNER='11d374876cef4c1534225f51ad018ce5dc4258d30eb74b381e4ed8897fc71e3b';
const DENIM_CONTINUATION_PREFIX='base-2027-01-01-parent-denim-system-continuation-';
export const DENIM_FINAL_COMPLETION_MANIFEST='92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc';
export const DENIM_FINAL_ACTUAL_ARCHIVE=Object.freeze({manifest:DENIM_FINAL_COMPLETION_MANIFEST,rg:'7665e231f04f639726780367bc3ed5de5ad5dd61f4677d03a659804684e89693',rr:'b65ca28d89a0cc81a4ba8eed19b4c450dfcbe6098f5cdc11ec5c6e7af78670d3',jg:'ac3c9196937f3c3e93d98d67146c60f1cdf90bff386fdd42db09634284dae9d4',jr:'3882c6a07e77aa735a3c2b76a7b095d6746f29108e1506514360d8ccaa2d9acd'});
const DENIM_FINAL_COMPLETION_SOURCE='952d19a442aa23e827be846bd7414f521e1351c8d4168f38e5a5e720e66678f1',DENIM_FINAL_COMPLETION_RUNNER='2e82955ff2eeb8dae7e3bee087d983b22ec002db38230c92ed8cdf606f5c7cfe',DENIM_FINAL_COMPLETION_PREFIX='base-2027-01-01-parent-denim-beneficiary-completion-';
export const DENIM_SECOND_TERMINAL_ARCHIVE=Object.freeze({manifest:DENIM_CONTINUATION_MANIFEST,rg:'d13cdcd02567f8a7a9106c0a06a7c42ea39eadd4f2cbc440428cc4cdd58d8dde',rr:'e34feffe4b7bdd45057bf3ba8171ee01271111cdb7bbea531ce135bce03a396d',jg:'73a93991245b80cfddf4627209d9a91cc1578b52c3ec1073356494dc09a4bec7',jr:'6397ad5fbe0ed3bc7ebc709a3203c68dc73ea1ff4b3ea8d307c8c07cc2ec1b9d'});
const DENIM_MANIFEST='9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528',DENIM_STATIC='edf86ea076cd3f5c5cb38a7efd2ccd5ade75c84593aba26b2d5c0e0aa8aba638',DENIM_PREFIX='base-2027-01-01-parent-denim-system-identity-';
const DENIM_ADMIN_SLOT='0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103';
const PENDING_SYSTEM_POLICY=Object.freeze({addresses:PENDING_SYSTEM_ACCOUNTS,methods:Object.freeze(['eth_getCode','eth_getTransactionCount','eth_getBalance']),vaultRuntimeHypothesis:Object.freeze({bytes:2055,keccak256:'0x1f958654ab06a152993e7a0ae7b6dbb0d4b19265cc9337b8789fe1353bd9dc35',sha256:'5dcd6f463e4a502836560cbd1e7e4dd3eb37d3282b1c14f70bb31ff8c35ca112'}),sourceFeeHandlerSHA256:'53d2b764f358b6626499ef5c37c94e321475d32faafb2cf50c782b357b1cf9ab',sourceReviewBasis:'Pending amended Denim witness, static primary-source hypothesis only; actual balance/nonce/runtime binding pending',storageAdmitted:false,implementationAdmitted:false,proofAdmitted:false,accountReadsAdmitted:false});
const ORIGINAL_ACTORS=Object.freeze(['0xae5ec713342b07ede21643615309a3f776776593','0x563203867b12cf2405f415042db11f6fa9fb937b']);
const USDC_ADMIN='0x4fc7850364958d97b4d3f5a08f79db2493f8ca44',USDC_IMPL_SLOT='0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3',USDC_ADMIN_SLOT='0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b';
const AXIS_SLOT='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',POOL_ID='0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa';
const POOL_STORAGE_BASE=keccak256(AbiCoder.defaultAbiCoder().encode(['bytes32','uint256'],[POOL_ID,6]));
const AXIS_NAMESPACE='0x52c63247e1f47db19d5ce0460030c497f067ca4cebf71ba98eeadabe20bace00';
const FIRST_STATIC_PIN='d0b2bb44a2d879929f6bdf82ca679f2871faf7b7947bf36547adf54abd3fd5cc';
const STATIC_LAYOUT_PIN='6f75e18b0d294c4d4e3a3ae58a60b8151784d710748e634fd3a8e30469b77def';
const USDC_STATIC_PIN='6b7d18899c49c2e15e83eb265c670761459b8da4ae469072ec5d37fe1eae16ee';
const USDC_PIN=Object.freeze({prefix:'base-2027-01-01-parent-usdc-identity-',manifest:'565976253df77ab87da71a75b87532fc341db5f221cde2723179af9c10380076',rg:'bf8946a9c49d4bcdca9e7049cd012aea789a04df8acd294dc7c6c630724d3f41',rr:'ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a',jg:'6adea17b1af5235087455dd9c5713f200358236a5b9661c1574b8305a83eff51',jr:'67ae7c875b7fa09deaccd55dedd61ad5131d03ebe4a906032afc5919919e7af3'});
const V4_PARENT_PIN=Object.freeze({prefix:'base-2027-01-01-first-v4-parent-state-',manifest:'f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb',rg:'0e8a620f6042056698edf531943a2e6bc074d24cb1e5c475f81b3d3255d94a2a',rr:'be910f2eab1bfb75adf7ca42337ed9f5fa647d6d41a5ea77be09abe0c2bb0a82',jg:'2d11624d73d6d3afc25cf382c2b8ec0a3382b5f6f15e688cafce19c6870847f6',jr:'a21c97381754821ec804754d392ed70b1e0fc993f1144e2a04e7d7af7f7e462c'});
const ABSENT=['factory_getter_storage_layout_if_required','denim_system_startup_and_predecessor_header_if_required','exact_local_seed_public_owner_witness_and_new_approval','independent_combined_scope_review'];
const ABI=AbiCoder.defaultAbiCoder(),word=n=>toBeHex(BigInt(n),32),offset=(k,n)=>word(BigInt(k)+BigInt(n));
const addressSlot=(account,slot)=>keccak256(ABI.encode(['address','uint256'],[account,BigInt(slot)]));
const signedSlot=(type,value,slot)=>keccak256(ABI.encode([type,'uint256'],[value,BigInt(slot)]));
const exactJSON=(u,v)=>JSON.stringify(u)===JSON.stringify(v);
const PIN=Object.freeze({prefix:'base-2027-01-01-first-candidate-hooked-nominal-quote-',manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'});
const SOURCE_PINS=Object.freeze({'./header-log-bloom.mjs':'35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5','./candidate-first-hooked-nominal-quote-runner.mjs':'a31c728d3e0dc7d1882378f54fbf8995a42918953e91e0e1065b53bf4cb5e02c','./candidate-first-hooked-nominal-quote.mjs':'fa0588a1ae2583343a5a417df5555a89802de15cb455228bc9137d726a98a1e9','./v4-identity-state.mjs':'63bac124d029fafe66206532ea342433202ff5416ab092038fc63d3f52c64d9d','./base-seven-candidate-transfer-observations.mjs':'69ce519909d40eb5b3688d364d693ae805a2018f96bc66ed86837b9bfe46c4b6','./base-parent-usdc-identity.mjs':'25f9a01d5d1d02faf7969ec8295b5632ed81ff65379e88f59065daa2221d659e','./base-parent-usdc-identity-runner.mjs':'b828a615ea04d4b7c76d3763b64d3a3a192831a768b5be34f9721d257f74e25a','./base-first-v4-parent-state.mjs':'2d511c7fa3a17866441734b293919b0ac38a7789d9648e507a6684916083d8ca','./base-first-v4-parent-state-runner.mjs':'3eed6cc4cf8633c80b1b79f973880ab97aec205cb1446a9435c14ca4d79e6a24','./base-parent-denim-system-identity.mjs':'af63cbeca757b467721ae399e66664fbc36f04f8cc8639652870e52dac98d284','./base-parent-denim-system-identity-runner.mjs':'b8593d7566b990996c2a700878854a9332408c64f09ffb825f5d1e028470f8aa'});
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
let v4Cache=null;
export function readActualV4PathWitness(){
 for(const n of ['./base-first-v4-parent-state.mjs','./base-first-v4-parent-state-runner.mjs'])ok(sha(read(n))===SOURCE_PINS[n],'v4_parent_source_changed');
 const f=n=>new URL(V4_PARENT_PIN.prefix+n,E);
 for(const [n,h] of [['manifest.json',V4_PARENT_PIN.manifest],['result.json.gz',V4_PARENT_PIN.rg],['journal.jsonl.gz',V4_PARENT_PIN.jg]])ok(sha(readFileSync(f(n)))===h,'v4_parent_archive_digest');
 if(!v4Cache){
  const a=replayV4Parent(f('result.json.gz'),V4_PARENT_PIN.rg,V4_PARENT_PIN.rr,f('journal.jsonl.gz'),V4_PARENT_PIN.jg,V4_PARENT_PIN.jr),p=a.projection,z=p?.path,r=z?.conditionalNominal;
  ok(a.fixture===false&&a.requests===8&&a.failure===null&&a.manifestSHA256===V4_PARENT_PIN.manifest&&p.parentHash===PARENT.hash&&p.canonicalRecheckMatched===true&&p.managerRuntimeMatched===true&&p.actualHistoricalParentStorageEvidence===true&&p.fixtureStorageValues===false&&p.localStoragePathCompatible===true&&p.conditionalLocalStoragePathCompatible===true,'v4_parent_actual');
  for(const key of ['transactionBodyRootVerified','transactionPrestateVerified','fullStateVerified','completeBitmapObserved','allTicksObserved','storageProofVerified','actualHistoricalCallModeVerified','tokenBalancesVerified','permissionlessSettlementVerified','allInProfitVerified','profitDetermined','candidateEligible','currentVerified','executionAdmitted','executable'])ok(a[key]===false,'v4_parent_boundary');
  ok(p.slot0.tick===-302064&&p.slot0.protocolFeePacked===0&&p.slot0.protocolFeeZeroForOne===0&&p.slot0.protocolFeeOneForZero===0&&p.slot0.lpFeePips===100&&p.liquidity.value==='394797514500911613'&&p.hookStart.value==='1792580400','v4_parent_config');
  ok(z.strictOneWordNoCrossing===true&&z.conditionalLocalStoragePathCompatible===true&&z.activeWord===-1180&&z.activeBit===16&&z.nearestLowerTickOrWordEdge===-302080&&z.lowerBoundaryIsInitialized===false&&BigInt(z.grossInputNoFeeLowerPriceBound)>BigInt(z.lowerBoundaryPrice)&&z.withheldReason===null,'v4_parent_no_crossing');
  ok(r.inputRaw==='19709117344370735360'&&r.outputRaw==='1502519'&&r.priorNominalOutputRaw==='1502519'&&r.priorNominalMatches===true&&r.conditionalOnly===true&&r.tickAfter===p.slot0.tick&&r.combinedFeePips===100,'v4_parent_nominal_binding');
  const roles={parent_slot0:{address:CONTRACTS.manager,word:p.slot0.raw},parent_liquidity:{address:CONTRACTS.manager,word:p.liquidity.raw},'parent_bitmap_-1180':{address:CONTRACTS.manager,word:p.bitmap['-1180'].raw},'parent_bitmap_-1181':{address:CONTRACTS.manager,word:p.bitmap['-1181'].raw},parent_hook_start:{address:CONTRACTS.hook,word:p.hookStart.raw}};
  const slots={};
  for(const [role,expected] of Object.entries(roles)){
   const entry=a.journal.find(x=>x.role===role);ok(entry?.method==='eth_getStorageAt'&&entry.params[0]===expected.address&&HASH.test(entry.params[1])&&exactJSON(entry.params[2],{blockHash:PARENT.hash,requireCanonical:true})&&entry.result===expected.word,'v4_parent_storage_scope');
   slots[role]={address:entry.params[0],key:entry.params[1],word:entry.result};
  }
  v4Cache={projection:clone(p),slots};
 }
 return clone(v4Cache);
}
function derivedStoragePolicy(sender,probe,source,v4){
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
 const v4slots=v4.slots;
 ok(v4slots.parent_slot0.key===base&&v4slots.parent_liquidity.key===offset(base,3)&&v4slots['parent_bitmap_-1180'].key===mb[0].key&&v4slots['parent_bitmap_-1181'].key===mb[1].key&&v4slots.parent_hook_start.key===hookKey,'v4_actual_source_key_binding');
 const storageKeys={
  [CONTRACTS.axis]:[AXIS_SLOT,...axisBalances,...axisAllow],
  [CONTRACTS.usdc]:[USDC_IMPL_SLOT,USDC_ADMIN_SLOT,word(1),word(6),...usdcBalances,...usdcAllow],
  [CONTRACTS.v3]:[...fixed,...obs.map(o=>o.key),...bitmap.map(o=>o.key),...ticks.flatMap(t=>t.keys)],
  [CONTRACTS.manager]:[base,offset(base,1),offset(base,3),...mb.map(o=>o.key)],
  [CONTRACTS.hook]:[hookKey]
 };
 const pendingStorageKeys={};
 const excludedStorageKeys={[CONTRACTS.manager]:[offset(base,2),...protocolFees]};
 for(const [address,keys] of Object.entries(storageKeys))ok(Object.values(CONTRACTS).includes(address)&&new Set(keys).size===keys.length&&keys.every(s=>HASH.test(s)),'duplicate_or_invalid_keys');
 ok(Object.values(excludedStorageKeys).flat().every(k=>HASH.test(k)&&!storageKeys[CONTRACTS.manager].includes(k)),'pending_key_scope');
 return {storageKeys,pendingStorageKeys,excludedStorageKeys,derivedPolicy:{tokenAccounts:accounts,allowanceOwner:probe,allowanceSpenders:spenders,axisNamespace:AXIS_NAMESPACE,usdcBalanceSlot:9,usdcAllowanceSlot:10,usdcBlacklistBit:255,usdcPauserPausedWord:word(1),usdcDecimalsWord:word(6),managerPathPolicy:'Actual conditional zeroForOne path, no tick crossing, protocolFee0. Only feeGrowthGlobal0 and two observed bitmap words beyond existing slot0/liquidity; alternate word preflight parity only. Other-side feeGrowth and protocol fee mappings excluded.',factoryStorageKeysAdmitted:false,factoryProofAdmitted:false}};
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
const systemFile=n=>new URL(DENIM_PREFIX+n,E);
function frozenDenimPlan(){
 for(const n of ['./base-parent-denim-system-identity.mjs','./base-parent-denim-system-identity-runner.mjs'])ok(sha(read(n))===SOURCE_PINS[n],'denim_source_changed');
 const b=readFileSync(systemFile('manifest.json')),p=readFileSync(systemFile('public-source-pins.json'));
 ok(sha(b)===DENIM_MANIFEST&&sha(p)===DENIM_STATIC,'denim_source_digest');
 const m=JSON.parse(b),source=JSON.parse(p),a=DENIM_ACTORS;
 ok(m.profile==='first_candidate_parent_denim_system_predeploy_identity_and_fee_accounts_v2'&&m.chainId===8453&&m.parent.hash===PARENT.hash&&m.parent.number===PARENT.number&&m.parent.stateRoot===PARENT.stateRoot&&m.limits.maxOriginReads===35&&exactJSON(m.addresses,a),'denim_manifest_scope');
 const proxy=source.expected.proxyRuntime;
 ok(proxy.bytes===2055&&proxy.sha256===PENDING_SYSTEM_POLICY.vaultRuntimeHypothesis.sha256&&source.expected.proxyKeccak===PENDING_SYSTEM_POLICY.vaultRuntimeHypothesis.keccak256&&source.expected.defaultLocalCoinbase===a.localDefaultBeneficiary,'denim_static_fee_accounts');
 const storageKeys={[a.baseTime]:[DENIM_ADMIN_SLOT,AXIS_SLOT,word(0)],[a.l1Block]:[DENIM_ADMIN_SLOT,AXIS_SLOT,...[0,1,2,3,4,5,7,8].map(word)]};
 const codeContracts=[a.baseTime,a.baseTimeImplementation,a.l1Block,a.l1BlockImplementation],accountOnly=[a.systemDepositor,a.baseFeeVault,a.l1FeeVault,a.operatorFeeVault,a.localDefaultBeneficiary];
 const state={blockHash:PARENT.hash,requireCanonical:true},reqs=[['chain','eth_chainId',[]],['pre_header','eth_getBlockByNumber',[PARENT.number,false]]];
 for(const [name,address,impl] of [['base_time',a.baseTime,a.baseTimeImplementation],['l1_block',a.l1Block,a.l1BlockImplementation]])reqs.push([name+'_proxy_code','eth_getCode',[address,state]],[name+'_admin_slot','eth_getStorageAt',[address,DENIM_ADMIN_SLOT,state]],[name+'_implementation_slot','eth_getStorageAt',[address,AXIS_SLOT,state]],[name+'_bound_code','eth_getCode',[impl,state]]);
 for(const i of [0,1,2,3,4,5,7,8])reqs.push(['l1_word_'+i,'eth_getStorageAt',[a.l1Block,word(i),state]]);
 reqs.push(['base_time_word_0','eth_getStorageAt',[a.baseTime,word(0),state]],['system_sender_nonce','eth_getTransactionCount',[a.systemDepositor,state]],['system_sender_balance','eth_getBalance',[a.systemDepositor,state]],['system_sender_code','eth_getCode',[a.systemDepositor,state]]);
 for(const [name,address] of [['base_fee_vault',a.baseFeeVault],['l1_fee_vault',a.l1FeeVault],['operator_fee_vault',a.operatorFeeVault],['local_beneficiary',a.localDefaultBeneficiary]])reqs.push([name+'_code','eth_getCode',[address,state]],[name+'_nonce','eth_getTransactionCount',[address,state]],[name+'_balance','eth_getBalance',[address,state]]);
 reqs.push(['post_header','eth_getBlockByNumber',[PARENT.number,false]]);
 ok(exactJSON(m.requests,reqs.map(([role,method,params],i)=>({id:i+1,role,method,params})))&&reqs.length===35,'denim_request_scope');
 const codePins={
  [a.baseTime]:{bytes:proxy.bytes,keccak256:source.expected.proxyKeccak,sha256:proxy.sha256},
  [a.l1Block]:{bytes:proxy.bytes,keccak256:source.expected.proxyKeccak,sha256:proxy.sha256},
  [a.baseTimeImplementation]:{...source.expected.baseTimeRuntime,keccak256:source.expected.baseTimeImplKeccak},
  [a.l1BlockImplementation]:{...source.expected.l1BlockRuntime,keccak256:source.expected.l1BlockImplKeccak},
  [a.systemDepositor]:{bytes:0,keccak256:keccak256('0x'),sha256:sha(Buffer.alloc(0))},
  [a.localDefaultBeneficiary]:{bytes:0,keccak256:keccak256('0x'),sha256:sha(Buffer.alloc(0))}
 };
 for(const address of [a.baseFeeVault,a.l1FeeVault,a.operatorFeeVault])codePins[address]={bytes:proxy.bytes,keccak256:source.expected.proxyKeccak,sha256:proxy.sha256};
 ok(Object.keys(codePins).length===9&&Object.values(codePins).every(p=>Number.isInteger(p.bytes)&&HASH.test(p.keccak256)&&/^[a-f0-9]{64}$/.test(p.sha256)),'denim_code_pin_shape');
 return {manifest:m,plan:{manifestSHA256:DENIM_MANIFEST,sourceSHA256:DENIM_STATIC,addresses:clone(a),codeContracts,accountOnly,proxyAdminReadAdmitted:false,storageKeys,codePins,accountOnlyMethods:['eth_getCode','eth_getTransactionCount','eth_getBalance'],proofAdmitted:false,actualArchiveVerified:false}};
}
export function readPendingDenimPlan(){return clone({...frozenDenimPlan().plan,originalHypothesisSuperseded:true,observedCorrectedImplementation:CORRECTED_DENIM_IMPL,correctedImplementationRuntimeHypothesis:CORRECTED_DENIM_RUNTIME,correctedImplementationAdmitted:false,pendingContinuationRequired:true});}
export function readPendingDenimContinuationPlan(manifestSHA256){
 ok(manifestSHA256===DENIM_CONTINUATION_MANIFEST,'denim_continuation_manifest_required');
 const continuationFile=n=>new URL(DENIM_CONTINUATION_PREFIX+n,E);
 const {manifest:oldManifest,plan:oldPlan}=frozenDenimPlan();
 ok(sha(readFileSync(continuationFile('manifest.json')))===manifestSHA256,'denim_continuation_manifest_digest');
 const m=JSON.parse(readFileSync(continuationFile('manifest.json'))),canonical=buildDenimContinuationManifest();
 ok(bytes(canonical).equals(readFileSync(continuationFile('manifest.json')))&&exactJSON(m,canonical)&&m.profile==='parent_denim_failed_scope_fixed_29_origin_continuation_v1'&&m.chainId===8453&&m.parent.hash===PARENT.hash&&m.parent.number===PARENT.number&&m.parent.stateRoot===PARENT.stateRoot&&m.requests.length===29&&m.limits.maxOriginReads===29,'denim_continuation_manifest_identity');
 ok(m.priorTerminal.archive.manifest===DENIM_MANIFEST&&m.priorTerminal.reachedOrigins===9&&m.priorTerminal.failure?.id===9&&m.priorTerminal.failure.reason==='implementation_slot_mismatch'&&m.priorTerminal.observedImplementation===CORRECTED_DENIM_IMPL&&m.priorTerminal.observedImplementationWord==='0x'+'0'.repeat(24)+CORRECTED_DENIM_IMPL.slice(2),'denim_original_terminal_binding');
 const source=m.officialL1BlockSource?.expected;ok(source?.implementationAddress===CORRECTED_DENIM_IMPL&&source.runtimeBytes===CORRECTED_DENIM_RUNTIME.bytes&&source.runtimeSHA256===CORRECTED_DENIM_RUNTIME.sha256&&source.runtimeKeccak===CORRECTED_DENIM_RUNTIME.keccak256,'denim_corrected_source_binding');
 ok(m.sourcePins.observer===DENIM_CONTINUATION_SOURCE&&m.sourcePins.runner===DENIM_CONTINUATION_RUNNER&&m.sourcePins.observer===sha(read('./base-parent-denim-system-continuation.mjs'))&&m.sourcePins.runner===sha(read('./base-parent-denim-system-continuation-runner.mjs')),'denim_continuation_source_pin');
 const plan={...oldPlan,manifestSHA256:manifestSHA256,originalManifestSHA256:DENIM_MANIFEST,originalHypothesisSuperseded:true,sourceSHA256:m.officialL1BlockSource.sha256,addresses:clone(CORRECTED_DENIM_ACTORS),codeContracts:oldPlan.codeContracts.map(x=>x===DENIM_ACTORS.l1BlockImplementation?CORRECTED_DENIM_IMPL:x),codePins:clone(oldPlan.codePins)};
 delete plan.codePins[DENIM_ACTORS.l1BlockImplementation];plan.codePins[CORRECTED_DENIM_IMPL]=clone(CORRECTED_DENIM_RUNTIME);
 const correctedRequests=oldManifest.requests.map((r,i)=>i===9?{...r,params:[CORRECTED_DENIM_IMPL,r.params[1]]}:r);
 // Three exact rechecks, then all and only previously unrequested rows10–35.
 const rechecks=[1,2,9];ok(m.requests.every((r,i)=>{const previous=i<3?rechecks[i]:i+7,s=correctedRequests[previous-1];return r.id===i+1&&r.previousOrigin===previous&&r.recheck===(i<3)&&r.role===(i===2?'l1_block_implementation_slot_recheck':s.role)&&r.method===s.method&&exactJSON(r.params,s.params); }),'denim_continuation_request_scope');
 return {manifest:clone(m),plan:clone({...plan,actualArchiveVerified:false}),correctedRequests:clone(correctedRequests)};
}
export function readFailedDenimContinuation(){
 const m=readPendingDenimContinuationPlan(DENIM_CONTINUATION_MANIFEST).manifest,p=DENIM_SECOND_TERMINAL_ARCHIVE,f=n=>new URL(DENIM_CONTINUATION_PREFIX+n,E);
 const a=replayDenimContinuation(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.fixture===false&&a.sourceType==='historical_denim_parent_fixed_continuation'&&a.status==='partial_or_unavailable'&&a.manifestSHA256===p.manifest&&a.requests===27&&a.failure?.id===27&&a.failure.role==='local_beneficiary_nonce'&&a.failure.reason==='beneficiary_nonce_nonzero'&&a.projection.canonicalRecheckMatched===false&&a.projection.combinedProjectionRows===null,'denim_second_terminal_scope');
 ok(a.journal.length===27&&a.journal[25]?.role==='local_beneficiary_code'&&a.journal[25].result==='0x'&&a.journal[26]?.role==='local_beneficiary_nonce'&&a.journal[26].result==='0x8'&&exactJSON(a.journal[26].params,[CORRECTED_DENIM_ACTORS.localDefaultBeneficiary,{blockHash:PARENT.hash,requireCanonical:true}]),'denim_beneficiary_parent_identity');
 return {manifest:m,archive:a,summary:{archiveDigests:clone(p),requests:27,status:a.status,failure:clone(a.failure),zeroBeneficiaryNonce:'0x8',zeroBeneficiaryCode:'0x',actualCombinedRolesComplete:false}};
}
export function readPendingDenimFinalCompletionPlan(manifestSHA256){
 ok(manifestSHA256===DENIM_FINAL_COMPLETION_MANIFEST,'denim_final_completion_manifest_required');
 const f=n=>new URL(DENIM_FINAL_COMPLETION_PREFIX+n,E);
 ok(sha(readFileSync(f('manifest.json')))===manifestSHA256,'denim_final_completion_manifest_digest');
 const m=JSON.parse(readFileSync(f('manifest.json'))),canonical=buildDenimFinalCompletionManifest(),second=readFailedDenimContinuation(),prior=readPendingDenimContinuationPlan(DENIM_CONTINUATION_MANIFEST);
 ok(bytes(canonical).equals(readFileSync(f('manifest.json')))&&exactJSON(m,canonical)&&m.profile==='parent_denim_beneficiary_exact_nonce8_final_completion_v1'&&m.chainId===8453&&m.parent.hash===PARENT.hash&&m.parent.number===PARENT.number&&m.parent.stateRoot===PARENT.stateRoot&&m.requests.length===5&&m.limits.maxOriginReads===5,'denim_final_completion_manifest_identity');
 ok(m.firstTerminal.archive.manifest===DENIM_MANIFEST&&m.firstTerminal.reachedOrigins===9&&m.firstTerminal.failure?.id===9&&m.firstTerminal.failure.reason==='implementation_slot_mismatch'&&m.secondTerminal.archive.manifest===DENIM_CONTINUATION_MANIFEST&&m.secondTerminal.reachedOrigins===27&&m.secondTerminal.failure?.id===27&&m.secondTerminal.failure.reason==='beneficiary_nonce_nonzero'&&m.secondTerminal.observedBeneficiaryNonce==='0x8'&&m.secondTerminal.observedBeneficiaryCode==='0x','denim_final_prior_terminal_binding');
 for(const k of ['manifest','rg','rr','jg','jr'])ok(m.secondTerminal.archive[k]===DENIM_SECOND_TERMINAL_ARCHIVE[k],'denim_second_terminal_pin');
 ok(m.officialNonceSource?.expectedHistoricalNonce==='0x8'&&m.sourcePins.observer===DENIM_FINAL_COMPLETION_SOURCE&&m.sourcePins.runner===DENIM_FINAL_COMPLETION_RUNNER&&m.sourcePins.observer===sha(read('./base-parent-denim-beneficiary-completion.mjs'))&&m.sourcePins.runner===sha(read('./base-parent-denim-beneficiary-completion-runner.mjs')),'denim_final_source_binding');
 const map=[1,2,27,28,29];ok(m.requests.every((r,i)=>{const old=second.manifest.requests[map[i]-1];return r.id===i+1&&r.previousContinuationOrigin===map[i]&&r.previousOrigin===old.previousOrigin&&r.recheck===(i<3)&&r.role===(i===2?'local_beneficiary_nonce_recheck':old.role)&&r.method===old.method&&exactJSON(r.params,old.params); }),'denim_final_completion_request_scope');
 return {manifest:clone(m),plan:{...prior.plan,manifestSHA256,continuationManifestSHA256:DENIM_CONTINUATION_MANIFEST,zeroBeneficiaryNonce:'0x8',nonceSourceSHA256:m.officialNonceSource.sha256,priorMismatchesPreserved:true,actualArchiveVerified:false},correctedRequests:prior.correctedRequests};
}
let denimActualCache=null;
export function readActualDenimWitness(digests){
 // Final five-origin completion only; old terminal nine and terminal 27
 // cannot authorize this scope, even after their raw digests are correct.
 ok(exact(digests,['manifest','rg','rr','jg','jr'])&&Object.values(digests).every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)&&!/^([0-9a-f])\1{63}$/.test(h))&&new Set(Object.values(digests)).size===5,'denim_approved_final_completion_digests_required');
 ok(digests.manifest!==DENIM_MANIFEST&&digests.manifest!==DENIM_CONTINUATION_MANIFEST,'denim_partial_archives_not_admissible');ok(digests.manifest===DENIM_FINAL_COMPLETION_MANIFEST,'denim_final_completion_manifest_required');
 digests={manifest:digests.manifest,rg:digests.rg,rr:digests.rr,jg:digests.jg,jr:digests.jr};
 ok(exactJSON(digests,DENIM_FINAL_ACTUAL_ARCHIVE),'denim_final_completion_archive_pin');
 const f=n=>new URL(DENIM_FINAL_COMPLETION_PREFIX+n,E);
 for(const [suffix,h] of [['result.json.gz',digests.rg],['journal.jsonl.gz',digests.jg]])ok(sha(readFileSync(f(suffix)))===h,'denim_final_completion_archive_digest');
 const {manifest:m,plan,correctedRequests}=readPendingDenimFinalCompletionPlan(digests.manifest);
 if(denimActualCache){ok(exactJSON(denimActualCache.archiveDigests,digests),'denim_archive_replacement_refused');return clone(denimActualCache);}
 const a=replayDenimFinalCompletion(f('result.json.gz'),digests.rg,digests.rr,f('journal.jsonl.gz'),digests.jg,digests.jr),p=a.projection,r=p?.combinedProjectionRows,c=p?.conditionalSystemDeposits;
 ok(a.fixture===false&&a.sourceType==='historical_denim_parent_final_balance_completion'&&a.status==='observed_historical_final_completion_reference_only'&&a.manifestSHA256===digests.manifest&&a.parent.hash===PARENT.hash&&a.parent.number===PARENT.number&&a.requests===5&&a.failure===null&&p.canonicalRecheckMatched===true&&p.plannedNewOrigins===5&&p.rawRetainedNewOrigins===5&&p.firstOriginalTerminalOrigins===9&&p.secondContinuationTerminalOrigins===27&&p.uniqueOriginalRolesCombined===35&&p.priorMismatchesPreserved===true&&a.journal.length===5&&Object.keys(r??{}).length===35,'denim_final_combined_actual_scope');
 for(const k of ['transactionPrestateVerified','fullStateVerified','storageProofVerified','systemDepositsExecuted','localFeeAccountingExecuted','actualSystemDepositIdentityVerified','settlementVerified','executionAdmitted','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])ok(a[k]===false,'denim_actual_boundary');
 const prior=m.firstTerminal.archive,old=replayDenimSystem(systemFile('result.json.gz'),prior.rg,prior.rr,systemFile('journal.jsonl.gz'),prior.jg,prior.jr),second=readFailedDenimContinuation().archive;
 ok(old.fixture===false&&old.requests===9&&old.failure?.id===9&&old.failure.reason==='implementation_slot_mismatch'&&old.projection?.canonicalRecheckMatched===false&&old.journal[8]?.result===second.journal[2]?.result&&old.journal[8]?.result==='0x'+'0'.repeat(24)+CORRECTED_DENIM_IMPL.slice(2),'denim_first_partial_retained');
 ok(second.journal[26]?.result===a.journal[2]?.result&&a.journal[2]?.result==='0x8'&&r.local_beneficiary_nonce?.nonce==='8','denim_second_partial_retained');
 const rawRows=[...old.journal.slice(0,8),...second.journal.slice(2,26),...a.journal.slice(2)];
 ok(rawRows.length===35&&a.journal[0].result===old.journal[0].result&&exactJSON(a.journal[1].result,old.journal[1].result)&&exactJSON(second.journal[1].result,old.journal[1].result),'denim_combined_raw_scope');
 ok(c?.localBeneficiarySourceExpected===CORRECTED_DENIM_ACTORS.localDefaultBeneficiary&&c.localFeeAccountingExecuted===false&&Array.isArray(c.generatedConditionalDeposits)&&c.generatedConditionalDeposits.length===2&&c.generatedConditionalDeposits.every(d=>d.localExecutionVerified===false)&&c.feeAccounts.local_beneficiary.nonce==='8','denim_conditional_boundary');
 const storageWords=[],runtimePins={},nativeMetadata={};
 for(const [i,s] of correctedRequests.entries()){
  const j=rawRows[i];ok(j.role===(i===8?'l1_block_implementation_slot_recheck':i===32?'local_beneficiary_nonce_recheck':s.role)&&j.method===s.method&&exactJSON(j.params,s.params)&&Object.hasOwn(j,'result'),'denim_journal_scope');
  const address=j.params[0];
  if(j.method==='eth_getCode'){
   const pin=plan.codePins[address];ok(pin&&typeof j.result==='string'&&/^0x(?:[0-9a-f]{2})*$/.test(j.result),'denim_code_scope');
   const b=Buffer.from(j.result.slice(2),'hex');ok(b.length===pin.bytes&&sha(b)===pin.sha256&&keccak256(j.result)===pin.keccak256,'denim_actual_runtime_pin');runtimePins[address]=clone(pin);
   if(plan.accountOnly.includes(address)){nativeMetadata[address]??={};nativeMetadata[address].codeHash=pin.keccak256;}
  }else if(j.method==='eth_getStorageAt'){
   const k=j.params[1];ok(plan.storageKeys[address]?.includes(k)&&HASH.test(j.result)&&r[s.role]?.word===j.result,'denim_storage_scope');storageWords.push({address,key:k,word:j.result});
  }else if(j.method==='eth_getBalance'||j.method==='eth_getTransactionCount'){
   ok(plan.accountOnly.includes(address)&&QUANTITY.test(j.result),'denim_native_account_scope');nativeMetadata[address]??={};nativeMetadata[address][j.method==='eth_getBalance'?'balance':'nonce']=j.result;
  }
 }
 ok(storageWords.length===13&&Object.keys(runtimePins).length===9&&Object.keys(nativeMetadata).length===5&&Object.values(nativeMetadata).every(x=>exact(x,['codeHash','balance','nonce']))&&!Object.hasOwn(runtimePins,DENIM_ACTORS.l1BlockImplementation)&&Object.hasOwn(runtimePins,CORRECTED_DENIM_IMPL),'denim_complete_finite_policy');
 for(const [role,address] of [['base_fee_vault',CORRECTED_DENIM_ACTORS.baseFeeVault],['l1_fee_vault',CORRECTED_DENIM_ACTORS.l1FeeVault],['operator_fee_vault',CORRECTED_DENIM_ACTORS.operatorFeeVault],['local_beneficiary',CORRECTED_DENIM_ACTORS.localDefaultBeneficiary]]){
  const x=c.feeAccounts[role],q=nativeMetadata[address];ok(x.address===address&&String(BigInt(q.balance))===x.balanceWei&&String(BigInt(q.nonce))===x.nonce&&x.feeCreditObserved===false,'denim_fee_account_binding');
 }
 const beneficiary=nativeMetadata[CORRECTED_DENIM_ACTORS.localDefaultBeneficiary];ok(beneficiary.nonce==='0x8'&&beneficiary.codeHash===keccak256('0x'),'denim_exact_beneficiary_nonce8');
 const depositor=nativeMetadata[CORRECTED_DENIM_ACTORS.systemDepositor];ok(String(BigInt(depositor.nonce))===r.system_sender_nonce.nonce&&String(BigInt(depositor.balance))===r.system_sender_balance.balanceWei,'denim_depositor_binding');
 denimActualCache={...plan,actualArchiveVerified:true,archiveDigests:{...digests},originalTerminalArchiveDigests:clone(prior),secondTerminalArchiveDigests:clone(DENIM_SECOND_TERMINAL_ARCHIVE),priorMismatchesPreserved:true,firstTerminalOrigins:9,secondTerminalOrigins:27,actualFinalCompletionOrigins:5,combinedUniqueRoles:35,zeroBeneficiaryNonce:'0x8',storageWords,runtimePins,nativeMetadata,conditionalSystemDeposits:clone(c)};return clone(denimActualCache);
}
export const PROXY_EXECUTION_ADMISSION_ENABLED=false;
export const PROXY_READY_SCOPE_APPROVAL_FILENAME='base-2027-01-01-first-candidate-ready-scope-review.json';
const BOOTSTRAP_FILENAME='base-2027-01-01-first-candidate-offline-dev-bootstrap.json';
export const ACTUAL_BOOTSTRAP_PUBLIC_PIN=Object.freeze({sha256:'20dd374d6b5585b88f6efe9ed3c96516f51af04bde7d90ed9c0afaf9da52faca',owner:'0x7ebc1cab194ddab9113c025b1eed956251037ca4',probe:'0x26e73c7495f73b38d46195aa592416c5f613161a',seedSHA256:'baa456070bdd05115ea5ca410c645c99b1d4f4e8a82c44efe67f5d6087077cd9'});
const STARTUP_SOURCE_PIN=Object.freeze({file:'base-2027-01-01-first-candidate-parent-header-startup-source-pins.json',sha256:'ba0157e2bbb16dd6f90078ba22c9b73e27f4794062f4b0e23cecc78fdcd08d46'});
const FACTORY_SOURCE_PIN=Object.freeze({file:'base-2027-01-01-first-candidate-v3-factory-storage-source-pins.json',sha256:'5b352879a32d700395f8974ae1801bfaddba1aee94ccc099620424a067a95c00'});
const FACTORY_RUNTIME_PIN=Object.freeze({bytes:24535,sha256:'8545609892cc8d7d608dd4420ee110ab98448730570824fb029228e33846d28c',keccak256:'0x95707a4ac71f20181a63ef7d180e3c625be5d20fc8f6f980befa966bad568132'});
const factoryMapping=(token0,token1,fee)=>{const a=addressSlot(token0,5),b=addressSlot(token1,a);return {a,b,key:keccak256(ABI.encode(['uint24','bytes32'],[fee,b]))};};
const FACTORY_REG=factoryMapping(CONTRACTS.axis,CONTRACTS.usdc,500),FACTORY_SPACING=keccak256(ABI.encode(['uint24','uint256'],[500,4]));
const FACTORY_WORDS=Object.freeze([{role:'factory_registration',address:CONTRACTS.factory,key:FACTORY_REG.key,word:word(BigInt(CONTRACTS.v3))},{role:'factory_fee_spacing',address:CONTRACTS.factory,key:FACTORY_SPACING,word:word(10)}].map(Object.freeze));
export function readFactoryStorageSourceWitness(){
 const raw=readFileSync(new URL(FACTORY_SOURCE_PIN.file,E));ok(raw.length===16812&&sha(raw)===FACTORY_SOURCE_PIN.sha256,'factory_storage_source_pin');
 const x=JSON.parse(raw),f=x.expected,p=f.storageKeys,src=x.sourceVerifier,a=x.actualArchives.parent;
 ok(x.schemaVersion===1&&x.sourceType==='public_verifier_compiler_storage_layout_exact_archived_runtime_match'&&x.chainId===8453&&f.factoryAddress===CONTRACTS.factory&&f.runtimeBytes===FACTORY_RUNTIME_PIN.bytes&&f.runtimeSHA256===FACTORY_RUNTIME_PIN.sha256&&f.runtimeKeccak===FACTORY_RUNTIME_PIN.keccak256&&f.feeSpacingMappingSlot==='4'&&f.getPoolMappingSlot==='5'&&f.token0===CONTRACTS.axis&&f.token1===CONTRACTS.usdc&&f.fee===500&&f.registrationPoolAddress===CONTRACTS.v3&&f.tickSpacing===10&&src.transformedRuntimeMatchesVerifierAndBothArchives===true,'factory_storage_source_scope');
 ok(src.layout.storage.some(r=>r.label==='getPool'&&r.slot==='5'&&r.offset===0&&r.type==='t_mapping(t_address,t_mapping(t_address,t_mapping(t_uint24,t_address)))')&&src.layout.storage.some(r=>r.label==='feeAmountTickSpacing'&&r.slot==='4'&&r.offset===0&&r.type==='t_mapping(t_uint24,t_int24)'),'factory_storage_layout');
 ok(Array.isArray(p)&&p.length===2&&p.every((r,i)=>r.role===FACTORY_WORDS[i].role&&r.key===FACTORY_WORDS[i].key&&r.expectedWord===FACTORY_WORDS[i].word&&r.sourceDerivedNotRawStorageObserved===true)&&exactJSON(p[0].intermediateMappingKeys,[FACTORY_REG.a,FACTORY_REG.b]),'factory_storage_exact_keys');
 ok(a.prefix===PIN.prefix&&a.anchorHash===PARENT.hash&&a.requests===40&&a.manifestSHA256===PIN.manifest&&a.resultGzipSHA256===PIN.rg&&a.resultRawSHA256===PIN.rr&&a.journalGzipSHA256===PIN.jg&&a.journalRawSHA256===PIN.jr&&a.directStorageWordsObserved===false,'factory_archived_scope');
 const file=n=>new URL(PIN.prefix+n,E),prior=replayNominal(file('result.json.gz'),PIN.rg,PIN.rr,file('journal.jsonl.gz'),PIN.jg,PIN.jr);
 ok(prior.fixture===false&&prior.failure===null&&prior.requests===40&&prior.projection.canonicalRecheckMatched===true,'factory_parent_archive');
 const code=prior.journal.find(r=>r.id===a.factoryCodeOrigin);
 ok(code?.role==='parent_v3_factory_code'&&code.method==='eth_getCode'&&exactJSON(code.params,[CONTRACTS.factory,PARENT.hash])&&(code.result.length-2)/2===FACTORY_RUNTIME_PIN.bytes&&sha(Buffer.from(code.result.slice(2),'hex'))===FACTORY_RUNTIME_PIN.sha256&&keccak256(code.result)===FACTORY_RUNTIME_PIN.keccak256,'factory_parent_runtime');
 for(const [i,id] of [a.factoryRegistrationGetterOrigin,a.factoryFeeSpacingGetterOrigin].entries()){
  const row=prior.journal.find(r=>r.id===id),g=a.actualGetterReturns[i],expected=FACTORY_WORDS[i];
  ok(row?.role==='parent_'+expected.role&&row.method==='eth_call'&&exactJSON(row.params,[{to:CONTRACTS.factory,data:g.calldata},PARENT.hash])&&row.result===expected.word&&g.word===expected.word,'factory_parent_getter_binding');
 }
 return {sourcePin:clone(FACTORY_SOURCE_PIN),runtimePin:clone(FACTORY_RUNTIME_PIN),storageWords:clone(FACTORY_WORDS),sourceDerivedExpectedWordsOnly:true,directRawStorageObserved:false,storageProofCryptographicallyVerified:false,reverseMappingAdmitted:false};
}
export function validateFactoryStorageWord(witness,key,value){
 if(!witness||!exactJSON(witness.storageWords,FACTORY_WORDS)||typeof key!=='string'||typeof value!=='string'||!/^0x[0-9a-f]{1,64}$/.test(value))return false;
 const row=witness.storageWords.find(r=>r.key===key&&r.address===CONTRACTS.factory);
 return Boolean(row)&&BigInt(value)===BigInt(row.word);
}
export function readParentOnlyStartupSourceWitness(){
 const raw=readFileSync(new URL(STARTUP_SOURCE_PIN.file,E));ok(sha(raw)===STARTUP_SOURCE_PIN.sha256,'startup_source_pin');
 const x=JSON.parse(raw);
 ok(x.schemaVersion===1&&x.sourceType==='offline_pinned_parent_header_startup_source_review'&&x.foundryCommit==='a85487150c92bfc121bd8e574288c60373253c0c'&&x.parent?.number===String(BigInt(PARENT.number))&&x.parent.hash===PARENT.hash&&x.parent.stateRoot===PARENT.stateRoot&&x.parent.parentHashOnly===PARENT.parentHash&&x.parent.priorArchiveManifestSHA256==='a27c5a37a26af3885e3f4abf391bf64be9baaaac33392e2639bbf0de7a2733d0','startup_source_scope');
 ok(x.normalExplicitHeaderPathRequiresPredecessor===false&&x.predecessorHeaderIndependentlyObserved===false&&x.predecessorAdmitted===false&&x.parentHashSeededBySourcePath===true&&x.startupValidationDepositExecutionSourceExpected===true&&x.actualBlockHashCacheVerified===false&&x.actualStartupVerified===false&&x.actualMiningVerified===false&&x.backendCacheMissAndNestedOpcodeCoverageComplete===false&&x.endpointPolicyExpanded===false&&x.executionAdmitted===false&&x.newRpcRequests===0,'startup_source_boundary');
 return {sourcePin:clone(STARTUP_SOURCE_PIN),parentHash:PARENT.hash,normalExplicitHeaderPathRequiresPredecessor:false,predecessorAdmitted:false,startupValidationDepositsSourceExpected:true,actualStartupVerified:false,unknownLazyReadsDenied:true};
}
const sha256Hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&!/^([0-9a-f])\1{63}$/.test(x);
function pinnedPublicFile(name,digest){
 ok(sha256Hex(digest),'ready_scope_artifact_digest');const file=new URL(name,E),st=lstatSync(file);ok(st.isFile()&&!st.isSymbolicLink()&&st.size<=1024*1024,'ready_scope_artifact_file');
 const raw=readFileSync(file);ok(sha(raw)===digest,'ready_scope_artifact_pin');return JSON.parse(raw);
}
export function validateReadyBootstrapPublicArtifact(b,localSender,probeAddress){
 const keys=['schemaVersion','profile','source','owner','probe','createNonce','seedSHA256','readCount','localChainId','noTransactions','noSigning','actualForkVerified','settlementVerified','executionAdmitted'];
 ok(exact(b,keys)&&b.schemaVersion===1&&b.profile==='first_candidate_nonsecret_dev_bootstrap_v1'&&b.source==='actual_disposable_nonfork_local_account_only'&&ADDR.test(localSender)&&ADDR.test(probeAddress)&&localSender!=='0x'+'0'.repeat(40)&&probeAddress!=='0x'+'0'.repeat(40)&&b.owner===localSender&&b.probe===probeAddress&&getCreateAddress({from:localSender,nonce:0}).toLowerCase()===probeAddress&&b.createNonce===0&&sha256Hex(b.seedSHA256)&&b.readCount===7&&b.localChainId===31337&&b.noTransactions===true&&b.noSigning===true&&b.actualForkVerified===false&&b.settlementVerified===false&&b.executionAdmitted===false,'ready_scope_actual_bootstrap_public_actor');
 return {owner:b.owner,probe:b.probe,seedSHA256:b.seedSHA256,createNonce:0};
}
export function validateReadyScopeApproval(a,expected){
 const keys=['schemaVersion','profile','parentHash','chainId','localExecutionChainId','localSender','probeAddress','localMiner','seedSHA256','bootstrapArtifactSHA256','denimArchiveDigests','factorySourceSHA256','startupSourceSHA256','proxySourceSHA256','runnerSourceSHA256','supervisorSourceSHA256','startUtc','endUtc','independentScopeReviewed','windowReviewed','oneAttempt','predecessorDenied','unknownReadsDenied','executionAuthorized'];
 ok(exact(a,keys)&&a.schemaVersion===1&&a.profile==='first_candidate_parent_only_ready_scope_review_v1'&&a.parentHash===PARENT.hash&&a.chainId===8453&&a.localExecutionChainId===31337&&a.localMiner===CORRECTED_DENIM_ACTORS.localDefaultBeneficiary&&a.startUtc===START&&a.endUtc===END&&a.independentScopeReviewed===true&&a.windowReviewed===true&&a.oneAttempt===true&&a.predecessorDenied===true&&a.unknownReadsDenied===true&&a.executionAuthorized===false,'ready_scope_review_boundary');
 for(const k of ['localSender','probeAddress','seedSHA256','bootstrapArtifactSHA256','denimArchiveDigests','factorySourceSHA256','startupSourceSHA256','proxySourceSHA256','runnerSourceSHA256','supervisorSourceSHA256'])ok(exactJSON(a[k],expected[k]),'ready_scope_review_binding');
 return true;
}
function readyScopeExpected(localSender,probeAddress,systemWitness,bootstrapArtifactSHA256){
 ok(systemWitness?.actualArchiveVerified===true&&systemWitness.priorMismatchesPreserved===true&&systemWitness.actualFinalCompletionOrigins===5&&systemWitness.combinedUniqueRoles===35&&systemWitness.zeroBeneficiaryNonce==='0x8','ready_scope_final_actual_required');
 ok(bootstrapArtifactSHA256===ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256&&localSender===ACTUAL_BOOTSTRAP_PUBLIC_PIN.owner&&probeAddress===ACTUAL_BOOTSTRAP_PUBLIC_PIN.probe,'ready_scope_frozen_bootstrap_actor');
 const b=validateReadyBootstrapPublicArtifact(pinnedPublicFile(BOOTSTRAP_FILENAME,bootstrapArtifactSHA256),localSender,probeAddress);ok(b.seedSHA256===ACTUAL_BOOTSTRAP_PUBLIC_PIN.seedSHA256,'ready_scope_frozen_bootstrap_seed_digest');
 const startup=readParentOnlyStartupSourceWitness(),factory=readFactoryStorageSourceWitness();
 const expected={localSender,probeAddress,seedSHA256:b.seedSHA256,bootstrapArtifactSHA256,denimArchiveDigests:systemWitness.archiveDigests,factorySourceSHA256:factory.sourcePin.sha256,startupSourceSHA256:startup.sourcePin.sha256,proxySourceSHA256:sha(read('./first-candidate-parent-read-proxy.mjs')),runnerSourceSHA256:sha(read('./first-candidate-denim-continuation-settlement-runner.mjs')),supervisorSourceSHA256:sha(read('./first-candidate-local-supervisor.mjs'))};
 return {b,startup,factory,expected};
}
export function buildReadyScopeReviewCandidate(input){
 ok(exact(input,['bootstrapArtifactSHA256','denimArchiveDigests']),'ready_scope_candidate_input');const {bootstrapArtifactSHA256,denimArchiveDigests}=input;
 ok(bootstrapArtifactSHA256===ACTUAL_BOOTSTRAP_PUBLIC_PIN.sha256,'ready_scope_bootstrap_digest');
 const b=pinnedPublicFile(BOOTSTRAP_FILENAME,bootstrapArtifactSHA256),system=readActualDenimWitness(denimArchiveDigests);
 const pending=buildProxyManifest(b.owner,b.probe,denimArchiveDigests);ok(pending.systemWitness?.actualArchiveVerified===true&&!pending.productionProxyReady&&!pending.localSettlementReady,'ready_scope_pending_identity');
 const {expected}=readyScopeExpected(b.owner,b.probe,system,bootstrapArtifactSHA256);
 return {schemaVersion:1,profile:'first_candidate_parent_only_ready_scope_review_v1',parentHash:PARENT.hash,chainId:8453,localExecutionChainId:31337,...expected,localMiner:CORRECTED_DENIM_ACTORS.localDefaultBeneficiary,startUtc:START,endUtc:END,independentScopeReviewed:false,windowReviewed:false,oneAttempt:true,predecessorDenied:true,unknownReadsDenied:true,executionAuthorized:false};
}
function readReadyScopeWitness(localSender,probeAddress,systemWitness,digests){
 ok(exact(digests,['bootstrapArtifactSHA256','scopeApprovalArtifactSHA256'])&&Object.values(digests).every(sha256Hex)&&digests.bootstrapArtifactSHA256!==digests.scopeApprovalArtifactSHA256,'ready_scope_approved_artifacts_required');
 const {b,startup,factory,expected}=readyScopeExpected(localSender,probeAddress,systemWitness,digests.bootstrapArtifactSHA256);
 validateReadyScopeApproval(pinnedPublicFile(PROXY_READY_SCOPE_APPROVAL_FILENAME,digests.scopeApprovalArtifactSHA256),expected);
 return {readinessDigests:clone(digests),publicActor:b,sourceScopeReviewed:true,windowReviewEvidenceQualified:true,independentScopeReviewQualified:true,factory,startup,actualStartupVerified:false,executionAuthorized:false,enableRevisionStillRequired:!PROXY_EXECUTION_ADMISSION_ENABLED};
}
export function buildProxyManifest(localSender,probeAddress,systemDigests=null,readinessDigests=null){
 ok(typeof localSender==='string'&&ADDR.test(localSender)&&localSender!=='0x'+'0'.repeat(40),'local_sender_scope');
 const derived=getCreateAddress({from:localSender,nonce:0}).toLowerCase();ok(probeAddress===derived&&!Object.values(CONTRACTS).includes(localSender)&&!Object.values(CONTRACTS).includes(derived)&&localSender!==derived&&!ORIGINAL_ACTORS.includes(localSender)&&!ORIGINAL_ACTORS.includes(derived)&&localSender!==USDC_ADMIN&&derived!==USDC_ADMIN&&![...Object.values(DENIM_ACTORS),...Object.values(CORRECTED_DENIM_ACTORS)].includes(localSender)&&![...Object.values(DENIM_ACTORS),...Object.values(CORRECTED_DENIM_ACTORS)].includes(derived),'local_probe_scope');
 const p=readParentWitness(),source=readFiniteSourceWitness(),v4=readActualV4PathWitness(),policy=derivedStoragePolicy(localSender,probeAddress,source,v4),denimPlan=readPendingDenimPlan(),systemWitness=systemDigests===null?null:readActualDenimWitness(systemDigests);
 for(const [scope,addr] of [['pool',CONTRACTS.v3],['manager',CONTRACTS.manager],['hook',CONTRACTS.hook],['implementation',CONTRACTS.axisImplementation]]){
  const rec=source.first.staticRecords[scope];ok(rec.address.toLowerCase()===addr&&rec.runtimeBytes===p.code[addr].bytes&&rec.runtimeKeccak256===p.code[addr].keccak256,'layout_parent_runtime_binding');
 }
 ok(source.usdc.proxy.runtime.bytes===p.code[CONTRACTS.usdc].bytes&&source.usdc.proxy.runtime.keccak===p.code[CONTRACTS.usdc].keccak256,'usdc_parent_proxy_binding');
 p.code[CONTRACTS.usdcImplementation]=source.identity.implementationRuntime;
 if(systemWitness){for(const [address,pin] of Object.entries(systemWitness.runtimePins))p.code[address]=pin;for(const [address,keys] of Object.entries(systemWitness.storageKeys))policy.storageKeys[address]=keys;}
 const readyScopeWitness=readinessDigests===null?null:readReadyScopeWitness(localSender,probeAddress,systemWitness,readinessDigests);
 if(readyScopeWitness){policy.storageKeys[CONTRACTS.factory]=readyScopeWitness.factory.storageWords.map(r=>r.key);policy.derivedPolicy.factoryStorageKeysAdmitted=true;p.code[CONTRACTS.factory]=clone(readyScopeWitness.factory.runtimePin);}
 const admitted=PROXY_EXECUTION_ADMISSION_ENABLED&&readyScopeWitness!==null;
 const unresolved=admitted?[]:readyScopeWitness?['actual_startup_and_lower_lazy_dependencies_unverified','explicit_independent_enable_revision_required']:[...ABSENT,...(systemWitness?[]:['actual_denim_terminal9_plus_terminal27_plus_final5_combined35_roles'])];
 return {schemaVersion:1,profile:'first_candidate_parent_local_fork_upstream_read_policy_v1',chainId:8453,localExecutionChainId:31337,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:clone(LIMITS),parent:{...PARENT},priorArchive:{...PIN},usdcActualArchive:{...USDC_PIN},v4ActualArchive:{...V4_PARENT_PIN},v4HistoricalPath:{projection:v4.projection,slots:v4.slots},priorStaticSourceSHA256:FIRST_STATIC_PIN,staticStorageSourceSHA256:STATIC_LAYOUT_PIN,usdcStaticSourceSHA256:USDC_STATIC_PIN,usdcHistoricalIdentity:clone(source.identity),priorHeaderTransactionListSHA256:p.transactionListSHA256,sourcePins:{...SOURCE_PINS,proxy:sha(read('./first-candidate-parent-read-proxy.mjs'))},localSender,probeAddress,createNonce:0,localMiner:CORRECTED_DENIM_ACTORS.localDefaultBeneficiary,readyScopeWitness,readyPolicyCandidateQualified:readyScopeWitness!==null,excludedOriginalActors:[...ORIGINAL_ACTORS],excludedUSDCAdmin:USDC_ADMIN,pendingSystemAccountOnlyPolicy:clone(PENDING_SYSTEM_POLICY),pendingDenimPlan:denimPlan,systemWitness,systemScopeDerivedFromActual:systemWitness!==null,excludedSystemActors:[...new Set([...Object.values(DENIM_ACTORS),...Object.values(CORRECTED_DENIM_ACTORS)])],localWindowApproved:admitted,freshAccountPreflight:{required:true,methods:['eth_getCode','eth_getTransactionCount','eth_getBalance'],addresses:[localSender,probeAddress]},knownContracts:{...CONTRACTS},historicalRuntimePins:p.code,storageKeys:clone(policy.storageKeys),pendingStorageKeys:clone(policy.pendingStorageKeys),excludedStorageKeys:clone(policy.excludedStorageKeys),derivedPolicy:clone(policy.derivedPolicy),startupPredecessorAdmitted:false,storageProofCryptographicallyVerified:false,localMetadataOnly:['eth_blockNumber','eth_gasPrice'],unresolvedDependencies:unresolved,productionProxyReady:admitted,localSettlementReady:admitted,policy:'Parent-only read gate, canonical EIP-1898 upstream state; no latest/pending/header bodies/unknown address/unknown key, no fallback. Account/code reads only for reviewed contracts and bound fresh local addresses. '+(admitted?'Exact reviewed finite startup attempt only; actual startup, nested lazy dependencies, settlement and all-in profitability remain unverified. Unknown dependency stops without widening.':'No actual gate startup authorized by this hard-disabled prospective manifest.')+' System-source-derived account/keys require actual terminal9 and terminal27 plus fixed five-origin final completion (35 unique roles), exact final manifest/archive digests, and separate combined review.'};
}
export const manifestBytes=bytes;
export const manifestSHA256=m=>sha(bytes(m));
function fixedManifest(m){const x=buildProxyManifest(m?.localSender,m?.probeAddress,m?.systemWitness?.archiveDigests??null,m?.readyScopeWitness?.readinessDigests??null);ok(JSON.stringify(x)===JSON.stringify(m),'manifest_scope');return x;}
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
 const address=p[0].toLowerCase(),allowed=[...Object.values(CONTRACTS),m.localSender,m.probeAddress],system=m.systemWitness;
 if(address===CONTRACTS.factory)ok(method!=='eth_getProof','factory_proof_refused');
 if(!allowed.includes(address)){
  ok(system?.actualArchiveVerified===true&&(system.codeContracts.includes(address)||system.accountOnly.includes(address)),'unknown_address');
  ok(method!=='eth_getProof','system_proof_refused');
  if(system.accountOnly.includes(address))ok(system.accountOnlyMethods.includes(method),'system_account_only');
 }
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
function checkKnownStorage(address,k,raw,m){
 if(address===CONTRACTS.factory)return validateFactoryStorageWord(m.readyScopeWitness?.factory,k,raw);
 const v=BigInt(raw);
 const pinned=[...Object.values(m.v4HistoricalPath.slots),...(m.systemWitness?.storageWords??[])].find(r=>r.address===address&&r.key===k);if(pinned&&v!==BigInt(pinned.word))return false;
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
 if(s.method==='eth_getBalance'||s.method==='eth_getTransactionCount'){const q=m.systemWitness?.nativeMetadata?.[s.params[0]],expected=q?.[s.method==='eth_getBalance'?'balance':'nonce'];return typeof r==='string'&&QUANTITY.test(r)&&(expected===undefined||BigInt(r)===BigInt(expected));}
 if(s.method==='eth_getStorageAt')return typeof r==='string'&&HASH.test(r)&&checkKnownStorage(s.params[0],s.params[1],r,m);
 if(s.method==='eth_getCode'){
  if(typeof r!=='string'||!/^0x(?:[0-9a-f]{2})*$/.test(r))return false;
  const pin=w.code[s.params[0]];return pin?pin.bytes===(r.length-2)/2&&pin.keccak256===keccak256(r)&&(!pin.sha256||pin.sha256===sha(Buffer.from(r.slice(2),'hex'))):r==='0x';
 }
 if(s.method==='eth_getProof'){
  if(!exact(r,['address','accountProof','balance','codeHash','nonce','storageHash','storageProof'])||r.address?.toLowerCase()!==s.params[0]||!proofArray(r.accountProof)||!QUANTITY.test(r.balance)||!HASH.test(r.codeHash)||!QUANTITY.test(r.nonce)||!HASH.test(r.storageHash)||!Array.isArray(r.storageProof)||r.storageProof.length!==s.params[1].length)return false;
  const pin=w.code[s.params[0]];if(r.codeHash!==(pin?.keccak256??keccak256('0x')))return false;
  const byKey=new Set();for(const p of r.storageProof){if(!exact(p,['key','value','proof'])||!QUANTITY.test(p.value)||!proofArray(p.proof))return false;let k;try{k=storageKey(p.key)}catch{return false;}if(byKey.has(k)||!s.params[1].includes(k))return false;byKey.add(k);
   if(!checkKnownStorage(s.params[0],k,p.value,m))return false;
  }
  return true; // shape/key binding only; never storage trie proof.
 }
 return false;
}
const RPC_ERROR=id=>({jsonrpc:'2.0',id:Number.isSafeInteger(id)?id:null,error:{code:-32000,message:'fixed historical read withheld'}});
const REASONS=new Set(['invalid_request','invalid_params','header_bodies_refused','unpinned_header','method_not_allowed','unknown_address','system_proof_refused','system_account_only','unpinned_state','invalid_storage_key','unknown_storage_key','proof_key_count','time_budget','scope_closed','origin_cap','local_cap','batch_cap','credential_echo_refused','response_limit','provider_http_error','response_shape','response_invalid','inconsistent_parent_state','invalid_utf8','upstream_failure','audit_limit','audit_failure','not_preflighted','post_header_mismatch']);
const safeError=x=>REASONS.has(x)?x:'upstream_failure';
const nowDate=t=>new Date(t).toISOString();
export const originBudgetAllows=(used,phase)=>Number.isInteger(used)&&used>=0&&used<(phase==='postflight_parent'?LIMITS.maxReads:LIMITS.maxReads-LIMITS.reservedPostflightOrigins);
function privateReadGate({m,endpoint,audit,fetcher=fetch,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 m=fixedManifest(m);ok(typeof endpoint==='string'&&EP.test(endpoint),'dedicated_endpoint_required');
 const key=endpoint.split('/').at(-1),w=readParentWitness(),start=now(),end=Date.parse(m.endUtc);w.code[CONTRACTS.usdcImplementation]=clone(m.usdcHistoricalIdentity.implementationRuntime);if(m.systemWitness)Object.assign(w.code,clone(m.systemWitness.runtimePins));if(m.readyScopeWitness)w.code[CONTRACTS.factory]=clone(m.readyScopeWitness.factory.runtimePin);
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
 const [cmd,a,b,c,...extra]=process.argv.slice(2);
 if(cmd==='--manifest'){
  ok(typeof a==='string'&&typeof b==='string'&&((c===undefined&&extra.length===0)||(typeof c==='string'&&[4,6].includes(extra.length))),'usage');
  const digests=c===undefined?null:{manifest:c,rg:extra[0],rr:extra[1],jg:extra[2],jr:extra[3]};
  const readiness=extra.length===6?{bootstrapArtifactSHA256:extra[4],scopeApprovalArtifactSHA256:extra[5]}:null;
  process.stdout.write(bytes(buildProxyManifest(a,b,digests,readiness)));return;
 }
 ok(extra.length===0&&cmd==='--run'&&typeof a==='string'&&/^[a-f0-9]{64}$/.test(b)&&typeof c==='string','approved_manifest_required');
 const raw=readFileSync(a);ok(raw.length<=1024*1024&&sha(raw)===b,'approved_manifest_changed');const m=fixedManifest(JSON.parse(raw));ok(bytes(m).equals(raw),'approved_manifest_changed');
 // BLOCKED BY DESIGN: require a new independently reviewed source/manifest
 // and exact dependency/slot coverage before enabling any actual origin.
 ok(PROXY_EXECUTION_ADMISSION_ENABLED&&m.productionProxyReady===true&&m.localSettlementReady===true&&m.localWindowApproved===true&&m.systemWitness?.actualArchiveVerified===true&&m.unresolvedDependencies.length===0,'incomplete_lazy_state_scope');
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
