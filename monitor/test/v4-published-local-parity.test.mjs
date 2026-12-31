import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {buildPublishedLocalParity} from '../v4-published-local-parity.mjs';
let a;
before(()=>{a=buildPublishedLocalParity()});
test('actual archive traversed interval model independently reproduces 30/36 nominal and 21/21 actual local event tuples',()=>{
 assert.equal(a.parity.plannedNominalLegs,36);assert.equal(a.parity.modeledNominalLegs,30);assert.equal(a.parity.matchedNominalLegs,30);
 assert.equal(a.parity.plannedRows,12);assert.equal(a.parity.modeledCompleteRows,9);assert.equal(a.parity.matchedCompleteRows,9);
 assert.equal(a.parity.actualLocalLegs,21);assert.equal(a.parity.matchedActualLocalLegs,21);assert.equal(a.parity.initializedCrossingsInComputedLegs,0);
 assert.ok(a.rows.flatMap(r=>r.legs).every(l=>l.remainingInputUnits==='0'&&l.consumedInputUnits===l.amountInUnits&&l.completeTraversedBitmapCoverage&&!l.wholeWordLiquidityCoverage));
});
test('unobserved adjacent words withhold full route but retain prior successfully modeled legs',()=>{
 assert.deepEqual(a.parity.withheldRows.map(r=>[r.rowId,r.legIndex,r.reason,r.missingCoverage.word]),[['parent:1000000',1,'unknown_bitmap_word',-194],['event:500000',1,'unknown_bitmap_word',-194],['event:1000000',1,'unknown_bitmap_word',-194]]);
 assert.ok(a.rows.filter(r=>r.status==='model_withheld').every(r=>r.closingOutputUnits===null&&r.grossDeltaUnits===null&&r.legs.length===1&&r.followingLegsNotAttempted===1&&r.closingParity===null));
});
test('bounded exact model sizes refine around evaluated objectives, preserve unavailable and unmeasured rows',()=>{
 const [p,e]=[a.optimizer.parent,a.optimizer.event];
 assert.deepEqual([p.evaluatedCount,e.evaluatedCount,p.modeledCompleteCount,e.modeledCompleteCount,p.withheldCount,e.withheldCount],[54,56,44,44,10,12]);
 for(const o of [p,e]){
  assert.equal(o.positiveZeroFinancingScenarioCount,0);assert.equal(o.globalOptimum,null);assert.equal(o.exhaustive,false);
  assert.equal(new Set(o.evaluations.map(r=>r.principalUnits)).size,o.evaluatedCount);
  assert.ok(o.evaluations.every(r=>BigInt(r.principalUnits)>=10000n&&BigInt(r.principalUnits)<=1000000n&&r.headRole===o.headRole));
  assert.ok(o.evaluations.filter(r=>r.status==='model_withheld').every(r=>r.costScenario===null&&r.blocker.missingCoverage.word===-194));
  assert.equal(o.evaluations.filter(r=>r.costScenario?.actualLocalSettlementVerified).length,o.headRole==='parent'?4:3);
  assert.ok(o.evaluations.filter(r=>r.costScenario&&!r.costScenario.actualLocalSettlementVerified).every(r=>r.costScenario.actualLocalGasUsedUnits===null&&r.costScenario.actualAllInCostUnits===null));
  assert.ok(o.evaluations.filter(r=>r.costScenario).every(r=>r.costScenario.assumedGasUnits==='367900'&&BigInt(r.costScenario.zeroFinancingDeltaUnits)<0n));
 }
 assert.deepEqual(p.bestEvaluatedGross,{principalUnits:'185937',objectiveUnits:'765',modelReferenceOnly:true,actualLocalMeasured:false});
 assert.deepEqual(e.bestEvaluatedGross,{principalUnits:'65331',objectiveUnits:'91',modelReferenceOnly:true,actualLocalMeasured:false});
 assert.equal(p.bestEvaluatedZeroFinancingScenario.objectiveUnits,'-1595');assert.equal(e.bestEvaluatedZeroFinancingScenario.objectiveUnits,'-2255');
 assert.equal(p.bestEvaluatedFiveBpsScenario.objectiveUnits,'-1687');assert.equal(e.bestEvaluatedFiveBpsScenario.objectiveUnits,'-2286');
 assert.equal(a.actualLiveProfitDetermined,false);assert.equal(a.candidateEligible,false);assert.equal(a.executable,false);
});
test('actual adjacent extension reconciles all 36 quote legs and 110 modeled optimizer samples without inventing tick net',()=>{
 const b=buildPublishedLocalParity({includeAdjacent:true,benchmarkRepeats:2});
 assert.equal(b.sourcePins.adjacent,'c1072f9fa881ded0e661a4b7a7f38df4a813231268cabb78ba667ba95e0f19e9');
 assert.equal(b.coverageScope,'initial_plus_pinned_adjacent_eth_usdt_word');
 assert.equal(b.parity.plannedNominalLegs,36);assert.equal(b.parity.modeledNominalLegs,36);assert.equal(b.parity.matchedNominalLegs,36);
 assert.equal(b.parity.modeledCompleteRows,12);assert.equal(b.parity.matchedCompleteRows,12);assert.deepEqual(b.parity.withheldRows,[]);
 assert.equal(b.parity.matchedActualLocalLegs,21);assert.equal(b.parity.initializedCrossingsInComputedLegs,0);
 assert.ok(b.rows.every(r=>r.status==='model_full_route'&&r.closingParity&&r.legs.every(l=>l.remainingInputUnits==='0'&&l.consumedInputUnits===l.amountInUnits&&l.coverageMode==='traversed_interval'&&!l.wholeWordLiquidityCoverage)));
 const previouslyMissing=new Set(a.parity.withheldRows.map(x=>x.rowId));
 assert.ok(b.rows.filter(x=>previouslyMissing.has(x.rowId)).every(r=>r.legs[1].visitedBitmapWords.includes(-194)));
 const [p,e]=[b.optimizer.parent,b.optimizer.event];
 assert.deepEqual([p.evaluatedCount,e.evaluatedCount,p.modeledCompleteCount,e.modeledCompleteCount,p.withheldCount,e.withheldCount],[54,56,54,56,0,0]);
 assert.ok([p,e].every(o=>o.positiveZeroFinancingScenarioCount===0&&o.globalOptimum===null&&!o.exhaustive&&!o.candidateEligible));
 assert.deepEqual(p.bestEvaluatedGross,a.optimizer.parent.bestEvaluatedGross);assert.deepEqual(e.bestEvaluatedGross,a.optimizer.event.bestEvaluatedGross);
 assert.deepEqual(p.bestEvaluatedFiveBpsScenario,a.optimizer.parent.bestEvaluatedFiveBpsScenario);assert.deepEqual(e.bestEvaluatedFiveBpsScenario,a.optimizer.event.bestEvaluatedFiveBpsScenario);
 assert.equal(b.cpuTiming.repeats,2);assert.equal(b.cpuTiming.evaluationsPerRun,110);assert.ok(b.cpuTiming.outputsIdentical&&!b.cpuTiming.includesRPC&&!b.cpuTiming.includesArchiveLoad);
 assert.equal(b.allTickCoverageVerified,false);assert.equal(b.actualAllInCostDetermined,false);assert.equal(b.executable,false);
});
