import assert from 'node:assert/strict';
import test from 'node:test';
import {keccak256, Interface} from 'ethers';
import {observeMorphoReference,runMorphoReference,MORPHO_BASE} from '../morpho-reference.mjs';

const NOW=1_800_000_000_000;
const time=n=>'0x'+BigInt(NOW/1000+n).toString(16);
const block=(number='0x100',timestamp=time(-2),hash='0x'+'ab'.repeat(32))=>({number,timestamp,hash});
const historical=block('0xff',time(-10_000),'0x'+'ef'.repeat(32));
const head=block();
const currentFinal=block();
const newerHead=block('0x101',time(-1),'0x'+'cd'.repeat(32));
const code='0x6001600055';
const balance=2n**255n+23n;
const word=n=>'0x'+n.toString(16).padStart(64,'0');
const ABI=new Interface(['function balanceOf(address account) view returns (uint256)']);
const expectedCall={to:MORPHO_BASE.asset,data:ABI.encodeFunctionData('balanceOf',[MORPHO_BASE.singleton])};
const methods=['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getBlockByNumber'];
function fixture({history=false,mutants={},failure,values}={}){
 const pinned=history?historical:head;
 const requests=history?[
   ['eth_chainId',[]],['eth_getBlockByNumber',['latest',false]],['eth_getBlockByNumber',[pinned.number,false]],
   ['eth_getCode',[MORPHO_BASE.singleton,pinned.number]],['eth_call',[expectedCall,pinned.number]],
   ['eth_getBlockByNumber',['latest',false]],['eth_getBlockByNumber',[pinned.number,false]]
 ]:[
   ['eth_chainId',[]],['eth_getBlockByNumber',['latest',false]],['eth_getCode',[MORPHO_BASE.singleton,pinned.number]],
   ['eth_call',[expectedCall,pinned.number]],['eth_getBlockByNumber',[pinned.number,false]]
 ];
 const replies=values??(history?['0x2105',head,historical,code,word(balance),newerHead,historical]:['0x2105',head,code,word(balance),currentFinal]);
 const calls=[];
 const rpc=async(method,params)=>{
   const index=calls.length;calls.push([method,params]);
   assert.deepEqual([method,params],requests[index]);
   if(index===failure)throw Error('Provider unavailable');
   return Object.hasOwn(mutants,index)?mutants[index]:replies[index];
 };
 return {rpc,calls};
}

