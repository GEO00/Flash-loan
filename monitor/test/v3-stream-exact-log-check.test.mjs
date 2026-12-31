import test from 'node:test';
import assert from 'node:assert/strict';
import {readVerifiedEvidence} from '../v3-weth-event.mjs';
import {acquireExactLogs,replayExactLogs,compareStreamReceipts,makeScopedTransport} from '../v3-stream-exact-log-check.mjs';
const source=await readVerifiedEvidence(),blocks=source.blocks.slice(0,6);
const declaration={schemaVersion:1,provider:'alchemy_base_mainnet_api_key',chainId:8453,streamRawSHA256:'a'.repeat(64),streamDeclarationSHA256:'b'.repeat(64),addresses:source.journal[2].params[0].address,selection:'first_six_contiguous_heads_after_both_acks_no_replacement',maxRequests:19,paceMs:520,minRecordedGapMs:500,maxResponseBytes:600000,timeoutMs:12000,blocks:blocks.map(b=>b.head),currentVerified:false,executable:false};
const raw=source.journal.slice(0,19);
async function fixture(){
 let i=0,journalClock=Date.parse('2026-12-31T00:00:00Z');
 return acquireExactLogs(declaration,async r=>{const expected=raw[i++];assert.deepEqual([r.id,r.method,r.params],[expected.id,expected.method,expected.params]);journalClock+=1;return expected.result;},{wait:async ms=>{journalClock+=ms},now:()=>journalClock});
}
test('SYNTHETIC replay transport reuses actual first six WETH historical receipt bytes without network',async()=>{
 const a=await fixture();assert.equal(a.status,'observed');assert.equal(a.requests,19);assert.equal(a.blocks.length,6);
 assert.deepEqual(a.blocks.map(b=>b.logCount),blocks.map(b=>b.logCount));
 assert.equal((await replayExactLogs(declaration,a,a.journal)).status,'observed');
 assert.equal(a.currentVerified,false);assert.equal(a.executable,false);
});
test('one scope mutation, journal gap, changed header, or extra network method fails closed',async()=>{
 const a=await fixture(),bad=structuredClone(a);bad.journal[1].startedAt=bad.journal[0].finishedAt;
 await assert.rejects(()=>replayExactLogs(declaration,bad,bad.journal),/replay_mismatch/);
 const d=structuredClone(declaration);d.blocks[2].parentHash='0x'+'a'.repeat(64);await assert.rejects(()=>fixtureWith(d),/head_not_contiguous/);
 const p=makeScopedTransport(declaration,'https://base-mainnet.g.alchemy.com/v2/fake');
 await assert.rejects(()=>p({jsonrpc:'2.0',id:2,method:'eth_sendRawTransaction',params:['0x']}),/fixed_scope_refused/);
 async function fixtureWith(d){return acquireExactLogs(d,async()=>{throw Error('no_network')},{wait:async()=>{}});}
});
test('SYNTHETIC notification permutations over actual log bytes: exact, before-head, missing duplicate extra removed',async()=>{
 const a=await fixture();
 const streamHeads=blocks.map((b,i)=>({head:b.head,elapsedMs:1000+i*200}));
 const streamLogs=blocks.flatMap((b,i)=>b.logs.map(l=>({log:l,elapsedMs:995+i*200})));
 const compare=(logs=streamLogs)=>compareStreamReceipts({declaration,exactArchive:a,streamLogs:logs,streamHeads});
 const out=compare();assert.equal(out.exactObservedAgreementBlocks,6);assert.equal(out.expectedLogCount,out.matchingLogCount);
 assert.ok(out.rows.flatMap(r=>r.matched).every(r=>r.logMinusHeadReceiptMs===-5));assert.equal(out.providerCompletenessProven,false);
 assert.ok(compare(streamLogs.slice(1)).rows[0].missing.length>0);
 assert.ok(compare([...streamLogs,streamLogs[0]]).rows[0].duplicates.length>0);
 const removed=structuredClone(streamLogs);removed[0].log.removed=true;assert.ok(compare(removed).rows[0].removed.length>0);
 const extras=structuredClone(streamLogs);extras.push({log:{...streamLogs[0].log,logIndex:'0xffff'},elapsedMs:1001});assert.ok(compare(extras).rows[0].extras.length>0);
});
test('transport refuses in-scope request attempted at wrong sequence position without making a network call',async()=>{
 const rpc=makeScopedTransport(declaration,'https://base-mainnet.g.alchemy.com/v2/fake');
 await assert.rejects(()=>rpc({jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['0x'+BigInt(declaration.blocks[0].number).toString(16),false]}),/fixed_scope_refused/);
 await assert.rejects(()=>rpc({jsonrpc:'2.0',id:1,method:'eth_getLogs',params:[{blockHash:declaration.blocks[0].hash,address:declaration.addresses}]}),/fixed_scope_refused/);
});
