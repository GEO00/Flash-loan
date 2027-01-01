import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,getCreateAddress} from 'ethers';
import {createHash} from 'node:crypto';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
import {buildManifest as buildContinuationManifest,bytes as continuationBytes,sha as continuationSha} from '../base-parent-denim-system-continuation.mjs';
import {buildManifest as buildFinalCompletionManifest,bytes as completionBytes,sha as completionSha} from '../base-parent-denim-beneficiary-completion.mjs';
import {hypotheticalSeedFlags} from '../first-candidate-local-supervisor-preflight.mjs';
import {FIXED,EXECUTION_ADMISSION_ENABLED,buildPlan,validateAdmission,validateWrite,validateMinedEnvelope,validateSettlement,materializeOwnerRuntime,listenerOwned,localCost,orchestrateOne,PROBE_PIN,DENIM,decodeDenimParentState,expectedDenimSystemState,expectedSystemDeposits,validateDenimMembership,validateSystemDeposits,v4BitmapSlot,v4TickSlot,readActualUsdcBinding,readApprovedV4Binding,readApprovedDenimBinding,FUTURE_WITNESS_MANIFESTS,validateActualLocalHeader,assertLocalActorExclusions,readDenimSystemState,readActualV4Binding,ACTUAL_V4_PIN,FEE_ACCOUNT_ADDRESSES,reconcileLocalFees,readFailedDenimPredecessor,ACTUAL_DENIM_PARTIAL_PIN,readFailedDenimContinuationPredecessor,ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN,CORRECTED_L1BLOCK_RUNTIME_PIN,ACTUAL_DENIM_FINAL_PIN,readActualDenimBinding,validatePublicBootstrapForAdmission,validateProxyHistoricalScope} from '../first-candidate-denim-continuation-settlement-runner.mjs';
const owner='0x'+'11'.repeat(20),probe=getCreateAddress({from:owner,nonce:0}),h='0x'+'aa'.repeat(32),b='0x'+'bb'.repeat(32);
const E=new Interface(['event Transfer(address indexed from,address indexed to,uint256 value)']);
const S=new Interface(['event SettlementObserved(uint256 inputUsdc,uint256 intermediateAxis,uint256 returnedUsdc,uint256 residualUsdc)']);
const V3=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const V4=new Interface(['event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)']);
const makeState=()=>({balances:Object.fromEntries(['owner','probe','v3','manager','hook'].map(k=>[k,{native:k==='owner'?'999999':'0',axis:['v3','manager'].includes(k)?'100000000000000000000':'0',usdc:['v3','manager'].includes(k)?'10000000':'0'}])),allowances:Object.fromEntries(['probe'].map(k=>[k,{axis_v3:'0',axis_manager:'0',usdc_v3:'0',usdc_manager:'0'}])),ownerNonce:'1',probeNonce:'0'});
const raw=1499117n,axis=19709117344370735360n,ret=1502519n;
const event=(abi,name,addr,args,i)=>({...abi.encodeEventLog(abi.getEvent(name),args),address:addr,logIndex:'0x'+i.toString(16),blockHash:b,blockNumber:'0x49d77c5',transactionHash:h,transactionIndex:'0x2',removed:false});
function good(){
 const before=makeState(),after=structuredClone(before);
 const add=(role,key,delta)=>after.balances[role][key]=String(BigInt(after.balances[role][key])+delta);
 add('owner','native',-20000n);add('v3','axis',-axis);add('v3','usdc',raw);add('manager','axis',axis);add('manager','usdc',-ret);add('probe','usdc',ret-raw);after.ownerNonce='2';after.probeNonce='1';
 const receipt={status:'0x1',contractAddress:null,from:owner,to:probe,gasUsed:'0x64',effectiveGasPrice:'0xc8',logs:[
 event(E,'Transfer',FIXED.axis,[FIXED.v3,probe,axis],0),
 event(V4,'Swap',FIXED.manager,[FIXED.poolId,probe,-axis,ret,100n,200n,-20,100],1),
 event(E,'Transfer',FIXED.axis,[probe,FIXED.manager,axis],2),
 event(E,'Transfer',FIXED.usdc,[FIXED.manager,probe,ret],3),
 event(E,'Transfer',FIXED.usdc,[probe,FIXED.v3,raw],4),
 event(V3,'Swap',FIXED.v3,[probe,probe,-axis,raw,100n,200n,-20],5),
 event(S,'SettlementObserved',probe,[raw,axis,ret,ret-raw],6)
 ]};
 return {before,after,receipt,owner,probe};
}
test('offline actual archive replay verifies frozen parent and scope without settlement',()=>{const p=buildPlan();assert.equal(p.parentHeader.hash,FIXED.parentHash);assert.equal(p.codeReads.length,7);assert.equal(p.getterReads.length,15);assert.equal(p.prefixReads.length,7);assert.equal(p.nominal.gross,'3402');assert.equal(p.denimPredecessor.requests,9);assert.equal(p.denimPredecessor.actualSystemWitnessComplete,false);assert.equal(p.denimContinuationPredecessor.requests,27);assert.equal(p.denimContinuationPredecessor.observedZeroBeneficiaryNonce,'8');assert.equal(p.denimIdentity.uniqueOriginalRolesCombined,35);assert.equal(p.actualHistoricalPrerequisiteWitnessesReplayed,true);assert.equal(p.v4Identity.conditionalNominalOutput,'1502519');assert.equal(p.usdcIdentity.address,'0x2ce6311ddae708829bc0784c967b7d77d19fd779');assert.equal(p.localSettlementReady,false);assert.equal(p.allInProfitDetermined,false)});
test('closed executable revision and incomplete fixture admission refuse',()=>{assert.equal(EXECUTION_ADMISSION_ENABLED,false);const raw=Buffer.from('{}');assert.throws(()=>validateAdmission({},'0'.repeat(64),raw),/manifest_not_exactly_pinned/)});
test('actual owner runtime patch offsets are fixed',()=>{const x=materializeOwnerRuntime('0x'+'00'.repeat(PROBE_PIN.runtimeBytes),owner);for(const o of PROBE_PIN.ownerOffsets)assert.equal(x.slice(2+2*o,2+2*(o+32)),'0'.repeat(24)+owner.slice(2));assert.throws(()=>materializeOwnerRuntime('0x'+'00'.repeat(PROBE_PIN.runtimeBytes),owner,[0]))});
test('synthetic success requires event and exact balance movement and never establishes profit',()=>{const result=validateSettlement(good());assert.equal(result.status,'observed_local_settlement');assert.equal(result.settlement.residualUsdcRaw,'3402');assert.equal(result.cost.senderNativeDebitWei,'20000');assert.equal(result.allInProfitDetermined,false);assert.equal(result.productionEligible,false)});
test('synthetic wrong balance, extra transfer, wrong Swap, wrong pool and chronology withheld',()=>{for(const mutate of [x=>x.after.balances.hook.usdc='1',x=>x.receipt.logs.push(x.receipt.logs[0]),x=>x.receipt.logs[5]=event(V3,'Swap',FIXED.v3,[probe,probe,-axis+1n,raw,100n,200n,-20],5),x=>x.receipt.logs[1]=event(V4,'Swap',FIXED.manager,[h,probe,-axis,ret,100n,200n,-20,100],1),x=>x.receipt.logs[4].logIndex='0x8',x=>x.after.allowances.probe.usdc_v3='1']){const x=good();mutate(x);assert.throws(()=>validateSettlement(x));}});
test('synthetic revert records cost only and must preserve tokens, allowances and nonce',()=>{const x=good();x.after=structuredClone(x.before);x.after.ownerNonce='2';x.after.balances.owner.native='979999';x.receipt.status='0x0';x.receipt.logs=[];assert.equal(validateSettlement(x).status,'observed_local_revert');x.after.probeNonce='1';assert.throws(()=>validateSettlement(x),/reverted_state_mismatch/)});
test('native debit does not invent extra fee attribution',()=>{const x=good();x.after.balances.owner.native='979900';assert.equal(localCost(x.before,x.after,x.receipt).unallocatedNativeDebitWei,'99');x.after.balances.owner.native='980000';assert.throws(()=>localCost(x.before,x.after,x.receipt))});
test('synthetic exact run envelope and wrong target, nonce, payload, fee or extra field refuse',()=>{const P=new Interface(['function run()']);const tx={from:owner,to:probe,data:P.encodeFunctionData('run'),gas:FIXED.maxGas,value:'0x0',nonce:'0x1',maxFeePerGas:FIXED.maxFee,maxPriorityFeePerGas:FIXED.priority};assert.equal(validateWrite(tx,owner,probe,'attempt',{}),true);for(const delta of [{to:FIXED.v3},{nonce:'0x2'},{data:'0x'},{maxFeePerGas:'0x1'},{chainId:'0x2105'}])assert.throws(()=>validateWrite({...tx,...delta},owner,probe,'attempt',{}))});
test('synthetic receipt envelope must have exact block/time/chain/index/log source',()=>{const x=good(),P=new Interface(['function run()']),expected={from:owner,to:probe,data:P.encodeFunctionData('run'),gas:FIXED.maxGas,value:'0x0',nonce:'0x1',maxFeePerGas:FIXED.maxFee,maxPriorityFeePerGas:FIXED.priority},before={hash:h,number:'0x49d77c4'},expectedDeposits=expectedSystemDeposits(decodeDenimParentState(parentSystemFixture()),2),after={hash:b,parentHash:h,number:'0x49d77c5',timestamp:'0x'+FIXED.attemptTimestamp.toString(16),baseFeePerGas:'0xc8',transactions:[...expectedDeposits.map(d=>d.hash),h]},receipt={...x.receipt,type:'0x2',transactionHash:h,blockHash:b,blockNumber:after.number,transactionIndex:'0x2'},transaction={...expected,input:expected.data,hash:h,blockHash:b,blockNumber:after.number,transactionIndex:'0x2',type:'0x2',chainId:'0x7a69'};
 const args={before,after,receipt,transaction,expected,txHash:h,timestamp:FIXED.attemptTimestamp,expectedDeposits};assert.equal(validateMinedEnvelope(args),true);
 for(const mutate of [a=>a.after.transactions.push(b),a=>a.after.transactions.splice(0,1),a=>{[a.after.transactions[0],a.after.transactions[1]]=[a.after.transactions[1],a.after.transactions[0]]},a=>a.after.timestamp='0x1',a=>a.transaction.chainId='0x2105',a=>a.receipt.type='0x7e',a=>a.receipt.effectiveGasPrice='0x99',a=>a.receipt.logs[0].removed=true,a=>a.receipt.logs[0].blockHash=h]){const a=structuredClone(args);mutate(a);assert.throws(()=>validateMinedEnvelope(a));}});
