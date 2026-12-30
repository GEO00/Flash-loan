import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pacingBound,benchmarkFrozenArchive} from '../triangle-archive-benchmark.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-30-'+n+'.json',import.meta.url)));
test('exact historical pacing bound is not network or graph-compute time',()=>{
 const a=read('six-family-result'),d=read('six-family-declaration');
 const r=pacingBound(a,d);
 assert.equal(r.requestCount,186);assert.equal(r.elapsedMs,123214);
 assert.equal(r.mandatoryPacingLowerBoundMs,92500);assert.equal(r.unallocatedRemainderUpperBoundMs,30714);
 assert.equal(r.pacingFractionLowerBound,92500/123214);
 for(const mutate of [x=>x.requestCount=185,x=>x.requests[1].httpStatus=429,x=>x.requests[1].startedAt=x.requests[0].startedAt,x=>x.finishedAt=x.startedAt]){
  const bad=structuredClone(a);mutate(bad);assert.throws(()=>pacingBound(bad,d),/Frozen historical benchmark input invalid/);
 }
 assert.throws(()=>pacingBound(a,{...d,parallelism:2}),/Frozen historical benchmark input invalid/);
});
test('fixed actual archive benchmark has five measured samples per lane and invariant actual result digest',async()=>{
 const r=await benchmarkFrozenArchive();
 assert.equal(r.analysisResultSHA256,'9a63d3b23639df06cbf23111415e37ed837f7e7eb4160f47b062f581f49c6d56');
 assert.equal(r.executable,false);assert.equal(r.historicalAcquisition.requestCount,186);
 assert.match(r.measurementOrder,/five alternating pairs/);
 for(const m of Object.values(r.measurements)){
  assert.equal(m.samples.length,5);assert.ok(m.samples.every(x=>Number.isFinite(x)&&x>=0));
  const sorted=[...m.samples].sort((a,b)=>a-b);
  assert.equal(m.minMs,sorted[0]);assert.equal(m.medianMs,sorted[2]);assert.equal(m.maxMs,sorted[4]);
 }
});
