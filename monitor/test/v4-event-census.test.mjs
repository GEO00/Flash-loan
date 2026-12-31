import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {START,END,buildManifest,observe,replay,sha,bytes,journalBytes,nextRequest,classifyRpcEnvelope} from '../v4-event-census.mjs';
const load=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url))));
const prior=load('base-2026-12-31-stable-cl-prospective-range-result.json.gz');
const identity=load('base-2026-12-31-v4-quoter-identity-result.json.gz');
const headers=new Map(prior.journal.filter(r=>r.method==='eth_getBlockByNumber').map(r=>[r.result.number,r.result]));
// Actual previously archived gate responses used solely in this synthetic transport harness.
const fixture=q=>q.method==='eth_chainId'?'0x2105':q.method==='eth_getBlockByNumber'?headers.get(q.params[0]):q.method==='eth_getCode'?identity.journal.find(r=>r.role==='manager_code').result:[];
async function run(mutate=(q,v)=>v,start=Date.parse(START)+1000){
 const m=buildManifest(),calls=[];let t=start;
 const a=await observe(async q=>{calls.push(q);return {kind:'result',result:mutate(q,structuredClone(fixture(q)),ms=>{t+=ms})}},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms}});
 return {m,a,calls};
}
test('manifest fixed historical scope and no dynamic followup',()=>{
 const m=buildManifest(),ranges=m.requests.filter(s=>s.role==='range');
 assert.equal(m.requests.length,109);assert.equal(ranges.length,100);
 assert.equal(m.requests.filter(s=>s.method==='eth_getBlockByNumber').length,6);
 assert.equal(m.requests.filter(s=>s.method==='eth_getCode').length,2);
 ranges.forEach((r,i)=>{assert.equal(Number(BigInt(r.params[0].fromBlock)),77556034+i*10);assert.equal(Number(BigInt(r.params[0].toBlock)),77556043+i*10);assert.equal(r.params[0].topics[0].length,5);assert.equal(r.params[0].topics[1].length,4)});
 assert.equal(m.requests.at(-1).role,'anchor_post');
});
test('synthetic empty 109 reads reconcile exact observations but never prove completeness or eligibility',async()=>{
 const {a,m}=await run();assert.equal(a.status,'observed_historical_v4_event_census');assert.equal(a.failure,null);assert.equal(a.requests,109);
 assert.equal(a.projection.returnedLogCount,0);assert.equal(a.projection.completedRangeBlocks,1000);assert.equal(a.projection.rawRetainedRangeBlocks,1000);
 assert.equal(a.projection.perPool.length,4);assert.ok(a.projection.perPool.every(p=>p.selectedAnchor===null));
 assert.equal(a.providerCompletenessProven,false);assert.equal(a.candidateEligible,false);assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);
 assert.deepEqual(replay(a,m),a);
 const b=structuredClone(a);b.projection.returnedLogCount=9;assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
});
test('runtime mismatch, malformed range and final header mismatch stop and retain observations but withhold public counts',async()=>{
 for(const [id,mutator,reason,retained] of [[5,()=> '0x','public_verifier_runtime_mismatch',0],[7,()=>[{}],'invalid_event_range',10],[109,v=>({...v,timestamp:'0x0'}),'header_identity_mismatch',1000]]){
  const {a,calls}=await run((q,v)=>q.id===id?mutator(v):v);
  assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.returnedLogCount,null);assert.equal(a.projection.perPool,null);assert.equal(a.projection.rawRetainedRangeBlocks,retained);assert.equal(a.journal.length,id);
 }
});
test('strict deadline and envelope validation; replay rejects successful late response',async()=>{
 const {m,a}=await run((q,v,advance)=>{if(q.id===1)advance(12001);return v});
 assert.equal(a.requests,1);assert.equal(a.failure.reason,'transport_time_budget');
 const b=structuredClone(a);delete b.journal[0].error;b.journal[0].result='0x2105';b.journalSHA256=sha(journalBytes(b.journal));assert.throws(()=>replay(b,m),/journal_success_time_budget/);
 const c=await run((q,v,advance)=>{advance(10);return v},Date.parse(END)-10);assert.equal(c.a.failure.reason,'transport_time_budget');
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:2,result:[]},{id:1}),/provider_rpc_error/);
});
