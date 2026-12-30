import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createEventPoolState} from '../event-pool-state.mjs';
import {replayRecordedEventAttempt} from '../event-pool-state-replay.mjs';

// All success-path block/log/read values in these tests are synthetic. The
// actual archive test below proves only the recorded provider-limit outcome.
const A='0x'+'11'.repeat(20),B='0x'+'22'.repeat(20),X='0x'+'aa'.repeat(20),Y='0x'+'bb'.repeat(20),U='0x'+'33'.repeat(20);
const sha=x=>String(x).repeat(64),q=n=>'0x'+BigInt(n).toString(16),h=n=>'0x'+BigInt(n+10000).toString(16).padStart(64,'0');
const pools=[A,B].map(poolAddress=>({poolAddress,venue:'uniswap-v3',token0:X,token1:Y,status:'registered_at_block',chainId:8453}));
const header=(n,p={})=>({number:q(n),hash:h(n),parentHash:h(n-1),...p});
const baseQuery={kind:'exact_input_quote',poolAddress:A,tokenIn:X,tokenOut:Y,inputUnits:'1000000',callContextSHA256:sha('c')};
function fixture(options={}){
 const c=createEventPoolState({verifiedWatchedPools:pools,sourceId:'synthetic-fixture',scopeReceiptSHA256:sha('a'),...options});
 const scope={chainId:8453,sourceId:'synthetic-fixture',scopeSHA256:c.state().scopeSHA256};
 const reg=(n,overrides={})=>({...scope,status:'independently_verified_registration',block:header(n),receiptSHA256:sha('b'),pools:structuredClone(pools),...overrides});
 const anchor=(n=100,overrides={})=>({...scope,header:header(n),headerReceiptSHA256:sha('e'),registration:reg(n),...overrides});
 const log=(n,address=A,overrides={})=>({address,blockHash:h(n),blockNumber:q(n),transactionHash:h(2000),transactionIndex:'0x0',logIndex:'0x0',removed:false,topics:[],data:'0x',...overrides});
 const batch=(n,logs=[],overrides={})=>({...scope,status:'canonical_exact_scope_read',header:header(n),receiptSHA256:sha('d'),filterAddresses:[A,B],logs,...overrides});
 const receipt=(n,query=baseQuery,overrides={})=>({...scope,status:'independently_verified_pinned_read',block:header(n),registrationReceiptSHA256:sha('b'),receiptSHA256:sha('f'),query:structuredClone(query),value:{outputUnits:'1000100'},...overrides});
 const init=(n=100)=>{assert.equal(c.resyncVerifiedHead(anchor(n)).outcome,'resynced');c.drain();};
 return {c,scope,reg,anchor,batch,log,receipt,init};
}
function cached(f,query=baseQuery,n=100,overrides={}){const req=f.c.beginRead(query);assert.equal(req.status,'read_required');const r=f.c.acceptPinnedRead(req.ticket,f.receipt(n,query,overrides));assert.equal(r.status,'cached');return r;}
function assertWithheld(f,reason){const s=f.c.state();assert.equal(s.requiresResync,true);assert.equal(s.scopeFailure,reason);assert.equal(s.receiptCount,0);assert.equal(s.inFlight,0);assert.equal(s.quoteKey,null);assert.equal(s.registrationAtHead,null);assert.equal(s.headEvidence,null);assert.deepEqual(s.dirtyPools,[A,B]);assert.equal(f.c.get(baseQuery),null);assert.equal(f.c.beginRead(baseQuery).status,'withheld_registration_or_head_unverified');}

test('no initial read until exact head and registry provenance are independently attested; scope is deterministic and bounded',()=>{
 const f=fixture();assert.equal(f.c.beginRead(baseQuery).status,'withheld_registration_or_head_unverified');
 assert.throws(()=>fixture({verifiedWatchedPools:[pools[0],pools[0]]}),/duplicate_pool/);
 assert.throws(()=>fixture({sourceId:'bad / source'}),/invalid_event_scope/);
 assert.throws(()=>fixture({scopeReceiptSHA256:'0'.repeat(64)}),/invalid_event_scope/);
 assert.equal(f.c.resyncVerifiedHead(f.anchor(100,{registration:f.reg(99)})).outcome,'resync_required');assertWithheld(f,'invalid_anchor_registration');
 f.init();const s=f.c.state();assert.equal(s.registrationAtHead.blockHash,h(100));assert.equal(s.headEvidence.receiptSHA256,sha('e'));assert.equal(s.receiptCount,0);
 assert.equal(fixture({verifiedWatchedPools:[...pools].reverse()}).scope.scopeSHA256,f.scope.scopeSHA256);
});

