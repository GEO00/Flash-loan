import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {encodeBytes32String} from 'ethers';
import {START,END,buildManifest,observe,replay,sha,bytes,journalBytes,nextRequest} from '../aero-token-pool-identity.mjs';
const evidence=n=>gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url)));
const old=JSON.parse(evidence('base-2026-12-31-aero-token-registry-result.json.gz')),header=old.journal.find(x=>x.role==='pre_header').result;
const cached=new Map(),readJournal=f=>{if(!cached.has(f))cached.set(f,evidence(f).toString().trimEnd().split('\n').map(JSON.parse));return cached.get(f)};
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0'),wordAddr=s=>'0x'+s.slice(2).padStart(64,'0');
const hook='0x1234567890123456789012345678901234567890',override='0x2345678901234567890123456789012345678901';
// Test-only responses. Implementation gate bytes are prior historical
// archive bytes; clone/getter/hook responses are invented synthetic fixtures.
function fixture(m,s){
 const f=m.factories.find(x=>x.factoryRole===s.factoryRole),x=m.pools.find(x=>x.slotId===s.slotId);
 switch(s.role){
 case 'chain':return '0x2105';
 case 'pre_header':case 'post_header':return header;
 case 'implementation_code':return readJournal(f.implementationPriorJournal).find(r=>r.id===f.implementationPriorReceiptId).result;
 case 'pool_code':return x.expectedClone;
 case 'factory_implementation':return wordAddr(f.implementationAddress);
 case 'cl_default_hook':return wordAddr(hook);
 case 'is_pool':return word(1);
 case 'pool_factory':return wordAddr(x.factoryAddress);
 case 'token0':return wordAddr(x.token0);
 case 'token1':return wordAddr(x.token1);
 case 'pool_type':return encodeBytes32String(x.expectedPoolType);
 case 'tick_spacing':return word(x.tickSpacing);
 case 'raw_hook':return x.tickSpacing===100?wordAddr(override):word(0);
 case 'resolved_hook':return x.tickSpacing===100?wordAddr(override):wordAddr(hook);
 default:throw Error('unknown fixture role');
 }
}
async function run(mutate=(s,v)=>v,start=Date.parse(START)+1000){
 const m=buildManifest(),calls=[];let t=start;const a=await observe(async q=>{
  const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(q);
  return {kind:'result',result:mutate(s,structuredClone(fixture(m,s)),ms=>{t+=ms})};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms}});
 return {a,m,calls};
}
test('68 fixed reads for exact prior 8 pool identities, all code gates before any getter; no dynamic hook targets',()=>{
 const m=buildManifest();assert.equal(m.requests.length,68);assert.equal(m.pools.length,8);assert.equal(m.pools.filter(x=>x.tokenId==='new_aero').length,7);
 assert.deepEqual(m.pools.map(x=>x.priorRegistryReceiptId),[16,17,20,22,24,25,31,35]);
 assert.deepEqual(m.requests.slice(2,5).map(x=>x.role),Array(3).fill('implementation_code'));
 assert.deepEqual(m.requests.slice(5,13).map(x=>x.role),Array(8).fill('pool_code'));
 assert.deepEqual(m.requests.slice(13,16).map(x=>x.role),Array(3).fill('factory_implementation'));
 assert.equal(m.requests[16].role,'cl_default_hook');assert.equal(m.requests.at(-1).role,'post_header');
 const allowed=new Set([...m.factories.flatMap(f=>[f.factoryAddress,f.implementationAddress]),...m.pools.map(x=>x.poolAddress)]);
 for(const r of m.requests.filter(r=>r.method==='eth_call'||r.method==='eth_getCode')){
  const target=r.method==='eth_call'?r.params[0].to:r.params[0];assert.ok(allowed.has(target));assert.equal(r.params[1],m.head.hash);
  if(r.method==='eth_call')assert.notEqual(r.params[0].data.slice(0,10),'0x22be3de1'); // legacy stable() absent
 }
 assert.equal(m.requests.filter(x=>x.role==='is_pool').length,8);
 assert.equal(m.requests.filter(x=>x.role==='tick_spacing').length,5);
 assert.equal(m.requests.filter(x=>x.role==='pool_type').length,3);
});
test('full synthetic identity run verifies eight clones and fixed membership fields, resolves but never contacts unknown hooks',async()=>{
 const {a,m,calls}=await run();assert.equal(a.status,'observed_pool_identity_only');assert.equal(a.failure,null);assert.equal(a.requests,68);assert.equal(calls.length,68);
 const p=a.projection;assert.equal(p.reconciledPools,8);assert.equal(p.rawRetainedPoolCodeRows,8);assert.equal(p.rawRetainedIdentityReads,50);
 assert.ok(p.pools.every(x=>x.isPool&&x.cloneRuntime.bytes===45&&x.poolFactory===x.factoryAddress&&x.observedToken0===x.token0&&x.observedToken1===x.token1));
 assert.equal(p.pools.find(x=>x.tickSpacing===100).resolvedHook,override);
 assert.equal(p.pools.find(x=>x.tickSpacing===1).resolvedHook,hook);
 assert.equal(p.clDefaultHook.address,hook);assert.equal(a.hookSemanticsVerified,false);assert.equal(a.quoteAttempted,false);assert.equal(a.candidateEligible,false);
 assert.ok(calls.every(q=>q.params[0]?.to!==hook&&q.params[0]?.to!==override));
 assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);assert.deepEqual(replay(a,m),a);
 const b=structuredClone(a);b.projection.pools[0].isPool=false;assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
});
test('all code before getters: implementation mismatch, malformed clone and wrong pointer fail closed',async()=>{
 for(const [id,value,reason] of [[3,'0x6000','implementation_runtime_mismatch'],[13,'0x6000','clone_runtime_mismatch'],[14,word(0),'factory_implementation_mismatch']]){
  const {a,calls}=await run((s,v)=>s.id===id?value:v);
  assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.pools,null);assert.equal(a.projection.reconciledPools,0);assert.equal(a.journal.at(-1).result,value);
 }
});
test('address/membership/type/spacing/hook contradictions stop immediately, public projection withheld',async()=>{
 const m=buildManifest(),cases=[['is_pool',word(0),'membership_mismatch'],['pool_factory',word(0),'pool_factory_mismatch'],['token0',word(0),'token_identity_mismatch'],['pool_type',encodeBytes32String('CL'),'pool_type_mismatch'],['tick_spacing',word(2),'tick_spacing_mismatch'],['resolved_hook',word(0),'hook_resolution_mismatch']];
 for(const [role,val,reason] of cases){
  const id=m.requests.find(s=>s.role===role).id,{a,calls}=await run((s,v)=>s.id===id?val:v);
  assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.pools,null);assert.equal(a.projection.factories,null);assert.equal(a.projection.clDefaultHook,null);
 }
});
test('failed post header retains all raw identity results but withholds all reconciled pool results',async()=>{
 const {a,m}=await run((s,v)=>s.role==='post_header'?{...v,timestamp:'0x0'}:v);
 assert.equal(a.requests,68);assert.equal(a.failure.reason,'header_identity_mismatch');assert.equal(a.projection.rawRetainedIdentityReads,50);assert.equal(a.projection.pools,null);
 assert.deepEqual(replay(a,m),a);
 const b=structuredClone(a);b.journal[17].params[1]='0x'+'0'.repeat(64);b.journalSHA256=sha(journalBytes(b.journal));assert.throws(()=>replay(b,m),/journal_scope/);
});
test('strict response deadline and absolute window',async()=>{
 const {a,m}=await run((s,v,advance)=>{if(s.id===1)advance(12001);return v});
 assert.equal(a.requests,1);assert.equal(a.failure.reason,'transport_time_budget');
 const b=structuredClone(a);delete b.journal[0].error;b.journal[0].result='0x2105';b.journalSHA256=sha(journalBytes(b.journal));assert.throws(()=>replay(b,m),/journal_success_time_budget/);
 const c=await run((s,v,advance)=>{advance(10);return v},Date.parse(END)-10);assert.equal(c.a.failure.reason,'transport_time_budget');
});
