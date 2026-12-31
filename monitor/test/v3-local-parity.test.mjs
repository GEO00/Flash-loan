import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {comparePinnedLocalV3} from '../v3-local-parity.mjs';
const b=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-local-benchmark.json',import.meta.url)),a=JSON.parse(b);
test('actual snapshot replay reproduces all six exact archived quote amounts, prices and endpoint counts',async()=>{
 assert.equal(createHash('sha256').update(b).digest('hex'),'ac2e8414d3ee1752ec40d4690f3bc08c816341b98b77f18823407efa69f0087f');
 const p=await comparePinnedLocalV3();assert.deepEqual(p,a.parity);
 assert.equal(p.status,'exact_amount_parity');assert.equal(p.matchedLegs,6);assert.equal(p.totalLegs,6);
 assert.ok(p.samples.every(s=>s.originalMode==='live'&&s.originalDecision==='withheld'&&s.originalReasonCodes.includes('live_head_advanced')&&s.legs.every(l=>l.matched&&!l.local.executable)));
 for(const s of p.samples){
  assert.equal(s.legs[0].local.amountOutUnits,'9998951');assert.equal(s.legs[1].inputUnits,s.legs[0].local.amountOutUnits);
  assert.equal(s.legs[1].local.amountOutUnits,'9998874');assert.equal(s.legs[0].local.initializedTicksCrossed,1);
  assert.ok(s.legs[0].local.reasonCodes.includes('lm_pool_hooks_not_validated'));
 }
 assert.equal(p.actualExecutionVerified,false);assert.equal(p.gasParityVerified,false);assert.equal(p.currentFreshnessVerified,false);
});
test('recorded benchmark has exactly 90 fixed local path timings and recomputes its own statistics',()=>{
 assert.equal(a.status,'local_arithmetic_benchmark');assert.equal(a.measurementsUs.length,90);
 for(let i=0;i<30;i++){
  const rows=a.measurementsUs.slice(i*3,(i+1)*3);
  assert.deepEqual(rows.map(x=>x.blockNumber),['77438098','77438101','77438104']);
  assert.ok(rows.every(x=>x.repeat===i&&Number.isSafeInteger(x.elapsedUs)&&x.elapsedUs>=0));
 }
 const sorted=a.measurementsUs.map(x=>x.elapsedUs).sort((a,b)=>a-b),q=p=>sorted[Math.ceil(p*sorted.length)-1];
 assert.deepEqual(a.statsUs,{min:sorted[0],p50:q(.5),p95:q(.95),max:sorted.at(-1)});
 assert.deepEqual(a.statsUs,{min:135,p50:234,p95:655,max:2447});
 assert.match(a.notice,/not state acquisition/);assert.equal(a.executable,false);
});