test('synthetic process listener rejects wildcard, extra listener, foreign inode',()=>{const port=38552,p=port.toString(16).toUpperCase();const row=(ip='0100007F',inode='42')=>`0: ${ip}:${p} 00000000:0000 0A 0:0 0:0 0 0 0 ${inode}`;assert.equal(listenerOwned(row(),'',['socket:[42]'],port),true);assert.equal(listenerOwned(row('00000000'),'',['socket:[42]'],port),false);assert.equal(listenerOwned(row(),row(),['socket:[42]'],port),false);assert.equal(listenerOwned(row(),'',['socket:[43]'],port),false)});
test('synthetic orchestration rejects wrong local chain before any writes',async()=>{const events=[],calls=[];const t={read:async m=>{calls.push(m);return '0x2105'}};const r=await orchestrateOne({t,plan:{},scope:{},compiled:{},emit:x=>events.push(x)});assert.deepEqual(calls,['eth_chainId']);assert.equal(r.status,'withheld_local_settlement');assert.equal(r.failure,'local_chain_guard_failed');assert.equal(events.length,1)});
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
function parentSystemFixture(){return {l1:{'0':word((1798676000n<<64n)|123n),'1':word(5000000000n),'2':'0x'+'12'.repeat(32),'3':word((20n<<96n)|(30n<<64n)|12n),'4':word(BigInt('0x'+'22'.repeat(20))),'5':word(0),'7':word(1000),'8':word((400n<<96n)|(500n<<64n)|600n)},baseTime:word(600),systemNonce:'0x12',systemNative:'0x0'}}
test('source-derived Denim parent fixture decodes exact packed fields, phase, sequence and two child state transitions',()=>{
 const p=parentSystemFixture(),d=decodeDenimParentState(p);
 assert.equal(d.parentPhase,600);assert.equal(d.sequence,'0xc');assert.equal(d.l1Number,'0x7b');assert.equal(d.baseFeeScalar,'0x14');assert.equal(d.blobBaseFeeScalar,'0x1e');assert.equal(d.operatorScalar,'0x1f4');assert.equal(d.daGasScalar,'0x190');
 const one=expectedDenimSystemState(p,1),two=expectedDenimSystemState(p,2);
 assert.equal(one.baseTime,word(800));assert.equal(two.baseTime,word(0));assert.equal(one.systemNonce,'0x14');assert.equal(two.systemNonce,'0x16');assert.equal(BigInt(two.l1['3'])-BigInt(p.l1['3']),2n);
 for(const bad of [x=>x.baseTime=word(0),x=>x.l1['1']=word(1n<<64n),x=>x.l1['7']=word(1n<<128n),x=>x.l1['8']=word(0)]){const x=structuredClone(p);bad(x);assert.throws(()=>decodeDenimParentState(x));}
});
test('source-derived type-0x7e envelope identities use exact two pinned system senders/targets, selectors and non-signed RLP',()=>{
 const w=decodeDenimParentState(parentSystemFixture());
 for(const ordinal of [1,2]){const [a,b]=expectedSystemDeposits(w,ordinal);assert.equal(a.from,DENIM.sender);assert.equal(a.to,DENIM.l1Block);assert.equal(a.input.slice(0,10),DENIM.l1Selector);assert.equal((a.input.length-2)/2,178);assert.equal(b.to,DENIM.baseTime);assert.equal(b.sourceHash,DENIM.baseTimeSourceHashes[ordinal-1]);assert.equal(b.input.length,74);assert.equal(b.input.slice(0,10),DENIM.timeSelector);assert.notEqual(a.hash,b.hash);assert.equal(a.mint,'0x0');assert.equal(b.isSystemTx,false);}
});
function observedDepositFixture(){
 const expectedDeposits=expectedSystemDeposits(decodeDenimParentState(parentSystemFixture()),1);
 const before={hash:h,number:FIXED.parentHex},after={hash:b,parentHash:h,number:'0x49d77c4',timestamp:'0x'+FIXED.deployTimestamp.toString(16),transactions:[...expectedDeposits.map(d=>d.hash),h]};
 const observed=expectedDeposits.map((e,i)=>({transaction:{...e,blockHash:b,blockNumber:after.number,transactionIndex:'0x'+i,nonce:e.expectedNonce},receipt:{transactionHash:e.hash,blockHash:b,blockNumber:after.number,transactionIndex:'0x'+i,type:'0x7e',status:'0x1',from:e.from,to:e.to,contractAddress:null,gasUsed:'0x10',effectiveGasPrice:'0x0',depositNonce:e.expectedNonce,depositReceiptVersion:'0x1',cumulativeGasUsed:'0x'+((i+1)*16).toString(16),logs:[]}}));
 return {before,after,expectedDeposits,observed};
}
test('synthetic system receipts require successful deposits in exact order before only approved sender index2, separate nonowner gas',()=>{
 const x=observedDepositFixture();assert.equal(validateDenimMembership(x.before,x.after,h,FIXED.deployTimestamp,x.expectedDeposits),true);assert.equal(validateSystemDeposits(x).systemGasUsed,'32');
 for(const bad of [a=>a.observed[0].receipt.status='0x0',a=>a.observed[0].transaction.to=FIXED.manager,a=>a.observed[1].transaction.sourceHash=h,a=>a.observed[0].receipt.depositNonce='0x0',a=>delete a.observed[0].receipt.depositReceiptVersion,a=>a.observed[1].receipt.effectiveGasPrice='0x1',a=>a.observed[1].receipt.cumulativeGasUsed='0x30',a=>a.observed.reverse(),a=>a.observed[0].transaction.mint='0x1',a=>a.observed[0].receipt.logs.push({})]){const a=structuredClone(x);bad(a);assert.throws(()=>validateSystemDeposits(a));}
 assert.throws(()=>validateDenimMembership(x.before,{...x.after,transactions:[h]},h,FIXED.deployTimestamp,x.expectedDeposits));
});
test('bitmap witness storage key is bounded to exact pool signed word position',()=>{assert.notEqual(v4BitmapSlot(-1179),v4BitmapSlot(-1178));assert.throws(()=>v4BitmapSlot(32768));assert.throws(()=>v4BitmapSlot(-32769))});
test('tick witness keys are derived only for bounded pool tick and three known storage offsets',()=>{assert.notEqual(v4TickSlot(-302110,0),v4TickSlot(-302110,1));assert.notEqual(v4TickSlot(-302110,0),v4TickSlot(-302109,0));assert.throws(()=>v4TickSlot(-887273));assert.throws(()=>v4TickSlot(0,4))});
test('actual USDC archive binds exact observed legacy implementation/admin and bytecode identities without caller values',()=>{
 const u=readActualUsdcBinding();
 assert.equal(u.address,'0x2ce6311ddae708829bc0784c967b7d77d19fd779');assert.equal(u.admin,'0x4fc7850364958d97b4d3f5a08f79db2493f8ca44');assert.equal(u.slot,'0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3');assert.equal(u.adminSlot,'0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b');assert.equal(u.runtimeBytes,23464);assert.equal(u.proxyBytes,1852);assert.equal(u.archiveResultSHA256,'ee4ff1faea152c789383c3af0ca0f0352d0d138921b954fa8a807d1ea45d734a');
});
test('future actual readers refuse missing, repeated placeholder, wrong manifest and arbitrary path keys before archive access',()=>{
 for(const [read,k] of [[readApprovedV4Binding,'v4'],[readApprovedDenimBinding,'denim']]){
 const P=FUTURE_WITNESS_MANIFESTS[k],hashes={manifest:P.manifest,rg:'ab'.repeat(32),rr:'cd'.repeat(32),jg:'ef'.repeat(32),jr:'01'.repeat(32)};
 for(const bad of [undefined,{}, {...hashes,manifest:'ab'.repeat(32)}, {...hashes,rr:'0'.repeat(64)}, {...hashes,jg:hashes.rg}, {...hashes,path:'/tmp/fake'}])assert.throws(()=>read(bad),/actual_witness_digest_approval_missing/);
 assert.throws(()=>read(hashes)); // actual file absent or supplied invented hashes never match
 }
});
test('local child header and coinbase reconstruction fails closed on wrong miner or missing/modified layout',()=>{
 const p=buildPlan().parentHeader,miner='0x'+'77'.repeat(20),synthetic={...p,miner,number:'0x49d77c4',timestamp:'0x'+FIXED.deployTimestamp.toString(16),parentHash:p.hash};
 synthetic.hash=reconstructHeaderHash(synthetic);assert.equal(validateActualLocalHeader(synthetic,miner),true);
 assert.throws(()=>validateActualLocalHeader(synthetic,owner));assert.throws(()=>validateActualLocalHeader({...synthetic,requestsHash:undefined},miner));assert.throws(()=>validateActualLocalHeader({...synthetic,gasUsed:'0x1'},miner));
});

