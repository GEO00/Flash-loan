import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {comparePinnedSpotBounds} from '../v3-spot-bound-replay.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
test('actual frozen 304-row spot bound replays and retains every quoted/unavailable route and unique leg',async()=>{
 const gz=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-12pool-spot-bound.json.gz',import.meta.url));
 assert.equal(gz.length,48043);assert.equal(sha(gz),'08fd6971dc2a3de5c4a130c16fa8eaaf1108d4c860dbe914fddecd4795e0ec5c');
 const raw=gunzipSync(gz,{maxOutputLength:1514346});
 assert.equal(raw.length,1514346);assert.equal(sha(raw),'f390520b8612b640d00d2ab90bddb2c25b7a338efc9a4c13641f887b458be892');
 const result=await comparePinnedSpotBounds();assert.deepEqual(result,JSON.parse(raw));
 const s=result.summary;assert.equal(s.retainedRows,304);assert.equal(s.directQuotedRows,288);assert.equal(s.directUnavailableRows,16);
 assert.equal(s.nonpositiveCeilings,266);assert.equal(s.positiveInconclusiveCeilings,38);assert.equal(s.directUniqueQuotedLegs,341);assert.equal(s.directUniqueUnavailableLegs,4);
 assert.equal(s.uniqueLocalWithheldLegsWithConditionalCeiling,38);assert.equal(s.localWithheldDirectQuotedRows.nonpositiveCeilings,50);assert.equal(s.localWithheldDirectQuotedRows.positiveInconclusiveCeilings,34);
 assert.equal(s.directRouteBoundViolations,0);assert.equal(s.directLegBoundViolations,0);assert.equal(s.localRouteBoundViolations,0);
 assert.equal(result.currentVerified,false);assert.equal(result.candidateEligible,false);assert.equal(result.executable,false);
});
