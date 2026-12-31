import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readWethDepthSizeEvidence} from '../weth-depth-size-replay.mjs';
test('actual 93-read depth archive, same historical reserves and exact eight-row saturation screen',async()=>{
 const a=await readWethDepthSizeEvidence(), raw=readFileSync(new URL('../../docs/evidence/base-2026-12-31-weth-depth-size-ceiling-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'31e72e1d0aa7cf70dba1c4780f0d81091b8688dcda5bb92ee48a50495d91626d');
 assert.equal(JSON.stringify(a,null,2)+'\n',raw.toString());
 assert.deepEqual(a.blocks.map(b=>b.head.number),['77512003','77512004']);
 for(const b of a.blocks){
   assert.deepEqual(b.observation.aeroTokenBalances,['1593011130878944466313','2617385252424']);
   assert.equal(b.observation.premiumReferenceBps,'5');
 }
 for(const c of Object.values(a.coverage))assert.deepEqual(c,{plannedRows:8,conditionallyExcluded:6,conditionalInconclusive:2,withheld:0,allSizeConditionalExcludedDirections:2});
 const survives=a.blocks.flatMap(b=>b.cases.flatMap(c=>c.cases.at(-1).rows.filter(r=>r.status==='conditional_inconclusive').map(r=>[b.head.number,c.order,r.principalUnits,r.conditionalAfterScenarioUpperUsdcUnits])));
 assert.deepEqual(survives,[['77512003','AERO_UNI','1000000000','571114'],['77512004','AERO_UNI','1000000000','784203']]);
 assert.deepEqual(a.blocks.map(b=>b.cases[1].cases.at(-1).necessaryPositiveInterval),[['50804527','2574649739'],['41637576','3141485981']]);
 assert.equal(a.actualQuoteAttempted,false);assert.equal(a.actualAeroFeeUnknown,true);assert.equal(a.candidateEligible,false);assert.equal(a.executable,false);
});
