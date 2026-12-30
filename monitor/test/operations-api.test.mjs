import test from 'node:test';
import assert from 'node:assert/strict';
import {makeServer} from '../server.mjs';
import {readOperationsReview} from '../operations-review.mjs';

test('operations, research compatibility and actual archived API stay local, read-only and network-free',async t=>{
 let scans=0;
 const s=makeServer({scanFn:async()=>{scans++;throw Error('RPC prohibited in this test');},rpcFactory:()=>{throw Error('Unexpected network transport');}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));t.after(()=>s.close());
 const base='http://127.0.0.1:'+s.address().port;
 for(const [url,needle] of [['/operations','operations'],['/research','Dynamic paths'],['/','Dynamic paths'],['/operations.js','operations'],['/operations.css','']]){
  const r=await fetch(base+url);assert.equal(r.status,200);assert.ok((await r.text()).toLowerCase().includes(needle.toLowerCase()));
  assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);
 }
 const r=await fetch(base+'/api/operations-review');assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const data=await r.json();assert.deepEqual(data,await readOperationsReview());assert.equal(data.executable,false);
 assert.equal(data.counts.quotedPathSizeObservations,104);assert.equal(data.counts.positiveGross,0);
 assert.equal(data.counts.executedTradesInResearch,0);
 assert.equal((await fetch(base+'/api/operations-review?path=other')).status,400);
 assert.equal((await fetch(base+'/api/operations-review',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
 assert.equal((await fetch(base+'/api/operations-review',{method:'POST'})).status,405);
 assert.equal((await fetch(base+'/api/bot/start',{method:'POST'})).status,405);
 assert.equal((await fetch(base+'/api/bot/start')).status,404);
 assert.equal(scans,0);
});
test('operations projection failure is unavailable, not an empty performance metric or private error leak',async t=>{
 const s=makeServer({operationsReviewFn:async()=>{throw Error('private local error');}});await new Promise(r=>s.listen(0,'127.0.0.1',r));t.after(()=>s.close());
 const r=await fetch('http://127.0.0.1:'+s.address().port+'/api/operations-review');
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'Historical operations review unavailable'});
});
