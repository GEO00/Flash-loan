import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanonicalInvalidation} from '../canonical-invalidation.mjs';

const A='0x'+'ab'.repeat(20), B='0x'+'cd'.repeat(20), U='0x'+'ef'.repeat(20);
const blockHash=n=>'0x'+BigInt(n+1000).toString(16).padStart(64,'0');
const q=n=>'0x'+BigInt(n).toString(16);
const header=(n,overrides={})=>({number:q(n),hash:blockHash(n),parentHash:blockHash(n-1),...overrides});
const anchor=(n=100)=>({chainId:8453,header:header(n)});
const observation=(n,logs=[],overrides={})=>({chainId:8453,header:header(n),logs,...overrides});
const log=(n,address=A,index=0,txIndex=0,overrides={})=>({
  address,blockNumber:q(n),blockHash:blockHash(n),transactionHash:blockHash(2000+txIndex),transactionIndex:q(txIndex),
  logIndex:q(index),removed:false,topics:['0x'+'00'.repeat(32)],data:'0x',...overrides
});
function tracker(options={}){
  return createCanonicalInvalidation({verifiedWatchedPools:[{poolAddress:B,status:'registered_at_block'},{poolAddress:A,status:'registered_at_block'}],...options});
}
function synchronized(options={}){
  const t=tracker(options);t.resyncVerifiedHead(anchor());t.drain();return t;
}
function requireResync(t,r,reason){
  assert.equal(r.outcome,'resync_required');assert.equal(r.requiresResync,true);
  assert.equal(r.reason,reason);assert.equal(r.head,null);assert.equal(r.quoteKey,null);
  assert.equal(r.invalidateAllQuotes,true);assert.deepEqual(r.dirtyPools,[A,B]);
  assert.equal(t.matchesCurrentQuoteKey({blockNumber:'0x64',blockHash:blockHash(100),generation:1}),false);
  assert.equal(t.drain().invalidateAllQuotes,true); // unsynced never implies fresh
  assert.equal(t.state().invalidateAllQuotes,true);
}

test('explicit verified registry and anchor are required; state and dirty ordering deterministic',()=>{
  for(const rows of [[],Array(1),[{poolAddress:A,status:'unavailable'}],[{poolAddress:A,status:'registered_at_block'},{poolAddress:A.toUpperCase(),status:'registered_at_block'}],
    [{poolAddress:A,status:'registered_at_block',chainId:1}],Array.from({length:65},(_,i)=>({poolAddress:'0x'+(i+1).toString(16).padStart(40,'0'),status:'registered_at_block'}))]){
    assert.throws(()=>createCanonicalInvalidation({verifiedWatchedPools:rows}));
  }
  const t=tracker();
  requireResync(t,t.ingestCanonicalBlock(observation(101)),'initial_sync_required');
  const r=t.resyncVerifiedHead(anchor());
  assert.equal(r.outcome,'resynced');assert.equal(r.requiresResync,false);assert.deepEqual(r.dirtyPools,[A,B]);
  assert.equal(r.invalidateAllQuotes,true);assert.equal(r.generation,1);
  assert.equal(t.matchesCurrentQuoteKey(r.quoteKey),true);
  const drained=t.drain();assert.deepEqual(drained.dirtyPools,[A,B]);assert.deepEqual(t.state().dirtyPools,[]);
  assert.equal(t.state().invalidateAllQuotes,false);
  assert.equal(t.matchesCurrentQuoteKey(r.quoteKey),true);
  requireResync(t,t.resyncVerifiedHead({chainId:1,header:header(100)}),'foreign_chain');
});

test('accepted new head invalidates all previous quotes even without logs or watched pool events',()=>{
  const t=synchronized(),previous=t.state().quoteKey;
  let r=t.ingestCanonicalBlock(observation(101));
  assert.equal(r.outcome,'accepted');assert.deepEqual(r.dirtyPools,[]);assert.equal(r.generation,2);
  assert.equal(r.invalidateAllQuotes,true);assert.equal(t.matchesCurrentQuoteKey(previous),false);
  const middle=r.quoteKey;
  r=t.ingestCanonicalBlock(observation(102,[log(102,U)]));
  assert.equal(r.outcome,'accepted');assert.deepEqual(r.dirtyPools,[]);
  assert.equal(r.invalidateAllQuotes,true);assert.equal(t.matchesCurrentQuoteKey(middle),false);
  assert.equal(t.drain().pendingHeadUpdates,2);assert.equal(t.state().pendingHeadUpdates,0);
  assert.equal(t.matchesCurrentQuoteKey(r.quoteKey),true);
  assert.equal(t.matchesCurrentQuoteKey({...r.quoteKey,generation:1}),false);
});

