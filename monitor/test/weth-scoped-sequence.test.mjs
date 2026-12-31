import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createWethScopedSequence,WETH_SCOPE} from '../weth-scoped-sequence.mjs';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
import {v3ReceiptSHA256,projectV3AmountState} from '../v3-state-delta.mjs';
import {readVerifiedEvidence} from '../v3-weth-event.mjs';
import {reconcile} from '../v3-weth-event-replay.mjs';
const hx=x=>'0x'+x.repeat(64),tag=n=>'0x'+BigInt(n).toString(16);
const anchor={number:'100',hash:hx('a'),parentHash:hx('b'),timestampSeconds:1700000000};
const syntheticHead=(n,parent,bloom='0x'+'ff'.repeat(256))=>{
 const h={number:tag(n),parentHash:parent,timestamp:tag(1700000000),sha3Uncles:hx('c'),miner:'0x'+'1'.repeat(40),stateRoot:hx('d'),transactionsRoot:hx('e'),receiptsRoot:hx('f'),logsBloom:bloom,difficulty:'0x0',gasLimit:'0x100000',gasUsed:'0x100',extraData:'0x',mixHash:hx('1'),nonce:'0x'+'00'.repeat(8),baseFeePerGas:'0x1',withdrawalsRoot:hx('2'),blobGasUsed:'0x0',excessBlobGas:'0x0',parentBeaconBlockRoot:hx('3'),requestsHash:hx('4')};
 h.hash=reconstructHeaderHash(h);return h;
};
const log=(h,i=0,over={})=>({address:WETH_SCOPE[0],blockHash:h.hash,blockNumber:h.number,transactionHash:hx('5'),transactionIndex:'0x1',logIndex:tag(i),removed:false,topics:[hx('6')],data:'0x',...over});
function receipt(h,result){const r={method:'eth_getLogs',params:[{blockHash:h.hash,address:[...WETH_SCOPE]}],result,callerAttested:true};r.receiptSHA256=v3ReceiptSHA256(r);return r;}
function begin(options){const c=createWethScopedSequence(options);assert.equal(c.anchor({chainId:8453,header:anchor,callerAttested:true}).status,'observed_hints_only');return c;}
const fail=(r,reason)=>{assert.equal(r.status,'resync_required');assert.equal(r.reason,reason);assert.equal(r.currentVerified,false);assert.equal(r.executable,false);assert.deepEqual(r.blocks,[]);};
test('synthetic head-before-log and log-before-head, duplicate/out-of-order notifications, no silence-as-receipt',()=>{
 const h=syntheticHead(101,anchor.hash),c=begin();
 assert.equal(c.ingestLog(log(h,2)).futureBlocks,1);
 let r=c.ingestHead(h);assert.equal(r.blocks[0].streamNotificationCount,1);assert.equal(r.blocks[0].receiptCount,null);assert.equal(r.blocks[0].logLookup,'independent_exact_hash_receipt_pending');
 r=c.ingestLog(log(h,0));assert.equal(r.blocks[0].streamNotificationCount,2);assert.equal(c.ingestLog(log(h,0)).blocks[0].streamNotificationCount,2);
 assert.equal(c.ingestHead(h).generation,r.generation);
 r=c.ingestReceipt(receipt(h,[log(h,0),log(h,2)]));assert.equal(r.blocks[0].status,'independent_snapshot_comparison_pending');assert.equal(r.blocks[0].receiptCount,2);
 fail(c.ingestLog(log(h,1)),'stream_log_missing_or_conflicts_with_receipt');
});
test('synthetic negative bloom only conditional exclusion; contradictions and unavailable headers handled',()=>{
 const h=syntheticHead(101,anchor.hash,'0x'+'00'.repeat(256)),c=begin();
 let r=c.ingestHead(h);assert.equal(r.blocks[0].status,'conditional_bloom_exclusion_hint');assert.equal(r.blocks[0].receiptCount,null);assert.equal(r.currentVerified,false);
 fail(c.ingestLog(log(h)),'stream_or_receipt_contradicts_bloom');
 const d=begin();const missing={...h};delete missing.logsBloom;r=d.ingestHead(missing);assert.equal(r.blocks[0].bloomStatus,'unavailable');assert.equal(r.blocks[0].logLookup,'independent_exact_hash_receipt_pending');
 r=d.ingestHead(h);assert.equal(r.blocks[0].logLookup,'conditional_lookup_skip_hint_only');
});
test('synthetic gap, removed, reconnect, conflicting duplicate and receipt filter',()=>{
 const h=syntheticHead(101,anchor.hash),c=begin();
 fail(c.ingestHead(syntheticHead(102,anchor.hash)),'sequence_gap');
 assert.equal(c.ingestHead(h).status,'resync_required');assert.equal(c.anchor({chainId:8453,header:anchor,callerAttested:true}).status,'observed_hints_only');
 c.ingestHead(h);fail(c.ingestLog(log(h,0,{removed:true})),'removed_or_invalid_log');
 const d=begin();d.ingestHead(h);d.ingestLog(log(h));fail(d.ingestLog(log(h,0,{data:'0x01'})),'conflicting_duplicate_log');
 const e=begin();e.ingestHead(h);const r=receipt(h,[]);r.params[0].topics=[];r.receiptSHA256=v3ReceiptSHA256(r);fail(e.ingestReceipt(r),'receipt_scope_mismatch');
 const f=begin();fail(f.markTransportLost(),'transport_lost');
});
test('synthetic pending caps and future hash contradictions with no automatic resync',()=>{
 const h=syntheticHead(101,anchor.hash),c=begin({maxPendingBlocks:1});
 c.ingestHead(h);fail(c.ingestHead(syntheticHead(102,h.hash)),'pending_block_capacity_exceeded');
 const d=begin();d.ingestLog(log(h));const changed=syntheticHead(101,anchor.hash,'0x'+'00'.repeat(256));fail(d.ingestHead(changed),'future_log_head_conflict');
 const e=begin({maxLogsPerBlock:1});e.ingestLog(log(h));fail(e.ingestLog(log(h,1)),'log_capacity_exceeded');
});
test('actual frozen historical WETH 16 blocks: replay both observed notification orderings, explicit receipts and selected snapshot comparison',async()=>{
 const a=await readVerifiedEvidence(),state=await reconcile();
 const raws=a.journal.filter(j=>j.method==='eth_getBlockByNumber'),logs=a.journal.filter(j=>j.method==='eth_getLogs');
 const retainedAnchor=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-weth-event-declaration.json',import.meta.url))).anchor;
 for(const prehead of [true,false]){
  const c=createWethScopedSequence();assert.equal(c.anchor({chainId:8453,header:retainedAnchor,callerAttested:true}).status,'observed_hints_only');
  for(let i=0;i<a.blocks.length;i++){
   const b=a.blocks[i],r=logs[i],raw=raws[i*2].result;
   if(prehead)for(const l of [...b.logs].reverse())assert.notEqual(c.ingestLog(l).status,'resync_required');
   assert.notEqual(c.ingestHead(raw).status,'resync_required');
   if(!prehead)for(const l of [...b.logs].reverse())assert.notEqual(c.ingestLog(l).status,'resync_required');
   const receipt={method:r.method,params:r.params,result:r.result,callerAttested:true};receipt.receiptSHA256=v3ReceiptSHA256(receipt);
   assert.notEqual(c.ingestReceipt(receipt).status,'resync_required');
   if(b.head.number===state.selected){
    assert.equal(c.reconcile({blockHash:b.head.hash,anchorSnapshots:state.observed[0],independentSnapshots:state.observed[1],callerAttested:true}).blocks.at(-1).status,'covered_fields_compared');
   }
  }
  const result=c.state();assert.equal(result.blocks.length,16);assert.equal(result.blocks.reduce((n,b)=>n+b.receiptCount,0),a.blocks.reduce((n,b)=>n+b.logCount,0));
  assert.equal(result.blocks.filter(b=>b.comparison==='covered_amount_state_matches').length,1);assert.equal(result.currentVerified,false);assert.equal(result.executable,false);
 }
});
