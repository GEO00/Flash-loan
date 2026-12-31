import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildManifest,observe,replay,bytes,sha,journalBytes,validateManagerBinding,START,END,MANAGER,QUOTER,RUNTIME} from '../v4-quoter-identity.mjs';
import {privateTransport} from '../v4-quoter-identity-runner.mjs';

const m=buildManifest(),approvedSHA=sha(bytes(m));
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-hookless-identity-result.json.gz',import.meta.url))));
const head=prior.journal[1].result,managerRuntime=prior.journal.find(r=>r.role==='manager_code').result,managerWord='0x'+'0'.repeat(24)+MANAGER.slice(2);
const clock=(start=Date.parse(START)+1)=>{let t=start;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}};};
const request=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)});
const endpoint='https://base-mainnet.g.alchemy.com/v2/TEST_TOKEN_DO_NOT_USE_123';
const rejectedQuote='0xaa9d21cb';
const codeSha=code=>sha(Buffer.from(code.slice(2),'hex'));
test('six exact immutable historical read origins at fixed block; no quoter method except manager getter',()=>{
 assert.deepEqual(m.requests.map(request),[
  {jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]},
  {jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['0x49f6d33',false]},
  {jsonrpc:'2.0',id:3,method:'eth_getCode',params:[MANAGER,m.anchor.hash]},
  {jsonrpc:'2.0',id:4,method:'eth_getCode',params:[QUOTER,m.anchor.hash]},
  {jsonrpc:'2.0',id:5,method:'eth_call',params:[{to:QUOTER,data:'0xdc4c90d3'},m.anchor.hash]},
  {jsonrpc:'2.0',id:6,method:'eth_getBlockByNumber',params:['0x49f6d33',false]}
 ]);
 assert.equal(m.limits.maxOriginReads,6);assert.equal(m.quoteAttempted,false);
 assert.equal(m.currentVerified,false);assert.equal(m.candidateEligible,false);assert.equal(m.executable,false);
 assert.equal(codeSha(managerRuntime),RUNTIME.manager_code.sha256);
 assert.equal(m.source.prior.resultRawSHA256,'df6e647121b38f9237b3aa8d6ec837fb889a686684f2000b3a394b47ed16789a');
});
test('actual prior manager bytes pass their recheck but wrong Quoter runtime stops before getter',async()=>{
 const c=clock(),seen=[];
 const a=await observe(async q=>{seen.push(q);return ['0x2105',head,managerRuntime,'0x6000'][q.id-1];},{m,approvedSHA,...c});
 assert.equal(a.requests,4);assert.equal(a.status,'partial_or_unavailable');
 assert.deepEqual(a.failure,{role:'quoter_code',reason:'public_verifier_runtime_mismatch'});
 assert.equal(a.projection.runtime.manager_code.runtimeMatchesPublicVerifierArchive,true);
 assert.equal(a.projection.runtime.quoter_code.runtimeMatchesPublicVerifierArchive,false);
 assert.equal(a.projection.managerBinding,false);assert.equal(a.projection.identityComplete,false);
 assert.equal(a.projection.canonicalRecheckMatched,false);assert.equal(a.quoteAttempted,false);
 assert.deepEqual(replay(a),a);assert.deepEqual(seen,m.requests.slice(0,4).map(request));
});
test('wrong chain, header mismatch, malformed header and changed manager byte stop immediately',async()=>{
 const fixtures=[
  {responses:['0x1'],role:'chain',reason:'wrong_chain'},
  {responses:['0x2105',{...head,hash:'0x'+'00'.repeat(32)}],role:'pre_header',reason:'header_identity_mismatch'},
  {responses:['0x2105',{...head,stateRoot:'0x'+'00'.repeat(32)}],role:'pre_header',reason:'header_reconstruction_mismatch'},
  {responses:['0x2105',head,'0x6001'],role:'manager_code',reason:'public_verifier_runtime_mismatch'}
 ];
 for(const f of fixtures){
  let calls=0;const a=await observe(async()=>f.responses[calls++],{m,approvedSHA,...clock()});
  assert.equal(a.requests,f.responses.length);assert.equal(calls,f.responses.length);
  assert.deepEqual(a.failure,{role:f.role,reason:f.reason});assert.equal(a.projection.identityComplete,false);assert.deepEqual(replay(a),a);
 }
});
test('manager binding validator requires only canonical exact address ABI word',()=>{
 assert.equal(validateManagerBinding(managerWord),true);
 for(const raw of ['0x','0x'+'0'.repeat(64),managerWord+'00','0x01'+managerWord.slice(4),managerWord.toUpperCase(),null])assert.throws(()=>validateManagerBinding(raw),/invalid_manager_binding|manager_binding_mismatch/);
});
test('strict replay rejects projection/params/journal timing tamper even when recomputed digest',async()=>{
 const a=await observe(async()=>{throw Object.assign(Error('test secret'),{safeCode:'http_429'});},{m,approvedSHA,...clock()});
 assert.equal(a.failure.reason,'http_429');assert.ok(!JSON.stringify(a).includes('test secret'));
 const fake=structuredClone(a);fake.projection.identityComplete=true;assert.throws(()=>replay(fake),/archive_replay_mismatch/);
 const j=structuredClone(a.journal);j[0].params=['latest'];
 const b={...a,journal:j,journalSHA256:sha(journalBytes(j))};assert.throws(()=>replay(b),/journal_scope/);
 assert.throws(()=>replay(a,m,j),/archive_identity/);
 const t=structuredClone(a.journal);t[0].finishedAt=t[0].startedAt.replace('2026','2027');
 assert.throws(()=>replay({...a,journal:t,journalSHA256:sha(journalBytes(t))}),/journal_timing/);
 const bad=structuredClone(m);bad.requests[4].params[0].data=rejectedQuote;
 await assert.rejects(observe(async()=>{throw Error('must not dispatch')},{m:bad,approvedSHA:sha(bytes(bad)),...clock()}),/manifest_scope/);
});
test('time barrier, pacing, and response timeout prevent completion',async()=>{
 let calls=0;
 for(const start of [Date.parse(START)-1,Date.parse(END)]){
  await assert.rejects(observe(async()=>{calls++;return '0x2105';},{m,approvedSHA,...clock(start)}),/start_window_closed/);
 }
 assert.equal(calls,0);
 const c=clock(),a=await observe(async()=>{calls++;return '0x2105';},{m,approvedSHA,now:c.now,wait:async()=>{}});
 assert.equal(a.requests,1);assert.equal(a.failure.reason,'fixed_acquisition_incomplete');assert.deepEqual(replay(a),a);
 const slow=clock(),b=await observe(async()=>{slow.advance(m.limits.timeoutMs+1);return '0x2105';},{m,approvedSHA,...slow});
 assert.equal(b.failure.reason,'response_time_budget');assert.equal(b.projection.chainMatched,false);
});
test('transport rejects endpoint or altered method and exact call data before any mock fetch',async()=>{
 const c=clock();let pulls=0;
 assert.throws(()=>privateTransport('https://example.com/v2/test',m),/dedicated_endpoint_required/);
 const rpc=privateTransport(endpoint,m,{now:c.now,fetcher:async()=>{pulls++;throw Error('must not dispatch');}});
 await assert.rejects(rpc({...request(m.requests[0]),method:'eth_sendRawTransaction'}),/fixed_scope_refused/);
 await assert.rejects(rpc(request(m.requests[0])),/fixed_scope_refused/);assert.equal(pulls,0);
});
test('transport full six wire envelopes mock sequence; no seventh request or live dispatch',async()=>{
 let n=0;const c=clock();
 const rpc=privateTransport(endpoint,m,{now:c.now,fetcher:async(_u,opts)=>{
  assert.equal(opts.redirect,'error');assert.deepEqual(JSON.parse(opts.body),request(m.requests[n]));
  return new Response(JSON.stringify({jsonrpc:'2.0',id:++n,result:'fake_wire_only'}));}});
 for(const s of m.requests){assert.equal(await rpc(request(s)),'fake_wire_only');c.advance(530);}
 await assert.rejects(rpc({jsonrpc:'2.0',id:7,method:'eth_chainId',params:[]}),/fixed_scope_refused/);assert.equal(n,6);
});
test('transport rejects insufficient separation and starts outside window before fetch',async()=>{
 const c=clock();let n=0;
 const rpc=privateTransport(endpoint,m,{now:c.now,fetcher:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:++n,result:'0x2105'}))});
 assert.equal(await rpc(request(m.requests[0])),'0x2105');
 await assert.rejects(rpc(request(m.requests[1])),/transport_time_budget/);c.advance(530);
 await assert.rejects(rpc(request(m.requests[1])),/fixed_scope_refused/);assert.equal(n,1);
 const late=privateTransport(endpoint,m,{now:()=>Date.parse(END),fetcher:async()=>{n++;throw Error('not allowed');}});
 await assert.rejects(late(request(m.requests[0])),/start_window_closed/);assert.equal(n,1);
});
test('transport stops on HTTP, malformed envelope, raw and escaped credential echo; no retry',async()=>{
 const secret='TEST_TOKEN_DO_NOT_USE_123';
 const samples=[
  ['http_429',()=>new Response('blocked',{status:429})],
  ['provider_rpc_error',()=>new Response(JSON.stringify({jsonrpc:'2.0',id:2,result:'0x2105'}))],
  ['credential_echo_refused',()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:secret}))],
  ['credential_echo_refused',()=>new Response('{"jsonrpc":"2.0","id":1,"result":"\\u0054EST_TOKEN_DO_NOT_USE_123"}')],
  ['response_too_large',()=>new Response('x'.repeat(m.limits.maxResponseBytes+1))]
 ];
 for(const [reason,f] of samples){
  const c=clock();let n=0;const rpc=privateTransport(endpoint,m,{now:c.now,fetcher:async()=>{n++;return f();}});
  await assert.rejects(rpc(request(m.requests[0])),new RegExp(reason));
  await assert.rejects(rpc(request(m.requests[0])),/fixed_scope_refused/);assert.equal(n,1);
 }
});
test('immutable regenerated scope resists caller mutation and unsafe toJSON; concurrent attempts stop lane',async()=>{
 const c=clock(),caller=structuredClone(m);let release,n=0;
 const rpc=privateTransport(endpoint,caller,{now:c.now,fetcher:async(_u,opts)=>{
  assert.deepEqual(JSON.parse(opts.body),request(m.requests[0]));n++;return new Promise(r=>release=r);}});
 caller.requests[0].method='eth_sendRawTransaction';
 const q=request(m.requests[0]);Object.defineProperty(q,'toJSON',{enumerable:false,value:()=>({method:'eth_sendRawTransaction'})});
 const one=rpc(q);
 await assert.rejects(rpc(request(m.requests[1])),/fixed_scope_refused/);
 release(new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'})));
 await assert.rejects(one,/fixed_scope_refused/);assert.equal(n,1);
});