test('any watched event yields a dirty scheduling hint and duplicates coalesce across bounded bursts',()=>{
  const t=synchronized();
  const first=observation(101,[log(101,B,1),log(101,B,1),log(101,U,2)]);
  assert.deepEqual(t.ingestCanonicalBlock(first).dirtyPools,[B]);
  const key=t.state().quoteKey;
  const duplicate=t.ingestCanonicalBlock(observation(101,[log(101,B,1),log(101,U,2)]));
  assert.equal(duplicate.outcome,'duplicate');assert.equal(duplicate.generation,key.generation);
  assert.equal(t.matchesCurrentQuoteKey(key),true);
  t.ingestCanonicalBlock(observation(102,[log(102,A,0,0,{topics:[],data:'0x1234'})]));
  t.ingestCanonicalBlock(observation(103,[log(103,B)]));
  const drained=t.drain();assert.deepEqual(drained.dirtyPools,[A,B]);assert.equal(drained.pendingHeadUpdates,3);
  assert.equal(drained.invalidateAllQuotes,true);assert.deepEqual(t.state().dirtyPools,[]);
  const old=t.ingestCanonicalBlock(first);
  assert.equal(old.outcome,'duplicate');assert.deepEqual(old.dirtyPools,[]);
});

test('anchor log batch exact repeats accepted; changed block or duplicate log payload requires full resync',()=>{
  let t=synchronized();
  assert.equal(t.ingestCanonicalBlock(observation(100,[log(100,A)])).outcome,'anchor_logs');
  assert.equal(t.ingestCanonicalBlock(observation(100,[log(100,A)])).outcome,'duplicate');
  requireResync(t,t.ingestCanonicalBlock(observation(100,[log(100,B)])),'conflicting_duplicate_block');
  t=synchronized();
  requireResync(t,t.ingestCanonicalBlock(observation(101,[log(101,A),log(101,B)])),'conflicting_duplicate_log');
  t=synchronized();
  const change=header(100,{hash:blockHash(99+1000)});
  requireResync(t,t.ingestCanonicalBlock(observation(100,[],{header:change})),'conflicting_duplicate_block');
});

test('sequence gap, parent mismatch, old unseen block and reused hash all invalidate and demand re-anchor',()=>{
  let t=synchronized();
  requireResync(t,t.ingestCanonicalBlock(observation(102)),'sequence_gap');
  assert.equal(t.ingestCanonicalBlock(observation(101)).outcome,'resync_required');
  const r=t.resyncVerifiedHead(anchor(200));assert.equal(r.head.number,q(200));assert.deepEqual(r.dirtyPools,[A,B]);
  t=synchronized();
  requireResync(t,t.ingestCanonicalBlock(observation(101,[],{header:header(101,{parentHash:blockHash(98)})})),'parent_mismatch');
  t=synchronized({maxRememberedBlocks:1});t.ingestCanonicalBlock(observation(101));
  requireResync(t,t.ingestCanonicalBlock(observation(100)),'stale_or_unremembered_block');
  t=synchronized();t.ingestCanonicalBlock(observation(101));
  requireResync(t,t.ingestCanonicalBlock(observation(102,[],{header:header(102,{hash:blockHash(100)})})),'reused_block_hash');
});

test('removed, foreign, malformed or misordered logs and transaction identity mismatch all fail closed',()=>{
  const cases=[
    [observation(101,[log(101,A,0,0,{removed:true})]),'removed_log'],
    [observation(101,[log(100)]),'log_block_mismatch'],
    [observation(101,[log(101,A,2),log(101,A,1)]),'log_order_invalid'],
    [observation(101,[log(101,A,1,2),log(101,A,2,1)]),'log_order_invalid'],
    [observation(101,[log(101,A,0),log(101,A,1,0,{transactionHash:blockHash(999)})]),'transaction_identity_conflict'],
    [observation(101,[log(101,A,0),log(101,A,1,1,{transactionHash:blockHash(2000)})]),'transaction_identity_conflict'],
    [observation(101,[log(101,A,0,0,{data:'0x1'})]),'malformed_log'],
    [observation(101,[log(101,A,0,0,{topics:Array(1)})]),'malformed_log'],
    [observation(101,[log(101,A,0,0,{topics:['0x1']})]),'malformed_log'],
    [observation(101,[log(101,A,0,0,{chainId:1})]),'foreign_chain'],
    [observation(101,[],{chainId:1}),'foreign_chain'],
    [observation(101,[],{header:header(101,{number:'0x065'})}),'malformed_quantity'],
    [observation(101,[],{header:header(101,{hash:'0x1'})}),'malformed_hash']
  ];
  for(const [bad,reason] of cases){const t=synchronized();requireResync(t,t.ingestCanonicalBlock(bad),reason);}
});