test('all generated actors reject case-normalized aliases and bound historical protocol/admin/implementation identities',()=>{
 const upper=a=>'0x'+a.slice(2).toUpperCase(),usdc=readActualUsdcBinding(),denimCodeBindings=[{proxy:DENIM.l1Block,implementation:'0x3ba4007f5c922fbb33c454b41ea7a1f11e83df2c',admin:'0x4200000000000000000000000000000000000018'},{proxy:DENIM.baseTime,implementation:'0xc0d3c0d3c0d3c0d3c0d3c0d3c0d3c0d3c0d30030',admin:'0x4200000000000000000000000000000000000018'}],scope={owner,probe,miner:'0x'+'bb'.repeat(20),usdc,denimCodeBindings};
 assert.equal(assertLocalActorExclusions(scope),true);
 for(const role of ['owner','probe','miner'])for(const denied of [DENIM.sender,DENIM.l1Block,DENIM.baseTime,usdc.address,usdc.admin,...denimCodeBindings.flatMap(b=>[b.proxy,b.implementation,b.admin])])assert.throws(()=>assertLocalActorExclusions({...scope,[role]:upper(denied)}),/local_actor_alias_or_protocol_address/);
 assert.throws(()=>assertLocalActorExclusions({...scope,miner:upper(probe)}),/local_actor_alias_or_protocol_address/);
});
test('each injected system-state observation refuses a nonempty system sender before any more reads',async()=>{
 const calls=[],t={read:async(method,params)=>{calls.push({method,params});return '0x01'}};
 await assert.rejects(readDenimSystemState(t),/denim_system_sender_code_nonempty/);
 assert.deepEqual(calls,[{method:'eth_getCode',params:[DENIM.sender,'latest']}]);
});

