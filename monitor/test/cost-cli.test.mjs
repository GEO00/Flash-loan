import test from 'node:test';
import assert from 'node:assert/strict';
import {runCost} from '../cost-cli.mjs';

test('cost CLI rejects invalid or missing explicit assumptions before network access',async()=>{
  let calls=0;const rpc=async()=>{calls++;throw Error('unexpected');};
  for(const args of [[],['estimate','-1'],['estimate','123','0','1','128'],['estimate','123','1'],['estimate','123','1000','-1','128'],['estimate','123','1000','0','0'],['receipt','0x1'],['receipt','0x'+'11'.repeat(32),'extra']]){
    await assert.rejects(()=>runCost(args,{rpc,paceMs:0}),/Invalid|Usage/);
  }
  assert.equal(calls,0);
});
test('historical estimate requires exact block metadata and no invented costs',async()=>{
  const rpc=async(method,params)=>{
    if(method==='eth_getBlockByNumber'){assert.deepEqual(params,['0x7b',false]);return {number:'0x7c',hash:'0x'+'a1'.repeat(32)};}
    throw Error('unexpected');
  };
  await assert.rejects(()=>runCost(['estimate','123'],{rpc,paceMs:0}),/Pinned block unavailable/);
});
