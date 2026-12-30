import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readTriangleReview,buildSixFamilyReview,buildWstethReview} from '../triangle-review.mjs';
import {makeServer} from '../server.mjs';
test('actual archive summary preserves exact amounts, denominators, unavailable and corrected mismatch',async()=>{
 const r=await readTriangleReview();
 assert.deepEqual(r.total,{completedSamples:3,unavailableSamples:1,quotedCycles:81,grossPositiveCount:0});
 assert.equal(r.mode,'historical_triangle_review');assert.equal(r.executable,false);
 assert.deepEqual(r.samples.map(x=>x.bestGrossUsdcUnits),['-25354','-669552',null,'-167222091']);
 assert.deepEqual(r.samples.map(x=>x.bestNetUsdcUnits),['-125354','-1219552',null,'-167772091']);
 assert.deepEqual(r.samples.map(x=>x.counterfactualZeroFeeWithGasUnits),['-75354','-719552',null,'-167272091']);
 assert.deepEqual(r.samples.map(x=>x.originalAssessmentMismatchCount),[0,0,0,22]);
 assert.deepEqual(r.samples[3].bestPath.tokenOrder,['USDC','cbETH','WETH','USDC']);
 for(const s of r.samples){
  if(s.status==='unavailable'){assert.equal(s.possibleCycles,null);assert.equal(s.quotedCycles,0);assert.equal(s.bestPath,null);continue;}
  assert.equal(s.possibleCycles,s.prunedCycles+s.blockedCycles+s.attemptedClosures);
  assert.equal(s.attemptedClosures,s.quotedCycles+s.failedClosures);
  assert.equal(s.bestPath.tokenOrder[0],'USDC');assert.equal(s.bestPath.tokenOrder[3],'USDC');
  assert.equal(new Set(s.bestPath.poolIds).size,3);assert.equal(s.bestPath.venueOrder.length,3);
 }
});
test('loopback historical review route is read-only and does not start network scanning',async t=>{
 let scanCalls=0;
 const s=makeServer({scanFn:async()=>{scanCalls++;throw Error('RPC should not happen');}});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>s.close());
 const base='http://127.0.0.1:'+s.address().port;
 assert.equal((await fetch(base+'/api/triangle-review?path=other')).status,400);
 assert.equal((await fetch(base+'/api/triangle-review',{method:'POST'})).status,405);
 assert.equal((await fetch(base+'/api/triangle-review',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
 const res=await fetch(base+'/api/triangle-review');
 assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual(await res.json(),await readTriangleReview());assert.equal(scanCalls,0);
});
test('archive error is unavailable, never a fake empty or private error leak',async t=>{
 const s=makeServer({triangleReviewFn:async()=>{throw Error('private local path');}});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>s.close());
 const resp=await fetch('http://127.0.0.1:'+s.address().port+'/api/triangle-review');
 assert.equal(resp.status,503);assert.deepEqual(await resp.json(),{error:'Historical triangle review unavailable'});
});

test('actual named profile independent denominator and exact new path costs',async()=>{
 const {total,sixFamily:s}=await readTriangleReview();
 assert.equal(total.quotedCycles,81);
 assert.deepEqual(s.counts,{possibleCycles:10240,prunedCycles:8816,blockedCycles:1388,attemptedClosures:36,quotedCycles:32,failedClosures:4,repeated:30,additional:2,conflicting:0,grossPositive:0});
 assert.equal(s.elapsedMs,123214);assert.equal(s.requestCount,186);
 assert.equal(s.executable,false);
 assert.deepEqual(s.additionalPaths.map(x=>x.grossUsdcUnits),['-7022567','-614146']);
 assert.deepEqual(s.additionalPaths.map(x=>x.netUsdcUnits),['-7122567','-714146']);
 assert.deepEqual(s.additionalPaths.map(x=>x.zeroFeeWithGasUsdcUnits),['-7072567','-664146']);
 assert.ok(s.additionalPaths.every(x=>x.bestPath.venueOrder.includes('uniswap-v2')));
});
test('named archive refuses tampered timing, response status, or incompatible block',async()=>{
 // The test lives in monitor/test; use explicit root-relative URLs.
 const [a,b]=await Promise.all(['base-2026-12-30-six-family-result.json','base-2026-12-30-triangle-result.json'].map(async n=>JSON.parse(await readFile(new URL('../../docs/evidence/'+n,import.meta.url)))));
 assert.equal(buildSixFamilyReview(a,b).counts.additional,2);
 for(const mutate of [x=>x.finishedAt='2026-12-30T14:19:13.000Z',x=>x.requests[0].httpStatus=429,x=>x.report.block.hash='0x'+'1'.repeat(64)]){
  const bad=structuredClone(a);mutate(bad);assert.throws(()=>buildSixFamilyReview(bad,b));
 }
});

test('wstETH observation has independent denominator and all 21 actual ordered paths',async()=>{
 const r=await readTriangleReview(),w=r.expandedAsset;
 assert.equal(r.total.quotedCycles,81);assert.equal(r.sixFamily.counts.additional,2);
 assert.equal(w.requestCount,152);assert.equal(w.elapsedMs,101705);assert.equal(w.executable,false);
 assert.deepEqual(w.counts,{registeredPools:37,unavailablePools:20,possibleCycles:2736,prunedCycles:1699,blockedCycles:1012,attemptedClosures:25,quotedCycles:21,failedClosures:4,grossPositive:0});
 assert.equal(w.paths.length,21);assert.equal(w.bestGrossUsdcUnits,'-303323224');assert.equal(w.bestNetUsdcUnits,'-303873224');
 assert.deepEqual(w.paths[0].bestPath.tokenOrder,['USDC','wstETH','WETH','USDC']);
 assert.equal(new Set(w.paths.map(p=>JSON.stringify(p.bestPath))).size,21);
 assert.ok(w.paths.every(p=>BigInt(p.grossUsdcUnits)<0n&&BigInt(p.netUsdcUnits)<0n));
});
test('additional archive refuses mismatched receipt timing and analysis',async()=>{
 const a=JSON.parse(await readFile(new URL('../../docs/evidence/base-2026-12-30-expanded-triangle-1-result.json',import.meta.url)));
 assert.equal(buildWstethReview(a).paths.length,21);
 for(const alter of [x=>x.sampleIndex=2,x=>x.requests[1].startedAt=x.requests[0].completedAt,x=>x.finishedAt=x.startedAt,x=>x.requests[0].httpStatus=429,x=>x.analysis.samples[0].positiveCounts.grossUsdcUnits.positive=1,x=>x.report.block.hash='0x'+'1'.repeat(64)]){
  const bad=structuredClone(a);alter(bad);assert.throws(()=>buildWstethReview(bad));
 }
});
