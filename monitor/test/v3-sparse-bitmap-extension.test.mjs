import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSparseBitmapExtensionPlan,selectSparseTopology} from '../v3-sparse-bitmap-extension-plan.mjs';
import {auditSparseBitmapExtensionPotential} from '../v3-sparse-bitmap-extension-audit.mjs';
import {readVerifiedMultipoolState} from '../v3-multipool-state-replay.mjs';
const doc=f=>JSON.parse(readFileSync(new URL('../../docs/evidence/'+f,import.meta.url)));
test('topology-only fixed plan and schedule, bounded exact historical scope',async()=>{
 const p=await buildSparseBitmapExtensionPlan();assert.deepEqual(p,doc('base-2026-12-31-v3-sparse-bitmap-extension-plan.json'));
 assert.equal(p.schedule.length,94);assert.equal(p.newWordPairs,28);assert.equal(p.overlapWordPairs,6);
 assert.deepEqual(p.pools.map(x=>[x.poolId,x.centerWord,x.allWords[0],x.allWords.at(-1)]),[['0x4c1e404a013bf1917faf2dbf5e5cef3e9bafb5aa',-1034,-1042,-1026],['0xe9e25e35aa99a2a60155010802b81a25c45ba185',-244,-252,-236]]);
 assert.equal(p.schedule.filter(x=>x.role==='bitmap').length,34);assert.equal(p.schedule.filter(x=>x.role==='lens_word').length,34);assert.equal(p.networkAuthorized,false);assert.equal(p.executable,false);
});
test('synthetic topology mutants cannot substitute different pool, block or sparse count',async()=>{
 const s=(await readVerifiedMultipoolState()).snapshots;
 const m=structuredClone(s);m[0].block.number='77474372';assert.throws(()=>selectSparseTopology(m),/snapshot_scope_invalid/);
 const n=structuredClone(s);n[0].bitmapWords.reverse();assert.throws(()=>selectSparseTopology(n),/source_word_scope_invalid/);
 const x=structuredClone(s);x.find(p=>p.poolAddress.startsWith('0x4c1e')).bitmapWords[1].ticks.push({synthetic:true});assert.throws(()=>selectSparseTopology(x),/sparse_scope_count_changed/);
 const d=structuredClone(s);d[0]=d[1];assert.throws(()=>selectSparseTopology(d),/snapshot_scope_invalid/);
});
test('post-freeze direct endpoint audit only gives optimistic upper bound, no inferred quotes',async()=>{
 const a=await auditSparseBitmapExtensionPotential();assert.deepEqual(a,doc('base-2026-12-31-v3-sparse-bitmap-extension-audit.json'));
 assert.deepEqual([a.withheldUniqueLegs,a.endpointPossiblyCoveredLegs,a.endpointOutsideLegs],[38,4,34]);
 assert.deepEqual([a.withheldRoutes,a.endpointPossiblyCoveredRoutes,a.endpointOutsideRoutes],[84,12,72]);
 assert.equal(a.executable,false);assert.equal(a.currentVerified,false);
});
