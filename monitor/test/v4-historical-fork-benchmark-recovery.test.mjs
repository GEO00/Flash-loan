import test from 'node:test';
import assert from 'node:assert/strict';
import {Interface,keccak256} from 'ethers';
import {buildForkPlan,compileReviewedProbe,listenerOwned,validateLocalWrite,validateSuccessfulCycle,verifyOriginalAttempts,explicitLocalFees,validateLocalMinedBlock,waitForLocalMined,sanitizedRpcDiagnostic} from '../v4-historical-fork-benchmark-recovery.mjs';
const SOURCE='af2e794cd01265143beb902f3cda6ee1d60a0420684dc5493d25ee59a7d63544',CREATION='0xf23fc9430488692aa0c3f93c8169366652f47129290929435ccb82ae47044317';
const owner='0x'+'1'.repeat(40),probe='0x'+'2'.repeat(40);
const I=new Interface(['function run(uint256)','event CycleObserved(uint256 principal,uint256 ethIntermediate,uint256 usdtIntermediate,uint256 returnedUsdc,int256 grossDelta,uint8 mode)']);
const base={from:owner,value:'0x0',gas:'0x7a1200',nonce:'0x0',...explicitLocalFees()};
test('actual archived nominal cohort: exact seven positive rows, two fixed anchors and negative controls remain separate',()=>{
 const p=buildForkPlan();
 assert.deepEqual(p.heads.parent.positive,['25000','50000','122875','250000']);assert.deepEqual(p.heads.event.positive,['25000','50000','122875']);
 assert.equal(p.heads.parent.rows.length,6);assert.equal(p.heads.event.rows.length,6);assert.equal([...p.heads.parent.rows,...p.heads.event.rows].filter(r=>r.positiveNominal).length,7);
 assert.equal(p.heads.parent.port,38550);assert.equal(p.heads.event.port,38551);assert.equal(p.productionEligible,false);
});
test('exact source and deterministic compiler pin; no caller-chosen source or bytecode',()=>{
 const c=compileReviewedProbe(SOURCE);assert.equal(c.creationBytes,9632);assert.equal(c.creationKeccak,CREATION);assert.equal(keccak256(c.bytecode),CREATION);
 assert.throws(()=>compileReviewedProbe('0'.repeat(64)),/probe_source_or_compiler_mismatch/);
 assert.equal(validateLocalWrite({...base,data:c.bytecode},{kind:'deploy',owner,creationKeccak:c.creationKeccak}),true);
 assert.throws(()=>validateLocalWrite({...base,data:'0x6000'},{kind:'deploy',owner,creationKeccak:c.creationKeccak}),/unexpected_deploy/);
});
test('listener ownership requires single exact IPv4 loopback socket and matching owned inode',()=>{
 const port=38550,p=port.toString(16).toUpperCase().padStart(4,'0'),rec=(ip='0100007F',inode='123')=>`0: ${ip}:${p} 00000000:0000 0A 0:0 0:0 0 1000 0 ${inode}`;
 assert.equal(listenerOwned(rec(),'', ['socket:[123]'],port),true);
 assert.equal(listenerOwned(rec('00000000'),'', ['socket:[123]'],port),false);
 assert.equal(listenerOwned(rec(),'', ['socket:[999]'],port),false);
 assert.equal(listenerOwned(rec(),rec('00000000000000000000000000000000'), ['socket:[123]'],port),false);
});
test('only exact local harness run input, zero value and approved account accepted',()=>{
 const data=I.encodeFunctionData('run',[25000]),intent={kind:'run',owner,probe,amount:25000n};
 assert.equal(validateLocalWrite({...base,to:probe,data},intent),true);
 for(const tx of [{...base,to:probe,data,value:'0x1'},{...base,to:'0x'+'3'.repeat(40),data},{...base,to:probe,data:I.encodeFunctionData('run',[50000])},{...base,to:probe,data,chainId:'0x2105'},{...base,to:probe,data,from:'0x'+'3'.repeat(40)}])assert.throws(()=>validateLocalWrite(tx,intent));
});
test('pure fixture success requires real-looking balance evidence, repayment neutrality and exact event; any mismatch fails',()=>{
 const row={principalUnits:'25000',costProjection:{closingOutputUnits:'25189'},legs:[{outputUnits:'1000'},{outputUnits:'25000'},{outputUnits:'25189'}]};
 const before={ownerUsdc:'0',probeUsdc:'0',managerUsdc:'1000000',lenderUsdc:'1000000',probeUsdt:'0',managerUsdt:'1000000',ownerUsdt:'0',probeEth:'0',managerEth:'1000000',allowance:'0',probeNonce:'0'};
 const after={...before,probeUsdc:'189',managerUsdc:'999811',probeNonce:'1'};
 const encoded=I.encodeEventLog('CycleObserved',[25000,1000,25000,25189,189,1]),receipt={status:'0x1',from:owner,to:probe,logs:[{address:probe,...encoded}]};
 const a=validateSuccessfulCycle({before,after,receipt,owner,probe,row});assert.equal(a.grossDeltaUnits,'189');assert.equal(a.measuredLenderFeeUnits,'0');assert.equal(a.nominalClosingDeltaUnits,'0');
 for(const bad of [{...after,lenderUsdc:'999999'},{...after,probeUsdt:'1'},{...after,probeUsdc:'188'},{...after,managerEth:'999999'},{...after,allowance:'1'}]) assert.throws(()=>validateSuccessfulCycle({before,after:bad,receipt,owner,probe,row}),/cycle_balance_mismatch/);
});

