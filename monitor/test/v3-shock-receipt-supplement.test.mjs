import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {normalizeHead} from '../canonical-head-sample.mjs';
import {receiptBloom} from '../v3-shock-transaction-receipts.mjs';
import {checkReceiptAgainstReportedBlock,verifyPinnedReceiptSupplement} from '../v3-shock-receipt-supplement.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const base=new URL('../../docs/evidence/',import.meta.url);
function fixture(){
 const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-v3-shock-transaction-receipts-result.json.gz',base))));
 const header=a.journal.find(r=>r.role==='event_pre').result,receipt=a.journal.find(r=>r.role==='receipt').result;
 const expectedHead=normalizeHead(header),expectedTransaction={hash:receipt.transactionHash,index:BigInt(receipt.transactionIndex).toString()};
 return {header,receipt,expectedHead:{number:expectedHead.number,hash:expectedHead.hash,parentHash:expectedHead.parentHash,timestampSeconds:expectedHead.timestampSeconds},expectedTransaction};
}
test('synthetic mutations of retained receipt/header reject mismatched selected transaction list, header and bloom subset',()=>{
 const f=fixture();assert.equal(checkReceiptAgainstReportedBlock(f).status,'provider_reported_membership_and_bloom_consistent');
 const changed=structuredClone(f);changed.header.transactions[Number(changed.expectedTransaction.index)]='0x'+'f'.repeat(64);
 assert.equal(checkReceiptAgainstReportedBlock(changed).reason,'reported_transaction_index_hash_mismatch');
 const badHeader=structuredClone(f);badHeader.header.logsBloom='0x'+'00'.repeat(256);assert.equal(checkReceiptAgainstReportedBlock(badHeader).reason,'canonical_header_mismatch');
 const badBloom=structuredClone(f);let found=false;
 for(let j=1;j<300;j++){
  const l={address:'0x'+j.toString(16).padStart(40,'0'),topics:['0x'+j.toString(16).padStart(64,'0')]};
  badBloom.receipt.logs=[...f.receipt.logs,l];badBloom.receipt.logsBloom=receiptBloom(badBloom.receipt.logs);
  if((BigInt(badBloom.receipt.logsBloom)&~BigInt(f.header.logsBloom))!==0n){found=true;break;}
 }
 assert.ok(found);assert.equal(checkReceiptAgainstReportedBlock(badBloom).reason,'receipt_bloom_not_subset_of_block');
});
test('synthetic unrelated list mutation illustrates why selected provider consistency cannot establish full transactionsRoot',()=>{
 const f=fixture(),changed=structuredClone(f),i=Number(f.expectedTransaction.index)===0?1:0;
 changed.header.transactions[i]='0x'+'f'.repeat(64);
 const r=checkReceiptAgainstReportedBlock(changed);assert.equal(r.status,'provider_reported_membership_and_bloom_consistent');assert.equal(r.transactionRootProven,false);assert.equal(r.receiptRootProven,false);assert.equal(r.providerCompletenessProven,false);
});
test('actual pinned receipt and header archives replay all 8 selected observations against consistent provider hash lists',async()=>{
 const b=readFileSync(new URL('base-2026-12-31-v3-shock-receipt-supplement.json',base));assert.equal(sha(b),'157190cbeffc0750ddb6608e5df96783a55a441075e00ad678ce65bb0a7523c4');const r=await verifyPinnedReceiptSupplement();assert.deepEqual(r,JSON.parse(b));assert.deepEqual(r.coverage,{plannedRows:8,retainedRows:8,matched:8,mismatch:0,withheld:0});assert.deepEqual(r.blocks.map(b=>[b.head.number,b.reportedTransactionCount,b.matchingHeaderHashLists,b.checksMatched]),[['77511951',210,4,3],['77511964',167,4,5]]);
 assert.equal(r.transactionRootProven,false);assert.equal(r.receiptRootProven,false);assert.equal(r.providerCompletenessProven,false);assert.equal(r.currentVerified,false);assert.equal(r.executable,false);
});