test('exact-generation cache identifies direction, raw size, call context, receipt and venue; no other input reuses a quote',()=>{
 const f=fixture();f.init();const req=f.c.beginRead(baseQuery);assert.equal(req.status,'read_required');assert.equal(req.request.block.hash,h(100));assert.equal(f.c.beginRead(baseQuery).status,'already_pending');
 assert.equal(f.c.acceptPinnedRead({},f.receipt(100)).status,'withheld_unknown_or_stale_ticket');
 const result=f.c.acceptPinnedRead(req.ticket,f.receipt(100));assert.equal(result.status,'cached');assert.equal(result.receipt.executable,false);assert.equal(result.receipt.headReceiptSHA256,sha('e'));assert.equal(f.c.get(baseQuery).value.outputUnits,'1000100');
 result.receipt.value.outputUnits='9';assert.equal(f.c.beginRead(baseQuery).receipt.value.outputUnits,'1000100');
 for(const query of [{...baseQuery,inputUnits:'1000001'},{...baseQuery,tokenIn:Y,tokenOut:X},{...baseQuery,callContextSHA256:sha('a')},{...baseQuery,poolAddress:B}])assert.equal(f.c.get(query),null);
 assert.throws(()=>f.c.beginRead({...baseQuery,inputUnits:'0'}),/invalid_raw_units/);assert.throws(()=>f.c.beginRead({...baseQuery,poolAddress:U}),/pool_not_watched/);
 assert.throws(()=>f.c.beginRead({...baseQuery,venue:'not-the-registered-venue'}),/invalid_query_venue/);
 assert.equal(f.c.acceptPinnedRead(req.ticket,f.receipt(100)).status,'withheld_unknown_or_stale_ticket');
});

test('any accepted contiguous head evicts all receipts and in-flight reads, even when exact scope reports zero events',()=>{
 const f=fixture();f.init();cached(f);const ticket=f.c.beginRead({...baseQuery,inputUnits:'2'}).ticket;
 let r=f.c.ingestCanonicalBlock(f.batch(101,[]));assert.equal(r.outcome,'accepted');assert.equal(r.receiptCount,0);assert.equal(r.inFlight,0);assert.deepEqual(r.dirtyPools,[]);assert.equal(r.invalidateAllQuotes,true);assert.equal(r.registrationAtHead,null);
 assert.equal(f.c.acceptPinnedRead(ticket,f.receipt(100,{...baseQuery,inputUnits:'2'})).status,'withheld_unknown_or_stale_ticket');
 assert.equal(f.c.beginRead(baseQuery).status,'withheld_registration_or_head_unverified');assert.equal(f.c.get(baseQuery),null);
 assert.equal(f.c.verifyRegistrationAtHead(f.reg(101)).outcome,'registration_verified');cached(f,baseQuery,101);assert.equal(f.c.get(baseQuery).block.number,q(101));
 f.c.drain();r=f.c.ingestCanonicalBlock(f.batch(102,[f.log(102,B)]));assert.equal(r.receiptCount,0);assert.deepEqual(r.dirtyPools,[B]);assert.equal(f.c.get(baseQuery),null);
});

test('duplicate batches do not advance generation or resurrect a quote; conflicting duplicates withhold everything',()=>{
 const f=fixture();f.init();const first=f.batch(101,[f.log(101,A)]);assert.equal(f.c.ingestCanonicalBlock(first).outcome,'accepted');f.c.verifyRegistrationAtHead(f.reg(101));cached(f,baseQuery,101);const gen=f.c.state().generation;
 assert.equal(f.c.ingestCanonicalBlock(structuredClone(first)).outcome,'duplicate');assert.equal(f.c.state().generation,gen);assert.equal(f.c.get(baseQuery).block.hash,h(101));
 assert.equal(f.c.ingestCanonicalBlock(f.batch(101,[f.log(101,B)])).outcome,'resync_required');assertWithheld(f,'conflicting_duplicate_block');
});

test('foreign source, scope subset, off-scope, malformed and removed logs all require full resync, not a clean empty read',()=>{
 for(const [mutate,reason] of [[f=>f.batch(101,[],{sourceId:'other-fixture'}),'invalid_log_scope'],[f=>f.batch(101,[],{filterAddresses:[A]}),'invalid_log_scope'],[f=>f.batch(101,[f.log(101,U)]),'invalid_log_scope'],[f=>f.batch(101,[f.log(101,A,{removed:true})]),'removed_log'],[f=>f.batch(101,[f.log(100,A)]),'log_block_mismatch'],[f=>f.batch(101,[],{status:'partial'}),'invalid_log_scope'],[f=>f.batch(101,[],{receiptSHA256:'bad'}),'invalid_log_scope']]){
  const f=fixture();f.init();cached(f);assert.equal(f.c.ingestCanonicalBlock(mutate(f)).outcome,'resync_required');assertWithheld(f,reason);
 }
});

