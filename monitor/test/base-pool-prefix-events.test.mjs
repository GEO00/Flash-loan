import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {buildManifest,observe,replay,projectLogs,bytes,sha,journalBytes,START} from '../base-pool-prefix-events.mjs';
import {mockTransport,readVerifiedEvidence} from '../base-pool-prefix-events-runner.mjs';
const ref=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-published-arb-cases-result.json.gz',import.meta.url))));
const tx='0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17';
const header=ref.journal.find(r=>r.method==='eth_getBlockByNumber'&&r.result?.transactions?.[190]===tx).result;
const logs=ref.journal.find(r=>r.role==='receipt'&&r.result.transactionHash===tx).result.logs.slice(0,2);
const m=buildManifest(),approvedSHA=sha(bytes(m));
const clock=()=>{let t=Date.parse(START)+10000;return {now:()=>t,wait:async ms=>{t+=ms},tick:(ms=1)=>{t+=ms}}};
function fake(result,mutate){return async q=>{const r=mutate?mutate(q):result[q.id-1];return {kind:'result',result:structuredClone(r)}}}

test('fixed exact hash and wildcard event scope, four reads only',()=>{
 assert.deepEqual(m.requests.map(r=>r.method),['eth_chainId','eth_getBlockByNumber','eth_getLogs','eth_getBlockByNumber']);
 assert.deepEqual(m.requests[2].params,[{blockHash:header.hash,address:logs[0].address,topics:[null,m.poolKeys.map(k=>k.poolId)]}]);assert.equal(m.limits.maxOriginReads,4);
});
test('actual target rows exact decode, fixture-only mock acquisition and replay',async()=>{
 const c=clock();let count=0;const result=await observe(async q=>{count++;c.tick(10);return fake(['0x2105',header,logs,header])(q)},{m,approvedSHA,...c,fixture:true});
 assert.equal(count,4);assert.equal(result.sourceType,'synthetic_transport_fixture');assert.equal(result.projection.fixture,true);
 assert.deepEqual([result.projection.targetRawLogsMatched,result.projection.beforeCount,result.projection.afterCount,result.projection.unknownMatchingEvents],[2,0,0,0]);
 assert.equal(result.projection.rows[0].fields.amount0,'-46040056249115');assert.equal(result.projection.rows[1].fields.amount0,'122875');
 assert.equal(result.transactionBoundaryStateVerified,false);assert.equal(result.providerCompletenessProven,false);assert.deepEqual(replay(result,m),result);
});
test('prior and after logs separated, unknown retained, malformed/reordered metadata refused',()=>{
 const pre={...logs[0],transactionIndex:'0xbd',transactionHash:header.transactions[189],logIndex:'0x1f8',topics:[('0x'+'77'.repeat(32)),logs[0].topics[1]]};
 const post={...logs[0],transactionIndex:'0xbf',transactionHash:header.transactions[191],logIndex:'0x1fc'};
 const r=projectLogs([post,...logs,pre]);assert.deepEqual([r.beforeCount,r.afterCount,r.unknownMatchingEvents],[1,1,1]);assert.equal(r.rows[0].event,'unknown_matching_event');
 assert.throws(()=>projectLogs([...logs,{...pre,transactionHash:tx}]),/log_identity/);
 assert.throws(()=>projectLogs([...logs,{...pre,logIndex:logs[0].logIndex}]),/log_order/);
 assert.throws(()=>projectLogs([logs[0]]),/target_log_mismatch/);
 assert.throws(()=>projectLogs([...logs,{...pre,removed:true}]),/log_identity/);
});
test('unknown or missing exact target row halts before post header; changed post header withholds projection',async()=>{
 let c=clock(),reads=0;let r=await observe(async q=>{reads++;return fake(['0x2105',header,[logs[0]],header])(q)},{m,approvedSHA,...c,fixture:true});
 assert.equal(reads,3);assert.equal(r.failure.reason,'target_log_mismatch');assert.equal(r.projection,null);
 c=clock();r=await observe(fake(['0x2105',header,logs,{...header,timestamp:'0x1'}]),{m,approvedSHA,...c,fixture:true});assert.equal(r.failure.reason,'header_mismatch');assert.equal(r.projection,null);
});
test('transport frozen request order, credential echo rejected and no further origin',async()=>{
 const c=clock();let n=0;const endpoint='https://base-mainnet.g.alchemy.com/v2/TestOnlyKeyNotReal123';
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(url,q)=>{n++;assert.equal(url,endpoint);const req=JSON.parse(q.body);assert.equal(req.method,'eth_chainId');return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'TestOnlyKeyNotReal123'}),{status:200})}});
 const q={jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]};await assert.rejects(rpc(q),/credential_echo_refused/);await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
});

test('injected observer defaults to fixture and actual archive reader refuses fixture evidence',async()=>{
 const c=clock();const a=await observe(fake(['0x2105',header,logs,header]),{m,approvedSHA,...c});
 assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.projection.fixture,true);
 const dir=mkdtempSync(join(tmpdir(),'prefix-fixture-reject-'));
 try{const raw=bytes(a),j=journalBytes(a.journal),z=gzipSync(raw),jz=gzipSync(j),p=join(dir,'result.gz'),jp=join(dir,'journal.gz');writeFileSync(p,z);writeFileSync(jp,jz);
  assert.throws(()=>readVerifiedEvidence(p,sha(z),sha(raw),jp,sha(jz),sha(j)),/actual_source_required/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
