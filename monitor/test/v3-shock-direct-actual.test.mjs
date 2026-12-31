import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {buildManifest,replayEvidence} from '../v3-shock-direct.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),dir=new URL('../../docs/evidence/',import.meta.url);
function pinnedGz(name,gzipSha,rawSha,size){
 const gz=readFileSync(new URL(name,dir));assert.equal(sha(gz),gzipSha);
 const raw=gunzipSync(gz,{maxOutputLength:size});assert.equal(raw.length,size);assert.equal(sha(raw),rawSha);return raw;
}
test('actual shock direct before/after quote archive, independent raw journal and exact sealed plan replay',async()=>{
 const p=readFileSync(new URL('base-2026-12-31-v3-shock-direct-manifest.json',dir));assert.equal(sha(p),'82b27353f73d742875555d76db8d33489f5b52046ea2a58ce2709a692315c942');
 const m=JSON.parse(p);assert.deepEqual(await buildManifest(m.seals),m);
 const r=JSON.parse(pinnedGz('base-2026-12-31-v3-shock-direct-result.json.gz','5fa025c93fd8003adc7ff10ab90eb125560acd3e32e699cfa79cbd33caf09f6a','0b4a7ae347b7f8a61ae6e95e3b7cfc6d5b20640c4f86f2822768d175aefb4394',1486990));
 const j=pinnedGz('base-2026-12-31-v3-shock-direct-journal.jsonl.gz','9d90e43cdb302b484a27162f40ec9537e9e2af1072cadb71421e89e229b64a19','3a35bed80e065b8989893a9c1eccf9329c2141a457f16d82bfe05ee88a7fa77e',1294274).toString().trim().split('\n').map(JSON.parse);
 assert.deepEqual(await replayEvidence(r,j,m),r);assert.equal(r.sourceType,'actual_exact_historical_reconciled_shock_quotes');assert.equal(r.status,'observed');
 assert.equal(r.requests,197);assert.equal(m.reconciliationReads+r.requests,208);assert.equal(r.failure,null);assert.equal(r.blocks.every(b=>b.canonicalRecheckMatched),true);
 assert.deepEqual(r.coverage,{plannedRows:48,quotedRows:48,quoteUnavailableRows:0,withheldRows:0,completedPairs:24,grossPositiveRows:0,referenceFeePositiveRows:0,assumedReservePositiveRows:0,quoteReads:80,cacheHits:16});
 assert.equal(r.pairs.filter(x=>BigInt(x.grossChangeUnits)>0n).length,11);assert.equal(r.pairs.filter(x=>BigInt(x.grossChangeUnits)<0n).length,13);
 assert.equal(r.executable,false);assert.equal(r.currentVerified,false);assert.equal(r.candidateEligible,false);
});
