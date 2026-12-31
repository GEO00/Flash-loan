import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readWethDepthContextCeiling} from '../weth-depth-context-ceiling-replay.mjs';
test('actual six context-specific fee views close both remaining conditional size rows',async()=>{
 const a=await readWethDepthContextCeiling();
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-31-weth-depth-context-ceiling-result.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'79ec9c0d357643d9eab1d264151304ea42c71ddd26bb776a0fdd65ea8f6ee915');
 assert.equal(JSON.stringify(a,null,2)+'\n',raw.toString());
 assert.deepEqual([a.plannedPriorRows,a.priorConditionallyExcludedRows,a.observedContextRows,a.contextConditionallyExcludedRows,a.contextConditionallyInconclusiveRows],[8,6,2,2,0]);
 assert.deepEqual(a.rows.map(r=>[r.head.number,r.observedContextFeeBps,r.conditionalBasicFeeFloorUnits,r.conditionalBasicFirstOutputUpperWethRaw,r.conditionalGrossUpperUsdcUnits,r.conditionalAfterAssumedReserveUpperUsdcUnits]),
 [['77512003','30','3000000','606569990312141008','-1881106','-2431106'],['77512004','30','3000000','606569990312141008','-1668656','-2218656']]);
 assert.ok(a.rows.every(r=>r.observedContextToxic===false&&r.observedContextMevFeeBps==='0'&&r.actualEffectiveExecutionFeeVerified===false&&r.actualQuoteAttempted===false&&r.executable===false));
 assert.equal(a.candidateEligible,false);assert.equal(a.actualConsumedInputVerified,false);assert.equal(a.loanAvailability,'unknown');
});