test('actual V4 fixed source archive replays both exact bitmap words without crossing or inferred tick access',()=>{
 const out=readActualV4Binding();
 assert.equal(out.archiveResultSHA256,ACTUAL_V4_PIN.rr);assert.equal(out.conditionalNominalOutput,'1502519');assert.deepEqual(out.v4BitmapReads.map(x=>x.position),[-1180,-1181]);assert.deepEqual(out.v4TickReads,[]);assert.equal(out.v4BitmapReads[1].expected,'0x'+'0'.repeat(64));assert.equal(out.v4ParentRaw.slot0,'0x000000000064000000fb64100000000000000000000004a1ef73b74f1b58c077');
 const {manifest,rg,rr,jg,jr}=ACTUAL_V4_PIN;assert.deepEqual(readApprovedV4Binding({manifest,rg,rr,jg,jr}),out);
});
const feeVaultIdentity={bytes:2055,sha256:'5dcd6f463e4a502836560cbd1e7e4dd3eb37d3282b1c14f70bb31ff8c35ca112',keccak:'0x1f958654ab06a152993e7a0ae7b6dbb0d4b19265cc9337b8789fe1353bd9dc35'};
function feeFixture(){
 const before=Object.fromEntries(Object.entries(FEE_ACCOUNT_ADDRESSES).map(([k,address])=>[k,{address,codeIdentity:k==='local_beneficiary'?{code:'0x'}:feeVaultIdentity,nonce:k==='local_beneficiary'?'8':'0',balanceWei:'1000',feeCreditObserved:false}]));
 const after=structuredClone(before);after.base_fee_vault.balanceWei='3000';after.l1_fee_vault.balanceWei='1100';after.operator_fee_vault.balanceWei='1050';
 return {before,after,cost:{senderNativeDebitWei:'2150',gasProductWei:'2000'},receipt:{gasUsed:'0x64',effectiveGasPrice:'0x14',l1Fee:'0x64'},localBaseFee:'0x14'};
}
test('synthetic exact four fee-account credits reconcile actual local owner debit without inferring missing receipt/historical fields',()=>{
 const x=feeFixture(),out=reconcileLocalFees(x);
 assert.equal(out.feeAccountDeltasWei.base_fee_vault,'2000');assert.equal(out.feeAccountDeltasWei.l1_fee_vault,'100');assert.equal(out.feeAccountDeltasWei.operator_fee_vault,'50');assert.equal(out.localReceiptL1FeeWei,'100');assert.equal(out.localReceiptOperatorFeeWei,null);assert.equal(out.unallocatedNativeDebitWei,'0');assert.equal(out.historicalL1FeeDetermined,false);assert.equal(out.allInBaseCostDetermined,false);
});
test('synthetic fee accounting rejects wrong beneficiary, code/nonce, negative/mismatched vault credits or unexplained owner debit',()=>{
 for(const mutate of [x=>x.after.local_beneficiary.balanceWei='1001',x=>x.after.base_fee_vault.balanceWei='2999',x=>x.after.l1_fee_vault.balanceWei='999',x=>x.after.operator_fee_vault.balanceWei='1049',x=>x.after.operator_fee_vault.nonce='1',x=>x.after.operator_fee_vault.codeIdentity.bytes=2059,x=>x.cost.senderNativeDebitWei='2151',x=>x.receipt.operatorFee='0x33',x=>x.receipt.l1Fee='0x65',x=>x.localBaseFee='0x13']){const x=feeFixture();mutate(x);assert.throws(()=>reconcileLocalFees(x));}
});

