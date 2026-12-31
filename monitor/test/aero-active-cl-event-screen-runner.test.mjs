import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
import {buildManifest,observe,bytes,sha,journalBytes,START,END} from '../aero-active-cl-event-screen.mjs';
import {mockTransport,readVerifiedEvidence,materializeParentTemplate,inspectHeaderBinding,validateFixedScope,verifyPrecedingEventLanes} from '../aero-active-cl-event-screen-runner.mjs';
const endpoint='https://base-mainnet.g.alchemy.com/v2/fixture-event-screen-only';
const EVENT_HASH='0xe892439d850f2a7aed242fe84fef5d157607c66ec44e1eea7cc59517d8aa90a0';
const TX=['0x09632cd1bff0d462a3b91381e81e814af746c3f3bdeddb54b27fa3331179b6ea','0x084c24ed49be3db46654c50bb537f3953440f3d2d0140e7f1056b60ccd829ba2'];
const clock=(start=Date.parse(START)+1000)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}}};
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const frame=(q,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}));
const script=fileURLToPath(new URL('../aero-active-cl-event-screen-runner.mjs',import.meta.url));
const setup=({fetcher,now}={})=>{
 const m=buildManifest(),c=clock(),calls=[];
 const f=fetcher||((_,options)=>{const q=JSON.parse(options.body);calls.push(q);return Promise.resolve(frame(q,'0x2105'));});
 return {m,c,calls,rpc:mockTransport(endpoint,m,{fetcher:f,now:now||c.now}),q:wire(m.requests[0])};
};
const priorHeader=()=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-event-census-result.json.gz',import.meta.url)))).journal.find(r=>r.role==='first_pre').result;

