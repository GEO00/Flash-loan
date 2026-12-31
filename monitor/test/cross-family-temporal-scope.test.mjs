import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {temporalScope,selectTemporalHeads} from '../cross-family-temporal-scope.mjs';
const source=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-dual-subscription-result.json',import.meta.url)));
const messages=source.journal.filter(r=>r.direction==='receive').map(r=>({...r,message:JSON.parse(r.raw)}));
const stream={headers:messages.filter(r=>r.message.params?.result?.parentHash).map(r=>({elapsedMs:r.elapsedMs,afterBothAcknowledged:true,duringTeardown:false,rawHeader:r.message.params.result})),logs:messages.filter(r=>r.message.params?.result?.transactionHash).map(r=>({elapsedMs:r.elapsedMs,afterBothAcknowledged:true,duringTeardown:false,...r.message.params.result})),bothAcknowledged:true,bothUnsubscribed:true};
test('offline immutable prior direct-view evidence fixes five pools, 80 rows, 218 maximum reads but no provider permission',async()=>{
 const d=await temporalScope();assert.equal(d.addresses.length,5);assert.equal(d.laterQuote.plannedRowsAcrossTwoHeads,80);assert.equal(d.laterQuote.maxTotalReads,218);assert.equal(d.laterQuote.authorized,false);assert.equal(d.executable,false);
});
test('fixture replay of earlier two-pool stream chooses earliest two nonempty chronological heads, not later larger count',async()=>{
 const p=await selectTemporalHeads(stream);assert.equal(p.status,'selected_two_historical_anchors');assert.deepEqual(p.anchors.map(a=>a.head.number),['77474371','77474373']);assert.equal(p.providerLogCompletenessProven,false);
});
test('removal of earliest candidate does not replace it with a later candidate; gaps and missing controls withheld',async()=>{
 const s=structuredClone(stream);s.logs.push({...s.logs[0],removed:true,elapsedMs:s.logs.at(-1).elapsedMs+1});const p=await selectTemporalHeads(s);assert.equal(p.status,'partial_or_withheld');assert.deepEqual(p.anchors.map(a=>a.head.number),['77474371','77474373']);assert.equal(p.anchors[0].status,'withheld_removed_log');
 const g=structuredClone(stream);g.headers.splice(1,1);assert.equal((await selectTemporalHeads(g)).status,'withheld_continuity_break');
 await assert.rejects(selectTemporalHeads({...stream,bothUnsubscribed:false}),/control_acknowledgements_missing/);
});
