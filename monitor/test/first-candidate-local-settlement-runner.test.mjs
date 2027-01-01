import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,getCreateAddress} from 'ethers';
import {FIXED,EXECUTION_ADMISSION_ENABLED,buildPlan,validateAdmission,validateWrite,validateMinedEnvelope,validateSettlement,materializeOwnerRuntime,listenerOwned,localCost,orchestrateOne,PROBE_PIN} from '../first-candidate-local-settlement-runner.mjs';
const owner='0x'+'11'.repeat(20),probe=getCreateAddress({from:owner,nonce:0}),h='0x'+'aa'.repeat(32),b='0x'+'bb'.repeat(32);
const E=new Interface(['event Transfer(address indexed from,address indexed to,uint256 value)']);
const S=new Interface(['event SettlementObserved(uint256 inputUsdc,uint256 intermediateAxis,uint256 returnedUsdc,uint256 residualUsdc)']);
const V3=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const V4=new Interface(['event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)']);
const makeState=()=>({balances:Object.fromEntries(['owner','probe','v3','manager','hook'].map(k=>[k,{native:k==='owner'?'999999':'0',axis:['v3','manager'].includes(k)?'100000000000000000000':'0',usdc:['v3','manager'].includes(k)?'10000000':'0'}])),allowances:Object.fromEntries(['owner','probe'].map(k=>[k,{axis_v3:'0',axis_manager:'0',usdc_v3:'0',usdc_manager:'0'}])),ownerNonce:'1',probeNonce:'0'});
const raw=1499117n,axis=19709117344370735360n,ret=1502519n;
const event=(abi,name,addr,args,i)=>({...abi.encodeEventLog(abi.getEvent(name),args),address:addr,logIndex:'0x'+i.toString(16),blockHash:b,blockNumber:'0x49d77c5',transactionHash:h,transactionIndex:'0x0',removed:false});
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
test('offline actual archive replay verifies frozen parent and scope without settlement',()=>{const p=buildPlan();assert.equal(p.parentHeader.hash,FIXED.parentHash);assert.equal(p.codeReads.length,7);assert.equal(p.getterReads.length,15);assert.equal(p.prefixReads.length,7);assert.equal(p.nominal.gross,'3402');assert.equal(p.localSettlementReady,false);assert.equal(p.allInProfitDetermined,false)});
test('closed executable revision and incomplete fixture admission refuse',()=>{assert.equal(EXECUTION_ADMISSION_ENABLED,false);const raw=Buffer.from('{}');assert.throws(()=>validateAdmission({},'0'.repeat(64),raw),/manifest_not_exactly_pinned/)});
test('actual owner runtime patch offsets are fixed',()=>{const x=materializeOwnerRuntime('0x'+'00'.repeat(PROBE_PIN.runtimeBytes),owner);for(const o of PROBE_PIN.ownerOffsets)assert.equal(x.slice(2+2*o,2+2*(o+32)),'0'.repeat(24)+owner.slice(2));assert.throws(()=>materializeOwnerRuntime('0x'+'00'.repeat(PROBE_PIN.runtimeBytes),owner,[0]))});
test('synthetic success requires event and exact balance movement and never establishes profit',()=>{const result=validateSettlement(good());assert.equal(result.status,'observed_local_settlement');assert.equal(result.settlement.residualUsdcRaw,'3402');assert.equal(result.cost.senderNativeDebitWei,'20000');assert.equal(result.allInProfitDetermined,false);assert.equal(result.productionEligible,false)});
test('synthetic wrong balance, extra transfer, wrong Swap, wrong pool and chronology withheld',()=>{for(const mutate of [x=>x.after.balances.hook.usdc='1',x=>x.receipt.logs.push(x.receipt.logs[0]),x=>x.receipt.logs[5]=event(V3,'Swap',FIXED.v3,[probe,probe,-axis+1n,raw,100n,200n,-20],5),x=>x.receipt.logs[1]=event(V4,'Swap',FIXED.manager,[h,probe,-axis,ret,100n,200n,-20,100],1),x=>x.receipt.logs[4].logIndex='0x8',x=>x.after.allowances.probe.usdc_v3='1']){const x=good();mutate(x);assert.throws(()=>validateSettlement(x));}});
test('synthetic revert records cost only and must preserve tokens, allowances and nonce',()=>{const x=good();x.after=structuredClone(x.before);x.after.ownerNonce='2';x.after.balances.owner.native='979999';x.receipt.status='0x0';x.receipt.logs=[];assert.equal(validateSettlement(x).status,'observed_local_revert');x.after.probeNonce='1';assert.throws(()=>validateSettlement(x),/reverted_state_mismatch/)});
test('native debit does not invent extra fee attribution',()=>{const x=good();x.after.balances.owner.native='979900';assert.equal(localCost(x.before,x.after,x.receipt).unallocatedNativeDebitWei,'99');x.after.balances.owner.native='980000';assert.throws(()=>localCost(x.before,x.after,x.receipt))});
test('synthetic exact run envelope and wrong target, nonce, payload, fee or extra field refuse',()=>{const P=new Interface(['function run()']);const tx={from:owner,to:probe,data:P.encodeFunctionData('run'),gas:FIXED.maxGas,value:'0x0',nonce:'0x1',maxFeePerGas:FIXED.maxFee,maxPriorityFeePerGas:FIXED.priority};assert.equal(validateWrite(tx,owner,probe,'attempt',{}),true);for(const delta of [{to:FIXED.v3},{nonce:'0x2'},{data:'0x'},{maxFeePerGas:'0x1'},{chainId:'0x2105'}])assert.throws(()=>validateWrite({...tx,...delta},owner,probe,'attempt',{}))});
test('synthetic receipt envelope must have exact block/time/chain/index/log source',()=>{const x=good(),P=new Interface(['function run()']),expected={from:owner,to:probe,data:P.encodeFunctionData('run'),gas:FIXED.maxGas,value:'0x0',nonce:'0x1',maxFeePerGas:FIXED.maxFee,maxPriorityFeePerGas:FIXED.priority},before={hash:h,number:'0x49d77c4'},after={hash:b,parentHash:h,number:'0x49d77c5',timestamp:'0x'+FIXED.attemptTimestamp.toString(16),transactions:[h]},receipt={...x.receipt,transactionHash:h,blockHash:b,blockNumber:after.number,transactionIndex:'0x0'},transaction={...expected,input:expected.data,hash:h,blockHash:b,blockNumber:after.number,transactionIndex:'0x0',type:'0x2',chainId:'0x7a69'};
 const args={before,after,receipt,transaction,expected,txHash:h,timestamp:FIXED.attemptTimestamp};assert.equal(validateMinedEnvelope(args),true);
 for(const mutate of [a=>a.after.transactions.push(b),a=>a.after.timestamp='0x1',a=>a.transaction.chainId='0x2105',a=>a.receipt.logs[0].removed=true,a=>a.receipt.logs[0].blockHash=h]){const a=structuredClone(args);mutate(a);assert.throws(()=>validateMinedEnvelope(a));}});
test('synthetic process listener rejects wildcard, extra listener, foreign inode',()=>{const port=38552,p=port.toString(16).toUpperCase();const row=(ip='0100007F',inode='42')=>`0: ${ip}:${p} 00000000:0000 0A 0:0 0:0 0 0 0 ${inode}`;assert.equal(listenerOwned(row(),'',['socket:[42]'],port),true);assert.equal(listenerOwned(row('00000000'),'',['socket:[42]'],port),false);assert.equal(listenerOwned(row(),row(),['socket:[42]'],port),false);assert.equal(listenerOwned(row(),'',['socket:[43]'],port),false)});
test('synthetic orchestration rejects wrong local chain before any writes',async()=>{const events=[],calls=[];const t={read:async m=>{calls.push(m);return '0x2105'}};const r=await orchestrateOne({t,plan:{},scope:{},compiled:{},emit:x=>events.push(x)});assert.deepEqual(calls,['eth_chainId']);assert.equal(r.status,'withheld_local_settlement');assert.equal(r.failure,'local_chain_guard_failed');assert.equal(events.length,1)});
