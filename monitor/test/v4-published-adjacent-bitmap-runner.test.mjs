import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../v4-published-adjacent-bitmap.mjs';
import {mockTransport,readVerifiedEvidence,validateAdjacentBitmapScope,verifyPrecedingAdjacentBitmap} from '../v4-published-adjacent-bitmap-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-v4-published-cycle-only';
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../v4-published-adjacent-bitmap-runner.mjs',import.meta.url));
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,o)=>{const q=JSON.parse(o.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.requests[0])};
};
test('7 exact adjacent bitmap reads, two anchored headers and independently reconstructed target/calldata inventory',()=>{
 const m=buildManifest();assert.equal(m.requests.length,7);assert.equal(m.limits.maxOriginReads,7);assert.equal(m.startUtc,START);assert.equal(m.endUtc,END);assert.equal(validateAdjacentBitmapScope(m),true);
 assert.deepEqual(m.requests.map(r=>r.id),Array.from({length:7},(_,i)=>i+1));
 for(const mutate of [x=>x.requests.find(r=>r.role==='tick_bitmap').params[0].data='0x'+'1'.repeat(72),x=>x.requests.find(r=>r.role==='tick_bitmap').params[0].to='0x'+'1'.repeat(40),x=>x.requests.find(r=>r.role==='tick_bitmap').params[1]='0x'+'1'.repeat(64),x=>x.requests[1].params[0]='0x1']){const bad=structuredClone(m);mutate(bad);assert.equal(validateAdjacentBitmapScope(bad),false);}
});
test('immutable manifest and dedicated endpoint; arbitrary requests and caller toJSON never sent',async()=>{
 const m=buildManifest(),fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 const bad=structuredClone(m);bad.requests[0].method='eth_sendRawTransaction';assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
 const x=setup();Object.defineProperty(x.q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});await x.rpc(x.q);assert.deepEqual(x.calls,[wire(m.requests[0])]);
 x.c.advance(545);await assert.rejects(x.rpc({jsonrpc:'2.0',id:2,method:'eth_call',params:[]}),/fixed_scope_refused/);assert.equal(x.calls.length,1);
});
test('actual archived parent/event headers and full 7 mock reads, fixed getter no arbitrary state query',async()=>{
 const m=buildManifest(),c=clock(),calls=[],prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-published-cycle-state-result.json.gz',import.meta.url))));
 const headers={parent:prior.journal.find(r=>r.role==='parent_pre').result,event:prior.journal.find(r=>r.role==='event_pre').result};
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,q.id===1?'0x2105':q.method==='eth_getBlockByNumber'?headers[q.params[0]===m.heads.parent.numberHex?'parent':'event']:'0x'+'0'.repeat(63)+'1');}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});assert.equal(a.requests,7);assert.equal(a.failure,null);assert.equal(a.projection.reconciledRows,2);assert.equal(a.projection.fixture,true);assert.equal(calls.length,7);
 c.advance(545);await assert.rejects(rpc(wire(m.requests[0])),/fixed_scope_refused/);
});
test('deadline, pace, preflight and response cap redaction guards',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/);}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
 const key='fixture-v4-published-cycle-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let i=0;const {rpc,q}=setup({fetcher:async()=>{i++;return raw()}});await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(i,1);
 }
});
test('mock 429 retained partial replay by compressed and raw hashes, no actual provider',async()=>{
 const m=buildManifest(),c=clock(),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{calls.push(JSON.parse(o.body));return new Response('fixture-v4-published-cycle-only',{status:429})}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});assert.equal(a.failure.reason,'http_429');assert.equal(a.requests,1);assert.equal(calls.length,1);
 const dir=mkdtempSync(join(tmpdir(),'v4-cycle-mock-'));
 try{const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('offline manifest and exact preceding published actual11 terminal replay gate',()=>{
 const r=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:20000});assert.equal(r.status,0,r.stderr.toString());assert.ok(r.stdout.equals(bytes(buildManifest())));
 const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-published-bitmap-result.json.gz',import.meta.url))));
 assert.throws(()=>verifyPrecedingAdjacentBitmap(Date.parse(a.finishedAt)+534),/bitmap_overlap_or_pace/);
 const p=verifyPrecedingAdjacentBitmap(Date.parse(a.finishedAt)+535);assert.equal(p.requests,11);assert.equal(p.finishedAt,a.finishedAt);
});
