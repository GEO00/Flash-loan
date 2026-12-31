import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {validateRecord} from '../v3-spot-prepared-benchmark.mjs';
test('retained balanced-order benchmark record validates exact graphs and timing summaries (does not retime)',async()=>{
 const raw=fs.readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-spot-prepared-benchmark-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'9584dc570dc7e07b9863e93a4cf3e26745b10a5b163018a37bfe9dba008b5f0b');
 const r=JSON.parse(raw);await validateRecord(r);assert.equal(r.rounds.length,32);assert.equal(r.exactOutputsVerified,128);
 const arms=Object.keys(r.arms);for(const a of arms){for(let j=0;j<4;j++)assert.equal(r.rounds.filter(row=>row.order[j]===a).length,8);}
 assert.equal(r.spotCoverage.retainedRows,304);assert.equal(r.graphCoverage.retainedRows,304);assert.equal(r.network,false);assert.equal(r.currentVerified,false);assert.equal(r.executable,false);
});
