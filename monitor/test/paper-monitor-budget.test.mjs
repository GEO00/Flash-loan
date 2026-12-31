import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BUDGET_RESEARCH_SOURCES,readPaperBudget,projectPaperBudget,planPaperWindows,DEFAULT_PAPER_POLICY,compareRetrospectiveRanges,RETROSPECTIVE_RANGE_POLICY,compareArchivedShockRangeCosts} from '../paper-monitor-budget.mjs';
const evidence=()=>BUDGET_RESEARCH_SOURCES.map(s=>readFileSync(new URL('../../docs/evidence/base-2026-12-31-'+s.file,import.meta.url)));
test('three distinct raw-wire sessions have measured UTF-8 bytes, not account billing',()=>{
 const r=readPaperBudget();assert.deepEqual(r,projectPaperBudget(evidence()));
 assert.deepEqual(r.wss.map(s=>[s.source,s.durationMs,s.notifications.heads.count,s.notifications.heads.bytes,s.notifications.logs.count,s.notifications.logs.bytes]),
  [['shockStream',117080,570,1051783,551,614530],['dualStream',3979,6,11076,12,13538],['crossFamilyStream',5681,10,18456,6,6897]]);
 assert.equal(r.totalKnownWssBytes,1716280);
 assert.equal(r.totalKnownWssEstimateCentiCu,6877120);
 assert.equal(r.forecast.continuous30DayCu,1475600717);
 assert.equal(r.forecast.maxMinutesPerDayIfEntireFreeQuotaUsed,29);
 assert.equal(r.actualAccountUsageCu,null);assert.equal(r.actualRemainingQuotaCu,null);
 assert.equal(r.currentVerified,false);assert.equal(r.executable,false);
});
test('HTTP evidence uses method-weighted costs, not average RPC estimates',()=>{
 const r=readPaperBudget();
 assert.deepEqual(Object.entries(r.probes).map(([k,v])=>[k,v.requests,v.estimatedCu]),[
  ['shockExact',11,280],['shockDirect',197,4856],['temporalSpot',64,1332],['temporalDirect',87,2188],['twelvePoolDirect',405,10408],['aeroCbBtc',143,3596]]);
 assert.equal(r.probes.shockDirect.estimatedCu+r.probes.shockExact.estimatedCu,5136);
});
test('pinned bytes fail closed on mutation, omission and reorder',()=>{
 const b=evidence();for(let i=0;i<b.length;i++){const t=[...b];t[i]=Buffer.from(t[i]);t[i][0]^=1;assert.throws(()=>projectPaperBudget(t),/evidence invalid/);}
 assert.throws(()=>projectPaperBudget(b.slice(1)),/evidence invalid/);
 assert.throws(()=>projectPaperBudget([...b].reverse()),/evidence invalid/);
});
test('budget policy requires explicit confirmed quota and does not authorize provider requests',()=>{
 assert.deepEqual(planPaperWindows(),{status:'budget_unknown',authorizationRequired:true,networkAllowed:false});
 assert.equal(planPaperWindows({confirmedRemainingCu:30000000}).status,'budget_unknown');
 const exhausted=planPaperWindows({confirmedRemainingCu:6000000,daysRemaining:10});
 assert.equal(exhausted.status,'budget_exhausted');assert.equal(exhausted.affordableWindows,0);
 const insufficient=planPaperWindows({confirmedRemainingCu:10000000,daysRemaining:30});
 assert.equal(insufficient.status,'budget_insufficient_for_plan');assert.equal(insufficient.networkAllowed,false);
 const fit=planPaperWindows({confirmedRemainingCu:30000000,daysRemaining:30});
 assert.equal(fit.status,'budget_estimate_fits_for_review');assert.equal(fit.authorizationRequired,true);assert.equal(fit.networkAllowed,false);
 assert.equal(fit.plannedWindows,90);assert.equal(fit.perWindowCu,230040);assert.equal(fit.plannedCu,20703600);assert.equal(fit.requiredRemainingCu,26703600);
 assert.equal(fit.sharedReserveCu,DEFAULT_PAPER_POLICY.sharedReserveCu);assert.equal(fit.continuousCoverage,false);
 assert.throws(()=>planPaperWindows({confirmedRemainingCu:30000001,daysRemaining:30}));
 assert.throws(()=>planPaperWindows({confirmedRemainingCu:30000000,daysRemaining:32}));
});
test('free Base ten-block cap invalidates continuous range budget; sampled comparison remains hypothetical',()=>{
 assert.equal(compareRetrospectiveRanges().status,'budget_unknown');
 const r=compareRetrospectiveRanges({confirmedRemainingCu:30000000,daysRemaining:30});
 assert.equal(r.wssPlannedCu,20703600);assert.equal(r.wssRequiredRemainingCu,26703600);
 assert.deepEqual(r.scenarios.map(({continuous:c,sampled:s})=>[c.intervalSeconds,c.nominalBlocksPerInterval,c.plannedRangesPerInterval,c.plannedRangeAttempts,c.plannedCu,c.requiredRemainingCu,s.plannedRangeAttempts,s.plannedCu,s.requiredRemainingCu]),[
  [30,150,15,1296000,129900000,135900000,13500,1650000,7650000],
  [60,300,30,1296000,129900000,135900000,13500,1650000,7650000],
  [300,1500,150,1296000,129900000,135900000,13500,1650000,7650000]]);
 assert.ok(r.scenarios.every(s=>s.continuous.status==='budget_insufficient_for_plan'&&s.sampled.status==='budget_estimate_fits_for_review'));
 assert.equal(r.policy,RETROSPECTIVE_RANGE_POLICY);assert.equal(r.policy.maxBlocksPerRange,10);assert.equal(r.policy.nominalBlockMs,200);
 assert.equal(r.policy.retriesPerRange,0);assert.equal(r.policy.maxResponseBytes,2097152);assert.equal(r.policy.maxLogsPerRange,5000);
 assert.equal(r.actualRetrospectiveReads,null);assert.equal(r.actualEvents,null);
 assert.equal(r.coverageVerified,false);assert.equal(r.currentVerified,false);assert.equal(r.executable,false);assert.equal(r.networkAllowed,false);
 assert.ok(compareRetrospectiveRanges({confirmedRemainingCu:6000000,daysRemaining:30}).scenarios.every(s=>s.continuous.status==='budget_exhausted'&&s.sampled.status==='budget_exhausted'));
 assert.throws(()=>compareRetrospectiveRanges({confirmedRemainingCu:30000001,daysRemaining:30}));
});
test('same 570 observed heads, retrospective range counterfactual only',()=>{
 assert.deepEqual(compareArchivedShockRangeCosts(readPaperBudget()),{observedHeads:570,observedContiguousBlocks:570,plannedLogCalls:57,plannedHeaderReads:4,plannedChainReads:1,plannedOriginReads:62,estimatedCu:3500,wssEstimatedCentiCu:6669252,actualRetrospectiveReads:0,coverageVerified:false,currentVerified:false,executable:false});
});
