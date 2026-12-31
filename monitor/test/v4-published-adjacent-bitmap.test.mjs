import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {buildManifest,bytes,sha,observe,replay,START} from '../v4-published-adjacent-bitmap.mjs';
let m,headers;
before(()=>{
 m=buildManifest();
 const a=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-published-bitmap-result.json.gz',import.meta.url))));
 headers=Object.fromEntries(['parent','event'].map(x=>[x,a.journal.find(r=>r.role===x+'_pre').result]));
});
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
async function acquire(values,mutateAt=null){
 let t=Date.parse(START);
 return observe(async req=>{
  const s=m.requests[req.id-1];
  assert.equal(req.method,s.method);assert.deepEqual(req.params,s.params);
  let x=s.role==='chain'?'0x2105':s.role==='tick_bitmap'?values[req.id-4]:headers[s.role.split('_')[0]];
  if(mutateAt===req.id)x=s.role==='tick_bitmap'?'0x00':{...x,hash:'0x'+'00'.repeat(32)};
  t+=2;return {kind:'result',result:x};
 },{m,approvedSHA:sha(bytes(m)),fixture:true,now:()=>t,wait:async ms=>{t+=ms}});
}
test('exact seven fixed adjacent reads use actual completed initial bitmap archive',()=>{
 assert.equal(m.requests.length,7);assert.equal(m.source.priorProof.emptyInitialEthUsdtWordAtBothHeads,true);
 const calls=m.requests.filter(r=>r.role==='tick_bitmap');
 assert.deepEqual(calls.map(r=>[r.headRole,r.word,r.tickSpacing]),[['parent',-194,4],['event',-194,4]]);
 assert.ok(calls.every(r=>r.params[0].to===m.stateView&&r.params[0].data.startsWith('0x1c7ccb4c')&&r.params[0].data.length===138));
});
test('complete two-word synthetic archive canonical replay and actual source isolation',async()=>{
 const a=await acquire([word(0),word(1n<<255n)]);
 assert.equal(a.requests,7);assert.equal(a.projection.fixture,true);assert.deepEqual(a.projection.rows.map(r=>r.popcount),[0,1]);
 assert.deepEqual(a.projection.rows[1].setBits,[{bit:255,tick:-197636}]);
 assert.equal(a.completeTickCoverage,false);assert.deepEqual(replay(a,m,a.journal),a);
});
test('invalid bitmap or final header stops and withholds both public rows',async()=>{
 for(const req of [4,6,7]){
  const a=await acquire([word(1),word(0)],req);
  assert.equal(a.requests,req);assert.equal(a.projection.rows,null);assert.equal(a.projection.canonicalRecheckMatched,false);
 }
});
