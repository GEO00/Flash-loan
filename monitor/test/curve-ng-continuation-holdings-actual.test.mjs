import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {readVerifiedEvidence} from '../curve-ng-continuation-holdings-runner.mjs';
const p='base-2026-12-31-curve-ng-continuation-holdings-',dir=new URL('../../docs/evidence/',import.meta.url),f=n=>new URL(p+n,dir);
test('actual sealed 23 token-only reads, 8 historical holding pairs below research threshold; no reserves or quotes',()=>{
 const a=readVerifiedEvidence(f('result.json.gz'),'adb2f521c88c046bf4ce81890e923370186e202004f94fd90a9f6ea9f3c57dbb',f('journal.jsonl.gz'),'4cbee93e0404ef73f9f89ad228454f438d48ca8b764ded6a3871a6dc664e8c0e','acdf4f2d907c8d6fc80f39e483b3c2fabe0246af480897695d50fd62a2c243af','7100164479a46684d86f204b9ab3b83ea9906ae78820a9f4885cb6dced5b9767');
 assert.equal(a.sourceType,'historical_exact_hash_token_holding_observation');assert.equal(a.status,'observed_token_holdings_only');assert.equal(a.requests,23);assert.equal(a.stopReason,null);
 assert.equal(Date.parse(a.finishedAt)-Date.parse(a.startedAt),20976);assert.equal(Math.min(...a.journal.slice(1).map((x,i)=>Date.parse(x.startedAt)-Date.parse(a.journal[i].finishedAt))),530);
 assert.deepEqual(a.projection.coverage,{plannedAddresses:8,plannedHoldingReads:16,observedAddresses:8,minimumHoldingsMet:0,belowMinimum:8,withheld:0});assert.equal(a.projection.canonicalRecheckMatched,true);
 assert.deepEqual(a.projection.rows.map(r=>[r.index,...r.holdings.map(h=>h.units)]),[[4,'5951','5595'],[5,'0','0'],[6,'0','0'],[7,'0','0'],[8,'0','0'],[9,'0','0'],[10,'0','0'],[11,'92840','99151']]);
 assert.ok(a.projection.rows.every(r=>r.status==='raw_holdings_observed'&&r.resourceTriage==='below_minimum_nominal_holding_threshold'));
 assert.ok(gunzipSync(readFileSync(f('journal.jsonl.gz'))).equals(Buffer.from(a.journal.map(x=>JSON.stringify(x)+'\n').join(''))));
 for(const k of ['registryMembershipVerified','poolRuntimeVerified','sourceBytecodeEquivalence','reservesVerified','usableLiquidityInferred','quoteAttempted','currentVerified','executable'])assert.equal(a[k],false);
});