test('original runner and failed parent/event attempts remain pinned; explicit EIP1559 local fee only',()=>{
 const v=verifyOriginalAttempts();assert.equal(Object.keys(v.files.parent).length,3);assert.equal(Object.keys(v.files.event).length,3);
 const data=I.encodeFunctionData('run',[25000]),intent={kind:'run',owner,probe,amount:25000n};
 assert.throws(()=>validateLocalWrite({...base,to:probe,data,maxFeePerGas:'0x1'},intent));
 assert.throws(()=>validateLocalWrite({...base,to:probe,data,maxPriorityFeePerGas:'0x1'},intent));
 assert.throws(()=>validateLocalWrite({...base,to:probe,data,gasPrice:'0x1'},intent));
});
const H='0x'+'a'.repeat(64),N='0x'+'b'.repeat(64),TX='0x'+'c'.repeat(64);
test('delayed automining: only exact next local block membership permits receipt query; no receipt fallback',async()=>{
 const before={number:'0x100',hash:H},after={number:'0x101',hash:N,parentHash:H,transactions:[TX]};let elapsed=0,calls=0;
 const opts={now:()=>elapsed,wait:async n=>{elapsed+=n}};
 assert.deepEqual(await waitForLocalMined(async()=>++calls<3?before:after,before,TX,opts),after);assert.equal(calls,3);assert.equal(elapsed,600);
 for(const bad of [{...after,parentHash:N},{...after,transactions:[]},{...after,transactions:[TX,H]},{...after,number:'0x102'}])assert.throws(()=>validateLocalMinedBlock({before,after:bad,txHash:TX}),/not_proven/);
 elapsed=0;calls=0;await assert.rejects(waitForLocalMined(async()=>{calls++;return before},before,TX,opts),/wait_limit/);assert.equal(calls,30);
});
test('local failure diagnostic exact category or digest only, no raw secret content',()=>{
 const x=sanitizedRpcDiagnostic({error:{code:-32000,message:'not approved sensitive string'}});
 assert.equal(x.category,'other_or_invalid');assert.match(x.messageSHA256,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(x).includes('sensitive'));
 assert.equal(sanitizedRpcDiagnostic({error:{code:-32000,message:'scope closed'}}).category,'scope closed');
});
test('deterministic mining is permitted only for exact single local pending transaction',async()=>{
 const {validateExactPending}=await import('../v4-historical-fork-benchmark-recovery.mjs');
 const expected={...base,to:probe,data:I.encodeFunctionData('run',[25000])};
 const tx={...expected,input:expected.data,hash:TX,chainId:'0x7a69'};
 const good={pending:{[owner]:{'0':tx}},queued:{}};
 assert.equal(validateExactPending(good,expected,TX),true);
 for(const p of [{pending:{},queued:{}},{...good,queued:{[owner]:{'1':tx}}},{pending:{[owner]:{'0':{...tx,chainId:'0x2105'}}},queued:{}},{pending:{[owner]:{'0':{...tx,input:'0x'}}},queued:{}},{pending:{[owner]:{'0':tx,'1':tx}},queued:{}}])assert.throws(()=>validateExactPending(p,expected,TX),/local_pool_not_exactly_one|local_pending_transaction_mismatch/);
});
