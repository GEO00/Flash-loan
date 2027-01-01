// One fixed, disposable local historical settlement control. No runtime
// execution occurs on import or --plan; no upstream credential, signer,
// wallet, raw transaction, funding, storage edit or arbitrary target.
import {readFileSync,statSync,readlinkSync,readdirSync,openSync,closeSync,writeFileSync,fsyncSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Interface,AbiCoder,keccak256,getCreateAddress,toBeHex,encodeRlp,concat,zeroPadValue} from 'ethers';
import solc from 'solc';
import {readVerifiedEvidence as replayIdentity} from './candidate-first-historical-identity-runner.mjs';
import {readVerifiedEvidence as replayQuote} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {readVerifiedEvidence as replayPrefix} from './base-first-v3-prefix-state-runner.mjs';
import {readVerifiedEvidence as replayFee} from './candidate-first-cycle-fee-reference-runner.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readVerifiedEvidence as replayUsdc} from './base-parent-usdc-identity-runner.mjs';
import {readVerifiedEvidence as replayDenim} from './base-parent-denim-system-identity-runner.mjs';
import {readVerifiedEvidence as replayDenimContinuation} from './base-parent-denim-system-continuation-runner.mjs';
import {readVerifiedEvidence as replayDenimFinalCompletion} from './base-parent-denim-beneficiary-completion-runner.mjs';
import {readVerifiedEvidence as replayV4Parent} from './base-first-v4-parent-state-runner.mjs';
import {WORDS as APPROVED_V4_WORDS} from './base-first-v4-parent-state.mjs';


const ROOT=new URL('../',import.meta.url),file=n=>new URL(n,ROOT),evidence=n=>file('docs/evidence/'+n);
const ok=(x,r)=>{if(!x)throw Error(r)},sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const lower=x=>typeof x==='string'?x.toLowerCase():null,record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x),hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x);
const digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),hex=x=>typeof x==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(x);
const qty=x=>{ok(typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(x),'invalid_local_quantity');return BigInt(x)};
const word=x=>{ok(hash(x),'invalid_local_word');return BigInt(x)};
const hx=n=>'0x'+BigInt(n).toString(16),sameAddress=(a,b)=>address(a)&&address(b)&&lower(a)===lower(b);
const nonzeroAddress=x=>address(x)&&!/^0x0{40}$/i.test(x);
const rawHash=x=>{ok(hex(x),'invalid_code_or_data');return keccak256(x)};
const exact=(x,keys)=>record(x)&&eq(Object.keys(x).sort(),[...keys].sort());
const safeReason=e=>typeof e?.message==='string'&&/^[a-z0-9_]{1,100}$/.test(e.message)?e.message:'local_validation_failure';

