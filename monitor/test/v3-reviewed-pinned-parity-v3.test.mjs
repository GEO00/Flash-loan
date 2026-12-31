import test from 'node:test';import assert from 'node:assert/strict';
import {verifyPinnedTwelveParity} from '../v3-reviewed-pinned-parity-v3.mjs';
test('actual complete twelve-pool scope replays direct and independent state, retaining all 304 rows, zero mismatches',async()=>{
 const a=await verifyPinnedTwelveParity(),c=a.parity.coverage;
 assert.equal(a.statePoolCoverage,12);assert.equal(a.withheldPools.length,0);
 assert.equal(a.directCoverage.quotedRows,288);assert.equal(a.directCoverage.quoteUnavailableRows,16);
 assert.equal(c.retainedRows,304);assert.deepEqual(c.rows,{exact:204,mismatch:0,local_withheld:84,direct_unavailable:16});
 assert.equal(c.directUniqueQuotedLegs,341);assert.equal(c.directUniqueUnavailableLegs,4);
 assert.deepEqual(c.uniqueLegs,{exact:303,mismatch:0,local_withheld:38,direct_unavailable:0});
 assert.deepEqual(c.unavailableLegs,{bothWithheld:4,localQuoteWithoutDirectReference:0});
 assert.ok(a.parity.independentLegs.filter(l=>l.status==='local_withheld').every(l=>l.local.reasonCodes.includes('unknown_bitmap_word')));
 assert.equal(c.localGraph.unsearchedRows,0);assert.equal(c.localGraph.withheldRows,100);
 assert.equal(a.currentVerified,false);assert.equal(a.executable,false);assert.equal(a.candidateEligible,false);
});
