import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sourcePools,observeCanonicalLogs} from '../canonical-log-observation.mjs';
const now=Date.parse('2026-12-30T12:20:00Z'),qt=n=>'0x'+BigInt(n).toString(16);
const addr='0x'+'12'.repeat(20),hash=n=>'0x'+n.repeat(64);
const anchor={number:qt(77189766),hash:'0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0',parentHash:hash('a'),timestamp:qt(1798628328)};
const next={number:qt(77189767),hash:hash('b'),parentHash:anchor.hash,timestamp:anchor.timestamp};
const head={number:qt(77200000),hash:hash('c'),parentHash:hash('d'),timestamp:qt(now/1000-2)};
function fixture({badParent=false,badFinal=false,foreign=false,fail=false,empty=false}={}){
 let calls=[],n=0;
 const rpc=async(method,p)=>{
  calls.push([method,p]);
  if(method==='eth_chainId')return '0x2105';
  if(method==='eth_getBlockByNumber'){
   if(p[0]==='latest')return head;
   if(p[0]===anchor.number){n++;return badFinal&&n>1?{...anchor,hash:hash('0').replace(/0$/,'1')}:anchor;}
   return badParent?{...next,parentHash:hash('a')}:next;
  }
  if(fail)throw Error('Base RPC HTTP 429');
  if(p[0].blockHash===anchor.hash||empty)return [];
  return [{address:foreign?'0x'+'11'.repeat(20):addr,blockNumber:next.number,blockHash:next.hash,transactionHash:hash('e'),transactionIndex:'0x0',logIndex:'0x1',removed:false,topics:[],data:'0x'}];
 };
 return {calls,rpc,run:()=>observeCanonicalLogs({rpc,addresses:[addr],now:()=>now,wait:async()=>{}})};
}
test('actual recorded graph source identity fixed, no unverified arbitrary registry',async()=>{
 const p=await readFile(new URL('../../docs/evidence/base-2026-12-30-expanded-triangle-0-result.json',import.meta.url));
 assert.equal(sourcePools(p).addresses.length,39);
 assert.throws(()=>sourcePools(Buffer.concat([p,Buffer.from(' ')])),/identity mismatch/);
});
test('exact historical contiguous logs and current-head rechecks invalidate prior quote, even same timestamp',async()=>{
 const f=fixture(),r=await f.run();
 assert.equal(r.rpcCalls,9);assert.equal(r.anchor.timestamp,r.next.timestamp);
 assert.equal(r.nextLogCount,1);assert.deepEqual(r.dirtyWatchedPools,[addr]);assert.equal(r.priorQuoteKeyAccepted,false);assert.equal(r.invalidateAllQuotes,true);assert.equal(r.executable,false);
 assert.deepEqual(f.calls.filter(([m])=>m==='eth_getLogs').map(([,p])=>p[0]),[{blockHash:anchor.hash,address:[addr]},{blockHash:next.hash,address:[addr]}]);
 const empty=await fixture({empty:true}).run();assert.equal(empty.nextLogCount,0);assert.deepEqual(empty.dirtyWatchedPools,[]);assert.equal(empty.invalidateAllQuotes,true);
});
test('foreign log, noncontiguous parent, changed final block and provider error withhold result without retry',async()=>{
 for(const opts of [{foreign:true},{badParent:true},{badFinal:true},{fail:true}]){
  const f=fixture(opts);await assert.rejects(f.run());assert.ok(f.calls.length<=9);
  if(opts.fail)assert.equal(f.calls.filter(([m])=>m==='eth_getLogs').length,1);
 }
});
