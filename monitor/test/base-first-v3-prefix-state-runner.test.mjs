import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync,unlinkSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {AbiCoder} from 'ethers';
import {buildManifest,bytes,sha,journalBytes,projectJournal,verifyPrior} from '../base-first-v3-prefix-state.mjs';
import {validatePrefixScope,mockTransport,mockCollect,readVerifiedEvidence,mockExclusiveLock} from '../base-first-v3-prefix-state-runner.mjs';

const m=buildManifest(),t0=Date.parse(m.startUtc)+1000;
const credential='fixture-not-a-real-key_123456789',endpoint='https://base-mainnet.g.alchemy.com/v2/'+credential;
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)});
const response=(id,result)=>new Response(JSON.stringify({jsonrpc:'2.0',id,result}),{status:200});
const census=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-fixed-receipt-census-journal.jsonl.gz',import.meta.url))).toString().trimEnd().split('\n').map(JSON.parse);
const oldParent=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2027-01-01-first-candidate-hooked-nominal-quote-journal.jsonl.gz',import.meta.url))).toString().trimEnd().split('\n').map(JSON.parse);
function header(s){return [...oldParent,...census].find(r=>r.method==='eth_getBlockByNumber'&&JSON.stringify(r.params)===JSON.stringify(s.params)).result;}
function mock({body,fixedNow=t0}={}){
 let t=fixedNow,calls=[];
 const rpc=mockTransport(endpoint,m,{now:()=>t,fetcher:async(url,opts)=>{
  const q=JSON.parse(opts.body);calls.push(q);
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');assert.equal(opts.headers['content-type'],'application/json');assert.ok(opts.signal instanceof AbortSignal);
  return body?body(q):response(q.id,q.method==='eth_chainId'?'0x2105':q.method==='eth_getBlockByNumber'?header(m.requests[q.id-1]):'0x'+'00'.repeat(32));
 }});
 return {rpc,calls,set:n=>{t=n},advance:n=>{t+=n}};
}
test('immutable 19-request read-only scope, canonical historic block hash objects, refused endpoint drift',()=>{
 assert.equal(validatePrefixScope(m),true);assert.equal(m.requests.length,19);assert.equal(m.limits.maxOriginReads,19);
 assert.deepEqual(m.requests.map(x=>x.id),Array.from({length:19},(_,i)=>i+1));
 assert.ok(m.requests.filter(x=>x.method==='eth_call').every(x=>x.params.length===2&&typeof x.params[1]==='object'&&/^0x[0-9a-f]{64}$/.test(x.params[1].blockHash)&&x.params[1].requireCanonical===true));
 const bad=structuredClone(m);bad.requests.find(x=>x.method==='eth_call').params[1]='latest';assert.equal(validatePrefixScope(bad),false);
 assert.throws(()=>mockTransport(endpoint,bad,{fetcher:async()=>{throw Error('unexpected call');}}),/transport_manifest_changed/);
 for(const wrong of ['https://mainnet.base.org','https://base-mainnet.g.alchemy.com.evil.com/v2/'+credential,'http://base-mainnet.g.alchemy.com/v2/'+credential,endpoint+'?a=b',endpoint+'#key',endpoint+'/other']){
  assert.throws(()=>mockTransport(wrong,m,{fetcher:async()=>{throw Error('unexpected call');}}),/dedicated_endpoint_required/);
 }
 assert.throws(()=>mockTransport(endpoint,m,{}),/mock_fetcher_required/);
});
test('strict chain + two real archived header requests in scope and withhold wrong sequence/params',async()=>{
 const x=mock();for(let i=0;i<3;i++){assert.equal((await x.rpc(wire(m.requests[i]))).kind,'result');x.advance(1200);}
 assert.deepEqual(x.calls,m.requests.slice(0,3).map(wire));
 const mutated=wire(m.requests[3]);mutated.params[1]='latest';await assert.rejects(x.rpc(mutated),/fixed_scope_refused/);
 await assert.rejects(x.rpc(wire(m.requests[3])),/fixed_scope_refused/);assert.equal(x.calls.length,3);
 const y=mock();await y.rpc(wire(m.requests[0]));y.advance(1200);await assert.rejects(y.rpc({...wire(m.requests[1]),method:'eth_sendRawTransaction'}),/fixed_scope_refused/);assert.equal(y.calls.length,1);
});
test('early pacing, pre-window, late-window and invalid prior header prevent additional origins',async()=>{
 const x=mock();await x.rpc(wire(m.requests[0]));x.advance(1189);await assert.rejects(x.rpc(wire(m.requests[1])),/transport_time_budget/);assert.equal(x.calls.length,1);
 for(const t of [Date.parse(m.startUtc)-1,Date.parse(m.endUtc)]){const y=mock({fixedNow:t});await assert.rejects(y.rpc(wire(m.requests[0])),/start_window_closed/);assert.equal(y.calls.length,0);}
 const y=mock();await y.rpc(wire(m.requests[0]));y.advance(240000);await assert.rejects(y.rpc(wire(m.requests[1])),/transport_time_budget/);assert.equal(y.calls.length,1);
 const z=mock({body:q=>response(q.id,q.method==='eth_chainId'?'0x2105':{...header(m.requests[q.id-1]),gasUsed:'0x0'})});
 await z.rpc(wire(m.requests[0]));z.advance(1200);await z.rpc(wire(m.requests[1]));z.advance(1200);await assert.rejects(z.rpc(wire(m.requests[2])),/fixed_scope_refused/);assert.equal(z.calls.length,2);
});
test('credential echoes, escaped key, malformed envelope and HTTP errors terminal and redacted',async()=>{
 const cases=[
  [()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:credential})),/credential_echo_refused/],
  [()=>new Response('{"jsonrpc":"2.0","id":1,"result":"\\u0066'+credential.slice(1)+'"}'),/credential_echo_refused/],
  [()=>new Response(JSON.stringify({jsonrpc:'2.0',id:'1',result:'0x2105'})),/provider_rpc_error/],
  [()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,error:{code:-32000,message:'sensitive provider data 123'}})),/provider_rpc_error/],
  [()=>new Response('not JSON'),/malformed_json/],
  [()=>new Response('private error body',{status:429}),/http_429/],
  [()=>new Response(new Uint8Array([0xff])),/invalid_utf8/],
  [()=>new Response('x'.repeat(m.limits.maxResponseBytes+1)),/response_too_large/]
 ];
 for(const [body,expected] of cases){const x=mock({body});await assert.rejects(x.rpc(wire(m.requests[0])),e=>{assert.match(e.message,expected);assert.doesNotMatch(e.message,/fixture-not-a-real-key|private error body|sensitive provider/);return true});await assert.rejects(x.rpc(wire(m.requests[0])),/fixed_scope_refused/);assert.equal(x.calls.length,1);}
});
test('substitute scope after transport closure does not mutate fixed origin; no concurrent origins',async()=>{
 let t=t0,calls=0,release;const gate=new Promise(r=>{release=r});
 const mutable=structuredClone(m),rpc=mockTransport(endpoint,mutable,{now:()=>t,fetcher:async(_,opts)=>{calls++;assert.deepEqual(JSON.parse(opts.body),wire(m.requests[0]));await gate;return response(1,'0x2105')}});
 mutable.requests[0].method='eth_sendRawTransaction';
 const first=rpc(wire(m.requests[0]));await assert.rejects(rpc(wire(m.requests[0])),/fixed_scope_refused/);release();await assert.rejects(first,/fixed_scope_refused/);assert.equal(calls,1);
});
test('fixture archive refused by actual replay even with matching raw and gzip digests; wrong compressed hash refused',()=>{
 const timestamp=new Date(t0).toISOString(),fixture=projectJournal([],{fixture:true,startedAt:timestamp,finishedAt:timestamp});
 const r=bytes(fixture),j=journalBytes(fixture.journal),rg=gzipSync(r),jg=gzipSync(j),dir=mkdtempSync(join(tmpdir(),'v3-prefix-runner-'));
 try{const rp=join(dir,'r.gz'),jp=join(dir,'j.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);
  assert.throws(()=>readVerifiedEvidence(rp,sha(rg),sha(r),jp,sha(jg),sha(j)),/fixture_archive_refused/);
  assert.throws(()=>readVerifiedEvidence(rp,'0'.repeat(64),sha(r),jp,sha(jg),sha(j)),/gzip_digest/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('test-only owned lock refuses overlapping lock and never removes replacement inode',()=>{
 const dir=mkdtempSync(join(tmpdir(),'v3-prefix-lock-')),p=join(dir,'fixture-market-read-exclusive.lock');
 try{const unlock=mockExclusiveLock(p);assert.throws(()=>mockExclusiveLock(p),/EEXIST/);unlock();assert.equal(existsSync(p),false);
  const unlock2=mockExclusiveLock(p);renameSync(p,p+'.old');writeFileSync(p,'foreign owner');unlock2();assert.equal(readFileSync(p,'utf8'),'foreign owner');unlinkSync(p);unlinkSync(p+'.old');
  assert.throws(()=>mockExclusiveLock(join(dir,'wrong-name')),/fixture_lock_path_required/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('fixture collection waits before asking pacing-sensitive source and stops on first invalid getter',async()=>{
 let t=t0;const calls=[],retained=[];
 const a=await mockCollect(endpoint,m,{now:()=>t,wait:async ms=>{t+=ms},onJournal:r=>retained.push(r),fetcher:async(_,opts)=>{
  const q=JSON.parse(opts.body);calls.push(q);
  return response(q.id,q.method==='eth_chainId'?'0x2105':q.method==='eth_getBlockByNumber'?header(m.requests[q.id-1]):'0x00');
 }});
 assert.deepEqual(calls,m.requests.slice(0,4).map(wire));assert.equal(a.fixture,true);assert.equal(a.requests,4);assert.match(a.failure,/^invalid_.*_result$/);assert.equal(a.projection,null);assert.deepEqual(a.journal,retained);
});

test('all 19 frozen origins complete through exact wire+source reducer in fixture-only mode',async()=>{
 let t=t0;const calls=[],retained=[],x=verifyPrior().conditional,c=x.conditionalTwoStepBothModes,enc=(types,v)=>AbiCoder.defaultAbiCoder().encode(types,v);
 const a=await mockCollect(endpoint,m,{now:()=>t,wait:async ms=>{t+=ms},onJournal:r=>retained.push(r),fetcher:async(_,opts)=>{
  const q=JSON.parse(opts.body),s=m.requests[q.id-1];calls.push(q);let result;
  if(s.kind==='chain')result='0x2105';
  else if(s.kind==='header')result=header(s);
  else if(s.kind==='slot0')result=enc(['uint160','int24','uint16','uint16','uint16','uint8','bool'],[s.anchor==='parent'?c.start.min:x.observedEndPrice,s.anchor==='parent'?x.conditionalContinuousExactOutput.startingTick:x.observedEndTick,0,1,1,0,true]);
  else if(s.kind==='liquidity')result=enc(['uint128'],[x.observedLiquidity]);
  else if(s.kind==='bitmap')result=enc(['uint256'],[0]);
  else if(s.kind==='tick')result=enc(['uint128','int128','uint256','uint256','int56','uint160','uint32','bool'],[0,0,0,0,0,0,0,false]);
  else assert.fail('unexpected source kind');
  return response(q.id,result);
 }});
 assert.deepEqual(calls,m.requests.map(wire));assert.deepEqual(a.journal,retained);assert.equal(a.requests,19);assert.equal(a.failure,null);assert.equal(a.fixture,true);assert.equal(a.executable,false);assert.equal(a.projection.conditionalTwoStepBranch.branchEndpointCompatible,true);assert.equal(a.projection.actualHistoricalEndpointGetterEvidence,false);
});
