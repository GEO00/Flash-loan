import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildManifest,observe,replay,bytes,sha,journalBytes,START} from '../v4-identity-observation.mjs';
import {privateTransport} from '../v4-identity-observation-runner.mjs';
const m=buildManifest(),approvedSHA=sha(bytes(m));
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-stable-cl-prospective-range-result.json.gz',import.meta.url))));
const head=prior.journal[1].result;
const clock=()=>{let t=Date.parse(START)+1;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}};};
const request=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const fixtureEndpoint='https://base-mainnet.g.alchemy.com/v2/TEST_TOKEN_PLEASE_DO_NOT_USE';
test('frozen 28 exact historical identity-only requests; no dynamic target, quote or latest access',()=>{
 assert.equal(m.requests.length,28);assert.deepEqual(m.requests.map(x=>x.id),Array.from({length:28},(_,i)=>i+1));
 assert.equal(m.requests.filter(x=>x.method==='eth_getCode').length,5);
 assert.equal(m.requests.filter(x=>x.method==='eth_call').length,20);
 assert.equal(m.requests.filter(x=>x.method==='eth_getBlockByNumber').length,2);
 assert.equal(m.requests.filter(x=>x.method==='eth_chainId').length,1);
 assert.ok(m.requests.filter(x=>['eth_call','eth_getCode'].includes(x.method)).every(x=>x.params[1]===m.anchor.hash));
 assert.ok(m.requests.filter(x=>x.method==='eth_getBlockByNumber').every(x=>x.params[0]==='0x49f6d33'&&x.params[1]===false));
 assert.ok(m.keys.every(k=>k.hooks==='0x'+'0'.repeat(40)));
 assert.equal(m.candidateEligible,false);assert.equal(m.executable,false);
});
test('wrong runtime never advances to state or qualifies a key, replay derives same result',async()=>{
 const c=clock(),seen=[];
 const a=await observe(async q=>{seen.push(q);return ['0x2105',head,'0x6000'][q.id-1];},{m,approvedSHA,...c});
 assert.equal(seen.length,3);assert.equal(a.failure.reason,'public_verifier_runtime_mismatch');assert.equal(a.status,'partial_or_unavailable');
 assert.ok(a.projection.keys.every(k=>k.status==='not_attempted'));assert.equal(a.projection.runtime.manager_code.runtimeMatchesPublicVerifierArchive,false);
 assert.deepEqual(replay(a),a);
 const fake=structuredClone(a);fake.projection.canonicalRecheckMatched=true;assert.throws(()=>replay(fake),/replay_mismatch/);
});
test('wrong chain and invalid header stop on first invalid result',async()=>{
 const c=clock();let n=0;
 const a=await observe(async()=>{n++;return '0x1'},{m,approvedSHA,...c});assert.equal(n,1);assert.equal(a.failure.reason,'wrong_chain');
 const c2=clock();const h={...head,stateRoot:'0x'+'01'.repeat(32)};
 const b=await observe(async q=>q.id===1?'0x2105':h,{m,approvedSHA,...c2});
 assert.equal(b.requests,2);assert.equal(b.failure.reason,'header_reconstruction_mismatch');
});
test('fixed cap, separate journal, manifest and timestamp tampering cannot be replayed',async()=>{
 const c=clock(),a=await observe(async()=>{throw Object.assign(Error('secret transport text'),{safeCode:'http_429'})},{m,approvedSHA,...c});
 assert.equal(a.failure.reason,'http_429');assert.ok(!JSON.stringify(a).includes('secret transport text'));
 const j=structuredClone(a.journal);j[0].params=['arbitrary'];
 const bad=structuredClone(a);bad.journal=j;bad.journalSHA256=sha(journalBytes(j));
 assert.throws(()=>replay(bad),/journal_scope/);
 assert.throws(()=>replay(a,m,j),/archive_identity/);
 const badManifest=structuredClone(m);badManifest.requests[0].method='eth_sendRawTransaction';
 await assert.rejects(observe(async()=>{throw Error('must never run')},{m:badManifest,approvedSHA:sha(bytes(badManifest)),...c}),/manifest_scope/);
});
test('insufficient pace or wall-clock stop retain partial without proof',async()=>{
 const c=clock(),b=await observe(async()=> '0x2105',{m,approvedSHA,now:c.now,wait:async()=>{}});
 assert.equal(b.requests,1);assert.equal(b.failure.reason,'fixed_acquisition_incomplete');assert.equal(b.projection.canonicalRecheckMatched,false);
 assert.deepEqual(replay(b),b);
});
test('transport rejects wrong method before fetch and cannot be reused',async()=>{
 const c=clock();let pulls=0;
 const rpc=privateTransport(fixtureEndpoint,m,{now:c.now,fetcher:async()=>{pulls++;throw Error('must not fetch')}});
 await assert.rejects(rpc({...request(m.requests[0]),method:'eth_sendRawTransaction'}),/fixed_scope_refused/);
 await assert.rejects(rpc(request(m.requests[0])),/fixed_scope_refused/);assert.equal(pulls,0);
 assert.throws(()=>privateTransport('https://example.com/v2/SECRET',m),/dedicated_endpoint_required/);
});
test('transport only exact sequential reads, bounded pace, no retry on failure',async()=>{
 const c=clock();let pulls=0;
 const rpc=privateTransport(fixtureEndpoint,m,{now:c.now,fetcher:async(_u,opts)=>{
  pulls++;assert.equal(opts.redirect,'error');assert.deepEqual(JSON.parse(opts.body),request(m.requests[pulls-1]));
  return new Response(JSON.stringify({jsonrpc:'2.0',id:pulls,result:'0x2105'}));}});
 assert.equal(await rpc(request(m.requests[0])),'0x2105');
 await assert.rejects(rpc(request(m.requests[1])),/transport_time_budget/);
 c.advance(530);await assert.rejects(rpc(request(m.requests[1])),/fixed_scope_refused/);assert.equal(pulls,1);
});
test('HTTP, malformed envelope and credential echo stop without raw secret propagation',async()=>{
 const c=clock();const bodies=[new Response('limited',{status:429}),new Response(JSON.stringify({jsonrpc:'2.0',id:8,result:'0x2105'})),
 new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'TEST_TOKEN_PLEASE_DO_NOT_USE'}))];
 const reasons=['http_429','provider_rpc_error','credential_echo_refused'];
 for(let i=0;i<bodies.length;i++){
  let n=0;const rpc=privateTransport(fixtureEndpoint,m,{now:c.now,fetcher:async()=>{n++;return bodies[i]}});
  await assert.rejects(rpc(request(m.requests[0])),new RegExp(reasons[i]));await assert.rejects(rpc(request(m.requests[0])),/fixed_scope_refused/);assert.equal(n,1);
 }
});
test('transport binds immutable regenerated scope; concurrent attempts stop the lane',async()=>{
 const c=clock();let release,n=0;
 const caller=structuredClone(m),rpc=privateTransport(fixtureEndpoint,caller,{now:c.now,fetcher:async()=>{n++;return new Promise(r=>release=r)}});
 caller.requests[0].method='eth_sendRawTransaction';
 const one=rpc(request(m.requests[0]));
 await assert.rejects(rpc(request(m.requests[1])),/fixed_scope_refused/);
 release(new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'})));
 await assert.rejects(one,/fixed_scope_refused/);assert.equal(n,1);
});
test('escaped JSON credential echo is not stored',async()=>{
 const c=clock(),body='{"jsonrpc":"2.0","id":1,"result":"\\u0054EST_TOKEN_PLEASE_DO_NOT_USE"}';
 const rpc=privateTransport(fixtureEndpoint,m,{now:c.now,fetcher:async()=>new Response(body)});
 await assert.rejects(rpc(request(m.requests[0])),/credential_echo_refused/);
});
test('wire payload reconstructed from fixed specification, not caller serialization hook',async()=>{
 const c=clock(),q=request(m.requests[0]);
 Object.defineProperty(q,'toJSON',{enumerable:false,value:()=>({jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:['not permitted']})});
 let sent;
 const rpc=privateTransport(fixtureEndpoint,m,{now:c.now,fetcher:async(_u,o)=>{sent=JSON.parse(o.body);return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'}));}});
 assert.equal(await rpc(q),'0x2105');assert.deepEqual(sent,request(m.requests[0]));
});
