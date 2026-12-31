import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildManifest,observe,bytes,sha,journalBytes,START,END,reconstructPublishedHeaderHash} from '../base-published-arb-cases.mjs';
import {mockTransport,readVerifiedEvidence,validatePublishedScope,matchPublishedPair,derivePublishedHeads,verifyPrecedingPublishedLanes} from '../base-published-arb-cases-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-published-case-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const script=fileURLToPath(new URL('../base-published-arb-cases-runner.mjs',import.meta.url));
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,o)=>{const q=JSON.parse(o.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.requests[0])};
};
const qhex=n=>'0x'+BigInt(n).toString(16),zeroBloom='0x'+'0'.repeat(512);
const fixtureHeader=()=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-event-census-result.json.gz',import.meta.url)))).journal.find(r=>r.role==='first_pre').result;
function makeFixtures(m,n=11){
 const cases=m.cases.map(c=>c.transactionHash),heads=Array.from({length:n},(_,i)=>{
  const h=structuredClone(fixtureHeader());h.number=qhex(77500000+i);h.transactions=cases.filter((_,j)=>j%n===i);
  h.timestamp=qhex(BigInt(h.timestamp)+BigInt(i));h.logsBloom=zeroBloom;
  // Explicit synthetic historical-compatible RLP fixture, not a chain header.
  // Alternate 20/21 field suffix shape; no independent trie proof implied.
  if(i%2===0)delete h.requestsHash;
  h.hash=reconstructPublishedHeaderHash(h);return h;
 });
 const txs=cases.map((id,i)=>{const h=heads[i%n];return {hash:id,blockHash:h.hash,blockNumber:h.number,transactionIndex:qhex(h.transactions.indexOf(id)),from:'0x'+'1'.repeat(40),to:'0x'+'2'.repeat(40)};});
 const receipts=txs.map((t,i)=>({transactionHash:t.hash,blockHash:t.blockHash,blockNumber:t.blockNumber,transactionIndex:t.transactionIndex,from:t.from,to:t.to,status:i%2?'0x0':'0x1',gasUsed:'0x5208',effectiveGasPrice:'0x1',logsBloom:zeroBloom,logs:[]}));
 const result=q=>{if(q.method==='eth_chainId')return '0x2105';if(q.method==='eth_getTransactionByHash')return txs.find(t=>t.hash===q.params[0]);if(q.method==='eth_getTransactionReceipt')return receipts.find(t=>t.transactionHash===q.params[0]);if(q.method==='eth_getBlockByNumber')return heads.find(h=>h.number===q.params[0]);assert.fail('unknown mock request');};
 return {heads,txs,receipts,result};
}
test('fixed 11 witness case IDs and 23 static pair requests, no arbitrary read methods',()=>{
 const m=buildManifest();assert.equal(m.requests.length,23);assert.equal(m.cases.length,11);assert.equal(m.limits.maxOriginReads,45);assert.equal(m.startUtc,START);assert.equal(m.endUtc,END);assert.equal(validatePublishedScope(m),true);
 assert.deepEqual(m.requests.slice(1).filter((_,i)=>i%2===0).map(r=>r.params[0]),m.cases.map(c=>c.transactionHash));
 for(const edit of [x=>x.requests[1].params[0]='0x'+'1'.repeat(64),x=>x.requests[2].method='eth_call',x=>x.cases.reverse()]){const bad=structuredClone(m);edit(bad);assert.equal(validatePublishedScope(bad),false);}
});
test('independent pair binding and unique first-occurrence head derivation reject conflicts',()=>{
 const m=buildManifest(),f=makeFixtures(m,3),pairs=f.txs.map((t,i)=>matchPublishedPair(t.hash,t,f.receipts[i]));
 assert.equal(pairs.length,11);assert.ok(pairs.every(Boolean));assert.deepEqual(derivePublishedHeads(pairs).map(h=>h.number),f.heads.map(h=>h.number));
 assert.equal(matchPublishedPair(f.txs[0].hash,f.txs[0],{...f.receipts[0],blockHash:'0x'+'3'.repeat(64)}),null);
 assert.equal(matchPublishedPair(f.txs[1].hash,f.txs[1],{...f.receipts[1],status:'0x0',logs:[{address:'0x'+'4'.repeat(40)}]}),null);
 assert.equal(derivePublishedHeads([...pairs.slice(0,2),{...pairs[2],blockNumber:pairs[0].blockNumber}]),null);
 assert.equal(derivePublishedHeads([...pairs.slice(0,2),{...pairs[2],blockHash:pairs[0].blockHash}]),null);
 assert.equal(derivePublishedHeads([...pairs.slice(0,2),{...pairs[0],transactionHash:pairs[2].transactionHash}]),null);
});
test('immutable manifest and canonical dedicated endpoint only',()=>{
 const m=buildManifest(),fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 const bad=structuredClone(m);bad.requests[0].method='eth_sendRawTransaction';assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
});
test('dynamic headers use only matched exact numbered groups; arbitrary header refused before fetch',async()=>{
 const m=buildManifest(),c=clock(),f=makeFixtures(m,3),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,f.result(q));}});
 for(const s of m.requests){await rpc(wire(s));c.advance(545);}
 await assert.rejects(rpc({jsonrpc:'2.0',id:24,method:'eth_getBlockByNumber',params:['0x1',false]}),/fixed_scope_refused/);
 assert.equal(calls.length,23);
});
test('start/deadline/pace and pre-fetch time checks withhold origins',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/);}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
 const y=setup();await y.rpc(y.q);y.c.advance(180000);await assert.rejects(y.rpc(wire(y.m.requests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
});
test('response caps, escaped credentials and provider errors fail closed without retry',async()=>{
 const key='fixture-published-case-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('{bad json}'),'malformed_json'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let n=0;const {rpc,q}=setup({fetcher:async()=>{n++;return raw()}});
  await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});
  await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
 }
});
test('full 45 and 25 synthetic origins, deterministic unique groups and exact terminal rechecks',async()=>{
 for(const count of [11,1]){
  const m=buildManifest(),c=clock(),f=makeFixtures(m,count),calls=[];
  const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,f.result(q));}});
  const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});
  assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.failure,null,JSON.stringify(a.failure));assert.equal(a.requests,23+2*count);
  assert.deepEqual(calls,a.journal.map(wire));assert.deepEqual(calls.slice(23).map(q=>q.params[0]),[...f.heads,...f.heads].map(h=>h.number));
  const dir=mkdtempSync(join(tmpdir(),'published-case-mock-'));
  try{const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);}finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test('contrary tx/receipt retained and no header or retry sent',async()=>{
 const m=buildManifest(),c=clock(),f=makeFixtures(m),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);const r=f.result(q);return frame(q,q.id===3?{...r,blockHash:'0x'+'3'.repeat(64)}:r);}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});assert.ok(a.failure);assert.equal(a.requests,3);assert.equal(calls.length,3);assert.equal(a.projection,null);
 c.advance(545);await assert.rejects(rpc(wire(m.requests[3])),/fixed_scope_refused/);
});
test('offline manifest exact CLI bytes and prior actual event85 pacing gate',()=>{
 const r=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:20000});assert.equal(r.status,0,r.stderr.toString());assert.ok(r.stdout.equals(bytes(buildManifest())));
 const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-active-cl-event-screen-result.json.gz',import.meta.url))));
 assert.throws(()=>verifyPrecedingPublishedLanes(Date.parse(a.finishedAt)+534),/event_overlap_or_pace/);
 const p=verifyPrecedingPublishedLanes(Date.parse(a.finishedAt)+535);assert.equal(p.eventScreenRequests,85);assert.equal(p.finishedAt,a.finishedAt);
});

test('reverted receipt with retained logs cannot authorize a header or another pair',async()=>{
 const m=buildManifest(),c=clock(),f=makeFixtures(m),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);const r=f.result(q);return frame(q,q.id===3?{...r,status:'0x0',logs:[{address:'0x'+'4'.repeat(40)}]}:r);}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});
 assert.ok(a.failure);assert.equal(a.requests,3);assert.equal(calls.length,3);assert.equal(a.projection,null);
 c.advance(545);await assert.rejects(rpc(wire(m.requests[3])),/fixed_scope_refused/);
});
