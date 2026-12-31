// Replay a fixed actual loaded-state measurement; do not claim timing parity
// on another computer or derive wall/network performance from CPU timings.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {validateBenchmarkRecord,quantiles} from '../v3-twelve-prepared-benchmark.mjs';
const p=new URL('../../docs/evidence/base-2026-12-31-v3-twelve-prepared-benchmark-result.json',import.meta.url);
const bytes=fs.readFileSync(p),hash=createHash('sha256').update(bytes).digest('hex');
const parsed=JSON.parse(bytes);
test('frozen 40-pair loaded 12-pool measurement replays whole-graph identity and exact timing summaries',async()=>{
  assert.equal(hash,'2e8e502aa7a431604862ae3670a9ddc30efdfa714baae929f7ff80db8a9189b6');
  const r=await validateBenchmarkRecord(parsed);
  assert.equal(r.graphSHA256,'f84abb078a9484c007c5462734aa65eb8023264cb0d8198ef35d962c6e7a06f5');
  assert.deepEqual(r.v3Microseconds,{min:59176,median:77605,p95:140217,max:183740});
  assert.deepEqual(r.v4Microseconds,{min:14405,median:20935,p95:29228,max:30106});
  assert.equal(r.equalEntireGraphs,80);
  assert.equal(r.actualHistoricalQuoteParityRows,204);
  assert.equal(r.coverage.withheldRows,100);
  assert.equal(r.currentVerified,false);assert.equal(r.executionEligible,false);assert.equal(r.executable,false);
});
test('timing summaries require the full predeclared 40 samples and integer nonnegative measurements',()=>{
  for(const values of [[],Array(39).fill(1),Array(40).fill(-1),Array(40).fill(1.5),Array(40).fill(NaN)])assert.throws(()=>quantiles(values),/timing_rows_invalid/);
  assert.deepEqual(quantiles(Array.from({length:40},(_,i)=>i)),{min:0,median:19,p95:37,max:39});
});
