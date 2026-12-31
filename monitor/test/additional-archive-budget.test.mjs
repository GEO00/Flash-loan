import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readAdditionalArchiveBudget, projectAdditionalArchiveBudget, MANIFEST_NAME, MANIFEST_SHA256 } from '../additional-archive-budget.mjs';

const root = new URL('../../docs/evidence/',import.meta.url);
const get = name => readFileSync(new URL(name,root));
const sha = b => createHash('sha256').update(b).digest('hex');
const m = get(MANIFEST_NAME), spec = JSON.parse(m);
const files = spec.sources.map(s => ({result:get(s.result.name),journal:get(s.journal.name)}));

test('sixteen separate actual archived journals replay exact fixed method budget', () => {
  assert.equal(sha(m),MANIFEST_SHA256);
  const a=readAdditionalArchiveBudget(), output=get('base-2026-12-31-additional-archive-budget-result.json');
  assert.equal(JSON.stringify(a,null,2)+'\n', output.toString());
  assert.equal(a.completedRuns,16);
  assert.equal(a.observedOriginRequests,1069);
  assert.equal(a.estimatedMethodCu,28116);
  assert.deepEqual(a.methodCounts,{
    eth_chainId:16,eth_getBlockByNumber:64,eth_getCode:160,eth_call:756,
    eth_getTransactionReceipt:8,eth_getBlockReceipts:2,eth_getLogs:63
  });
  assert.equal(a.actualBilledCu,null);
  assert.equal(a.actualRemainingQuota,null);
  assert.equal(a.paidPlanAuthorized,false);
  assert.equal(a.executable,false);
  assert.equal(a.rates.blockReceiptsThroughputCu,500);
  assert.equal(a.rates.methodCu.eth_getBlockReceipts,20);
});
test('exact historical read overlap never becomes saved provider usage',()=>{
  const a=readAdditionalArchiveBudget(), r=a.exactHashViewOverlap;
  assert.equal(r.observedRecords,916);
  assert.equal(r.distinctExactMethodParamKeys,804);
  assert.equal(r.crossRunRepeatedKeys,77);
  assert.equal(r.crossRunRepeatedOccurrences,112);
  assert.deepEqual(r.crossRunRepeatByMethod,{eth_getCode:56,eth_call:56});
  assert.equal(r.conflictingKeys,0);
  assert.equal(r.withinRunRepeatOccurrences,0);
  assert.equal(r.nominalRepeatMethodCu,2576);
  assert.equal(r.actualRequestsSaved,0);
  assert.equal(r.actualCuSaved,0);
  assert.equal(r.safeToReuseEstablished,false);
});
test('missing, reordered, or modified actual journals and manifest fail closed',()=>{
  const bad=Buffer.from(m);bad[0]^=1;
  assert.throws(()=>projectAdditionalArchiveBudget(bad,files),/unavailable or invalid/);
  assert.throws(()=>projectAdditionalArchiveBudget(m,files.slice(0,-1)),/unavailable or invalid/);
  const swapped=files.slice();[swapped[0],swapped[1]]=[swapped[1],swapped[0]];
  assert.throws(()=>projectAdditionalArchiveBudget(m,swapped),/unavailable or invalid/);
  const modified=files.slice();const j=Buffer.from(modified[0].journal);j[30]^=1;modified[0]={...modified[0],journal:j};
  assert.throws(()=>projectAdditionalArchiveBudget(m,modified),/unavailable or invalid/);
});