test('fixed 85 origin scope: event/parent and exact two transaction+receipt IDs, two 38-read state cohorts',()=>{
 const m=buildManifest();assert.equal(m.requests.length,85);assert.equal(m.limits.maxOriginReads,85);assert.equal(m.startUtc,START);assert.equal(m.endUtc,END);
 assert.deepEqual(m.requests.map(r=>r.id),Array.from({length:85},(_,i)=>i+1));
 assert.deepEqual(m.requests.slice(0,7).map(r=>r.method),['eth_chainId','eth_getBlockByNumber','eth_getBlockByNumber','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getTransactionByHash','eth_getTransactionReceipt']);
 assert.deepEqual(m.requests.slice(3,7).map(r=>r.params[0]),[TX[0],TX[0],TX[1],TX[1]]);
 assert.equal(BigInt(m.requests[1].params[0]),77556242n);assert.equal(BigInt(m.requests[2].params[0]),77556241n);
 assert.deepEqual(m.requests.slice(-2).map(r=>BigInt(r.params[0])),[77556242n,77556241n]);
 for(const r of m.requests.slice(7,45)){assert.equal(r.headRole,'parent');assert.equal(r.params[1],'$parentHash');}
 for(const r of m.requests.slice(45,83)){assert.equal(r.headRole,'event');assert.equal(r.params[1],EVENT_HASH);}
});
test('independent static scope rejects unknown target, selector, altered parent block-fee argument and extra transaction ID',()=>{
 const m=buildManifest();assert.equal(validateFixedScope(m),true);
 for(const change of [
  x=>{x.requests[7].params[0]='0x'+'1'.repeat(40)},
  x=>{const r=x.requests.find(r=>r.role==='slot0');r.params[0].data='0x12345678'},
  x=>{const r=x.requests.find(r=>r.role==='block_fee'&&r.headRole==='parent');r.params[0].data=r.params[0].data.slice(0,-1)+(r.params[0].data.endsWith('1')?'2':'1')},
  x=>{x.requests[3].params[0]='0x'+'2'.repeat(64)},
  x=>{x.requests[7].params[1]=EVENT_HASH},
  x=>{x.selectedEvents[0].transactionHash=TX[1]},
  x=>{x.selectedEvents[1].logIndex='6'}
 ]){const bad=structuredClone(m);change(bad);assert.equal(validateFixedScope(bad),false);}
});
test('pure independent reconstructed parent binding, exact one-slot substitution and no template mutation',()=>{
 // Synthetic coherent headers: these are not observations and can never
 // pass the actual transport's frozen event hash.
 const parent=structuredClone(priorHeader());parent.number='0x123';parent.hash=reconstructHeaderHash(parent);
 const event=structuredClone(parent);event.number='0x124';event.parentHash=parent.hash;event.timestamp='0x'+(BigInt(parent.timestamp)+1n).toString(16);event.hash=reconstructHeaderHash(event);
 const expected={eventHash:event.hash,eventNumber:event.number,parentNumber:parent.number};
 assert.equal(inspectHeaderBinding(event,parent,expected),parent.hash);
 assert.equal(inspectHeaderBinding({...event,parentHash:'0x'+'1'.repeat(64)},parent,expected),null);
 assert.equal(inspectHeaderBinding(event,{...parent,gasUsed:'0x0'},expected),null);
 assert.equal(inspectHeaderBinding(event,parent,{...expected,eventHash:EVENT_HASH}),null);
 assert.equal(inspectHeaderBinding(event,parent,{...expected,parentNumber:'0x122'}),null);
 const m=buildManifest(),s=m.requests.find(r=>r.params[1]==='$parentHash'),x=materializeParentTemplate(s,parent.hash);
 const expectedWire=structuredClone(s);expectedWire.params[1]=parent.hash;
 assert.deepEqual(x,expectedWire);assert.equal(s.params[1],'$parentHash');
 assert.throws(()=>materializeParentTemplate(s,null),/parent_binding_unverified/);
 assert.throws(()=>materializeParentTemplate({...s,method:'eth_sendRawTransaction'},parent.hash),/parent_binding_unverified/);
 assert.deepEqual(materializeParentTemplate(m.requests[45],parent.hash),m.requests[45]);
});
test('immutable manifest and canonical dedicated endpoint only',()=>{
 const m=buildManifest(),fetcher=()=>assert.fail('origin called');
 for(const u of ['http://base-mainnet.g.alchemy.com/v2/key','https://mainnet.base.org','https://base-mainnet.g.alchemy.com/v2/key?x=y','https://base-mainnet.g.alchemy.com:443/v2/key'])
  assert.throws(()=>mockTransport(u,m,{fetcher}),/dedicated_endpoint_required/);
 const bad=structuredClone(m);bad.requests[0].method='eth_sendRawTransaction';
 assert.throws(()=>mockTransport(endpoint,bad,{fetcher}),/transport_manifest_changed/);
});
test('malformed or unrelated event header remains contrary evidence and stops before parent read',async()=>{
 const m=buildManifest(),c=clock(),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{const q=JSON.parse(o.body);calls.push(q);return frame(q,q.id===1?'0x2105':priorHeader());}});
 const q=wire(m.requests[0]);Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction',params:['not sent']})});
 const r=await rpc(q);r.result='0x1';c.advance(545);await rpc(wire(m.requests[1]));c.advance(545);
 await assert.rejects(rpc(wire(m.requests[2])),/fixed_scope_refused/);assert.deepEqual(calls,m.requests.slice(0,2).map(wire));
});
test('start/deadline/pace and pre-fetch checks withhold origins',async()=>{
 for(const start of [Date.parse(START)-1,Date.parse(END)]){const c=clock(start),{rpc,q}=setup({now:c.now,fetcher:()=>assert.fail('outside window')});await assert.rejects(rpc(q),/start_window_closed/);}
 const x=setup();await x.rpc(x.q);x.c.advance(534);await assert.rejects(x.rpc(wire(x.m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
 const y=setup();await y.rpc(y.q);y.c.advance(180000);await assert.rejects(y.rpc(wire(y.m.requests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
 let n=0;const {rpc,q}=setup({now:()=>Date.parse(START)+1000+(++n===1?0:12000),fetcher:()=>assert.fail('preflight expired')});await assert.rejects(rpc(q),/transport_time_budget/);
});
test('response caps, escaped credentials and provider errors fail closed without retry',async()=>{
 const key='fixture-event-screen-only',escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 for(const [raw,reason] of [[()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}'),'credential_echo_refused'],[()=>new Response('x'.repeat(600001)),'response_too_large'],[()=>new Response('{bad json}'),'malformed_json'],[()=>new Response('unavailable',{status:429}),'http_429']]){
  let n=0;const {rpc,q}=setup({fetcher:async()=>{n++;return raw()}});
  await assert.rejects(rpc(q),e=>{assert.equal(e.safeCode,reason);assert.ok(!String(e.message).includes(key));return true});
  await assert.rejects(rpc(q),/fixed_scope_refused/);assert.equal(n,1);
 }
});
test('concurrent pending origin cannot be revived after duplicate attempt',async()=>{
 let unblock,called=0;const {rpc,q}=setup({fetcher:()=>{called++;return new Promise(r=>{unblock=r})}});
 const p=rpc(q);await assert.rejects(rpc(q),/fixed_scope_refused/);unblock(frame(q,'0x2105'));await assert.rejects(p,/fixed_scope_refused/);assert.equal(called,1);
});
test('integrated mock 429 partial archive replay by compressed/raw hashes (no actual event)',async()=>{
 const m=buildManifest(),c=clock(),calls=[];
 const rpc=mockTransport(endpoint,m,{now:c.now,fetcher:async(_u,o)=>{calls.push(JSON.parse(o.body));return new Response('fixture-event-screen-only',{status:429})}});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:c.now,wait:c.wait,fixture:true});
 assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.failure.reason,'http_429');assert.equal(a.requests,1);assert.equal(calls.length,1);assert.ok(!bytes(a).includes('fixture-event-screen-only'));
 const dir=mkdtempSync(join(tmpdir(),'event-screen-mock-'));
 try{
  const rb=bytes(a),jb=journalBytes(a.journal),rg=gzipSync(rb),jg=gzipSync(jb),rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');
  writeFileSync(rp,rg);writeFileSync(jp,jg);assert.deepEqual(readVerifiedEvidence(rp,sha(rg),sha(rb),jp,sha(jg),sha(jb)),a);
  assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(rb),jp,sha(jg),sha(jb)),/gzip_digest/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('offline manifest exact CLI bytes, malformed replay fails without provider',()=>{
 const r=spawnSync(process.execPath,[script,'--manifest'],{env:{},timeout:20000});assert.equal(r.status,0,r.stderr.toString());assert.ok(r.stdout.equals(bytes(buildManifest())));
 const p=spawnSync(process.execPath,[script,'--replay','invalid','invalid','invalid','invalid'],{env:{},timeout:20000});assert.equal(p.status,1);
});
test('exact prior actual lowfee terminal and recursively pinned earlier evidence; 534/535ms gate',()=>{
 const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-weth-usdc-lowfee-control-state-result.json.gz',import.meta.url))));
 assert.throws(()=>verifyPrecedingEventLanes(Date.parse(a.finishedAt)+534),/control_overlap_or_pace/);
 const p=verifyPrecedingEventLanes(Date.parse(a.finishedAt)+535);
 assert.equal(p.lowfeeControlRequests,26);assert.equal(p.finishedAt,a.finishedAt);assert.equal(p.feeAwareRequests,119);
});
