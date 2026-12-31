import test from 'node:test';
import assert from 'node:assert/strict';
import {D,validateWord,acquire,replay,transport} from '../v3-local-state.mjs';
test('negative bitmap word stays signed, zero liquidityNet initialized is valid',()=>{
 const result=validateWord(-1,1n,1n<<255n,[[-1n,0n,1n]]);assert.equal(result.ticks[0].tick,'-1');assert.equal(result.bitmap,'0x8'+'0'.repeat(63));
});
test('wrong/missing/duplicate bitmap row fails closed',()=>{
 assert.throws(()=>validateWord(-1,1n,1n,[]),/bitmap_incomplete/);
 assert.throws(()=>validateWord(-1,1n,1n,[[0n,1n,1n]]),/wrong_word/);
 assert.throws(()=>validateWord(-1,1n,1n,[[-256n,0n,1n],[-256n,0n,1n]]),/duplicate_tick/);
 assert.throws(()=>validateWord(-1,1n,1n,[[-256n,2n,1n]]),/tick_invalid/);
 assert.throws(()=>validateWord(-1,2n,1n,[[-511n,0n,1n]]),/tick_invalid/);
});
test('failure stops on first attempt, no replacement/fallback and replay works',async()=>{
 let calls=0;const archive=await acquire(async()=>{calls++;throw Object.assign(Error('ignored'),{safeCode:'http_429'});},{wait:async()=>{}});
 assert.equal(calls,1);assert.equal(archive.requests,1);assert.deepEqual(archive.snapshots,[]);assert.equal(archive.failure.reason,'http_429');await replay(archive);
});
test('wrong chain stops before any header',async()=>{
 const result=await acquire(async()=> '0x1',{wait:async()=>{}});assert.equal(result.requests,1);assert.equal(result.failure.reason,'wrong_chain');
});
test('frozen plan and provider hostname restriction',()=>{
 assert.equal(D.blocks.length,3);assert.deepEqual(D.bitmapWords,[-1,0]);assert.equal(D.maxReads,110);assert.throws(()=>transport('https://example.com/v2/test'),/dedicated_required/);assert.throws(()=>transport('https://base-mainnet.g.alchemy.com/v2/test?x=1'),/dedicated_required/);
});
import {readFileSync} from 'node:fs';
import {normalizeArchive,readPinnedV3State} from '../v3-local-state-normalize.mjs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const evidenceFile=name=>new URL('../../docs/evidence/base-2026-12-31-v3-local-state-'+name,import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=gunzipSync(readFileSync(evidenceFile('result.json.gz')),{maxOutputLength:2*1024*1024});
const actual=JSON.parse(raw);
test('actual fixed historical journal independently reconstructs every completed snapshot',async()=>{
 const journalRaw=gunzipSync(readFileSync(evidenceFile('journal.jsonl.gz')),{maxOutputLength:2*1024*1024});
 assert.equal(sha(raw),'a7517f2e2277513bb5c51da663a6864dcd0072d6edf497e3805c9218e27fa886');
 assert.equal(sha(journalRaw),'9fec388b350b0ce03a7ee089a96846f939b93520b91e152ece8063690458fd16');
 const journal=journalRaw.toString('utf8').trim().split('\n').map(JSON.parse);
 assert.equal((await readPinnedV3State()).snapshots.length,6);
 assert.deepEqual(actual.journal,journal);assert.equal(actual.requests,103);assert.equal(actual.snapshots.length,3);assert.equal(actual.status,'observed');
 await replay(actual);const normalization=await normalizeArchive(actual);const saved=JSON.parse(readFileSync(evidenceFile('normalized.json')));delete saved.rawArchiveSHA256;assert.deepEqual(normalization,saved);assert.equal(saved.snapshots.length,6);assert.equal(saved.executable,false);
});
test('actual replay rejects changed request, pacing and projected state',async()=>{
 for(const modify of [a=>{a.journal[2].params[1]='latest';},a=>{a.journal[2].startedAt=a.journal[1].finishedAt;},a=>{a.snapshots[0].pools[0].liquidity='1';}]){
 const altered=structuredClone(actual);modify(altered);await assert.rejects(()=>replay(altered));
 }
});

test('state transport refuses arbitrary RPC method, target, block or calldata without network',async()=>{
 const rpc=transport('https://base-mainnet.g.alchemy.com/v2/synthetic-key');
 for(const [method,params] of [['eth_sendTransaction',[]],['eth_getBlockByNumber',['latest',false]],['eth_getCode',['0x'+'11'.repeat(20),D.blocks[0].hash]],['eth_call',[{to:D.pools[0].pool,data:'0x1234'},D.blocks[0].hash]],['eth_call',[{to:D.pools[0].pool,data:'0x1234',value:'0x1'},D.blocks[0].hash]]]){
  await assert.rejects(rpc({jsonrpc:'2.0',id:1,method,params}),/fixed_read_scope_refused/);
 }
});
