import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {comparePinnedFourPoolV2} from '../v3-four-pool-v2-parity.mjs';
test('actual fixed historical independent sources replay all 24 path rows and 32 direct quote receipts exactly',async()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-four-pool-quote-local-v2-parity.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'dabddc056d0622f5cc814ecb7ff1f10ba830392ed791c14b989168bb6ebb1f66');
 const r=await comparePinnedFourPoolV2();assert.deepEqual(r,JSON.parse(raw));
 assert.deepEqual(r.coverage.rows,{total:24,exact:24,withheld:0,mismatch:0});
 assert.deepEqual(r.coverage.directIndependentLegs,{total:32,exact:32,withheld:0,mismatch:0});
 for(const k of ['direct100Legs','direct500Legs'])assert.deepEqual(r.coverage[k],{total:16,exact:16,withheld:0,mismatch:0});
 assert.equal(r.coverage.v1RepeatSame,16);assert.equal(r.coverage.graph.uniqueQuoteCalls,32);assert.equal(r.coverage.graph.cacheHits,16);
 assert.ok(r.rows.every(x=>x.executable===false&&x.candidateEligible===false));
 assert.equal(r.executable,false);assert.equal(r.currentVerified,false);assert.equal(r.candidateEligible,false);
});
