import test from 'node:test';import assert from 'node:assert/strict';
import {verifyPinnedBenchmark} from '../v3-dual-projection-benchmark.mjs';
test('actual independently acquired first nonempty dual-state snapshot matches all four loaded projection local routes; timings immutable',async()=>{
 const a=await verifyPinnedBenchmark();
 assert.equal(a.iterations,60);assert.equal(a.warmups,10);assert.equal(a.localRowsMatched,4);assert.equal(a.localGrossPositive,0);
 assert.deepEqual(a.loadedProjectionPlusFourRoutesMicroseconds,{min:3294,median:5337,p95:15471,max:66437});
 assert.equal(a.currentVerified,false);assert.equal(a.actualQuoterCompared,false);assert.equal(a.executable,false);
});