test('latest block uses exactly five fixed reads and exact raw balance, no eligibility',async()=>{
 const {rpc,calls}=fixture();
 const r=await observeMorphoReference({rpc,now:()=>NOW});
 assert.deepEqual(calls.map(x=>x[0]),methods);
 assert.equal(r.rpcCalls,5);assert.equal(r.mode,'read_only');
 assert.equal(r.chainId,8453);assert.equal(r.block.hash,head.hash);
 assert.equal(r.feePolicy.basisPoints,'0');assert.equal(r.feePolicy.observedOnChain,false);
 assert.equal(r.feePolicy.status,'documented_zero_fee');
 assert.equal(r.deployment.runtimeCodeKeccak256,keccak256(code));
 assert.equal(r.deployment.identityVerified,false);assert.equal(r.deployment.bytecodeAuditPerformed,false);
 assert.equal(r.liquidity.singletonTokenBalanceUnits,balance.toString());
 assert.equal(r.liquidity.documentedRawUpperReferenceUnits,balance.toString());
 assert.equal(r.liquidity.guaranteedBorrowable,false);
 assert.equal(r.executionEligible,false);
 assert.equal(r.supported,undefined);assert.equal(r.availableLiquidityUnits,undefined);
 assert.doesNotThrow(()=>JSON.stringify(r));
});
test('explicit historical observation retains old timestamp with fresh-head checks and final pinned verification',async()=>{
 const {rpc,calls}=fixture({history:true});
 const r=await observeMorphoReference({rpc,tag:'0xff',now:()=>NOW});
 assert.equal(calls.length,7);assert.equal(r.rpcCalls,7);
 assert.equal(r.block.number,'255');assert.equal(r.block.hash,historical.hash);
 assert.equal(r.block.timestampSeconds,NOW/1000-10_000);
 assert.equal(r.headAtStart.hash,head.hash);assert.equal(r.headAtEnd.hash,newerHead.hash);
 assert.equal(r.scope,'historical_lender_reference');assert.equal(r.executionEligible,false);
});
test('a genuine zero balance remains zero but does not promote eligibility',async()=>{
 const {rpc}=fixture({mutants:{3:word(0n)}});
 const r=await observeMorphoReference({rpc,now:()=>NOW});
 assert.equal(r.liquidity.singletonTokenBalanceUnits,'0');
 assert.equal(r.executionEligible,false);
});
test('invalid chain, block inputs or clock are rejected',async()=>{
 for(const tag of ['latest','0x00','0xFF','0x-1','0x','0x'+ 'a'.repeat(17),0,{}]){
   await assert.rejects(observeMorphoReference({rpc:()=>assert.fail('no RPC'),tag,now:()=>NOW}),/Invalid pinned/);
 }
 for(const chain of ['0x02105','0x1',8453,null]){
   const {rpc,calls}=fixture({mutants:{0:chain}});
   await assert.rejects(observeMorphoReference({rpc,now:()=>NOW}),/Wrong network/);assert.equal(calls.length,1);
 }
 const {rpc}=fixture();
 await assert.rejects(observeMorphoReference({rpc,now:()=>NaN}),/Invalid clock/);
});
test('stale/future/malformed initial head fails before any code or balance',async()=>{
 for(const bad of [
    null,block('0x0100'),block(undefined,time(-121)),block(undefined,time(16)),
    block(undefined,undefined,'0x'+'0'.repeat(64)),block(undefined,'0x0'),
    block(undefined,'0x1ffffffffffffffff')
 ]){
   const {rpc,calls}=fixture({mutants:{1:bad}});
   await assert.rejects(observeMorphoReference({rpc,now:()=>NOW}),/block metadata|block timestamp|head timestamp/);
   assert.equal(calls.length,2);
 }
});
test('wrong or future historical block cannot be observed',async()=>{
 for(const bad of [block('0xfe'),block('0xff',time(1)),null]){
   const {rpc,calls}=fixture({history:true,mutants:{2:bad}});
   await assert.rejects(observeMorphoReference({rpc,tag:'0xff',now:()=>NOW}),/block metadata|inconsistent/);
   assert.equal(calls.length,3);
 }
});
test('missing/invalid code and malformed balance stop observation without zero fallback',async()=>{
 for(const badCode of ['0x','0x0','0xgg','0x'+'60'.repeat(24577),null,42]){
   const {rpc,calls}=fixture({mutants:{2:badCode}});
   await assert.rejects(observeMorphoReference({rpc,now:()=>NOW}),/bytecode missing or malformed/);assert.equal(calls.length,3);
 }
 for(const invalid of ['0x','0x01','0x'+'0'.repeat(65),'0x'+'gg'.repeat(32),null,0]){
   const {rpc,calls}=fixture({mutants:{3:invalid}});
   await assert.rejects(observeMorphoReference({rpc,now:()=>NOW}),/Malformed singleton token balance/);assert.equal(calls.length,4);
 }
});
test('canonical recheck verifies block hash, number and timestamp',async()=>{
 for(const bad of [block('0x101'),block(undefined,time(-3)),block(undefined,undefined,'0x'+'ff'.repeat(32))]){
   const {rpc}=fixture({mutants:{4:bad}});
   await assert.rejects(observeMorphoReference({rpc,now:()=>NOW}),/block changed|block metadata/);
 }
 const {rpc}=fixture({history:true,mutants:{6:block('0xff',historical.timestamp,'0x'+'ff'.repeat(32))}});
 await assert.rejects(observeMorphoReference({rpc,tag:'0xff',now:()=>NOW}),/block changed/);
});
test('head recheck rejects rollback and changed hash; no promotion after freshness expires',async()=>{
 for(const bad of [historical,block('0x100',head.timestamp,'0x'+'0f'.repeat(32))]){
   const {rpc}=fixture({history:true,mutants:{5:bad}});
   await assert.rejects(observeMorphoReference({rpc,tag:'0xff',now:()=>NOW}),/inconsistent/);
 }
 const {rpc}=fixture();let t=0;
 await assert.rejects(observeMorphoReference({rpc,now:()=>++t===1?NOW:NOW+121_000}),/stale/);
});
test('all provider failures stop without retry or partial result',async()=>{
 for(const history of [false,true]){
   for(let failure=0;failure<(history?7:5);failure++){
     const {rpc,calls}=fixture({history,failure});
     await assert.rejects(observeMorphoReference({rpc,tag:history?'0xff':null,now:()=>NOW}),/Provider unavailable/);
     assert.equal(calls.length,failure+1);
   }
 }
});
test('CLI wrapper waits at least 500ms between completed fixed reads; no malformed input or retry',async()=>{
 const {rpc,calls}=fixture();const waits=[];
 await runMorphoReference([],{rpc,now:()=>NOW,wait:async ms=>waits.push(ms)});
 assert.equal(calls.length,5);assert.deepEqual(waits,[500,500,500,500]);
 await assert.rejects(runMorphoReference(['0xff','0xaa'],{rpc}),/Usage/);
 await assert.rejects(runMorphoReference([],{rpc,paceMs:499}),/Usage/);
});
