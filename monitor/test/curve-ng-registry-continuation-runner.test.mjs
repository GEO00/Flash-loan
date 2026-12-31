import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {Interface,ZeroAddress} from 'ethers';
import {declaration,declarationBytes,acquire,transport,replayEvidence,readVerifiedEvidence} from '../curve-ng-registry-continuation-runner.mjs';
const d=declaration(),dir=new URL('../../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-curve-ng-registry-discovery-result.json.gz',dir))));
const abi=new Interface(['function find_pool_for_coins(address,address,uint256) view returns(address)']);
const req=i=>({jsonrpc:'2.0',id:i+1,method:d.schedule[i].method,params:structuredClone(d.schedule[i].params)});
const result=s=>s.role==='lookup'?abi.encodeFunctionResult('find_pool_for_coins',[s.index%2?('0x'+'11'.repeat(20)):ZeroAddress]):
 a.journal.find(r=>r.method===s.method&&JSON.stringify(r.params)===JSON.stringify(s.params)).result;
const clock=()=>{let ms=1700000000000;return {now:()=>ms,wait:async t=>{ms+=t;}}};
test('fixed one-shot manifest, synthetic fixture archive and byte-pinned separate journals replay',async()=>{
 const frozen=readFileSync(new URL('base-2026-12-31-curve-ng-registry-continuation-runner-declaration.json',dir));
 assert.ok(frozen.equals(declarationBytes()));assert.equal(sha(frozen),'c60e4c0c4322d63258cac114c7e273cb12b97466c6335ade1cd452b3e323a5e7');assert.equal(d.schedule.length,18);
 const j=[],seen=[];const r=await acquire(async q=>{seen.push(q);return {result:result(d.schedule[q.id-1])};},{...clock(),onJournal:v=>j.push(v)});
 assert.deepEqual(seen,d.schedule.map((_,i)=>req(i)));assert.equal(r.sourceType,'synthetic_transport_fixture');assert.equal(r.requests,18);
 assert.equal(r.projection.coverage.zero,4);assert.equal(r.projection.coverage.newUniqueNonzero,1);assert.equal(r.projection.coverage.duplicateContinuation,3);
 assert.deepEqual(replayEvidence(r,j),r);assert.deepEqual(j,r.journal);assert.equal(r.currentVerified,false);assert.equal(r.executable,false);
 const base=mkdtempSync(join(tmpdir(),'curve-continuation-fixture-'));
 try{
  const rawResult=Buffer.from(JSON.stringify(r,null,2)+'\n'),rawJournal=Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join('')),gzResult=gzipSync(rawResult),gzJournal=gzipSync(rawJournal);
  const p=join(base,'result.gz'),q=join(base,'journal.gz');writeFileSync(p,gzResult);writeFileSync(q,gzJournal);
  assert.deepEqual(readVerifiedEvidence(p,sha(gzResult),q,sha(gzJournal),sha(rawResult),sha(rawJournal)),r);
  assert.throws(()=>readVerifiedEvidence(p,sha(gzResult),q,sha(gzJournal),sha(rawResult),'0'.repeat(64)),/raw_digest/);
  const tampered=structuredClone(r);tampered.projection.coverage.zero=0;assert.throws(()=>replayEvidence(tampered),/archive_projection_mismatch/);
 }finally{rmSync(base,{recursive:true,force:true});}
});
test('transport accepts only dedicated URL and exact sequential fixed reads, using fake fetch only',async()=>{
 const endpoint='https://base-mainnet.g.alchemy.com/v2/OFFLINE_FIXTURE_TOKEN';let calls=0;
 const fetchFn=async (url,o)=>{calls++;assert.equal(String(url),endpoint);assert.equal(o.redirect,'error');assert.equal(o.method,'POST');assert.deepEqual(JSON.parse(o.body),req(calls-1));
  return new Response(JSON.stringify({jsonrpc:'2.0',id:calls,result:result(d.schedule[calls-1])}));};
 for(const bad of ['http://base-mainnet.g.alchemy.com/v2/FIXTURE','https://base-mainnet.g.alchemy.com/v2/FIXTURE?x=1','https://evil.example/v2/FIXTURE','https://user@base-mainnet.g.alchemy.com/v2/FIXTURE'])assert.throws(()=>transport(bad,{fetchFn}),/endpoint_not_approved/);
 let rpc=transport(endpoint,{fetchFn});const forged=req(0);forged.method='eth_getLogs';await assert.rejects(rpc(forged),/request_scope/);assert.equal(calls,0);
 const r=await acquire(rpc,clock());assert.equal(r.requests,18);assert.equal(calls,18);await assert.rejects(rpc(req(17)),/request_scope/);
 assert.equal(r.sourceType,'synthetic_transport_fixture');
 await assert.rejects(acquire(async()=>{throw Error('must not run');},{fixture:false}),/not_authorized/);
});
test('failure, rate and secret-echo guard stop without retry; earlier lookup withheld',async()=>{
 const endpoint='https://base-mainnet.g.alchemy.com/v2/OFFLINE_FIXTURE_TOKEN';let calls=0;
 const rpc=transport(endpoint,{fetchFn:async(_,o)=>{calls++;const q=JSON.parse(o.body);if(calls===11)return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,error:{code:-32000,message:'untrusted external payload'}}));
  return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:result(d.schedule[q.id-1])}));}});
 const r=await acquire(rpc,clock());assert.equal(calls,11);assert.equal(r.requests,11);assert.equal(r.stopReason,'mandatory_validation_or_provider_failure');
 assert.equal(r.projection.coverage.withheld,1);assert.equal(r.projection.coverage.unknown,1);assert.equal(r.projection.coverage.notAttempted,6);assert.equal(r.journal.at(-1).error,'provider_rpc_error');assert.deepEqual(replayEvidence(r),r);
 await assert.rejects(rpc(req(11)),/request_scope/);
 const echo=transport(endpoint,{fetchFn:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'OFFLINE_FIXTURE_TOKEN'}))});
 assert.deepEqual(await echo(req(0)),{error:'credential_echo_refused'});
 let n=0;const pace=await acquire(async()=>{n++;return {result:'0x2105'};},{now:()=>1700000000000,wait:async()=>{}});
 assert.equal(n,1);assert.equal(pace.stopReason,'pace_refused_before_read');assert.deepEqual(replayEvidence(pace),pace);
});