test('amended fixed 35-origin system manifest supersedes old 23 and cannot accept it even with distinct invented digests',()=>{
 const p=FUTURE_WITNESS_MANIFESTS.denim;assert.equal(p.requests,5);assert.equal(p.manifest,'92b903190c6f70b4635c65517f315002e0676b3d1492d23a4f9d790d5c7adffc');assert.equal(p.failedContinuation,'cdc95426f8b7fb0126eff92d024c5da10b32eda3291f2697d4ee2f1d8b947a08');assert.equal(p.failedOriginal,'9482a009e5c4aef149207289b49ec9962eed6f2cac48adcad9f6457a8737a528');
 for(const manifest of [p.failedContinuation,p.failedOriginal,p.supersededManifest,p.supersededAmendment])assert.throws(()=>readApprovedDenimBinding({manifest,rg:'ab'.repeat(32),rr:'cd'.repeat(32),jg:'ef'.repeat(32),jr:'01'.repeat(32)}),/actual_witness_digest_approval_missing/);
});

test('actual original Denim terminal observation replays nine origins and preserves mismatch as nonadmissible',()=>{
 const p=readFailedDenimPredecessor();assert.equal(p.archiveResultSHA256,ACTUAL_DENIM_PARTIAL_PIN.rr);assert.equal(p.requests,9);assert.equal(p.status,'partial_or_unavailable');assert.equal(p.failure.reason,'implementation_slot_mismatch');assert.equal(p.observedImplementation,'0x8bde8f549f56d405f07e1aa15df9e1fc69839881');assert.equal(p.actualSystemWitnessComplete,false);assert.equal(p.localSettlementReady,false);
});

