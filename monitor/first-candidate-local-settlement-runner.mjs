// One fixed, disposable local historical settlement control. No runtime
// execution occurs on import or --plan; no upstream credential, signer,
// wallet, raw transaction, funding, storage edit or arbitrary target.
import {readFileSync,statSync,readlinkSync,readdirSync,openSync,closeSync,writeFileSync,fsyncSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Interface,AbiCoder,keccak256,getCreateAddress,toBeHex} from 'ethers';
import solc from 'solc';
import {readVerifiedEvidence as replayIdentity} from './candidate-first-historical-identity-runner.mjs';
import {readVerifiedEvidence as replayQuote} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {readVerifiedEvidence as replayPrefix} from './base-first-v3-prefix-state-runner.mjs';
import {readVerifiedEvidence as replayFee} from './candidate-first-cycle-fee-reference-runner.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';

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
 parentTimestamp:1798676110,deployTimestamp:1798676111,attemptTimestamp:1798676112,parentBaseFeeWei:'5000000',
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
 return {schemaVersion:1,scope:'local_historical_settlement_research_only',fixed:FIXED,archivePins:PINS,probePin:PROBE_PIN,
  parentHeader:parent,codeReads,getterReads,prefixReads,v4RawStorage:V4_STORAGE,
  nominal:{input:'1499117',axis:'19709117344370735360',returned:'1502519',gross:'3402',basis:'archived_parent_nominal_not_settlement'},
  historicalEvent:{emittedReturned:'1501646',emittedPaid:'1499117',emittedResidual:'2529',basis:'prior_receipt_event_not_this_probe_cost'},
  oldFeeReferenceBasis:'event_end_only_not_parent_or_local_cost',productionEligible:false,allInProfitDetermined:false,
  actualParentStateRead:false,localSettlementReady:false,blockers:['exact_USDC_implementation_source_and_runtime_binding_required','approved_OP_binary_and_source_header_semantics_required','independently_reviewed_finite_lazy_state_proxy_required','fresh_generated_local_actor_and_exact_approval_manifest_required']};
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
const ACTOR_ROLES=['owner','probe','v3','manager','hook'];
const TOKEN_ROLES=['axis','usdc'];
const ALLOWANCE_KEYS=['axis_v3','axis_manager','usdc_v3','usdc_manager'];
const value=x=>{ok(typeof x==='string'&&/^\d+$/.test(x),'invalid_state_decimal');return BigInt(x)};
function roleAddresses(owner,probe){return {owner,probe,v3:FIXED.v3,manager:FIXED.manager,hook:FIXED.hook}}
export function validateMinedEnvelope({before,after,receipt,transaction,expected,txHash,timestamp}){
 ok(hash(txHash)&&record(receipt)&&record(transaction)&&record(before)&&record(after),'missing_local_receipt');
 ok(qty(after.number)===qty(before.number)+1n&&after.parentHash===before.hash&&hash(after.hash)&&qty(after.timestamp)===BigInt(timestamp)&&eq(after.transactions,[txHash]),'local_mined_block_mismatch');
 ok(transaction.hash===txHash&&transaction.blockHash===after.hash&&transaction.blockNumber===after.number&&qty(transaction.transactionIndex)===0n&&sameAddress(transaction.from,expected.from)&&
  (expected.to===undefined?transaction.to===null:sameAddress(transaction.to,expected.to))&&transaction.input===expected.data&&transaction.nonce===expected.nonce&&qty(transaction.chainId)===31337n&&
  qty(transaction.value)===0n&&transaction.gas===FIXED.maxGas&&transaction.maxFeePerGas===FIXED.maxFee&&transaction.maxPriorityFeePerGas===FIXED.priority&&qty(transaction.type)===2n,'local_transaction_identity_mismatch');
 ok(receipt.transactionHash===txHash&&receipt.blockHash===after.hash&&receipt.blockNumber===after.number&&qty(receipt.transactionIndex)===0n&&sameAddress(receipt.from,expected.from)&&
  (expected.to===undefined?receipt.to===null:sameAddress(receipt.to,expected.to))&&['0x0','0x1'].includes(receipt.status)&&qty(receipt.gasUsed)>0n&&qty(receipt.gasUsed)<=qty(FIXED.maxGas)&&qty(receipt.effectiveGasPrice)<=qty(FIXED.maxFee)&&Array.isArray(receipt.logs),'local_receipt_identity_mismatch');
 let last=-1n;
 for(const log of receipt.logs){ok(record(log)&&address(log.address)&&Array.isArray(log.topics)&&log.topics.every(hash)&&hex(log.data)&&log.transactionHash===txHash&&log.blockHash===after.hash&&log.blockNumber===after.number&&qty(log.transactionIndex)===0n&&log.removed===false&&qty(log.logIndex)>last,'local_log_identity_mismatch');last=qty(log.logIndex);}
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
 ok(record(state)&&exact(state.balances,ACTOR_ROLES)&&exact(state.allowances,['owner','probe']),'missing_local_state');
 for(const role of ACTOR_ROLES){ok(exact(state.balances[role],['native',...TOKEN_ROLES]),'invalid_balance_shape');Object.values(state.balances[role]).forEach(value)}
 for(const role of ['owner','probe']){ok(exact(state.allowances[role],ALLOWANCE_KEYS),'invalid_allowance_shape');Object.values(state.allowances[role]).forEach(value)}
 value(state.ownerNonce);if(state.probeNonce!==null)value(state.probeNonce);
}
export function localCost(before,after,receipt){
 checkState(before);checkState(after);const gas=qty(receipt.gasUsed),price=qty(receipt.effectiveGasPrice),debit=value(before.balances.owner.native)-value(after.balances.owner.native),product=gas*price;
 ok(gas>0n&&debit>=product,'local_native_debit_inconsistent');
 ok(value(after.ownerNonce)===value(before.ownerNonce)+1n,'local_owner_nonce_mismatch');
 return {gasUsed:String(gas),effectiveGasPriceWei:String(price),gasProductWei:String(product),senderNativeDebitWei:String(debit),unallocatedNativeDebitWei:String(debit-product),basis:'observed_local_only_not_historical_fee',allInBaseCostDetermined:false};
}
function noAllowanceChanges(before,after){for(const role of ['owner','probe'])for(const k of ALLOWANCE_KEYS)ok(value(before.allowances[role][k])===0n&&value(after.allowances[role][k])===0n,'allowance_nonzero_or_changed')}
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
 const [paid,axis,returned,residual]=PROBE.parseLog(s).args;
 ok(paid===BigInt(FIXED.inputUsdc)&&axis>0n&&axis<=40n*10n**18n&&returned>=paid&&returned<=3000000n&&residual===returned-paid,'settlement_amount_mismatch');
 const a=V3.parseLog(v3).args,b=V4.parseLog(v4).args;
 ok(sameAddress(a.sender,probe)&&sameAddress(a.recipient,probe)&&a.amount0===-axis&&a.amount1===paid&&b.id===FIXED.poolId&&sameAddress(b.sender,probe)&&b.amount0===-axis&&b.amount1===returned&&b.fee===100n,'swap_event_scope_mismatch');
 const transfers=receipt.logs.filter(l=>l.topics[0]===TOPIC.transfer);ok(transfers.length===4&&!receipt.logs.some(l=>l.topics[0]===TOPIC.approval),'unexpected_token_movement');
 const assertTransfer=(token,from,to,amount)=>{const matching=transfers.filter(l=>{if(!sameAddress(l.address,token))return false;const t=ERC.parseLog(l).args;return sameAddress(t.from,from)&&sameAddress(t.to,to)&&t.value===amount});ok(matching.length===1,'transfer_scope_or_amount_mismatch');return qty(matching[0].logIndex)};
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
 for(const role of ['owner','probe']){allowances[role]={};for(const token of TOKEN_ROLES)for(const target of ['v3','manager'])allowances[role][token+'_'+target]=String(word(await t.read('eth_call',[{to:FIXED[token],data:ERC.encodeFunctionData('allowance',[roles[role],FIXED[target]])},'latest'])));}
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
const READ=new Set(['eth_chainId','eth_accounts','anvil_nodeInfo','anvil_getAutomine','txpool_content','eth_getBlockByNumber','eth_getCode','eth_getStorageAt','eth_getBalance','eth_getTransactionCount','eth_call','eth_getTransactionByHash','eth_getTransactionReceipt']);
export function listenerOwned(tcp4,tcp6,links,port){
 const rows=[],p=port.toString(16).toUpperCase().padStart(4,'0');
 for(const [v,text] of [[4,tcp4],[6,tcp6]])for(const line of text.split('\n')){const a=line.trim().split(/\s+/);if(a[3]==='0A'&&a[1]?.toUpperCase().endsWith(':'+p))rows.push({v,ip:a[1].split(':')[0].toUpperCase(),inode:a[9]});}
 return rows.length===1&&rows[0].v===4&&rows[0].ip==='0100007F'&&/^\d+$/.test(rows[0].inode??'')&&links.includes('socket:['+rows[0].inode+']');
}
function identity(pid){
 const exe=statSync('/proc/'+pid+'/exe'),raw=readFileSync('/proc/'+pid+'/stat','utf8'),tail=raw.slice(raw.lastIndexOf(')')+2).split(' ');
 return {dev:exe.dev,ino:exe.ino,size:exe.size,start:tail[19],uid:statSync('/proc/'+pid).uid};
}
function guardProcess(pid,port,pin){
 ok(Number.isSafeInteger(pid)&&pid>1&&[38551,38552].includes(port)&&record(pin)&&digest(pin.sha)&&Number.isSafeInteger(pin.bytes),'invalid_local_process');
 const captured=identity(pid);
 ok(captured.size===pin.bytes&&captured.uid===process.getuid()&&sha(readFileSync('/proc/'+pid+'/exe'))===pin.sha,'local_executable_pin_mismatch');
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
export function validateAdmission(m,approvedSha,raw,now=Date.now()){
 ok(Buffer.isBuffer(raw)&&sha(raw)===approvedSha&&digest(approvedSha)&&eq(JSON.parse(raw.toString()),m),'manifest_not_exactly_pinned');
 // No current manifest qualifies; future revision must carry the external independent
 // resolution and immutable process/source evidence. No local code can self-authorize.
 ok(m?.schemaVersion===1&&m.profile==='first_candidate_exact_local_settlement_v1'&&m.localSettlementReady===true&&m.productionProxyReady===true&&Array.isArray(m.unresolvedDependencies)&&m.unresolvedDependencies.length===0,'explicit_admission_closed');
 ok(m.chainId===8453&&m.localExecutionChainId===31337&&m.parent?.hash===FIXED.parentHash&&Number(m.parent.number)===FIXED.parentNumber&&m.parent.stateRoot===FIXED.parentStateRoot,'approved_parent_mismatch');
 ok(nonzeroAddress(m.localSender)&&sameAddress(m.probeAddress,getCreateAddress({from:m.localSender,nonce:0}))&&m.createNonce===0&&!Object.values(FIXED).includes(lower(m.localSender)),'approved_actor_mismatch');
 ok(Number.isFinite(now)&&Number.isFinite(Date.parse(m.startUtc))&&Number.isFinite(Date.parse(m.endUtc))&&Date.parse(m.startUtc)>=Date.parse('2027-01-01T01:45:00Z')&&Date.parse(m.endUtc)<=Date.parse('2027-01-01T02:15:00Z')&&now>=Date.parse(m.startUtc)&&now<Date.parse(m.endUtc),'approved_window_closed');
 const proof=m.independentReview;
 ok(record(proof)&&proof.sourceReview===true&&proof.opBinaryReview===true&&proof.finiteProxyReview===true&&proof.usdcRuntimeReview===true&&proof.storageScopeReview===true&&digest(proof.reviewArtifactSHA256)&&m.probeSourceSHA256===PROBE_PIN.sourceSHA&&m.probeCreationKeccak===PROBE_PIN.creationHash&&eq(m.anvilPin,ANVIL_PIN),'independent_review_incomplete');
 const u=m.usdcImplementation;
 ok(record(u)&&hash(u.slot)&&nonzeroAddress(u.address)&&u.word==='0x'+'0'.repeat(24)+lower(u.address).slice(2)&&hash(u.runtimeKeccak)&&Number.isSafeInteger(u.runtimeBytes)&&u.runtimeBytes>0&&digest(u.sourceSHA256),'usdc_implementation_unbound');
 return {owner:lower(m.localSender),probe:lower(m.probeAddress),usdc:u};
}
async function verifyUsdc(t,u){
 const slot=await t.read('eth_getStorageAt',[FIXED.usdc,u.slot,'latest']),code=await t.read('eth_getCode',[u.address,'latest']);
 ok(lower(slot)===u.word&&hex(code)&&(code.length-2)/2===u.runtimeBytes&&rawHash(code)===u.runtimeKeccak,'usdc_implementation_mismatch');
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
 const timestamp=phase==='deployment'?FIXED.deployTimestamp:FIXED.attemptTimestamp;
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
 ok(qty(after.number)===qty(before.number)+1n&&after.parentHash===before.hash&&eq(after.transactions,[txHash])&&qty(after.timestamp)===BigInt(timestamp),'local_mined_membership_unproven');
 validatePool(await t.read('txpool_content'));
 // Only after exact mined membership; never missing-hash upstream receipt fallback.
 const receipt=await t.read('eth_getTransactionReceipt',[txHash]),transaction=await t.read('eth_getTransactionByHash',[txHash]);
 validateMinedEnvelope({before,after,receipt,transaction,expected:tx,txHash,timestamp});
 emit({kind:'local_receipt',phase,receipt,transaction,blockHash:after.hash});
 return {after,receipt};
}
export async function orchestrateOne({t,plan,scope,compiled,emit}){
 let snapshot=null,baseline=null,deployedHead=null,parentPoolState=null,settlement=null,deployment=null,failure=null,restored=false;
 try{
  await ensureChain(t);ok(record(await t.read('anvil_nodeInfo')),'node_identity_missing');
  verifyParentHeader(await header(t),plan.parentHeader);
  const state=await verifyArchivedState(t,plan);parentPoolState=state;await verifyUsdc(t,scope.usdc);
  const accounts=await t.read('eth_accounts');ok(eq(accounts.map(lower),[scope.owner]),'local_accounts_mismatch');
  ok(await t.read('anvil_getAutomine')===false&&await t.read('eth_getCode',[scope.probe,'latest'])==='0x'&&qty(await t.read('eth_getTransactionCount',[scope.probe,'latest']))===0n,'local_actor_or_mining_mismatch');
  const initial=await readState(t,scope.owner,scope.probe);
  ok(initial.ownerNonce==='0'&&value(initial.balances.owner.native)>0n&&initial.balances.probe.native==='0'&&['owner','probe'].every(r=>TOKEN_ROLES.every(k=>initial.balances[r][k]==='0')&&ALLOWANCE_KEYS.every(k=>initial.allowances[r][k]==='0')),'local_actor_not_fresh');
  emit({kind:'verified_parent',state,initial});
  const d=await mined(t,await header(t),fixedTx(scope,compiled,'deployment'),'deployment',scope,compiled,emit);deployedHead=d.after;
  const code=await verifyIdentityAfterDeployment(t,scope,compiled);baseline=await readState(t,scope.owner,scope.probe,{deployed:true});
  deployment=validateDeployment({before:initial,after:baseline,receipt:d.receipt,probe:scope.probe,runtimeHash:compiled.runtimeHash,actualRuntime:code});
  ok(eq(await verifyArchivedState(t,plan),state),'deployment_changed_pool_state');await verifyUsdc(t,scope.usdc);
  snapshot=await t.snapshot();ok(typeof snapshot==='string'&&/^0x[0-9a-f]+$/.test(snapshot),'snapshot_failed');
  emit({kind:'verified_deployment_and_snapshot',deployment,baseline,snapshot});
  const a=await mined(t,deployedHead,fixedTx(scope,compiled,'attempt'),'attempt',scope,compiled,emit);
  const after=await readState(t,scope.owner,scope.probe,{deployed:true});
  settlement=validateSettlement({before:baseline,after,owner:scope.owner,probe:scope.probe,receipt:a.receipt});
  await verifyIdentityAfterDeployment(t,scope,compiled);await verifyUsdc(t,scope.usdc);
  // Verify AXIS implementation binding after either result, even though swap
  // legitimately changes the V3 and V4 state on a successful attempt.
  const ar=plan.getterReads.find(r=>r.role==='parent_axis_historical_implementation_slot');
  ok(lower(await t.read(ar.method,ar.params))===ar.expected,'axis_slot_changed');
  if(settlement.status==='observed_local_revert')ok(eq(await verifyArchivedState(t,plan),state),'revert_changed_pool_state');
  emit({kind:'measured_local_settlement',settlement,after});
 }catch(e){failure=safeReason(e);emit({kind:'local_attempt_withheld',failure});}
 finally{
  if(snapshot!==null&&baseline!==null){
   try{ok(await t.revert(snapshot)===true,'snapshot_restore_refused');ok(eq(await header(t),deployedHead)&&eq(await readState(t,scope.owner,scope.probe,{deployed:true}),baseline),'snapshot_restore_state_mismatch');
    await verifyIdentityAfterDeployment(t,scope,compiled);ok(eq(await verifyArchivedState(t,plan),parentPoolState),'snapshot_restore_pool_mismatch');await verifyUsdc(t,scope.usdc);restored=true;emit({kind:'snapshot_restored',blockHash:deployedHead.hash});}
   catch(e){failure=failure??safeReason(e);emit({kind:'cleanup_withheld',failure:safeReason(e)});}
  }
 }
 return {status:!failure&&restored&&settlement?settlement.status:'withheld_local_settlement',failure,deployment,settlement:!failure&&restored?settlement:null,restored,productionEligible:false,allInProfitDetermined:false};
}
function localTransport(admission,scope,compiled,emit){
 const {anvilPid,proxyPid,proxyExecutablePin}=admission.localProcesses??{};
 ok(anvilPid!==proxyPid,'process_identity_alias');
 const nodeGuard=guardProcess(anvilPid,FIXED.localPort,ANVIL_PIN),proxyGuard=guardProcess(proxyPid,FIXED.proxyPort,proxyExecutablePin);
 let n=0,sends=0,mines=0,stamped=0,snapshots=0,reverts=0,lastHash=null,lastTx=null,active=false;
 const started=Date.now(),deadline=Math.min(started+FIXED.maxLocalSeconds*1000,Date.parse(admission.endUtc));
 async function one(method,params){
  ok(!active&&Date.now()<deadline&&++n<=FIXED.maxLocalRequests,'local_budget_closed');active=true;
  try{nodeGuard();proxyGuard();const id=n;
   const response=await fetch('http://127.0.0.1:'+FIXED.localPort+'/',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(Math.max(1,Math.min(15000,deadline-Date.now()))),body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
   ok(response.ok,'local_http_error');let size=0;const parts=[];
   for await(const part of response.body){size+=part.length;ok(size<=2*1024*1024,'local_response_cap');parts.push(part)}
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
  const p=buildPlan();console.log(JSON.stringify({status:'offline_plan_verified',parent:p.fixed.parentHash,codeReads:p.codeReads.length,getterReads:p.getterReads.length,prefixReads:p.prefixReads.length,nominal:p.nominal,blockers:p.blockers,localSettlementReady:false},null,2));return;
 }
 if(argv[0]==='--run'){
  ok(EXECUTION_ADMISSION_ENABLED,'local_execution_revision_not_admitted');
  // This unreachable branch documents the exact future review boundary: a
  // single reviewed admission file, externally pinned SHA and new durable path.
  ok(argv.length===4,'local_execution_arguments_refused');
  const raw=readFileSync(argv[1]),manifest=JSON.parse(raw),scope=validateAdmission(manifest,argv[2],raw);
  const plan=buildPlan(),compiled=compileReviewedProbe(scope.owner);
  const lock=openSync(argv[3]+'.attempt.lock','wx',0o600);
  try{writeFileSync(lock,JSON.stringify({manifestSHA256:argv[2],startedAt:new Date().toISOString(),parent:FIXED.parentHash})+'\n');fsyncSync(lock)}finally{closeSync(lock)}
  const fd=openSync(argv[3]+'.journal.jsonl','wx',0o600),emit=x=>{writeFileSync(fd,JSON.stringify(x)+'\n');fsyncSync(fd)};
  try{const t=localTransport(manifest,scope,compiled,emit);t.verifyProcesses();const result=await orchestrateOne({t,plan,scope,compiled,emit});emit({kind:'final_result',...result,localRequests:t.count(),localSendAttempts:t.sends(),localMineAttempts:t.mines()});console.log(JSON.stringify(result));}
  finally{closeSync(fd)}
  return;
 }
 throw Error('use_offline_plan_or_explicitly_admitted_run');
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)cli(process.argv.slice(2)).catch(e=>{console.error(safeReason(e));process.exitCode=1});
