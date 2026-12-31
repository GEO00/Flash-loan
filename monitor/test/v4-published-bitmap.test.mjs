import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {buildManifest,bytes,sha,observe,replay,decodeBitmap,proposedTickLiquidityPlan,fixtureTickLiquidityPlan,START,WORDS} from '../v4-published-bitmap.mjs';
let m,headers;
before(()=>{
 m=buildManifest();
 const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-published-cycle-state-result.json.gz',import.meta.url))));
 headers=Object.fromEntries(['parent','event'].map(x=>[x,a.journal.find(r=>r.role===x+'_pre').result]));
});
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
async function acquire(values,{failAt=null,mutateAt=null}={}){
 let t=Date.parse(START);
 return observe(async req=>{
  const s=m.requests[req.id-1];
  assert.equal(req.method,s.method);assert.deepEqual(req.params,s.params);
  if(req.id===failAt)throw Error('http_429');
  let x=s.role==='chain'?'0x2105':s.role==='tick_bitmap'?values[req.id-4]:headers[s.role.split('_')[0]];
  if(mutateAt===req.id)x=s.role==='tick_bitmap'?'0x00':{...x,hash:'0x'+'00'.repeat(32)};
  t+=2;
  return {kind:'result',result:x};
 },{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>t,wait:async ms=>{t+=ms}});
}
test('exact fixed scope and source-qualified archived initial words',()=>{
 assert.equal(m.requests.length,11);
 assert.deepEqual(m.requests.filter(r=>r.role==='tick_bitmap').map(r=>[r.headRole,r.word,r.tickSpacing]),[['parent',-78,10],['parent',-193,4],['parent',-1,1],['event',-78,10],['event',-193,4],['event',-1,1]]);
 assert.ok(m.requests.filter(r=>r.role==='tick_bitmap').every(r=>r.params[0].to===m.stateView&&r.params[0].data.startsWith('0x1c7ccb4c')&&r.params[0].data.length===138));
 assert.equal(m.source.priorProof.initialDirectionalWordsMatched,true);
});
test('canonical 32-byte unsigned word decodes full signed tick coordinates',()=>{
 const r=decodeBitmap(word((1n<<255n)|1n),-78,10);
 assert.equal(r.popcount,2);assert.deepEqual(r.setBits,[{bit:0,tick:-199680},{bit:255,tick:-197130}]);
 assert.equal(decodeBitmap(word(0),-1,1).popcount,0);
 assert.throws(()=>decodeBitmap('0x00',-1,1),/abi_invalid/);
 assert.throws(()=>decodeBitmap(word(1),-32768,32767),/tick_coordinate_out_of_range/);
});
test('complete fixture replay retains six words and plans all initialized-bit reads separately',async()=>{
 const a=await acquire([word(3),word(0),word(4),word(1),word(2),word(0)]);
 assert.equal(a.requests,11);assert.equal(a.status,'observed_historical_initial_bitmap_only');assert.equal(a.projection.fixture,true);
 assert.deepEqual(a.projection.rows.map(x=>x.popcount),[2,0,1,1,1,0]);
 assert.deepEqual(replay(a,m,a.journal),a);
 assert.equal(a.completeTickCoverage,false);
 assert.equal(proposedTickLiquidityPlan(a,m,a.journal).status,'withheld_no_actual_complete_bitmap');
 const plan=fixtureTickLiquidityPlan(a,m,a.journal);
 assert.equal(plan.tickCallCount,5);assert.equal(plan.maxOriginReads,10);assert.equal(plan.fixture,true);assert.equal(plan.actualTickReads,0);
 assert.deepEqual(plan.rows.filter(x=>x.role==='tick_liquidity').map(x=>x.tick),[-199680,-199670,-254,-199680,-197628]);
 assert.ok(plan.rows.filter(x=>x.role==='tick_liquidity').every(x=>x.params[0].data.startsWith('0xcaedab54')));
});
test('malformed word or terminal header withholds all public rows and stops fixed reads',async()=>{
 for(const req of [4,10,11]){
  const a=await acquire(Array(6).fill(word(1)),{mutateAt:req});
  assert.equal(a.requests,req);assert.equal(a.projection.rows,null);assert.equal(a.projection.canonicalRecheckMatched,false);
 }
 const a=await acquire(Array(6).fill(word(1)),{failAt:7});
 assert.equal(a.requests,7);assert.equal(a.failure.reason,'http_429');assert.equal(a.projection.rows,null);
 assert.deepEqual(replay(a,m,a.journal),a);
});
test('cap >32 in any word withholds entire follow-up; zero word stays empty known word not missing',async()=>{
 const a=await acquire([word((1n<<33n)-1n),...Array(5).fill(word(0))]);
 const p=fixtureTickLiquidityPlan(a,m,a.journal);
 assert.equal(p.status,'withheld_word_popcount_cap');assert.equal(p.rows,null);assert.equal(p.maxOriginReads,null);
 const b=await acquire(Array(6).fill(word(0)));
 const q=fixtureTickLiquidityPlan(b,m,b.journal);assert.equal(q.tickCallCount,0);assert.equal(q.maxOriginReads,5);
});
test('manifest, journal and projected-row tampering rejected',async()=>{
 const a=await acquire(Array(6).fill(word(1)));
 const bad=structuredClone(a);bad.projection.rows[0].popcount=9;
 assert.throws(()=>replay(bad,m,bad.journal),/archive_replay_mismatch/);
 const altered=structuredClone(m);altered.requests[3].params[0].data='0xdeadbeef';
 assert.throws(()=>replay(a,altered,a.journal),/archive_identity/);
});
