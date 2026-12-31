// Characterization only: direct generic normalizer is not a trusted
// raw-archive admission boundary. The frozen reader is the safe interface.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {normalizeArchive,readPinnedV3State} from '../v3-local-state-normalize.mjs';
const raw=()=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-local-state-result.json.gz',import.meta.url)),{maxOutputLength:2*1024*1024}));
test('synthetic provenance mutation shows direct normalizeArchive accepts forged source archive SHA and raw count (not pinned reader)',async()=>{
 const input=raw();input.sourceArchiveSHA256='f'.repeat(64);input.requests=0;input.executable=true;
 const direct=await normalizeArchive(input);
 assert.equal(direct.sourceArchiveSHA256,'f'.repeat(64)); // Known gap: copied metadata not replay-validated.
 assert.equal(direct.status,'observed');assert.equal(direct.executable,false);assert.equal(direct.snapshots.length,6);
 assert.equal(direct.rawArchiveSHA256,undefined);
 const pinned=await readPinnedV3State();
 assert.notEqual(pinned.sourceArchiveSHA256,direct.sourceArchiveSHA256);
 assert.match(pinned.rawArchiveSHA256,/^[a-f0-9]{64}$/);
});
test('synthetic getter data mutation is rejected by generic replay',async()=>{
 const input=raw();input.snapshots[0].pools[0].liquidity='1234';
 await assert.rejects(()=>normalizeArchive(input),/replay_mismatch/);
});
