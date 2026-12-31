import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {validateScreenBenchmark} from '../v3-screened-benchmark.mjs';
test('screened CPU-only benchmark retains both distinct outputs and exact paired timing summaries',async()=>{
 const bytes=fs.readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-screened-benchmark-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'61286651ac948bafc9c24ba38a3443eac6f0580c1e82950f3abd539df27030db');
 const a=await validateScreenBenchmark(JSON.parse(bytes));
 assert.equal(a.digests.full,'f84abb078a9484c007c5462734aa65eb8023264cb0d8198ef35d962c6e7a06f5');
 assert.equal(a.digests.screen,'036820e561653f5d29684acf768bf266765faed3b743d48d234b94a27d030f0a');
 assert.deepEqual(a.fullMicroseconds,{min:16876,median:24436,p95:70962,max:79581});
 assert.deepEqual(a.screenMicroseconds,{min:2480,median:4133,p95:19048,max:30549});
 assert.equal(a.timedOutputsIndividuallyMatched,80);assert.equal(a.coverages.full.uniqueQuoteCalls,287);assert.equal(a.coverages.screen.uniqueQuoteCalls,2);
 assert.equal(a.coverages.screen.conditionallyScreenedRows,266);assert.equal(a.coverages.screen.localWithheldRows,38);
 assert.equal(a.coverages.screen.localQuotedRows,0);assert.equal(a.currentVerified,false);assert.equal(a.network,false);assert.equal(a.executable,false);
});