export const FIXED=Object.freeze({
 parentNumber:77428675,parentHex:'0x49d77c3',parentHash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',
 parentPreviousHash:'0xd91db0d3be8b5175eab36c2e55d821972bbd1f1e6605d3b95cc19232baa1e529',
 parentStateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b',
 parentTimestamp:1798676110,deployTimestamp:1798676110,attemptTimestamp:1798676111,parentBaseFeeWei:'5000000',
 sourceChainId:8453,localChainId:31337,localPort:38552,proxyPort:38551,inputUsdc:'1499117',
 v3:'0xe1bfc5ada1125718b53b2affc638ba9981f6070f',factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',
 manager:'0x498581ff718922c3f8e6a244956af099b2652b2b',hook:'0xb0b24b89db0dafbe43c5b40226b63a179f592880',
 axis:'0x5be75e3b0aff5d1a042a5363ae36acb1d6d755ea',axisImplementation:'0x24eb5084f83bea9f0eda8d53130bad9b62e08788',
 usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',poolId:'0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa',
 v3Fee:500,v3Spacing:10,v4Fee:100,v4Spacing:1,axisSlot:'0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',hookStart:'1792580400',
 maxLocalRequests:500,maxLocalSeconds:480,maxGas:'0x7a1200',maxFee:'0x3b9aca00',priority:'0x0'
});
const PINS=Object.freeze({
 identity:{prefix:'base-2026-12-31-first-candidate-historical-identity',manifest:'5131a8f859cd1ba3ed4de086ee6436b0a3b9bf5394b9eb038785fdcc51d50463',rg:'3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb',rr:'75adda0cde4363a37e0668fe7f3b237a8032d500c30934916adfdad6782deb20',jg:'71ec0775d16f3c0dc9e5a7d9d19e6338b22cf75191e52091cafbb5883e3d501c',jr:'3703f0d4bdeaea6cc9e2dedb4fc1fc2f402e1a5abdb40f1178bb831d4d0589bc'},
 quotes:{prefix:'base-2027-01-01-first-candidate-hooked-nominal-quote',manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'},
 prefix:{prefix:'base-2027-01-01-first-v3-prefix-state',manifest:'a27c5a37a26af3885e3f4abf391bf64be9baaaac33392e2639bbf0de7a2733d0',rg:'5d9850e83d3f5ed683ceab80b781a86f47181d094b04aec0c3c86520b7a92d02',rr:'c25a4891f4097a0aad7421b166a1e422f177206950e1604b4fdd50ec758a4690',jg:'aeb698a92eb38ba14c0aaa47c7fa9dd174f52ee80ea5e1817d06c3eab3741466',jr:'c38ffec519b396af85d9d956540b2f3f0b835d16570d969bd1a9ab9065badd24'},
 fee:{prefix:'base-2026-12-31-candidate-first-cycle-fee-reference',manifest:'745feb590b2692d2f52ff83f2034158177b7407bfb43b2e609b4ee9f51c80a56',rg:'230ac0abef1f7f590b1e7aeaf6418e6263b9738bb96f5499b282298b02242cb3',rr:'543d353469ca943c5779d81797d8b025e3e1bf53c0a928d3c76b96b86bff5c8a',jg:'4bfa9621f8e1d3ba4f664e73218b9051692284a1ef90f99b18de88e27c3e8766',jr:'2506bf17407b7d9fc4d56d9da320ea5a7905142139d83b0d100e7d731f7b54f9'}
});
export const PROBE_PIN=Object.freeze({source:'contracts/research/LocalFirstCandidateSettlementProbe.sol',sourceSHA:'343094f222d7ded5e96f0ed5c8fc2f7296b6d5765ac10dfa825c13906482d4f9',compiler:'0.8.26+commit.8a97fa7a.Emscripten.clang',creationBytes:13902,creationHash:'0x18b14caf50714df139f0a25bdc681b4c9850799a6ccade2feea0d1a42329b984',runtimeBytes:10174,runtimeTemplateHash:'0x0d9fa527c52e3663ad35bd3a719f4af93b400384ec25fab54dbfb7175373dd9b',ownerOffsets:[707,2330,2631,2693,8163]});
const PROBE=new Interface(['function owner() view returns(address)','function nonce() view returns(uint256)','function run()','event SettlementObserved(uint256 inputUsdc,uint256 intermediateAxis,uint256 returnedUsdc,uint256 residualUsdc)']);
const ERC=new Interface(['function balanceOf(address) view returns(uint256)','function allowance(address,address) view returns(uint256)','event Transfer(address indexed from,address indexed to,uint256 value)','event Approval(address indexed owner,address indexed spender,uint256 value)']);
const V3=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const V4=new Interface(['function extsload(bytes32) view returns(bytes32)','event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)']);
const coder=AbiCoder.defaultAbiCoder();
const TOPIC=Object.freeze({transfer:ERC.getEvent('Transfer').topicHash,approval:ERC.getEvent('Approval').topicHash,v3:V3.getEvent('Swap').topicHash,v4:V4.getEvent('Swap').topicHash,settlement:PROBE.getEvent('SettlementObserved').topicHash});
export const V4_STORAGE=Object.freeze({slot0:keccak256(coder.encode(['bytes32','uint256'],[FIXED.poolId,6])),liquidity:toBeHex(BigInt(keccak256(coder.encode(['bytes32','uint256'],[FIXED.poolId,6])))+3n,32)});

export const ACTUAL_USDC_PIN=Object.freeze({prefix:'base-2027-01-01-parent-usdc-identity',manifest:'565976253df77ab87da71a75b87532fc341db5f221cde2723179af9c10380076',rg:'bf8946a9c49d4bcdca9e7049cd012aea789a04df8acd294dc7c6c630724d3f41',rr:'ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a',jg:'6adea17b1af5235087455dd9c5713f200358236a5b9661c1574b8305a83eff51',jr:'67ae7c875b7fa09deaccd55dedd61ad5131d03ebe4a906032afc5919919e7af3'});
export const ACTUAL_V4_PIN=Object.freeze({prefix:'base-2027-01-01-first-v4-parent-state',manifest:'f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb',rg:'0e8a620f6042056698edf531943a2e6bc074d24cb1e5c475f81b3d3255d94a2a',rr:'be910f2eab1bfb75adf7ca42337ed9f5fa647d6d41a5ea77be09abe0c2bb0a82',jg:'2d11624d73d6d3afc25cf382c2b8ec0a3382b5f6f15e688cafce19c6870847f6',jr:'a21c97381754821ec804754d392ed70b1e0fc993f1144e2a04e7d7af7f7e462c',requests:8});
export const FUTURE_WITNESS_MANIFESTS=Object.freeze({denim:{prefix:'base-2027-01-01-parent-denim-beneficiary-completion',manifest:'92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc',requests:5,source:'952d19a442aa23e827be846bd7414f521e1351c8d4168f38e5a5e720e66678f1',runner:'2e82955ff2eeb8dae7e3bee087d983b22ec002db38230c92ed8cdf606f5c7cfe',publicPins:'e1eaf667d346ddb09a277c40e865f9989eef65c60d8e6febf2016bdbda9d3f95',failedContinuation:'cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08',failedOriginal:'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528',supersededAmendment:'6040d9d255ecaf85cd1e0ee5bdc5a7c60dc9998227f205bdd7585024594b9d78',supersededManifest:'08908af86e61e113e038159c3c9d88aaf3d38d5d7ebbfcd0727e023bcd1cb660'},v4:{prefix:'base-2027-01-01-first-v4-parent-state',manifest:'f323612db0d552a56cab9ea7783b13dfca3a4b7562ad995adb96410a579f7bbb',requests:8}});
export const ACTUAL_DENIM_PARTIAL_PIN=Object.freeze({
 prefix:'base-2027-01-01-parent-denim-system-identity',manifest:'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528',
 rg:'77adefc2ef2e2dd23588e7387043939302f305dd94ace6906dd3c647f9e8f4a9',rr:'d37f1737e6fb2f14e1b912be65b419b52d05939dd4cf192cbcc21af6f8e28079',
 jg:'b1bfe97f0e6afad0dba06a02b93e1e360cb57d225692c8bfe8bfbdc2cd14c6a1',jr:'f2f4917e02119ed3517c891f464033fa044861e6660a5b90856852bd288139bb'
});
export const ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN=Object.freeze({
 prefix:'base-2027-01-01-parent-denim-system-continuation',manifest:'cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08',
 rg:'d13cdcd02567f8a7a9106c0a06a7c42ea39eadd4f2cbc440428cc4cdd58d8dde',rr:'e34feffe4b7bdd45057bf3ba8171ee01271111cdb7bbea531ce135bce03a396d',
 jg:'73a93991245b80cfddf4627209d9a91cc1578b52c3ec1073356494dc09a4bec7',jr:'6397ad5fbe0ed3bc7ebc709a3203c68dc73ea1ff4b3ea8d307c8c07cc2ec1b9d'
});
export const CORRECTED_L1BLOCK_RUNTIME_PIN=Object.freeze({implementation:'0x8bde8f549f56d405f07e1aa15df9e1fc69839881',bytes:1813,sha256:'06059156ed7661b271c5a3c032251a415f070cfdba80dacccdf3a5ba6f02f2e8',keccak:'0x3828c878b385799d77f7a600108743e04ec8f049bfc778ecd3941c86cf0164bb',officialSourcePinSHA256:'10b61999b66b9d05b03b290127b6470d85e2720ba8cad0a6f47eece1d9ebabae'});
function verifyCorrectedL1BlockOfficialPins(){
 const p=CORRECTED_L1BLOCK_RUNTIME_PIN,raw=readFileSync(evidence('base-2027-01-01-l1block-denim-mainnet-source-pins.json')),official=JSON.parse(raw);
 ok(sha(raw)===p.officialSourcePinSHA256&&official.historicalParentHash===FIXED.parentHash&&official.expected.implementationAddress===p.implementation&&official.expected.runtimeBytes===p.bytes&&official.expected.runtimeSHA256===p.sha256&&official.expected.runtimeKeccak===p.keccak,'denim_corrected_official_runtime_pin_mismatch');
 return p;
}
export const ACTUAL_DENIM_FINAL_PIN=Object.freeze({
 prefix:'base-2027-01-01-parent-denim-beneficiary-completion',manifest:'92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc',
 rg:'7665e231f04f639726780367bc3ed5de5ad5dd61f4677d03a659804684e89693',rr:'b65ca28d89a0cc81a4ba8eed19b4c450dfcbe6098f5cdc11ec5c6e7af78670d3',
 jg:'ac3c9196937f3c3e93d98d67146c60f1cdf90bff386fdd42db09634284dae9d4',jr:'3882c6a07e77aa735a3c2b76a7b095d6746f29108e1506514360d8ccaa2d9acd'
});
const ACTUAL_FINAL_APPROVAL=Object.freeze(Object.fromEntries(['manifest','rg','rr','jg','jr'].map(k=>[k,ACTUAL_DENIM_FINAL_PIN[k]])));
export function readFailedDenimContinuationPredecessor(){
 readFailedDenimPredecessor();
 const a=readPinned(ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN,replayDenimContinuation),failed=a.journal.at(-1),x=a.projection;
 ok(a.fixture===false&&a.sourceType==='historical_denim_parent_fixed_continuation'&&a.status==='partial_or_unavailable'&&a.parent?.hash===FIXED.parentHash&&a.requests===27&&a.failure?.id===27&&a.failure?.role==='local_beneficiary_nonce'&&a.failure?.reason==='beneficiary_nonce_nonzero'&&failed?.result==='0x8'&&x?.canonicalRecheckMatched===false&&x.conditionalSystemDeposits===null&&x.originalTerminalOrigins===9&&x.originalMismatchPreserved===true,'denim_second_partial_archive_mismatch');
 const pin=verifyCorrectedL1BlockOfficialPins(),l1=a.journal.find(r=>r.role==='l1_block_bound_code');
 ok(l1&&l1.id===4&&sameAddress(l1.params[0],pin.implementation)&&hex(l1.result)&&(l1.result.length-2)/2===pin.bytes&&sha(Buffer.from(l1.result.slice(2),'hex'))===pin.sha256&&rawHash(l1.result)===pin.keccak,'denim_continuation_actual_l1block_code_mismatch');
 const zero=a.journal.find(r=>r.role==='local_beneficiary_code');
 ok(zero&&zero.result==='0x','denim_continuation_actual_beneficiary_code_mismatch');
 return {status:a.status,requests:a.requests,failure:a.failure,observedZeroBeneficiaryNonce:'8',observedZeroBeneficiaryCode:'0x',correctedL1BlockRuntimeBytes:1813,correctedL1BlockRuntimeSHA256:sha(Buffer.from(l1.result.slice(2),'hex')),correctedL1BlockRuntimeKeccak:rawHash(l1.result),officialL1BlockSourcePinSHA256:pin.officialSourcePinSHA256,archiveResultSHA256:ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN.rr,archiveManifestSHA256:ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN.manifest,actualSystemWitnessComplete:false,localSettlementReady:false};
}
export function readFailedDenimPredecessor(){
 const a=readPinned(ACTUAL_DENIM_PARTIAL_PIN,replayDenim);
 const failed=a.journal.at(-1);
 ok(a.fixture===false&&a.sourceType==='historical_parent_denim_system_identity_reference'&&a.status==='partial_or_unavailable'&&a.requests===9&&a.parent?.hash===FIXED.parentHash&&a.failure?.id===9&&a.failure?.role==='l1_block_implementation_slot'&&a.failure?.reason==='implementation_slot_mismatch'&&a.projection?.canonicalRecheckMatched===false&&a.projection?.conditionalSystemDeposits===null&&failed?.result==='0x0000000000000000000000008bde8f549f56d405f07e1aa15df9e1fc69839881','denim_original_partial_archive_mismatch');
 return {status:a.status,requests:a.requests,failure:a.failure,observedImplementationWord:failed.result,observedImplementation:'0x'+failed.result.slice(-40),archiveResultSHA256:ACTUAL_DENIM_PARTIAL_PIN.rr,archiveManifestSHA256:ACTUAL_DENIM_PARTIAL_PIN.manifest,actualSystemWitnessComplete:false,localSettlementReady:false};
}
function readPinned(p,replay){
 const f=n=>evidence(p.prefix+'-'+n);ok(sha(readFileSync(f('manifest.json')))===p.manifest,'prior_manifest_changed');
 return replay(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
}
const codes=['parent_v3_pool_code','parent_v3_factory_code','parent_v4_manager_code','parent_v4_hook_code','parent_axis_proxy_code','parent_axis_bound_implementation_code','parent_usdc_code'];
const identityGetters=['parent_axis_historical_implementation_slot','parent_pool_factory','parent_pool_token0','parent_pool_token1','parent_pool_fee','parent_pool_tickSpacing','parent_factory_registration','parent_factory_fee_spacing','parent_hook_manager','parent_hook_start','parent_hook_enabled','parent_hook_started','parent_hook_key_hash','parent_axis_decimals','parent_usdc_decimals'];
const stateGetters=['parent_slot0','parent_liquidity','parent_bitmap_-119','parent_bitmap_-118','parent_tick_-302100','parent_tick_-302090','parent_tick_-302080'];
function row(j,role){const r=j.filter(x=>x.role===role);ok(r.length===1&&Object.hasOwn(r[0],'result'),'archived_role_missing');return r[0]}
function materializeRead(r){
 ok(['eth_getCode','eth_getStorageAt','eth_call'].includes(r.method)&&Array.isArray(r.params),'invalid_archive_read');
 const anchor=r.params.at(-1);ok(anchor===FIXED.parentHash||anchor?.blockHash===FIXED.parentHash,'wrong_archive_read_anchor');
 const params=[...r.params.slice(0,-1),'latest'];
 if(r.method==='eth_getCode')return {role:r.role,method:r.method,params,expectedCodeHash:rawHash(r.result),expectedCodeBytes:(r.result.length-2)/2};
 ok(hex(r.result),'invalid_archive_result');return {role:r.role,method:r.method,params,expected:lower(r.result)};
}
// Fixed actual archive proof, not a caller-supplied implementation or digest.
export function readActualUsdcBinding(){
 const a=readPinned(ACTUAL_USDC_PIN,replayUsdc),m=JSON.parse(readFileSync(evidence(ACTUAL_USDC_PIN.prefix+'-manifest.json'),'utf8')),r=a.projection?.projectionRows;
 ok(a.fixture===false&&a.sourceType==='historical_parent_usdc_identity_reference'&&a.status==='observed_historical_identity_reference_only'&&a.requests===6&&a.failure===null&&a.projection?.canonicalRecheckMatched===true&&a.parent?.hash===FIXED.parentHash&&m.proxy===FIXED.usdc,'actual_usdc_archive_not_complete');
 const binding={slot:m.legacySlots.implementation,address:r.implementation_slot.implementation,word:r.implementation_slot.word,adminSlot:m.legacySlots.admin,admin:r.admin_slot.admin,adminWord:r.admin_slot.word,runtimeKeccak:r.bound_implementation_code.keccak,runtimeBytes:r.bound_implementation_code.bytes,runtimeSHA256:r.bound_implementation_code.sha256,proxyKeccak:m.parentAndEventProxyRuntime.keccak,proxyBytes:m.parentAndEventProxyRuntime.bytes,proxySHA256:m.parentAndEventProxyRuntime.sha256,archiveResultSHA256:ACTUAL_USDC_PIN.rr,archiveManifestSHA256:ACTUAL_USDC_PIN.manifest};
 ok(binding.address===m.implementation&&nonzeroAddress(binding.admin)&&binding.word==='0x'+'0'.repeat(24)+binding.address.slice(2)&&binding.adminWord==='0x'+'0'.repeat(24)+binding.admin.slice(2)&&eq(r.bound_implementation_code,m.candidateImplementationRuntime),'actual_usdc_projection_binding_mismatch');
 return binding;
}
function strictApprovedDigests(approval,kind){
 const base=FUTURE_WITNESS_MANIFESTS[kind];ok(base&&digest(base.manifest)&&exact(approval,['manifest','rg','rr','jg','jr'])&&approval.manifest===base.manifest&&['rg','rr','jg','jr'].every(k=>digest(approval[k])&&!/^([0-9a-f])\1{63}$/.test(approval[k]))&&new Set(Object.values(approval)).size===5,'actual_witness_digest_approval_missing');
 return {...base,...approval};
}
export function readActualV4Binding(){
 const p=ACTUAL_V4_PIN,a=readPinned(p,replayV4Parent),x=a.projection;
 ok(a.fixture===false&&a.sourceType==='historical_v4_parent_storage_prerequisite'&&a.status==='complete_historical_observation'&&a.failure===null&&a.requests===p.requests&&x?.canonicalRecheckMatched===true&&x.actualHistoricalParentStorageEvidence===true&&x.fixtureStorageValues===false&&x.parentHash===FIXED.parentHash&&x.localStoragePathCompatible===true&&x.path?.strictOneWordNoCrossing===true&&x.path?.conditionalNominal?.priorNominalMatches===true&&eq(APPROVED_V4_WORDS,[-1180,-1181]),'v4_actual_no_crossing_witness_unavailable');
 const v4ParentRaw={slot0:x.slot0.raw,liquidity:x.liquidity.raw},v4BitmapReads=APPROVED_V4_WORDS.map(position=>({position,slot:v4BitmapSlot(position),expected:x.bitmap[String(position)].raw}));
 ok(hash(v4ParentRaw.slot0)&&hash(v4ParentRaw.liquidity)&&v4BitmapReads.every(b=>hash(b.expected))&&eq(Object.keys(x.bitmap).sort(),APPROVED_V4_WORDS.map(String).sort())&&word(x.hookStart.raw)===BigInt(FIXED.hookStart),'v4_actual_projection_binding_mismatch');
 return {v4ParentRaw,v4BitmapReads,v4TickReads:[],v4CoverageReviewed:true,conditionalNominalOutput:x.path.conditionalNominal.outputRaw,archiveResultSHA256:p.rr,archiveManifestSHA256:p.manifest};
}
export function readApprovedV4Binding(approval){
 const p=strictApprovedDigests(approval,'v4');
 ok(['manifest','rg','rr','jg','jr'].every(k=>p[k]===ACTUAL_V4_PIN[k]),'v4_actual_archive_pin_mismatch');
 return readActualV4Binding();
}
export const FEE_ACCOUNT_ADDRESSES=Object.freeze({
 base_fee_vault:'0x4200000000000000000000000000000000000019',
 l1_fee_vault:'0x420000000000000000000000000000000000001a',
 operator_fee_vault:'0x420000000000000000000000000000000000001b',
 local_beneficiary:'0x0000000000000000000000000000000000000000'
});
const FEE_VAULT_CODE_PIN=Object.freeze({bytes:2055,sha256:'5dcd6f463e4a502836560cbd1e7e4dd3eb37d3282b1c14f70bb31ff8c35ca112',keccak:'0x1f958654ab06a152993e7a0ae7b6dbb0d4b19265cc9337b8789fe1353bd9dc35'});
function observedFeeIdentity(code){
 ok(hex(code),'local_fee_account_code_invalid');
 return code==='0x'?{code:'0x'}:{bytes:(code.length-2)/2,sha256:sha(Buffer.from(code.slice(2),'hex')),keccak:rawHash(code)};
}
function validateFeeAccountState(feeState){
 ok(exact(feeState,Object.keys(FEE_ACCOUNT_ADDRESSES)),'local_fee_account_scope_missing');
 for(const [role,addr] of Object.entries(FEE_ACCOUNT_ADDRESSES)){
  const item=feeState[role];
  ok(record(item)&&item.feeCreditObserved===false&&sameAddress(item.address,addr)&&record(item.codeIdentity)&&eq(item.codeIdentity,role==='local_beneficiary'?{code:'0x'}:FEE_VAULT_CODE_PIN)&&typeof item.nonce==='string'&&/^\d+$/.test(item.nonce)&&(role!=='local_beneficiary'||item.nonce==='8')&&typeof item.balanceWei==='string'&&/^\d+$/.test(item.balanceWei),'local_fee_account_state_invalid');
 }
 return true;
}
export async function readFeeAccountState(t){
 const out={};
 for(const [role,address] of Object.entries(FEE_ACCOUNT_ADDRESSES)){
  const code=await t.read('eth_getCode',[address,'latest']),nonce=await t.read('eth_getTransactionCount',[address,'latest']),balance=await t.read('eth_getBalance',[address,'latest']);
  out[role]={address,codeIdentity:observedFeeIdentity(code),nonce:String(qty(nonce)),balanceWei:String(qty(balance)),feeCreditObserved:false};
 }
 validateFeeAccountState(out);return out;
}
export function reconcileLocalFees({before,after,cost,receipt,localBaseFee}){
 validateFeeAccountState(before);validateFeeAccountState(after);
 const deltas={};
 for(const role of Object.keys(FEE_ACCOUNT_ADDRESSES)){
  ok(before[role].nonce===after[role].nonce&&eq(before[role].codeIdentity,after[role].codeIdentity),'local_fee_account_identity_or_nonce_changed');
  const delta=value(after[role].balanceWei)-value(before[role].balanceWei);ok(delta>=0n,'local_fee_account_debit_unexpected');deltas[role]=delta;
 }
 const gas=qty(receipt.gasUsed),price=qty(receipt.effectiveGasPrice),base=qty(localBaseFee),debit=value(cost.senderNativeDebitWei);
 ok(gas>0n&&price===base&&gas*price===value(cost.gasProductWei)&&deltas.base_fee_vault===gas*base&&deltas.local_beneficiary===gas*(price-base),'local_base_or_beneficiary_fee_mismatch');
 ok(debit===gas*price+deltas.l1_fee_vault+deltas.operator_fee_vault,'local_native_fee_reconciliation_mismatch');
 const l1Receipt=receipt.l1Fee===undefined||receipt.l1Fee===null?null:String(qty(receipt.l1Fee)),operatorReceipt=receipt.operatorFee===undefined||receipt.operatorFee===null?null:String(qty(receipt.operatorFee));
 ok((l1Receipt===null||value(l1Receipt)===deltas.l1_fee_vault)&&(operatorReceipt===null||value(operatorReceipt)===deltas.operator_fee_vault),'local_receipt_vault_fee_mismatch');
 return {basis:'observed_local_native_debits_and_exact_qualified_fee_account_deltas_only',feeAccountDeltasWei:Object.fromEntries(Object.entries(deltas).map(([k,v])=>[k,String(v)])),senderNativeDebitWei:String(debit),gasProductWei:String(gas*price),localReceiptL1FeeWei:l1Receipt,localReceiptOperatorFeeWei:operatorReceipt,unallocatedNativeDebitWei:'0',historicalL1FeeDetermined:false,historicalOperatorFeeDetermined:false,allInBaseCostDetermined:false};
}
function bindCombinedDenimProjection(a,p){
 const x=a.projection,r=x?.combinedProjectionRows,c=x?.conditionalSystemDeposits;
 ok(a.fixture===false&&a.executionAdmitted===false&&a.systemDepositsExecuted===false&&a.localFeeAccountingExecuted===false&&a.actualSystemDepositIdentityVerified===false&&a.storageProofVerified===false&&a.transactionPrestateVerified===false&&a.settlementVerified===false&&a.allInProfitVerified===false&&a.executable===false&&a.sourceType==='historical_denim_parent_final_balance_completion'&&a.status==='observed_historical_final_completion_reference_only'&&a.failure===null&&a.requests===5&&a.parent?.hash===FIXED.parentHash&&x?.canonicalRecheckMatched===true&&x.plannedNewOrigins===5&&x.rawRetainedNewOrigins===5&&x.firstOriginalTerminalOrigins===9&&x.secondContinuationTerminalOrigins===27&&x.uniqueOriginalRolesCombined===35&&x.priorMismatchesPreserved===true&&r&&c&&r.system_sender_code.code==='0x'&&r.l1_block_implementation_slot.address==='0x8bde8f549f56d405f07e1aa15df9e1fc69839881'&&r.l1_block_implementation_slot.word==='0x0000000000000000000000008bde8f549f56d405f07e1aa15df9e1fc69839881','denim_combined_actual_parent_witness_unavailable');
 const denimParentState={l1:Object.fromEntries(L1_SLOTS.map(n=>[n,r['l1_word_'+n].word])),baseTime:r.base_time_word_0.word,systemNonce:hx(BigInt(r.system_sender_nonce.nonce)),systemNative:hx(BigInt(r.system_sender_balance.balanceWei))};
 const denimWitness=decodeDenimParentState(denimParentState);
 const corrected=verifyCorrectedL1BlockOfficialPins();ok(r.l1_block_bound_code.bytes===corrected.bytes&&r.l1_block_bound_code.sha256===corrected.sha256&&r.l1_block_bound_code.keccak===corrected.keccak,'denim_corrected_l1block_runtime_mismatch');
 const denimCodeBindings=[['l1_block',DENIM.l1Block],['base_time',DENIM.baseTime]].map(([name,proxy])=>({proxy,implementation:r[name+'_implementation_slot'].address,implementationWord:r[name+'_implementation_slot'].word,admin:r[name+'_admin_slot'].address,adminWord:r[name+'_admin_slot'].word,proxyKeccak:r[name+'_proxy_code'].keccak,proxyBytes:r[name+'_proxy_code'].bytes,proxySHA256:r[name+'_proxy_code'].sha256,implementationKeccak:r[name+'_bound_code'].keccak,implementationBytes:r[name+'_bound_code'].bytes,implementationSHA256:r[name+'_bound_code'].sha256,archiveResultSHA256:p.rr}));
 const feeAccounts=c.feeAccounts;validateFeeAccountState(feeAccounts);
 ok(sameAddress(c.localBeneficiarySourceExpected,DENIM.localBeneficiary)&&Object.values(feeAccounts).every(f=>f.feeCreditObserved===false),'denim_actual_fee_account_projection_mismatch');
 const generated=c.generatedConditionalDeposits;
 ok(Array.isArray(generated)&&generated.length===2,'denim_actual_projection_missing');
 for(let j=1;j<=2;j++){
  const expected=expectedSystemDeposits(denimWitness,j),g=generated[j-1],next=expectedDenimSystemState(denimParentState,j);
  ok(g.localExecutionVerified===false&&g.blockNumber===FIXED.parentNumber+j&&g.localExpectedTimestampSeconds===[FIXED.deployTimestamp,FIXED.attemptTimestamp][j-1]&&g.localExpectedMillisPart===Number(word(next.baseTime)&65535n)&&String(qty(next.systemNonce))===g.expectedSystemSenderNonceAfter&&String(qty(next.systemNative))===g.expectedSystemSenderNativeBalanceWei&&Array.isArray(g.transactions)&&g.transactions.length===2,'denim_actual_projection_child_mismatch');
  for(let i=0;i<2;i++){const t=g.transactions[i],e=expected[i];ok(t.executed===false&&t.transactionIndex===i&&t.conditionalTransactionHash===e.hash&&t.sourceHash===e.sourceHash&&t.input===e.input&&t.from===e.from&&t.to===e.to&&t.type===e.type&&t.gas===e.gas&&t.mint===e.mint&&t.value===e.value&&t.isSystemTx===false&&t.expectedPreDepositNonce===String(qty(e.expectedNonce))&&t.expectedReceiptVersion===1,'denim_actual_projection_deposit_mismatch');}
 }
 return {denimParentState,denimWitness,denimCodeBindings,feeAccounts,archiveResultSHA256:p.rr,archiveManifestSHA256:p.manifest,originalTerminalArchiveResultSHA256:ACTUAL_DENIM_PARTIAL_PIN.rr,originalTerminalArchiveManifestSHA256:ACTUAL_DENIM_PARTIAL_PIN.manifest,priorMismatchesPreserved:true,originalTerminalOrigins:9,continuationTerminalOrigins:27,finalCompletionOrigins:5,uniqueOriginalRolesCombined:35,continuationTerminalArchiveResultSHA256:ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN.rr,continuationTerminalArchiveManifestSHA256:ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN.manifest};
}
export function readApprovedDenimBinding(approval){
 readFailedDenimContinuationPredecessor();
 const p=strictApprovedDigests(approval,'denim');
 ok(['manifest','rg','rr','jg','jr'].every(k=>p[k]===ACTUAL_DENIM_FINAL_PIN[k]),'denim_actual_final_archive_pin_mismatch');
 ok(sha(readFileSync(file('monitor/base-parent-denim-beneficiary-completion.mjs')))===p.source&&sha(readFileSync(file('monitor/base-parent-denim-beneficiary-completion-runner.mjs')))===p.runner&&sha(readFileSync(evidence('base-2027-01-01-denim-zero-beneficiary-source-pins.json')))===p.publicPins,'denim_final_completion_source_pin_mismatch');
 const a=readPinned(p,replayDenimFinalCompletion);return bindCombinedDenimProjection(a,p);
}
export function readActualDenimBinding(){return readApprovedDenimBinding(ACTUAL_FINAL_APPROVAL)}
export function verifyParentHeader(actual,expected){
 ok(actual&&expected&&actual.hash===FIXED.parentHash&&actual.parentHash===FIXED.parentPreviousHash&&actual.stateRoot===FIXED.parentStateRoot&&
  qty(actual.number)===BigInt(FIXED.parentNumber)&&qty(actual.timestamp)===BigInt(FIXED.parentTimestamp)&&qty(actual.baseFeePerGas)===BigInt(FIXED.parentBaseFeeWei)&&
  reconstructHeaderHash(actual)===FIXED.parentHash&&reconstructHeaderHash(expected)===FIXED.parentHash&&
  eq(actual.transactions,expected.transactions),'exact_parent_header_mismatch');
 return true;
}
export function buildPlan(){
 const i=readPinned(PINS.identity,replayIdentity),q=readPinned(PINS.quotes,replayQuote),p=readPinned(PINS.prefix,replayPrefix),fee=readPinned(PINS.fee,replayFee);
 ok(i.status==='observed_historical_identity_reference_only'&&i.requests===25&&i.failure===null&&q.status==='observed_historical_nominal_reference_only'&&q.requests===40&&q.failure===null&&
  p.status==='complete_historical_observation'&&p.requests===19&&p.failure===null&&fee.status==='observed_historical_oracle_cost_reference_only'&&fee.requests===9&&fee.failure===null,'prior_evidence_unavailable');
 const parent=row(q.journal,'parent_pre').result;verifyParentHeader(parent,row(q.journal,'parent_post').result);
 verifyParentHeader(row(p.journal,'parent_pre').result,parent);verifyParentHeader(row(p.journal,'parent_post').result,parent);
 const codeReads=codes.map(k=>materializeRead(row(q.journal,k))),getterReads=identityGetters.map(k=>materializeRead(row(q.journal,k))),prefixReads=stateGetters.map(k=>materializeRead(row(p.journal,k)));
 ok(codeReads.length===7&&getterReads.length===15&&prefixReads.length===7,'archive_scope_mismatch');
 const nominal=q.projection.anchors.parent;ok(nominal.v3.amountOut==='19709117344370735360'&&nominal.v4Chained.amountOut==='1502519'&&nominal.v4Chained.nominalOutputMinusRequestedV3InputRaw==='3402','archived_quote_changed');
 const usdcIdentity=readActualUsdcBinding(),v4Identity=readActualV4Binding(),denimPredecessor=readFailedDenimPredecessor(),denimContinuationPredecessor=readFailedDenimContinuationPredecessor(),denimIdentity=readActualDenimBinding();
 return {schemaVersion:1,scope:'local_historical_settlement_research_only',usdcIdentity,v4Identity,denimPredecessor,denimContinuationPredecessor,denimIdentity,actualHistoricalPrerequisiteWitnessesReplayed:true,fixed:FIXED,denimSourceAssumptions:DENIM,archivePins:PINS,probePin:PROBE_PIN,
  parentHeader:parent,codeReads,getterReads,prefixReads,v4RawStorage:V4_STORAGE,
  nominal:{input:'1499117',axis:'19709117344370735360',returned:'1502519',gross:'3402',basis:'archived_parent_nominal_not_settlement'},
  historicalEvent:{emittedReturned:'1501646',emittedPaid:'1499117',emittedResidual:'2529',basis:'prior_receipt_event_not_this_probe_cost'},
  oldFeeReferenceBasis:'event_end_only_not_parent_or_local_cost',productionEligible:false,allInProfitDetermined:false,
  actualParentStateRead:false,localSettlementReady:false,blockers:['Denim_actual_combined35_parent_identity_and_account_witnesses_replayed_not_local_startup','Denim_mandatory_two_deposit_actual_local_behavior_unverified','actual_V4_storage_witness_observed_no_transaction_or_settlement_proof','actual_USDC_proxy_behavior_and_token_transfer_unverified','local_miner_startup_and_source_identity_unreviewed','approved_OP_binary_and_source_header_semantics_required','independently_reviewed_finite_lazy_state_proxy_required','fresh_generated_local_actor_seed_bootstrap_and_exact_approval_manifest_required','tentative_local_window_not_approved']};
}
export function materializeOwnerRuntime(template,owner,offsets=PROBE_PIN.ownerOffsets){
 ok(hex(template)&&nonzeroAddress(owner)&&Array.isArray(offsets)&&eq(offsets,PROBE_PIN.ownerOffsets),'owner_runtime_material_invalid');
 const bytes=Buffer.from(template.slice(2),'hex'),replacement=Buffer.from('0'.repeat(24)+owner.slice(2),'hex');
 for(const offset of offsets){ok(Number.isSafeInteger(offset)&&offset+32<=bytes.length&&bytes.subarray(offset,offset+32).every(b=>b===0),'unexpected_immutable_template');replacement.copy(bytes,offset);}
 return '0x'+bytes.toString('hex');
}
export function compileReviewedProbe(owner){
 const src=readFileSync(file(PROBE_PIN.source));ok(sha(src)===PROBE_PIN.sourceSHA&&solc.version()===PROBE_PIN.compiler,'probe_source_or_compiler_mismatch');
 const input={language:'Solidity',sources:{[PROBE_PIN.source]:{content:src.toString('utf8')}},settings:{optimizer:{enabled:true,runs:200},evmVersion:'cancun',outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object','evm.deployedBytecode.immutableReferences']}}}};
 const out=JSON.parse(solc.compile(JSON.stringify(input)));ok(!(out.errors??[]).some(e=>e.severity==='error'),'probe_compile_failed');
 const artifact=out.contracts?.[PROBE_PIN.source]?.LocalFirstCandidateSettlementProbe,creation='0x'+artifact?.evm?.bytecode?.object,template='0x'+artifact?.evm?.deployedBytecode?.object;
 ok(hex(creation)&&hex(template)&&(creation.length-2)/2===PROBE_PIN.creationBytes&&(template.length-2)/2===PROBE_PIN.runtimeBytes&&rawHash(creation)===PROBE_PIN.creationHash&&rawHash(template)===PROBE_PIN.runtimeTemplateHash,'probe_compiled_hash_mismatch');
 const refs=Object.values(artifact.evm.deployedBytecode.immutableReferences);
 ok(refs.length===1&&refs[0].every(x=>x.length===32)&&eq(refs[0].map(x=>x.start),PROBE_PIN.ownerOffsets)&&artifact.abi.some(x=>x.type==='constructor'&&x.inputs.length===0),'probe_abi_or_immutable_mismatch');
 const runtime=materializeOwnerRuntime(template,owner);
 return {creation,creationHash:rawHash(creation),runtimeHash:rawHash(runtime),runtimeBytes:PROBE_PIN.runtimeBytes,settingsHash:sha(Buffer.from(JSON.stringify(input.settings)))};
}
// Source-qualified Denim assumptions, not an actual historical parent witness.
// The phase 600ms is provider metadata only until BaseTime storage confirms it.
export const DENIM=Object.freeze({sourceCommit:'8d20ec38f386e91a56a13ff21020c6b61c3f8823',
 sender:'0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001', l1Block:'0x4200000000000000000000000000000000000015',
 baseTime:'0x4200000000000000000000000000000000000030',parentPhase:600,
 depositType:'0x7e',depositGas:'0xf4240',l1Selector:'0x3db6be2b',timeSelector:'0x86bdf394',
 baseTimeSourceHashes:['0xfb248d9b652889b8fb6aa7a9deaeda5879cb8a22b51f2b8e100ff18a6b915961','0x92ce907b95f8eb34e0110af2f2d91ebf471414e0261c38e1bb8ecf8dd52f1b7b'],
 localBeneficiary:'0x0000000000000000000000000000000000000000',expectedLocalTestBalanceWei:'1000000000000000000',tentativeLocalWindow:Object.freeze({startUtc:'2027-01-01T03:05:00Z',endUtc:'2027-01-01T03:35:00Z',approved:false}),
 localStartupFlags:['--network','base','--hardfork','base:denim','--chain-id','31337','--fork-block-number','77428675','--fork-url','http://127.0.0.1:38551','--no-fork-node-info','--no-bal','--no-create2','--no-storage-caching','--no-mining','--retries','0','--gas-price','5000000','--allow-equal-timestamps','--host','127.0.0.1','--port','38552','--accounts','1','--quiet','--balance','1','--mnemonic-seed-unsafe','<nonsecret-seed-redacted>']
});
const mword=n=>toBeHex(BigInt(n),32),packed=(n,bytes)=>toBeHex(BigInt(n),bytes),rlpQty=n=>BigInt(n)===0n?'0x':toBeHex(BigInt(n));
function sourceHash(domain,inner){return keccak256(concat([mword(domain),keccak256(inner)]))}
function depositEnvelope(source,to,input,nonce){
 const encoded=concat(['0x7e',encodeRlp([source,DENIM.sender,to,'0x','0x',rlpQty(1000000),'0x',input])]);
 return {type:DENIM.depositType,from:DENIM.sender,to,sourceHash:source,input,mint:'0x0',value:'0x0',gas:DENIM.depositGas,isSystemTx:false,hash:keccak256(encoded),expectedNonce:hx(nonce)};
}
function sliceWord(w,start,end){ok(hash(w),'invalid_system_storage_word');return BigInt('0x'+w.slice(2+2*start,2+2*end))}
const L1_SLOTS=['0','1','2','3','4','5','7','8'];
const EIP1967_IMPL='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',EIP1967_ADMIN='0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103';
const OP_WITNESS_ADDRESSES=[DENIM.l1Block,DENIM.baseTime];
export function decodeDenimParentState(state){
 ok(record(state)&&exact(state.l1,L1_SLOTS)&&Object.values(state.l1).every(hash)&&hash(state.baseTime)&&qty(state.systemNonce)>=0n&&qty(state.systemNative)>=0n,'denim_parent_system_state_missing');
 const a=state.l1,x=(n,start,end)=>hx(sliceWord(a[n],start,end));
 const phase=Number(sliceWord(state.baseTime,30,32));
 ok(phase===DENIM.parentPhase&&sliceWord(a['4'],0,12)===0n&&word(a['1'])<(1n<<64n)&&word(a['7'])<(1n<<128n),'denim_parent_phase_or_saturation_mismatch');
 const v={parentPhase:phase,parentSystemNonce:state.systemNonce,sequence:x('3',24,32),baseFeeScalar:x('3',16,20),blobBaseFeeScalar:x('3',20,24),l1Timestamp:x('0',16,24),l1Number:x('0',24,32),l1BaseFee:hx(word(a['1'])),l1BlobBaseFee:hx(word(a['7'])),l1Hash:a['2'],batcher:'0x'+a['4'].slice(-40),operatorScalar:x('8',20,24),operatorConstant:x('8',24,32),daGasScalar:x('8',18,20)};
 ok((qty(v.baseFeeScalar)>0n||qty(v.blobBaseFeeScalar)>0n)&&qty(v.daGasScalar)>0n&&nonzeroAddress(v.batcher)&&word(v.l1Hash)>0n,'denim_parent_default_or_legacy_fallback_unreviewed');
 return v;
}
export function expectedDenimSystemState(parentState,ordinal){
 const decode=decodeDenimParentState(parentState);
 ok([1,2].includes(ordinal),'denim_child_ordinal_invalid');
 const patchLow=(w,bits,v)=>mword((word(w)&~((1n<<BigInt(bits))-1n))|BigInt(v));
 const seq=qty(decode.sequence)+BigInt(ordinal),phase=(DENIM.parentPhase+ordinal*200)%1000;
 ok(seq<(1n<<64n),'denim_sequence_overflow');
 return {l1:{...parentState.l1,'3':patchLow(parentState.l1['3'],64,seq)},baseTime:patchLow(parentState.baseTime,16,phase),systemNonce:hx(qty(parentState.systemNonce)+2n*BigInt(ordinal)),systemNative:parentState.systemNative};
}
export async function readDenimSystemState(t){
 ok(await t.read('eth_getCode',[DENIM.sender,'latest'])==='0x','denim_system_sender_code_nonempty');
 const l1={};
 for(const s of L1_SLOTS)l1[s]=await t.read('eth_getStorageAt',[DENIM.l1Block,mword(s),'latest']);
 return {l1,baseTime:await t.read('eth_getStorageAt',[DENIM.baseTime,mword(0),'latest']),systemNonce:await t.read('eth_getTransactionCount',[DENIM.sender,'latest']),systemNative:await t.read('eth_getBalance',[DENIM.sender,'latest'])};
}
async function verifyDenimCodeBindings(t,bindings){
 ok(Array.isArray(bindings)&&bindings.length===2&&eq(bindings.map(b=>lower(b.proxy)),OP_WITNESS_ADDRESSES),'denim_code_witness_missing');
 for(const b of bindings){
  const code=await t.read('eth_getCode',[b.proxy,'latest']),slot=await t.read('eth_getStorageAt',[b.proxy,EIP1967_IMPL,'latest']),admin=await t.read('eth_getStorageAt',[b.proxy,EIP1967_ADMIN,'latest']),impl=await t.read('eth_getCode',[b.implementation,'latest']);
  ok(nonzeroAddress(b.implementation)&&b.implementationWord==='0x'+'0'.repeat(24)+lower(b.implementation).slice(2)&&slot===b.implementationWord&&admin===b.adminWord&&sameAddress(b.admin,'0x4200000000000000000000000000000000000018')&&hex(code)&&hex(impl)&&rawHash(code)===b.proxyKeccak&&rawHash(impl)===b.implementationKeccak&&(code.length-2)/2===b.proxyBytes&&(impl.length-2)/2===b.implementationBytes&&sha(Buffer.from(code.slice(2),'hex'))===b.proxySHA256&&sha(Buffer.from(impl.slice(2),'hex'))===b.implementationSHA256&&digest(b.archiveResultSHA256),'denim_historical_code_mismatch');
 }
}
export function expectedSystemDeposits(witness,ordinal){
 ok(record(witness)&&[1,2].includes(ordinal)&&witness.parentPhase===DENIM.parentPhase&&hash(witness.l1Hash)&&nonzeroAddress(witness.batcher)&&typeof witness.parentSystemNonce==='string','system_witness_missing');
 const g=k=>qty(witness[k]);
 const seq=g('sequence')+BigInt(ordinal),phase=(DENIM.parentPhase+ordinal*200)%1000,block=BigInt(FIXED.parentNumber+ordinal),systemNonce=g('parentSystemNonce')+2n*BigInt(ordinal-1);
 const l1Source=sourceHash(1,concat([witness.l1Hash,mword(seq)])),timeSource=sourceHash(3,mword(block));
 ok(timeSource===DENIM.baseTimeSourceHashes[ordinal-1],'base_time_source_hash_mismatch');
 const l1Input=concat([DENIM.l1Selector,packed(g('baseFeeScalar'),4),packed(g('blobBaseFeeScalar'),4),packed(seq,8),packed(g('l1Timestamp'),8),packed(g('l1Number'),8),mword(g('l1BaseFee')),mword(g('l1BlobBaseFee')),witness.l1Hash,zeroPadValue(witness.batcher,32),packed(g('operatorScalar'),4),packed(g('operatorConstant'),8),packed(g('daGasScalar'),2)]);
 const timeInput=concat([DENIM.timeSelector,mword(phase)]);
 ok((l1Input.length-2)/2===178&&(timeInput.length-2)/2===36,'denim_deposit_data_width_mismatch');
 return [depositEnvelope(l1Source,DENIM.l1Block,l1Input,systemNonce),depositEnvelope(timeSource,DENIM.baseTime,timeInput,systemNonce+1n)];
}
export function validateDenimMembership(before,after,txHash,timestamp,expectedDeposits){
 ok(hash(txHash)&&record(before)&&record(after)&&Array.isArray(expectedDeposits)&&expectedDeposits.length===2&&expectedDeposits.every(d=>hash(d.hash))&&new Set([...expectedDeposits.map(d=>d.hash),txHash]).size===3&&qty(after.number)===qty(before.number)+1n&&after.parentHash===before.hash&&hash(after.hash)&&qty(after.timestamp)===BigInt(timestamp)&&eq(after.transactions,[...expectedDeposits.map(d=>d.hash),txHash]),'denim_block_membership_mismatch');
 return true;
}
export function validateSystemDeposits({after,expectedDeposits,observed}){
 ok(Array.isArray(observed)&&observed.length===2&&Array.isArray(expectedDeposits)&&expectedDeposits.length===2,'missing_system_deposits');
 let total=0n;
 for(let i=0;i<2;i++){
  const e=expectedDeposits[i],{transaction:t,receipt:r}=observed[i]??{};
  ok(record(t)&&record(r)&&after.transactions[i]===e.hash&&t.hash===e.hash&&t.blockHash===after.hash&&t.blockNumber===after.number&&qty(t.transactionIndex)===BigInt(i)&&t.type==='0x7e'&&sameAddress(t.from,e.from)&&sameAddress(t.to,e.to)&&t.sourceHash===e.sourceHash&&t.input===e.input&&qty(t.mint)===0n&&qty(t.value)===0n&&qty(t.gas)===1000000n&&t.isSystemTx===false&&qty(t.nonce)===qty(e.expectedNonce),'denim_system_envelope_mismatch');
  ok(r.transactionHash===e.hash&&r.blockHash===after.hash&&r.blockNumber===after.number&&qty(r.transactionIndex)===BigInt(i)&&r.type==='0x7e'&&r.status==='0x1'&&sameAddress(r.from,e.from)&&sameAddress(r.to,e.to)&&r.contractAddress===null&&qty(r.gasUsed)>0n&&qty(r.gasUsed)<=1000000n&&qty(r.effectiveGasPrice)===0n&&qty(r.depositNonce)===qty(e.expectedNonce)&&qty(r.depositReceiptVersion)===1n&&Array.isArray(r.logs)&&r.logs.length===0,'denim_system_receipt_mismatch');
  total+=qty(r.gasUsed);ok(qty(r.cumulativeGasUsed)===total,'denim_system_cumulative_gas_mismatch');
  for(const log of r.logs)ok(record(log)&&sameAddress(log.address,e.to)&&log.transactionHash===e.hash&&log.blockHash===after.hash&&log.blockNumber===after.number&&qty(log.transactionIndex)===BigInt(i)&&log.removed===false&&Array.isArray(log.topics)&&log.topics.every(hash)&&hex(log.data),'denim_system_log_mismatch');
 }
 return {systemGasUsed:String(total),systemCostAttributedToOwner:false};
}
export function v4BitmapSlot(wordPosition){
 ok(Number.isInteger(wordPosition)&&wordPosition>=-32768&&wordPosition<=32767,'v4_bitmap_word_position_invalid');
 return keccak256(coder.encode(['int16','uint256'],[wordPosition,BigInt(V4_STORAGE.slot0)+5n]));
}
export function v4TickSlot(tick,offset=0){
 ok(Number.isInteger(tick)&&tick>=-887272&&tick<=887272&&[0,1,2].includes(offset),'v4_tick_position_invalid');return toBeHex(BigInt(keccak256(coder.encode(['int24','uint256'],[tick,BigInt(V4_STORAGE.slot0)+4n])))+BigInt(offset),32);
}
async function verifyV4BitmapWitness(t,scope){
 const reads=scope.v4BitmapReads,ticks=scope.v4TickReads;
 ok(Array.isArray(reads)&&eq(reads.map(x=>x.position),APPROVED_V4_WORDS),'v4_actual_bitmap_witness_missing');
 for(const x of reads){ok(record(x)&&x.slot===v4BitmapSlot(x.position)&&hash(x.expected),'v4_bitmap_scope_invalid');
  const actual=await t.read('eth_call',[{to:FIXED.manager,data:V4.encodeFunctionData('extsload',[x.slot])},'latest']);ok(lower(actual)===lower(x.expected),'v4_bitmap_witness_mismatch');}
 ok(Array.isArray(ticks)&&ticks.length===0&&scope.v4CoverageReviewed===true,'v4_actual_tick_witness_unreviewed');
 for(const x of ticks){ok(record(x)&&x.slot===v4TickSlot(x.tick,x.offset)&&hash(x.expected),'v4_tick_scope_invalid');const actual=await t.read('eth_call',[{to:FIXED.manager,data:V4.encodeFunctionData('extsload',[x.slot])},'latest']);ok(lower(actual)===lower(x.expected),'v4_tick_witness_mismatch');}
}
const ACTOR_ROLES=['owner','probe','v3','manager','hook'];
const TOKEN_ROLES=['axis','usdc'];
const ORIGINAL_ACTORS=['0xae5ec713342b07ede21643615309a3f776776593','0x563203867b12cf2405f415042db11f6fa9fb937b'];
const ALLOWANCE_KEYS=['axis_v3','axis_manager','usdc_v3','usdc_manager'];
const value=x=>{ok(typeof x==='string'&&/^\d+$/.test(x),'invalid_state_decimal');return BigInt(x)};
function roleAddresses(owner,probe){return {owner,probe,v3:FIXED.v3,manager:FIXED.manager,hook:FIXED.hook}}
export function validateActualLocalHeader(after,localMiner){
 ok(address(localMiner)&&sameAddress(after?.miner,localMiner)&&hash(after?.hash)&&reconstructHeaderHash(after)===after.hash,'denim_local_header_or_miner_unqualified');
 return true;
}
export function validateMinedEnvelope({before,after,receipt,transaction,expected,txHash,timestamp,expectedDeposits}){
 ok(hash(txHash)&&record(receipt)&&record(transaction)&&record(before)&&record(after),'missing_local_receipt');
 validateDenimMembership(before,after,txHash,timestamp,expectedDeposits);
 ok(transaction.hash===txHash&&transaction.blockHash===after.hash&&transaction.blockNumber===after.number&&qty(transaction.transactionIndex)===2n&&sameAddress(transaction.from,expected.from)&&
  (expected.to===undefined?transaction.to===null:sameAddress(transaction.to,expected.to))&&transaction.input===expected.data&&transaction.nonce===expected.nonce&&qty(transaction.chainId)===31337n&&
  qty(transaction.value)===0n&&transaction.gas===FIXED.maxGas&&transaction.maxFeePerGas===FIXED.maxFee&&transaction.maxPriorityFeePerGas===FIXED.priority&&qty(transaction.type)===2n,'local_transaction_identity_mismatch');
 ok(receipt.transactionHash===txHash&&receipt.blockHash===after.hash&&receipt.blockNumber===after.number&&qty(receipt.transactionIndex)===2n&&sameAddress(receipt.from,expected.from)&&
  (expected.to===undefined?receipt.to===null:sameAddress(receipt.to,expected.to))&&receipt.type==='0x2'&&['0x0','0x1'].includes(receipt.status)&&qty(receipt.gasUsed)>0n&&qty(receipt.gasUsed)<=qty(FIXED.maxGas)&&qty(receipt.effectiveGasPrice)<=qty(FIXED.maxFee)&&qty(receipt.effectiveGasPrice)===qty(after.baseFeePerGas)&&Array.isArray(receipt.logs),'local_receipt_identity_mismatch');
 let last=-1n;
 for(const log of receipt.logs){ok(record(log)&&address(log.address)&&Array.isArray(log.topics)&&log.topics.every(hash)&&hex(log.data)&&log.transactionHash===txHash&&log.blockHash===after.hash&&log.blockNumber===after.number&&qty(log.transactionIndex)===2n&&log.removed===false&&qty(log.logIndex)>last,'local_log_identity_mismatch');last=qty(log.logIndex);}
 return true;
}
export function validateWrite(tx,owner,probe,phase,compiled){
 ok(nonzeroAddress(owner)&&sameAddress(tx?.from,owner)&&tx.value==='0x0'&&tx.gas===FIXED.maxGas&&tx.maxFeePerGas===FIXED.maxFee&&tx.maxPriorityFeePerGas===FIXED.priority,'local_write_refused');
 const fields=['from','data','gas','value','nonce','maxFeePerGas','maxPriorityFeePerGas'];
 if(phase==='deployment')ok(exact(tx,fields)&&tx.nonce==='0x0'&&rawHash(tx.data)===PROBE_PIN.creationHash&&tx.data===compiled?.creation,'unexpected_deployment');
 else ok(phase==='attempt'&&exact(tx,[...fields,'to'])&&nonzeroAddress(probe)&&sameAddress(tx.to,probe)&&tx.nonce==='0x1'&&tx.data===PROBE.encodeFunctionData('run'),'unexpected_attempt');
 return true;
}
function checkState(state){
 ok(record(state)&&exact(state.balances,ACTOR_ROLES)&&exact(state.allowances,['probe']),'missing_local_state');
 for(const role of ACTOR_ROLES){ok(exact(state.balances[role],['native',...TOKEN_ROLES]),'invalid_balance_shape');Object.values(state.balances[role]).forEach(value)}
 for(const role of ['probe']){ok(exact(state.allowances[role],ALLOWANCE_KEYS),'invalid_allowance_shape');Object.values(state.allowances[role]).forEach(value)}
 value(state.ownerNonce);if(state.probeNonce!==null)value(state.probeNonce);
}
export function localCost(before,after,receipt){
 checkState(before);checkState(after);const gas=qty(receipt.gasUsed),price=qty(receipt.effectiveGasPrice),debit=value(before.balances.owner.native)-value(after.balances.owner.native),product=gas*price;
 ok(gas>0n&&debit>=product,'local_native_debit_inconsistent');
 ok(value(after.ownerNonce)===value(before.ownerNonce)+1n,'local_owner_nonce_mismatch');
 return {gasUsed:String(gas),effectiveGasPriceWei:String(price),gasProductWei:String(product),senderNativeDebitWei:String(debit),unallocatedNativeDebitWei:String(debit-product),basis:'observed_local_only_not_historical_fee',allInBaseCostDetermined:false};
}
function noAllowanceChanges(before,after){for(const role of ['probe'])for(const k of ALLOWANCE_KEYS)ok(value(before.allowances[role][k])===0n&&value(after.allowances[role][k])===0n,'allowance_nonzero_or_changed')}
function unchangedExceptOwnerNative(before,after){for(const role of ACTOR_ROLES)for(const k of TOKEN_ROLES.concat(role==='owner'?[]:['native']))ok(before.balances[role][k]===after.balances[role][k],'unexpected_balance_change');noAllowanceChanges(before,after)}
export function validateDeployment({before,after,receipt,probe,runtimeHash,actualRuntime}){
 checkState(before);checkState(after);
 ok(receipt.status==='0x1'&&sameAddress(receipt.contractAddress,probe)&&receipt.logs.length===0&&rawHash(actualRuntime)===runtimeHash&&(actualRuntime.length-2)/2===PROBE_PIN.runtimeBytes&&before.probeNonce===null&&after.probeNonce==='0','deployment_runtime_or_receipt_mismatch');
 unchangedExceptOwnerNative(before,after);return localCost(before,after,receipt);
}
export function validateSettlement({before,after,receipt,owner,probe}){
 checkState(before);checkState(after);ok(sameAddress(receipt.from,owner)&&sameAddress(receipt.to,probe)&&receipt.contractAddress===null,'wrong_probe_receipt');
 const cost=localCost(before,after,receipt);
 const d=(role,k)=>value(after.balances[role][k])-value(before.balances[role][k]);
 if(receipt.status==='0x0'){
  ok(receipt.logs.length===0&&before.probeNonce===after.probeNonce,'reverted_state_mismatch');unchangedExceptOwnerNative(before,after);
  return {status:'observed_local_revert',settlement:null,cost,productionEligible:false,allInProfitDetermined:false};
 }
 ok(receipt.status==='0x1','unexpected_receipt_status');
 const one=(addr,topic)=>{const logs=receipt.logs.filter(l=>sameAddress(l.address,addr)&&l.topics[0]===topic);ok(logs.length===1,'expected_swap_or_settlement_event_missing');return logs[0]};
 const s=one(probe,TOPIC.settlement),v3=one(FIXED.v3,TOPIC.v3),v4=one(FIXED.manager,TOPIC.v4);
 const canonical=(abi,event,log)=>{const parsed=abi.parseLog(log),enc=abi.encodeEventLog(abi.getEvent(event),[...parsed.args]);ok(eq(enc.topics,log.topics)&&lower(enc.data)===lower(log.data),'noncanonical_event_encoding');return parsed.args;};
 const [paid,axis,returned,residual]=canonical(PROBE,'SettlementObserved',s);
 ok(paid===BigInt(FIXED.inputUsdc)&&axis>0n&&axis<=40n*10n**18n&&returned>=paid&&returned<=3000000n&&residual===returned-paid,'settlement_amount_mismatch');
 const a=canonical(V3,'Swap',v3),b=canonical(V4,'Swap',v4);
 ok(sameAddress(a.sender,probe)&&sameAddress(a.recipient,probe)&&a.amount0===-axis&&a.amount1===paid&&b.id===FIXED.poolId&&sameAddress(b.sender,probe)&&b.amount0===-axis&&b.amount1===returned&&b.fee===100n,'swap_event_scope_mismatch');
 const transfers=receipt.logs.filter(l=>l.topics[0]===TOPIC.transfer);ok(transfers.length===4&&receipt.logs.length===7&&!receipt.logs.some(l=>l.topics[0]===TOPIC.approval),'unexpected_token_movement_or_unreviewed_event');
 const assertTransfer=(token,from,to,amount)=>{const matching=transfers.filter(l=>{if(!sameAddress(l.address,token))return false;const t=canonical(ERC,'Transfer',l);return sameAddress(t.from,from)&&sameAddress(t.to,to)&&t.value===amount});ok(matching.length===1,'transfer_scope_or_amount_mismatch');return qty(matching[0].logIndex)};
 const out=assertTransfer(FIXED.axis,FIXED.v3,probe,axis),settle=assertTransfer(FIXED.axis,probe,FIXED.manager,axis),take=assertTransfer(FIXED.usdc,FIXED.manager,probe,returned),repay=assertTransfer(FIXED.usdc,probe,FIXED.v3,paid);
 ok(out<qty(v4.logIndex)&&qty(v4.logIndex)<settle&&settle<take&&take<repay&&repay<qty(v3.logIndex)&&qty(v3.logIndex)<qty(s.logIndex),'settlement_log_chronology_mismatch');
 for(const role of ACTOR_ROLES)if(role!=='owner')ok(d(role,'native')===0n,'unexpected_native_transfer');
 for(const role of ['owner','hook'])for(const k of TOKEN_ROLES)ok(d(role,k)===0n,'unexpected_third_party_token_movement');
 ok(d('v3','axis')===-axis&&d('v3','usdc')===paid&&d('manager','axis')===axis&&d('manager','usdc')===-returned&&d('probe','axis')===0n&&d('probe','usdc')===residual&&value(before.balances.probe.axis)===0n&&value(before.balances.probe.usdc)===0n&&value(before.balances.owner.axis)===0n&&value(before.balances.owner.usdc)===0n&&value(after.probeNonce)===value(before.probeNonce)+1n,'local_settlement_balance_mismatch');
 noAllowanceChanges(before,after);
 return {status:'observed_local_settlement',settlement:{inputUsdcRaw:String(paid),intermediateAxisRaw:String(axis),returnedUsdcRaw:String(returned),residualUsdcRaw:String(residual),nominalDeltaRaw:String(returned-1502519n)},cost,productionEligible:false,allInProfitDetermined:false};
}
export async function readState(t,owner,probe,{deployed=false}={}){
 const balances={},allowances={},roles=roleAddresses(owner,probe);
 for(const role of ACTOR_ROLES){const addr=roles[role];balances[role]={native:String(qty(await t.read('eth_getBalance',[addr,'latest'])))};
  for(const token of TOKEN_ROLES)balances[role][token]=String(word(await t.read('eth_call',[{to:FIXED[token],data:ERC.encodeFunctionData('balanceOf',[addr])},'latest'])));
 }
 for(const role of ['probe']){allowances[role]={};for(const token of TOKEN_ROLES)for(const target of ['v3','manager'])allowances[role][token+'_'+target]=String(word(await t.read('eth_call',[{to:FIXED[token],data:ERC.encodeFunctionData('allowance',[roles[role],FIXED[target]])},'latest'])));}
 const state={balances,allowances,ownerNonce:String(qty(await t.read('eth_getTransactionCount',[owner,'latest']))),probeNonce:deployed?String(word(await t.read('eth_call',[{to:probe,data:PROBE.encodeFunctionData('nonce')},'latest']))):null};
 checkState(state);return state;
}
export async function verifyArchivedState(t,plan){
 for(const r of [...plan.codeReads,...plan.getterReads,...plan.prefixReads]){
  const actual=await t.read(r.method,r.params);
  if(r.expectedCodeHash)ok(hex(actual)&&(actual.length-2)/2===r.expectedCodeBytes&&rawHash(actual)===r.expectedCodeHash,'archived_runtime_mismatch');
  else ok(lower(actual)===r.expected,'archived_getter_mismatch');
 }
 const slot0=await t.read('eth_call',[{to:FIXED.manager,data:V4.encodeFunctionData('extsload',[V4_STORAGE.slot0])},'latest']);
 const liquidity=await t.read('eth_call',[{to:FIXED.manager,data:V4.encodeFunctionData('extsload',[V4_STORAGE.liquidity])},'latest']);
 ok((word(slot0)&((1n<<160n)-1n))>0n&&word(liquidity)>0n&&word(liquidity)<1n<<128n,'v4_raw_state_invalid');
 return {slot0,liquidity};
}
const ANVIL_PIN={bytes:53110272,sha:'5740ddc7d7c1399926b0d6ef0622eb9aa27cc2091164f879cce521a27a333f2d'};
const READ=new Set(['eth_chainId','eth_accounts','eth_coinbase','anvil_nodeInfo','anvil_getAutomine','txpool_content','eth_getBlockByNumber','eth_getCode','eth_getStorageAt','eth_getBalance','eth_getTransactionCount','eth_call','eth_getTransactionByHash','eth_getTransactionReceipt']);
export function listenerOwned(tcp4,tcp6,links,port){
 const rows=[],p=port.toString(16).toUpperCase().padStart(4,'0');
 for(const [v,text] of [[4,tcp4],[6,tcp6]])for(const line of text.split('\n')){const a=line.trim().split(/\s+/);if(a[3]==='0A'&&a[1]?.toUpperCase().endsWith(':'+p))rows.push({v,ip:a[1].split(':')[0].toUpperCase(),inode:a[9]});}
 return rows.length===1&&rows[0].v===4&&rows[0].ip==='0100007F'&&/^\d+$/.test(rows[0].inode??'')&&links.includes('socket:['+rows[0].inode+']');
}
function identity(pid){
 const exe=statSync('/proc/'+pid+'/exe'),raw=readFileSync('/proc/'+pid+'/stat','utf8'),tail=raw.slice(raw.lastIndexOf(')')+2).split(' ');
 return {dev:exe.dev,ino:exe.ino,size:exe.size,start:tail[19],uid:statSync('/proc/'+pid).uid};
}
function guardProcess(pid,port,pin,expectedStart){
 ok(Number.isSafeInteger(pid)&&pid>1&&[38551,38552].includes(port)&&record(pin)&&digest(pin.sha)&&Number.isSafeInteger(pin.bytes),'invalid_local_process');
 const captured=identity(pid);
 ok(captured.size===pin.bytes&&captured.uid===process.getuid()&&typeof expectedStart==='string'&&captured.start===expectedStart&&sha(readFileSync('/proc/'+pid+'/exe'))===pin.sha,'local_executable_pin_mismatch');
 return ()=>{ok(eq(identity(pid),captured),'local_process_replaced');
  const links=readdirSync('/proc/'+pid+'/fd').flatMap(n=>{try{return [readlinkSync('/proc/'+pid+'/fd/'+n)]}catch{return []}});
  ok(listenerOwned(readFileSync('/proc/net/tcp','utf8'),readFileSync('/proc/net/tcp6','utf8'),links,port),'local_listener_not_exclusive');};
}
function validatePool(pool,expected,txHash){
 ok(record(pool)&&record(pool.pending)&&record(pool.queued),'invalid_local_pool');
 const flatten=obj=>Object.entries(obj).flatMap(([sender,rows])=>{ok(address(sender)&&record(rows),'invalid_local_pool_row');return Object.entries(rows).map(([nonce,tx])=>({sender,nonce,tx}));});
 const queued=flatten(pool.queued),pending=flatten(pool.pending);
 ok(queued.length===0&&pending.length===(expected?1:0),'unexpected_local_pending');
 if(expected){const [{sender,nonce,tx}]=pending;
  ok(record(tx)&&hash(txHash)&&tx.hash===txHash&&sameAddress(sender,expected.from)&&sameAddress(tx.from,expected.from)&&
   (expected.to===undefined?tx.to===null:sameAddress(tx.to,expected.to))&&tx.input===expected.data&&tx.nonce===expected.nonce&&BigInt(nonce)===qty(expected.nonce)&&tx.value==='0x0'&&tx.gas===expected.gas&&tx.maxFeePerGas===FIXED.maxFee&&tx.maxPriorityFeePerGas===FIXED.priority&&qty(tx.chainId)===31337n,'local_pending_envelope_mismatch');}
}
export function assertLocalActorExclusions({owner,probe,miner,usdc,denimCodeBindings}){
 ok(nonzeroAddress(owner)&&nonzeroAddress(probe)&&address(miner)&&record(usdc)&&address(usdc.address)&&address(usdc.admin)&&Array.isArray(denimCodeBindings)&&denimCodeBindings.length===2&&denimCodeBindings.every(b=>record(b)&&address(b.proxy)&&address(b.implementation)&&address(b.admin)),'local_actor_binding_missing');
 const actors=[owner,probe,miner].map(lower),excluded=[...ORIGINAL_ACTORS,...Object.values(FIXED).filter(address),DENIM.sender,DENIM.l1Block,DENIM.baseTime,usdc.address,usdc.admin,...denimCodeBindings.flatMap(b=>[b.proxy,b.implementation,b.admin]),...Object.values(FEE_ACCOUNT_ADDRESSES).filter(a=>a!==DENIM.localBeneficiary)].map(lower);
 ok(new Set(actors).size===3&&actors.every(a=>!excluded.includes(a)),'local_actor_alias_or_protocol_address');
 return true;
}
export function validatePublicBootstrapForAdmission(bootstrap,raw,admission){
 const keys=['schemaVersion','profile','source','owner','probe','createNonce','seedSHA256','readCount','localChainId','noTransactions','noSigning','actualForkVerified','settlementVerified','executionAdmitted'];
 const pin=x=>digest(x)&&!/^([0-9a-f])\1{63}$/.test(x);
 ok(Buffer.isBuffer(raw)&&record(admission)&&pin(admission.bootstrapArtifactSHA256)&&sha(raw)===admission.bootstrapArtifactSHA256&&eq(JSON.parse(raw.toString()),bootstrap)&&exact(bootstrap,keys)&&bootstrap.schemaVersion===1&&bootstrap.profile==='first_candidate_nonsecret_dev_bootstrap_v1'&&bootstrap.source==='actual_disposable_nonfork_local_account_only'&&sameAddress(bootstrap.owner,admission.localSender)&&sameAddress(bootstrap.probe,admission.probeAddress)&&sameAddress(bootstrap.probe,getCreateAddress({from:bootstrap.owner,nonce:0}))&&bootstrap.createNonce===0&&pin(bootstrap.seedSHA256)&&bootstrap.seedSHA256===admission.localSeedSHA256&&bootstrap.readCount===7&&bootstrap.localChainId===31337&&bootstrap.noTransactions===true&&bootstrap.noSigning===true&&bootstrap.actualForkVerified===false&&bootstrap.settlementVerified===false&&bootstrap.executionAdmitted===false,'public_bootstrap_admission_binding_mismatch');
 return true;
}
export function validateProxyHistoricalScope(proxyManifest,admission){
 const witness=proxyManifest?.systemWitness,readyScope=proxyManifest?.readyScopeWitness;
 ok(record(proxyManifest)&&record(admission)&&proxyManifest.startupPredecessorAdmitted===false&&proxyManifest.storageProofCryptographicallyVerified===false&&proxyManifest.localWindowApproved===true&&proxyManifest.startUtc===admission.startUtc&&proxyManifest.endUtc===admission.endUtc&&proxyManifest.systemScopeDerivedFromActual===true&&witness?.actualArchiveVerified===true&&witness.priorMismatchesPreserved===true&&witness.firstTerminalOrigins===9&&witness.secondTerminalOrigins===27&&witness.actualFinalCompletionOrigins===5&&witness.combinedUniqueRoles===35&&witness.zeroBeneficiaryNonce==='0x8'&&['rg','rr','jg','jr'].every(k=>witness.archiveDigests?.[k]===ACTUAL_DENIM_FINAL_PIN[k])&&readyScope?.readinessDigests?.bootstrapArtifactSHA256===admission.bootstrapArtifactSHA256&&digest(readyScope?.readinessDigests?.scopeApprovalArtifactSHA256)&&readyScope.readinessDigests.scopeApprovalArtifactSHA256!==admission.bootstrapArtifactSHA256,'proxy_actual_historical_scope_binding_mismatch');
 return true;
}
export function validateAdmission(m,approvedSha,raw,now=Date.now()){
 ok(Buffer.isBuffer(raw)&&sha(raw)===approvedSha&&digest(approvedSha)&&eq(JSON.parse(raw.toString()),m),'manifest_not_exactly_pinned');
 // No current manifest qualifies; future revision must carry the external independent
 // resolution and immutable process/source evidence. No local code can self-authorize.
 ok(m?.schemaVersion===1&&m.profile==='first_candidate_exact_local_settlement_v1'&&m.localSettlementReady===true&&m.productionProxyReady===true&&Array.isArray(m.unresolvedDependencies)&&m.unresolvedDependencies.length===0,'explicit_admission_closed');
 ok(m.chainId===8453&&m.localExecutionChainId===31337&&m.parent?.hash===FIXED.parentHash&&Number(m.parent.number)===FIXED.parentNumber&&m.parent.stateRoot===FIXED.parentStateRoot,'approved_parent_mismatch');
 ok(nonzeroAddress(m.localSender)&&sameAddress(m.probeAddress,getCreateAddress({from:m.localSender,nonce:0}))&&m.createNonce===0&&![...Object.values(FIXED),...ORIGINAL_ACTORS,DENIM.sender,DENIM.l1Block,DENIM.baseTime].includes(lower(m.localSender))&&![...Object.values(FIXED),...ORIGINAL_ACTORS,DENIM.sender,DENIM.l1Block,DENIM.baseTime].includes(lower(m.probeAddress)),'approved_actor_mismatch');
 ok(Number.isFinite(now)&&Number.isFinite(Date.parse(m.startUtc))&&Number.isFinite(Date.parse(m.endUtc))&&Date.parse(m.startUtc)>=Date.parse(DENIM.tentativeLocalWindow.startUtc)&&Date.parse(m.endUtc)<=Date.parse(DENIM.tentativeLocalWindow.endUtc)&&now>=Date.parse(m.startUtc)&&now<Date.parse(m.endUtc)&&m.localWindowApproved===true,'approved_window_closed');
 const proof=m.independentReview;
 ok(record(proof)&&proof.sourceReview===true&&proof.opBinaryReview===true&&proof.finiteProxyReview===true&&proof.usdcRuntimeReview===true&&proof.storageScopeReview===true&&digest(proof.reviewArtifactSHA256)&&m.probeSourceSHA256===PROBE_PIN.sourceSHA&&m.probeCreationKeccak===PROBE_PIN.creationHash&&eq(m.anvilPin,ANVIL_PIN),'independent_review_incomplete');
 const requiredArtifactNames=['source-review','finite-proxy-review','usdc-runtime-witness','denim-system-witness','v4-state-bitmap-witness','miner-startup-review','proxy-ready'];
 ok(Array.isArray(m.reviewArtifacts)&&eq(m.reviewArtifacts.map(a=>a.role).sort(),requiredArtifactNames.sort())&&m.reviewArtifacts.every(a=>digest(a.sha256)&&typeof a.filename==='string'&&/^base-2027-01-01-first-candidate-[a-z0-9.-]+$/.test(a.filename)&&sha(readFileSync(evidence(a.filename)))===a.sha256),'independent_pinned_artifact_missing');
 const readyArtifact=m.reviewArtifacts.find(a=>a.role==='proxy-ready'),ready=JSON.parse(readFileSync(evidence(readyArtifact.filename),'utf8'));
 ok(typeof m.proxyManifestFilename==='string'&&/^base-2027-01-01-first-candidate-[a-z0-9.-]+$/.test(m.proxyManifestFilename)&&digest(m.proxyManifestSHA256),'proxy_manifest_not_pinned');
 const proxyBytes=readFileSync(evidence(m.proxyManifestFilename)),proxyManifest=JSON.parse(proxyBytes);
 ok(sha(proxyBytes)===m.proxyManifestSHA256&&proxyManifest.chainId===8453&&proxyManifest.localExecutionChainId===31337&&proxyManifest.parent?.hash===FIXED.parentHash&&proxyManifest.productionProxyReady===true&&proxyManifest.localSettlementReady===true&&Array.isArray(proxyManifest.unresolvedDependencies)&&proxyManifest.unresolvedDependencies.length===0&&sameAddress(proxyManifest.localSender,m.localSender)&&sameAddress(proxyManifest.probeAddress,m.probeAddress)&&address(proxyManifest.localMiner)&&sameAddress(proxyManifest.localMiner,m.localMiner),'proxy_manifest_admission_scope_mismatch');
 ok(record(ready)&&ready.ready===true&&ready.port===FIXED.proxyPort&&ready.parent===FIXED.parentHash&&digest(m.proxyManifestSHA256)&&ready.manifestSHA256===m.proxyManifestSHA256&&digest(proof.reviewArtifactSHA256)&&m.reviewArtifacts.find(a=>a.role==='source-review').sha256===proof.reviewArtifactSHA256,'proxy_ready_proof_mismatch');
 validateProxyHistoricalScope(proxyManifest,m);
 const bootstrapRaw=readFileSync(evidence('base-2027-01-01-first-candidate-offline-dev-bootstrap.json'));validatePublicBootstrapForAdmission(JSON.parse(bootstrapRaw.toString()),bootstrapRaw,m);
 const u=readActualUsdcBinding();
 ok(eq(m.usdcImplementation,u)&&![u.address,u.admin].includes(lower(m.localSender))&&![u.address,u.admin].includes(lower(m.probeAddress)),'actual_usdc_admission_binding_mismatch');
 const denim=readApprovedDenimBinding(m.approvedDenimArchiveDigests),v4=readApprovedV4Binding(m.approvedV4ArchiveDigests);
 ok(eq(m.denimTypedBinding,denim)&&eq(m.v4TypedBinding,v4),'actual_archive_typed_binding_mismatch');
 ok(record(m.localProcesses)&&/^\d+$/.test(m.localProcesses.anvilStartIdentity??'')&&/^\d+$/.test(m.localProcesses.proxyStartIdentity??'')&&digest(m.localProcesses.proxyScriptSHA256)&&sha(readFileSync(file('monitor/first-candidate-parent-read-proxy.mjs')))===m.localProcesses.proxyScriptSHA256&&eq(m.localStartupFlags,DENIM.localStartupFlags)&&m.localStartupFlagsRedacted===true&&sameAddress(m.localMiner,DENIM.localBeneficiary)&&digest(m.minerStartupReviewSHA256)&&m.reviewArtifacts.find(a=>a.role==='miner-startup-review').sha256===m.minerStartupReviewSHA256,'denim_miner_or_startup_unreviewed');
 assertLocalActorExclusions({owner:m.localSender,probe:m.probeAddress,miner:m.localMiner,usdc:u,denimCodeBindings:denim.denimCodeBindings});
 return {owner:lower(m.localSender),probe:lower(m.probeAddress),localMiner:lower(m.localMiner),usdc:u,denimParentState:denim.denimParentState,denimWitness:denim.denimWitness,denimCodeBindings:denim.denimCodeBindings,feeAccounts:denim.feeAccounts,v4ParentRaw:v4.v4ParentRaw,v4BitmapReads:v4.v4BitmapReads,v4TickReads:v4.v4TickReads,v4CoverageReviewed:v4.v4CoverageReviewed,denimArchiveResultSHA256:denim.archiveResultSHA256,v4ArchiveResultSHA256:v4.archiveResultSHA256};
}
async function verifyUsdc(t,u){
 const slot=await t.read('eth_getStorageAt',[FIXED.usdc,u.slot,'latest']),admin=await t.read('eth_getStorageAt',[FIXED.usdc,u.adminSlot,'latest']),proxy=await t.read('eth_getCode',[FIXED.usdc,'latest']),code=await t.read('eth_getCode',[u.address,'latest']);
 ok(lower(slot)===u.word&&lower(admin)===u.adminWord&&hex(proxy)&&(proxy.length-2)/2===u.proxyBytes&&rawHash(proxy)===u.proxyKeccak&&sha(Buffer.from(proxy.slice(2),'hex'))===u.proxySHA256&&hex(code)&&(code.length-2)/2===u.runtimeBytes&&rawHash(code)===u.runtimeKeccak&&sha(Buffer.from(code.slice(2),'hex'))===u.runtimeSHA256,'usdc_historical_identity_mismatch');
}
async function ensureChain(t){ok(await t.read('eth_chainId')==='0x7a69','local_chain_guard_failed')}
async function header(t){return t.read('eth_getBlockByNumber',['latest',false])}
async function verifyIdentityAfterDeployment(t,scope,compiled){
 const code=await t.read('eth_getCode',[scope.probe,'latest']),owner=await t.read('eth_call',[{to:scope.probe,data:PROBE.encodeFunctionData('owner')},'latest']),nonce=await t.read('eth_getTransactionCount',[scope.probe,'latest']);
 ok(hex(code)&&rawHash(code)===compiled.runtimeHash&&(code.length-2)/2===compiled.runtimeBytes&&lower(owner)==='0x'+'0'.repeat(24)+scope.owner.slice(2)&&qty(nonce)===1n,'deployed_identity_mismatch');
 return code;
}
function fixedTx(scope,compiled,phase){const deployment=phase==='deployment';return {from:scope.owner,...(deployment?{}:{to:scope.probe}),data:deployment?compiled.creation:PROBE.encodeFunctionData('run'),gas:FIXED.maxGas,value:'0x0',nonce:deployment?'0x0':'0x1',maxFeePerGas:FIXED.maxFee,maxPriorityFeePerGas:FIXED.priority};}
async function mined(t,before,tx,phase,scope,compiled,emit){
 const ordinal=phase==='deployment'?1:2,timestamp=ordinal===1?FIXED.deployTimestamp:FIXED.attemptTimestamp,expectedDeposits=expectedSystemDeposits(scope.denimWitness,ordinal);
 validateWrite(tx,scope.owner,scope.probe,phase,compiled);await ensureChain(t);
 ok(await t.read('anvil_getAutomine')===false,'automine_changed');validatePool(await t.read('txpool_content'));
 // Durable intent precedes the only possible local send; uncertainty is never retried.
 emit({kind:'local_intent',phase,nonce:tx.nonce,timestamp,dataKeccak:rawHash(tx.data)});
 await t.setTimestamp(timestamp);
 const txHash=await t.send(tx,phase);ok(hash(txHash),'local_send_hash_invalid');
 emit({kind:'local_send_returned',phase,txHash});
 validatePool(await t.read('txpool_content'),tx,txHash);
 await t.mine(tx,txHash);
 const after=await header(t);
 validateDenimMembership(before,after,txHash,timestamp,expectedDeposits);ok(sameAddress(await t.read('eth_coinbase'),DENIM.localBeneficiary),'local_zero_beneficiary_unverified');validateActualLocalHeader(after,scope.localMiner);
 validatePool(await t.read('txpool_content'));
 // Only after exact mined membership; never missing-hash upstream receipt fallback.
 const observed=[];for(const d of expectedDeposits){const transaction=await t.read('eth_getTransactionByHash',[d.hash]),receipt=await t.read('eth_getTransactionReceipt',[d.hash]);observed.push({transaction,receipt});}
 const systemGas=validateSystemDeposits({after,expectedDeposits,observed});emit({kind:'mandatory_locally_generated_system_deposits',phase,systemGasSeparate:true,systemGas,observed});
 const receipt=await t.read('eth_getTransactionReceipt',[txHash]),transaction=await t.read('eth_getTransactionByHash',[txHash]);
 validateMinedEnvelope({before,after,receipt,transaction,expected:tx,txHash,timestamp,expectedDeposits});
 ok(qty(receipt.cumulativeGasUsed)===BigInt(systemGas.systemGasUsed)+qty(receipt.gasUsed)&&qty(after.gasUsed)===qty(receipt.cumulativeGasUsed),'denim_total_block_gas_mismatch');
 emit({kind:'local_receipt',phase,receipt,transaction,blockHash:after.hash});
 return {after,receipt};
}
export async function orchestrateOne({t,plan,scope,compiled,emit}){
 let snapshot=null,baseline=null,deployedHead=null,parentPoolState=null,parentSystemState=null,parentFeeState=null,baselineFeeState=null,settlement=null,deployment=null,failure=null,restored=false;
 try{
  await ensureChain(t);ok(record(await t.read('anvil_nodeInfo')),'node_identity_missing');
  ok(sameAddress(scope.localMiner,DENIM.localBeneficiary)&&sameAddress(await t.read('eth_coinbase'),DENIM.localBeneficiary),'local_zero_beneficiary_unverified');
  verifyParentHeader(await header(t),plan.parentHeader);
  const state=await verifyArchivedState(t,plan);ok(eq(state,scope.v4ParentRaw),'v4_parent_witness_mismatch');await verifyV4BitmapWitness(t,scope);parentPoolState=state;await verifyUsdc(t,scope.usdc);
  parentSystemState=await readDenimSystemState(t);ok(eq(parentSystemState,scope.denimParentState)&&eq(decodeDenimParentState(parentSystemState),scope.denimWitness),'denim_parent_system_witness_mismatch');await verifyDenimCodeBindings(t,scope.denimCodeBindings);
  parentFeeState=await readFeeAccountState(t);ok(eq(parentFeeState,scope.feeAccounts),'actual_parent_fee_account_witness_mismatch');
  const accounts=await t.read('eth_accounts');ok(eq(accounts.map(lower),[scope.owner]),'local_accounts_mismatch');
  ok(await t.read('anvil_getAutomine')===false&&await t.read('eth_getCode',[scope.probe,'latest'])==='0x'&&qty(await t.read('eth_getTransactionCount',[scope.probe,'latest']))===0n,'local_actor_or_mining_mismatch');
  const initial=await readState(t,scope.owner,scope.probe);
  ok(initial.ownerNonce==='0'&&initial.balances.owner.native===DENIM.expectedLocalTestBalanceWei&&initial.balances.probe.native==='0'&&['owner','probe'].every(r=>TOKEN_ROLES.every(k=>initial.balances[r][k]==='0'))&&ALLOWANCE_KEYS.every(k=>initial.allowances.probe[k]==='0'),'local_actor_not_fresh');
  emit({kind:'verified_parent',state,initial});
  const d=await mined(t,await header(t),fixedTx(scope,compiled,'deployment'),'deployment',scope,compiled,emit);deployedHead=d.after;
  const code=await verifyIdentityAfterDeployment(t,scope,compiled);baseline=await readState(t,scope.owner,scope.probe,{deployed:true});
  deployment=validateDeployment({before:initial,after:baseline,receipt:d.receipt,probe:scope.probe,runtimeHash:compiled.runtimeHash,actualRuntime:code});
  baselineFeeState=await readFeeAccountState(t);deployment={...deployment,feeReconciliation:reconcileLocalFees({before:parentFeeState,after:baselineFeeState,cost:deployment,receipt:d.receipt,localBaseFee:d.after.baseFeePerGas})};
  ok(eq(await verifyArchivedState(t,plan),state),'deployment_changed_pool_state');await verifyV4BitmapWitness(t,scope);await verifyUsdc(t,scope.usdc);
  ok(eq(await readDenimSystemState(t),expectedDenimSystemState(parentSystemState,1)),'denim_deployment_system_effect_mismatch');await verifyDenimCodeBindings(t,scope.denimCodeBindings);
  snapshot=await t.snapshot();ok(typeof snapshot==='string'&&/^0x[0-9a-f]+$/.test(snapshot),'snapshot_failed');
  emit({kind:'verified_deployment_and_snapshot',deployment,baseline,snapshot});
  const a=await mined(t,deployedHead,fixedTx(scope,compiled,'attempt'),'attempt',scope,compiled,emit);
  const after=await readState(t,scope.owner,scope.probe,{deployed:true});
  ok(eq(await readDenimSystemState(t),expectedDenimSystemState(parentSystemState,2)),'denim_attempt_system_effect_mismatch');await verifyDenimCodeBindings(t,scope.denimCodeBindings);
  settlement=validateSettlement({before:baseline,after,owner:scope.owner,probe:scope.probe,receipt:a.receipt});
  const afterFee=await readFeeAccountState(t);settlement={...settlement,feeReconciliation:reconcileLocalFees({before:baselineFeeState,after:afterFee,cost:settlement.cost,receipt:a.receipt,localBaseFee:a.after.baseFeePerGas})};
  await verifyIdentityAfterDeployment(t,scope,compiled);await verifyUsdc(t,scope.usdc);
  // Verify AXIS implementation binding after either result, even though swap
  // legitimately changes the V3 and V4 state on a successful attempt.
  const ar=plan.getterReads.find(r=>r.role==='parent_axis_historical_implementation_slot');
  ok(lower(await t.read(ar.method,ar.params))===ar.expected,'axis_slot_changed');
  if(settlement.status==='observed_local_revert'){ok(eq(await verifyArchivedState(t,plan),state),'revert_changed_pool_state');await verifyV4BitmapWitness(t,scope);}
  emit({kind:'measured_local_settlement',settlement,after});
 }catch(e){failure=safeReason(e);emit({kind:'local_attempt_withheld',failure});}
 finally{
  if(snapshot!==null&&baseline!==null){
   try{ok(await t.revert(snapshot)===true,'snapshot_restore_refused');ok(eq(await header(t),deployedHead)&&eq(await readState(t,scope.owner,scope.probe,{deployed:true}),baseline),'snapshot_restore_state_mismatch');
    await verifyIdentityAfterDeployment(t,scope,compiled);ok(eq(await verifyArchivedState(t,plan),parentPoolState),'snapshot_restore_pool_mismatch');await verifyV4BitmapWitness(t,scope);await verifyUsdc(t,scope.usdc);ok(eq(await readDenimSystemState(t),expectedDenimSystemState(parentSystemState,1)),'denim_restore_system_effect_mismatch');await verifyDenimCodeBindings(t,scope.denimCodeBindings);ok(sameAddress(await t.read('eth_coinbase'),DENIM.localBeneficiary),'local_zero_beneficiary_unverified');ok(eq(await readFeeAccountState(t),baselineFeeState),'snapshot_restore_fee_state_mismatch');restored=true;emit({kind:'snapshot_restored',blockHash:deployedHead.hash});}
   catch(e){failure=failure??safeReason(e);emit({kind:'cleanup_withheld',failure:safeReason(e)});}
  }
 }
 return {status:!failure&&restored&&settlement?settlement.status:'withheld_local_settlement',failure,deployment,settlement:!failure&&restored?settlement:null,restored,productionEligible:false,allInProfitDetermined:false};
}
function localTransport(admission,scope,compiled,emit){
 const {anvilPid,proxyPid,proxyExecutablePin,anvilStartIdentity,proxyStartIdentity}=admission.localProcesses??{};
 ok(anvilPid!==proxyPid,'process_identity_alias');
 const nodeGuard=guardProcess(anvilPid,FIXED.localPort,ANVIL_PIN,anvilStartIdentity),proxyGuard=guardProcess(proxyPid,FIXED.proxyPort,proxyExecutablePin,proxyStartIdentity);
 let n=0,sends=0,mines=0,stamped=0,snapshots=0,reverts=0,lastHash=null,lastTx=null,active=false;
 const started=Date.now(),deadline=Math.min(started+FIXED.maxLocalSeconds*1000,Date.parse(admission.endUtc));
 async function one(method,params){
  ok(!active&&Date.now()<deadline&&++n<=FIXED.maxLocalRequests,'local_budget_closed');active=true;
  try{nodeGuard();proxyGuard();const id=n;
   const response=await fetch('http://127.0.0.1:'+FIXED.localPort+'/',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(Math.max(1,Math.min(15000,deadline-Date.now()))),body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
   ok(response.ok,'local_http_error');let size=0;const parts=[];
   for await(const part of response.body){size+=part.length;ok(size<=2*1024*1024,'local_response_cap');parts.push(part)}
   ok(Date.now()<deadline,'local_response_deadline_exceeded');nodeGuard();proxyGuard();
   const raw=Buffer.concat(parts),r=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(raw));
   if(!(record(r)&&r.jsonrpc==='2.0'&&r.id===id&&Object.hasOwn(r,'result')&&!Object.hasOwn(r,'error'))){emit({kind:'local_rpc_withheld',method,requestId:id,code:Number.isSafeInteger(r?.error?.code)?r.error.code:null,responseSHA256:sha(raw)});throw Error('local_rpc_error');}
   return r.result;
  }finally{active=false;}
 }
 const read=(method,params=[])=>{ok(READ.has(method),'local_read_refused');return one(method,params)};
 async function chain(){ok(await read('eth_chainId')==='0x7a69','local_chain_guard_failed')}
 return {read,count:()=>n,sends:()=>sends,mines:()=>mines,
  setTimestamp:async timestamp=>{await chain();ok(stamped===sends&&sends===mines&&stamped<2&&timestamp===[FIXED.deployTimestamp,FIXED.attemptTimestamp][stamped],'local_timestamp_refused');stamped++;return one('evm_setNextBlockTimestamp',[timestamp]);},
  send:async(tx,phase)=>{await chain();validateWrite(tx,scope.owner,scope.probe,phase,compiled);ok(sends===mines&&stamped===sends+1&&sends<2&&phase===['deployment','attempt'][sends],'local_send_phase_refused');validatePool(await read('txpool_content'));sends++;lastTx=tx;lastHash=null;lastHash=await one('eth_sendTransaction',[tx]);return lastHash;},
  mine:async(tx,txHash)=>{await chain();ok(eq(tx,lastTx)&&lastHash===txHash&&hash(txHash)&&sends===mines+1&&mines<2,'local_mine_phase_refused');validatePool(await read('txpool_content'),tx,txHash);mines++;return one('evm_mine',[]);},
  snapshot:async()=>{await chain();ok(sends===1&&mines===1&&snapshots++===0,'local_snapshot_refused');return one('evm_snapshot',[])},
  revert:async id=>{await chain();ok(snapshots===1&&reverts++===0&&typeof id==='string'&&/^0x[0-9a-f]+$/.test(id),'local_revert_refused');return one('evm_revert',[id])},
  verifyProcesses:()=>{nodeGuard();proxyGuard();}};
}
// Explicitly closed CLI until a future independently reviewed, executable proxy
// and an exact USDC binding are integrated and approved. Even --run cannot open
// a socket from this revision. Pure orchestration is exercised with fixtures.
export const EXECUTION_ADMISSION_ENABLED=false;
async function cli(argv){
 if(eq(argv,['--plan'])){
  const p=buildPlan();console.log(JSON.stringify({status:'offline_plan_verified_denim_source_research',parent:p.fixed.parentHash,denimSourceAssumptions:{parentPhase:p.denimSourceAssumptions.parentPhase,sourceCommit:p.denimSourceAssumptions.sourceCommit,localStartupFlags:p.denimSourceAssumptions.localStartupFlags,expectedLocalTestBalanceWei:p.denimSourceAssumptions.expectedLocalTestBalanceWei,tentativeLocalWindow:p.denimSourceAssumptions.tentativeLocalWindow,childTimestamps:[FIXED.deployTimestamp,FIXED.attemptTimestamp]},codeReads:p.codeReads.length,getterReads:p.getterReads.length,prefixReads:p.prefixReads.length,nominal:p.nominal,actualUsdcIdentity:p.usdcIdentity,actualV4Identity:p.v4Identity,actualDenimPartial:p.denimPredecessor,actualDenimContinuationPartial:p.denimContinuationPredecessor,actualDenimCombined:{archiveResultSHA256:p.denimIdentity.archiveResultSHA256,uniqueOriginalRolesCombined:p.denimIdentity.uniqueOriginalRolesCombined,priorMismatchesPreserved:p.denimIdentity.priorMismatchesPreserved,feeAccounts:p.denimIdentity.feeAccounts,systemSequence:p.denimIdentity.denimWitness.sequence,parentPhase:p.denimIdentity.denimWitness.parentPhase,actualHistoricalPrerequisiteWitnessesReplayed:p.actualHistoricalPrerequisiteWitnessesReplayed},blockers:p.blockers,localSettlementReady:false},null,2));return;
 }
 if(argv[0]==='--run'){
  ok(EXECUTION_ADMISSION_ENABLED,'local_execution_revision_not_admitted');
  // This unreachable branch documents the exact future review boundary: a
  // single reviewed admission file, externally pinned SHA and new durable path.
  ok(argv.length===4,'local_execution_arguments_refused');
  const raw=readFileSync(argv[1]),manifest=JSON.parse(raw),scope=validateAdmission(manifest,argv[2],raw);
  const plan=buildPlan(),compiled=compileReviewedProbe(scope.owner);
  const lock=openSync(evidence('base-2027-01-01-first-candidate-denim-local-settlement.permanent-attempt.lock'),'wx',0o600);
  try{writeFileSync(lock,JSON.stringify({manifestSHA256:argv[2],startedAt:new Date().toISOString(),parent:FIXED.parentHash})+'\n');fsyncSync(lock)}finally{closeSync(lock)}
  const fd=openSync(argv[3]+'.journal.jsonl','wx',0o600),emit=x=>{writeFileSync(fd,JSON.stringify(x)+'\n');fsyncSync(fd)};
  try{const t=localTransport(manifest,scope,compiled,emit);t.verifyProcesses();const result=await orchestrateOne({t,plan,scope,compiled,emit});emit({kind:'final_result',...result,localRequests:t.count(),localSendAttempts:t.sends(),localMineAttempts:t.mines()});console.log(JSON.stringify(result));}
  finally{closeSync(fd)}
  return;
 }
 throw Error('use_offline_plan_or_explicitly_admitted_run');
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)cli(process.argv.slice(2)).catch(e=>{console.error(safeReason(e));process.exitCode=1});
