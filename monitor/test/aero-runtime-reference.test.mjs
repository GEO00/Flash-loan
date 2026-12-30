import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {observeAeroRuntime,verifyAeroMetadata} from '../aero-runtime-reference.mjs';
const d=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-30-aero-runtime-reference-declaration.json',import.meta.url)));
const now=Date.parse('2026-12-30T13:20:00Z'),q=n=>'0x'+BigInt(n).toString(16);
const pinned={number:q(d.targetBlock),hash:d.targetBlockHash,timestamp:q(now/1000-7200)};
const latest={number:q(77200000),hash:'0x'+'7a'.repeat(32),timestamp:q(now/1000-2)};
function fixture({chain='0x2105',reorg=false,limit=false,invalidCode=false,regress=false}={}){
 const calls=[],waits=[];let pinnedReads=0,headReads=0;
 const rpc=async(method,params)=>{
  calls.push([method,params]);
  if(method==='eth_chainId')return chain;
  if(method==='eth_getBlockByNumber'){
   if(params[0]==='latest'){headReads++;return regress&&headReads>1?{...latest,number:q(77199999)}:latest}
   assert.equal(params[0],pinned.number);pinnedReads++;
   return reorg&&pinnedReads>1?{...pinned,hash:'0x'+'13'.repeat(32)}:pinned;
  }
  assert.equal(method,'eth_getCode');assert.equal(params[1],pinned.number);
  if(limit)throw Error('Base RPC provider rate or service limit');
  return invalidCode?'0x':'0x60016002';
 };
 return {calls,waits,run:()=>observeAeroRuntime({rpc,now:()=>now,wait:async ms=>waits.push(ms)})};
}
test('fixed runtime comparison detects nonmatching bytes without admitting a quote',async()=>{
 const f=fixture(),r=await f.run();
 assert.equal(r.status,'runtime_mismatch');assert.equal(r.quoteSemanticsVerified,false);assert.equal(r.executionEligible,false);
 assert.equal(r.rpcCalls,8);assert.deepEqual(f.waits,Array(7).fill(500));
 assert.deepEqual(f.calls.filter(x=>x[0]==='eth_getCode').map(x=>x[1][0]),d.contracts.map(c=>c.address));
 assert.ok(r.contracts.every(c=>!c.match));assert.ok(!Object.hasOwn(r,'estimatedNetUsdcUnits'));
});
test('all runtime observations fail closed on chain, transport, malformed code, reorg or head regression',async()=>{
 for(const opts of [{chain:'0x1'},{limit:true},{invalidCode:true},{reorg:true},{regress:true}]){
  const f=fixture(opts);await assert.rejects(f.run());assert.ok(f.calls.length<=8);
  if(opts.limit||opts.invalidCode)assert.equal(f.calls.length,4);
  if(opts.chain)assert.equal(f.calls.length,1);
 }
});
test('changed public verifier metadata and unknown roles refuse without interpreting runtime bytes',async()=>{
 await assert.rejects(verifyAeroMetadata('metaquoter',Buffer.from('{}')),/frozen public response/);
 await assert.rejects(verifyAeroMetadata('foreign',Buffer.alloc(d.contracts[0].rawSize)),/frozen public response/);
 await assert.rejects(verifyAeroMetadata('stable',Buffer.alloc(d.contracts[1].rawSize)),/frozen public response/);
});