test('frozen continuation manifest independently rebuilds from original partial plus exact official implementation source, no actual continuation claimed',()=>{
 const m=buildContinuationManifest(),p=FUTURE_WITNESS_MANIFESTS.denim;
 assert.equal(continuationSha(continuationBytes(m)),p.failedContinuation);assert.equal(m.priorTerminal.reachedOrigins,9);assert.equal(m.priorTerminal.archive.rr,ACTUAL_DENIM_PARTIAL_PIN.rr);assert.equal(m.officialL1BlockSource.expected.implementationAddress,'0x8bde8f549f56d405f07e1aa15df9e1fc69839881');assert.equal(m.officialL1BlockSource.expected.runtimeBytes,1813);assert.equal(m.requests.length,29);
});

test('actual second terminal archive preserves 27-origin beneficiary nonce8 failure and corrected exact runtime without admission',()=>{
 const a=readFailedDenimContinuationPredecessor();assert.equal(a.requests,27);assert.equal(a.archiveResultSHA256,ACTUAL_DENIM_CONTINUATION_PARTIAL_PIN.rr);assert.equal(a.failure.reason,'beneficiary_nonce_nonzero');assert.equal(a.observedZeroBeneficiaryNonce,'8');assert.equal(a.observedZeroBeneficiaryCode,'0x');assert.equal(a.correctedL1BlockRuntimeBytes,CORRECTED_L1BLOCK_RUNTIME_PIN.bytes);assert.equal(a.correctedL1BlockRuntimeSHA256,CORRECTED_L1BLOCK_RUNTIME_PIN.sha256);assert.equal(a.correctedL1BlockRuntimeKeccak,CORRECTED_L1BLOCK_RUNTIME_PIN.keccak);assert.equal(a.officialL1BlockSourcePinSHA256,CORRECTED_L1BLOCK_RUNTIME_PIN.officialSourcePinSHA256);assert.equal(a.actualSystemWitnessComplete,false);assert.equal(a.localSettlementReady,false);
});
test('zero beneficiary native account must keep observed nonce8 before and after: no zeroing, incrementing or override',()=>{
 for(const nonce of ['0','7','9','08','999']){const x=feeFixture();x.before.local_beneficiary.nonce=nonce;x.after.local_beneficiary.nonce=nonce;assert.throws(()=>reconcileLocalFees(x),/local_fee_account_state_invalid/);}
 const x=feeFixture();x.after.local_beneficiary.nonce='9';assert.throws(()=>reconcileLocalFees(x),/local_fee_account_state_invalid/);
 assert.equal(reconcileLocalFees(feeFixture()).feeAccountDeltasWei.local_beneficiary,'0');
});