test('gap, parent mismatch, competing fork, stale registration, and reconnect at same hash cannot reuse prior receipts',()=>{
 for(const [change,reason] of [[f=>f.batch(102),'sequence_gap'],[f=>f.batch(101,[],{header:header(101,{parentHash:h(99)})}),'parent_mismatch'],[f=>f.batch(100,[],{header:header(100,{hash:h(999)})}),'conflicting_duplicate_block']]){
  let f=fixture();f.init();cached(f);const ticket=f.c.beginRead({...baseQuery,inputUnits:'2'}).ticket;assert.equal(f.c.ingestCanonicalBlock(change(f)).outcome,'resync_required');assertWithheld(f,reason);
  f.init(100);assert.equal(f.c.acceptPinnedRead(ticket,f.receipt(100,{...baseQuery,inputUnits:'2'})).status,'withheld_unknown_or_stale_ticket');assert.equal(f.c.get(baseQuery),null);
 }
 const f=fixture();f.init();cached(f);f.c.markTransportLost();assertWithheld(f,'transport_lost');f.init();assert.equal(f.c.get(baseQuery),null);
 f.c.ingestCanonicalBlock(f.batch(101));assert.equal(f.c.verifyRegistrationAtHead(f.reg(100)).outcome,'resync_required');assertWithheld(f,'invalid_registration');
});

test('invalid pinned receipt never caches, capacity bounded, reserve views context-separated and only labeled raw state',()=>{
 const f=fixture({maxReceipts:1,maxInFlight:1});f.init();const q2={...baseQuery,inputUnits:'2'};
 let req=f.c.beginRead(baseQuery);assert.equal(f.c.beginRead(q2).status,'withheld_inflight_capacity');
 assert.equal(f.c.acceptPinnedRead(req.ticket,f.receipt(99)).status,'withheld_invalid_receipt');assert.equal(f.c.get(baseQuery),null);
 for(const bad of [{registrationReceiptSHA256:sha('0')},{query:q2},{value:{outputUnits:'0'}},{value:{outputUnits:'-1'}},{receiptSHA256:'bad'},{sourceId:'foreign'}]){
  req=f.c.beginRead(baseQuery);assert.equal(f.c.acceptPinnedRead(req.ticket,f.receipt(100,baseQuery,bad)).status,'withheld_invalid_receipt');
 }
 const reserve={kind:'stored_reserve_view',poolAddress:A,callContextSHA256:sha('d')};
 const s=cached(f,reserve,100,{value:{reserve0Units:'0',reserve1Units:'100'}});assert.deepEqual(s.receipt.value,{reserve0Units:'0',reserve1Units:'100'});assert.equal(s.receipt.executable,false);
 req=f.c.beginRead(baseQuery);assert.equal(f.c.acceptPinnedRead(req.ticket,f.receipt(100)).status,'withheld_receipt_capacity');assert.equal(f.c.get(baseQuery),null);
});

test('actual archived HTTP 429 attempt replays as transport unavailable, not successful events or a cache hit',async()=>{
 const dir=new URL('../../docs/evidence/',import.meta.url);
 const [registryArchive,declarationArchive,resultArchive]=await Promise.all(['base-2026-12-30-expanded-triangle-0-result.json','base-2026-12-30-canonical-log-declaration.json','base-2026-12-30-canonical-log-result.json'].map(n=>readFile(new URL(n,dir))));
 const a=replayRecordedEventAttempt({registryArchive,declarationArchive,resultArchive});
 assert.equal(a.attemptedFilterAddresses.length,39);assert.equal(a.actualSuccessfulEventBatches,0);assert.equal(a.actualObservedLogCount,null);assert.equal(a.networkUsed,false);assert.equal(a.after.scopeFailure,'transport_lost');assert.equal(a.after.requiresResync,true);assert.equal(a.after.head,null);assert.equal(a.after.receiptCount,0);assert.equal(a.after.registrationAtHead,null);assert.equal(a.after.headEvidence,null);assert.equal(a.after.executable,false);assert.equal(a.after.dirtyPools.length,39);
 for(const key of ['registryArchive','declarationArchive','resultArchive']){
  const bad={registryArchive,declarationArchive,resultArchive};bad[key]=Buffer.concat([bad[key],Buffer.from(' ')]);assert.throws(()=>replayRecordedEventAttempt(bad),/identity mismatch/);
 }
});
