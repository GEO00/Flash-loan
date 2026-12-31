// Synthetic aggregate child receipt validation only. No actual source claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {AGGREGATE_ABI} from '../v3-temporal-spot-aggregate.mjs';
import {validateTemporalSlotChild} from '../v3-temporal-spot-bound-v1.mjs';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const D=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-temporal-spot-aggregate-declaration.json',import.meta.url)));
function fixture(i=0,j=0){
 const head=D.heads[i],p=D.pools[j],chunk=D.aggregate.subcalls.findIndex(c=>c.some(s=>s.fn==='slot0'&&s.poolId===p.poolId)),subcallIndex=D.aggregate.subcalls[chunk].findIndex(s=>s.fn==='slot0'&&s.poolId===p.poolId),spec=D.aggregate.subcalls[chunk][subcallIndex],abi=new Interface([p.venue==='pancakeswap-v3'?'function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)':'function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),values=[1n<<96n,0,0,1,1,0,true];
 const result=abi.encodeFunctionResult('slot0',values),params=[{to:D.aggregate.address,gas:D.aggregate.outerGas,data:AGGREGATE_ABI.encodeFunctionData('multicall',[D.aggregate.subcalls[chunk].map(({target,gasLimit,callData})=>({target,gasLimit,callData}))])},head.hash];
 const origin={id:17,method:'eth_call',role:'aggregate',headNumber:head.number,params,result:AGGREGATE_ABI.encodeFunctionResult('multicall',[BigInt(head.number),D.aggregate.subcalls[chunk].map((_,k)=>[true,1,k===subcallIndex?result:'0x'])])};
 const slot={target:p.poolId,fn:'slot0',poolId:p.poolId,callData:spec.callData,result,gasUsed:'1',originJournalId:17,originReceiptSHA256:sha({method:origin.method,params:origin.params,result:origin.result}),chunk,subcallIndex,decoded:[String(values[0]),...values.slice(1,6).map(String),true],independentDirectComparison:null};return {head,slot,origin};
}
test('synthetic raw aggregate child validation binds all three exact heads and both ABI variants without claiming provider authenticity',()=>{
 for(let i=0;i<3;i++)for(let j=0;j<12;j++){const f=fixture(i,j),r=validateTemporalSlotChild(f);assert.equal(r.poolId,f.slot.poolId);assert.equal(r.sqrtPriceX96,String(1n<<96n));assert.equal(r.sourceType,'aggregate_child_slot0');assert.equal(r.currentVerified,false);assert.equal(r.executable,false);}
});
test('synthetic raw aggregate child mutation rejects changed target, ordering, exact header, parent calldata, digest and decoded price',()=>{
 const f=fixture();
 for(const mutate of [x=>x.head.hash='0x'+'a'.repeat(64),x=>x.slot.target=D.pools[1].poolId,x=>x.slot.subcallIndex++,x=>x.origin.params[0].data='0x',x=>x.origin.params[1]=D.heads[1].hash,x=>x.slot.originReceiptSHA256='a'.repeat(64),x=>x.slot.decoded[0]='1',x=>x.slot.result='0x',x=>x.origin.id++]){const x=structuredClone(f);mutate(x);assert.throws(()=>validateTemporalSlotChild(x));}
});
test('actual sealed three-head aggregate replay retains 912 rows, direct only middle, and exactly reproduces frozen middle gross bounds',async()=>{
 const {gunzipSync}=await import('node:zlib'),{screenPinnedTemporalSpotArchive}=await import('../v3-temporal-spot-bound-v1.mjs');
 const gz=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-temporal-spot-bound-v1.json.gz',import.meta.url));assert.equal(gz.length,69249);assert.equal(createHash('sha256').update(gz).digest('hex'),'668f58a82a494b5d9f5dffa9591e224c2fa9c7b38a23f0d2b04ba858c8aaab6e');
 const raw=gunzipSync(gz,{maxOutputLength:2668887});assert.equal(raw.length,2668887);assert.equal(createHash('sha256').update(raw).digest('hex'),'eed24e2c2c789a32b7a6eff5c475c0ef592041a15c8d1a6dec714127d6ecdd61');
 const r=await screenPinnedTemporalSpotArchive();assert.deepEqual(r,JSON.parse(raw));assert.equal(r.coverage.retainedRows,912);
 assert.deepEqual(r.blocks.map(b=>[b.head.number,b.coverage.nonpositiveCeilings,b.coverage.positiveInconclusiveCeilings,b.coverage.withheld]),[['77457375',271,33,0],['77474371',266,38,0],['77486951',284,20,0]]);
 assert.deepEqual(r.blocks.map(b=>b.slot0Evidence.filter(s=>s.directGetterCompared).length),[0,12,0]);
 const old=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-spot-only-bound-v3.json.gz',import.meta.url)),{maxOutputLength:874011}));assert.deepEqual(r.blocks[1].rows,old.bounds.rows);
 assert.equal(r.currentVerified,false);assert.equal(r.executable,false);assert.equal(r.candidateEligible,false);
});