test('frozen final5 manifest builds against both actual terminal failures, new nonce8 recheck and missing balance/header only',()=>{
 const m=buildFinalCompletionManifest(),p=FUTURE_WITNESS_MANIFESTS.denim;
 assert.equal(completionSha(completionBytes(m)),p.manifest);assert.equal(m.requests.length,5);assert.deepEqual(m.requests.map(r=>r.role),['chain','pre_header','local_beneficiary_nonce_recheck','local_beneficiary_balance','post_header']);
});
test('redacted hypothetical source flags exactly align supervisor pure seed1 fixture plan, one test ETH, no actual seed or admitted window',()=>{
 const p=hypotheticalSeedFlags('1'),f=[...p.fork];f[f.length-1]='<nonsecret-seed-redacted>';
 assert.deepEqual(DENIM.localStartupFlags,f);assert.equal(DENIM.expectedLocalTestBalanceWei,'1000000000000000000');assert.equal(DENIM.localStartupFlags[DENIM.localStartupFlags.indexOf('--balance')+1],'1');assert.equal(DENIM.localStartupFlags.at(-1),'<nonsecret-seed-redacted>');assert.equal(DENIM.tentativeLocalWindow.approved,false);assert.equal(p.admitted,false);assert.equal(EXECUTION_ADMISSION_ENABLED,false);
});