test('bounded log and pending capacity and bounded remembered headers; drain coalesces rather than storing log data',()=>{
  let t=synchronized({maxLogsPerBlock:1});
  requireResync(t,t.ingestCanonicalBlock(observation(101,[log(101,A),log(101,A,1)])),'log_capacity_exceeded');
  t=synchronized({maxPendingBlocks:2,maxRememberedBlocks:2});
  t.ingestCanonicalBlock(observation(101));t.ingestCanonicalBlock(observation(102));
  assert.equal(t.state().rememberedBlocks,2);
  requireResync(t,t.ingestCanonicalBlock(observation(103)),'pending_block_capacity_exceeded');
  t=synchronized({maxPendingBlocks:2,maxRememberedBlocks:2});
  for(let n=101;n<111;n++){
    assert.equal(t.ingestCanonicalBlock(observation(n)).outcome,'accepted');assert.equal(t.drain().pendingHeadUpdates,1);
  }
  assert.equal(t.state().rememberedBlocks,2);
  assert.equal(t.state().head.number,q(110));
});

test('returned state is detached and a resync at identical block still invalidates the old generation',()=>{
  const t=synchronized(),state=t.state(),key={...state.quoteKey};
  state.head.hash='bad';state.quoteKey.generation=999;state.dirtyPools.push(U);
  assert.equal(t.state().head.hash,blockHash(100));assert.equal(t.matchesCurrentQuoteKey(key),true);
  t.resyncVerifiedHead(anchor());assert.equal(t.matchesCurrentQuoteKey(key),false);
  assert.equal(t.matchesCurrentQuoteKey(t.state().quoteKey),true);
});

test('pinned scanner result must match the exact block and pre-request generation; late completion is discarded',()=>{
  const t=synchronized();const before=t.state().quoteKey;
  const pinned={block:{number:'100',hash:blockHash(100)}};
  assert.equal(t.matchesPinnedSnapshot(pinned,before),true);
  assert.equal(t.matchesPinnedSnapshot({block:{number:'101',hash:blockHash(100)}},before),false);
  assert.equal(t.matchesPinnedSnapshot({block:{number:'0100',hash:blockHash(100)}},before),false);
  t.ingestCanonicalBlock(observation(101));
  assert.equal(t.matchesPinnedSnapshot(pinned,before),false);
  const current=t.state().quoteKey;
  assert.equal(t.matchesPinnedSnapshot(pinned,current),false);
  assert.equal(t.matchesPinnedSnapshot({block:{number:'101',hash:blockHash(101)}},current),true);
  t.ingestCanonicalBlock(observation(103));
  assert.equal(t.matchesPinnedSnapshot({block:{number:'101',hash:blockHash(101)}},current),false);
});

test('transport loss invalidates all quote keys immediately; reconnect at same head still rejects pre-loss key',()=>{
  const t=synchronized(),prior=t.state().quoteKey;
  const pinned={block:{number:'100',hash:blockHash(100)}};
  assert.equal(t.matchesPinnedSnapshot(pinned,prior),true);
  const lost=t.markTransportLost();
  requireResync(t,lost,'transport_lost');
  assert.equal(lost.generation,prior.generation+1);
  assert.equal(t.matchesPinnedSnapshot(pinned,prior),false);
  assert.equal(t.ingestCanonicalBlock(observation(101)).outcome,'resync_required');
  const repeated=t.markTransportLost('untrusted transport message');
  assert.equal(repeated.reason,'transport_lost');assert.equal(repeated.generation,lost.generation);
  const reconnected=t.resyncVerifiedHead(anchor(100));
  assert.equal(reconnected.requiresResync,false);assert.equal(reconnected.generation,lost.generation+1);
  assert.deepEqual(reconnected.dirtyPools,[A,B]);
  assert.equal(t.matchesCurrentQuoteKey(prior),false);
  assert.equal(t.matchesPinnedSnapshot(pinned,prior),false);
  assert.equal(t.matchesPinnedSnapshot(pinned,reconnected.quoteKey),true);
});