test('actual final5 independently replayed exact typed combined35, actual accounts and conditional child sequences without claiming execution',()=>{
 const a=readActualDenimBinding(),p=ACTUAL_DENIM_FINAL_PIN;
 assert.equal(a.archiveResultSHA256,p.rr);assert.equal(a.uniqueOriginalRolesCombined,35);assert.equal(a.originalTerminalOrigins,9);assert.equal(a.continuationTerminalOrigins,27);assert.equal(a.finalCompletionOrigins,5);assert.equal(a.priorMismatchesPreserved,true);
 const {base_fee_vault,l1_fee_vault,operator_fee_vault,local_beneficiary}=a.feeAccounts;
 assert.equal(base_fee_vault.balanceWei,'49137012544978117146');assert.equal(l1_fee_vault.balanceWei,'1623524360991560264');assert.equal(operator_fee_vault.balanceWei,'0');assert.equal(local_beneficiary.nonce,'8');assert.deepEqual(local_beneficiary.codeIdentity,{code:'0x'});assert.equal(local_beneficiary.balanceWei,'17745498747622581831');assert.equal(Object.values(a.feeAccounts).every(v=>v.feeCreditObserved===false),true);
 assert.equal(a.denimWitness.sequence,'0x21');assert.equal(a.denimWitness.parentPhase,600);assert.equal(a.denimCodeBindings[0].implementationSHA256,CORRECTED_L1BLOCK_RUNTIME_PIN.sha256);
 const one=expectedDenimSystemState(a.denimParentState,1),two=expectedDenimSystemState(a.denimParentState,2);
 assert.equal(one.l1['3'].slice(-16),'0000000000000022');assert.equal(two.l1['3'].slice(-16),'0000000000000023');assert.equal(one.baseTime.slice(-4),'0320');assert.equal(two.baseTime.slice(-4),'0000');
 assert.deepEqual([1,2].flatMap(j=>expectedSystemDeposits(a.denimWitness,j).map(x=>x.hash)),['0x7cd63bc207ac774fc83a5ea52fb71662384eb76e8a1be5a4c68b96cf31af3552','0x7ade0e81891158ee6a72b95307531f032da314f476eb7e4c0c8e45c9788b309e','0x57d549e3405587f4272f74d4d6c2b24859667d98cd665a8507b8da4b06121b27','0x6fc7622e487f1d7758ba0ff7e88b3d908a1d5a69efba59e4d9a3d9658268aa0c']);
 const {manifest,rg,rr,jg,jr}=p;assert.deepEqual(readApprovedDenimBinding({manifest,rg,rr,jg,jr}),a);assert.throws(()=>readApprovedDenimBinding({manifest,rg,rr:'cd'.repeat(32),jg,jr}),/denim_actual_final_archive_pin_mismatch/);
 assert.equal(EXECUTION_ADMISSION_ENABLED,false);
});
test('synthetic public bootstrap schema pins exact public actor/digest and refuses unqualified/fork/signing/secret fields',()=>{
 const seedSHA256='ab'.repeat(32),b={schemaVersion:1,profile:'first_candidate_nonsecret_dev_bootstrap_v1',source:'actual_disposable_nonfork_local_account_only',owner,probe:probe.toLowerCase(),createNonce:0,seedSHA256,readCount:7,localChainId:31337,noTransactions:true,noSigning:true,actualForkVerified:false,settlementVerified:false,executionAdmitted:false};
 const make=(x,ad={})=>{const raw=Buffer.from(JSON.stringify(x));return [x,raw,{bootstrapArtifactSHA256:createHash('sha256').update(raw).digest('hex'),localSeedSHA256:seedSHA256,localSender:owner,probeAddress:probe,...ad}]};
 assert.equal(validatePublicBootstrapForAdmission(...make(b)),true);
 for(const x of [{...b,seed:'not_permitted'},{...b,noSigning:false},{...b,actualForkVerified:true},{...b,readCount:6},{...b,seedSHA256:'cd'.repeat(32)},{...b,createNonce:1}])assert.throws(()=>validatePublicBootstrapForAdmission(...make(x)),/public_bootstrap_admission_binding_mismatch/);
 assert.throws(()=>validatePublicBootstrapForAdmission(...make(b,{bootstrapArtifactSHA256:'12'.repeat(32)})));
});
test('synthetic reviewed proxy scope must pin final actual digest tuple and deny predecessor/unknown scope, never claim runtime proof',()=>{
 const p=ACTUAL_DENIM_FINAL_PIN,ad={startUtc:'2027-01-01T03:05:00Z',endUtc:'2027-01-01T03:35:00Z',bootstrapArtifactSHA256:'ab'.repeat(32)},proxy={startupPredecessorAdmitted:false,storageProofCryptographicallyVerified:false,localWindowApproved:true,startUtc:ad.startUtc,endUtc:ad.endUtc,systemScopeDerivedFromActual:true,systemWitness:{actualArchiveVerified:true,priorMismatchesPreserved:true,firstTerminalOrigins:9,secondTerminalOrigins:27,actualFinalCompletionOrigins:5,combinedUniqueRoles:35,zeroBeneficiaryNonce:'0x8',archiveDigests:{rg:p.rg,rr:p.rr,jg:p.jg,jr:p.jr}},readyScopeWitness:{readinessDigests:{bootstrapArtifactSHA256:ad.bootstrapArtifactSHA256,scopeApprovalArtifactSHA256:'cd'.repeat(32)}}};
 assert.equal(validateProxyHistoricalScope(proxy,ad),true);
 for(const patch of [p=>p.startupPredecessorAdmitted=true,p=>p.storageProofCryptographicallyVerified=true,p=>p.systemWitness.zeroBeneficiaryNonce='0x0',p=>p.systemWitness.archiveDigests.rr='ee'.repeat(32),p=>p.readyScopeWitness.readinessDigests.bootstrapArtifactSHA256='ff'.repeat(32),p=>p.localWindowApproved=false]){const x=structuredClone(proxy);patch(x);assert.throws(()=>validateProxyHistoricalScope(x,ad),/proxy_actual_historical_scope_binding_mismatch/)}
});
