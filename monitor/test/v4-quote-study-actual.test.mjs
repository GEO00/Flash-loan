import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildManifest,bytes,sha,replay,journalBytes} from '../v4-quote-study-observation.mjs';
import {readVerifiedEvidence} from '../v4-quote-study-runner.mjs';
const path=n=>new URL('../../docs/evidence/base-2026-12-31-v4-fixed-quote-study-'+n,import.meta.url);
const mf='5b36e4735c57ebe415949203228502e000089f715c53fe140b52960dfb0826b2',rg='714576533eafeca839be4e83c4ae60e95fb3d122572ff6ee98ba276d86ab3592',rr='1031ed1329c5e3bad83cade16cfbfe9ba7964332e77d60727f95e361ac777885',jg='64e4d0003795eb8c26b0752e77a191bd0a2b864a8c737d127f2765bd96443096',jr='d74413cd0c72e247fccf9f490d3bd24d691913b0948b30365fd39712a48ca665';
const actual=()=>readVerifiedEvidence(path('result.json.gz'),rg,rr,path('journal.jsonl.gz'),jg,jr);
test('actual 38 historical reads, 32 nominal simulations and all 16 exact finite-size round trips reconcile; zero positive before or after assumptions',()=>{
 const m=buildManifest(),raw=readFileSync(path('manifest.json'));assert.equal(sha(raw),mf);assert.ok(bytes(m).equals(raw));
 const a=actual();assert.equal(a.status,'historical_nominal_quotes_observed');assert.equal(a.requests,38);assert.equal(a.quoteAttempts,32);assert.equal(a.completedRows,16);assert.equal(a.failure,null);assert.equal(a.explicitNotEnoughLiquidityCount,0);
 assert.equal(a.startedAt,'2026-12-31T08:30:02.085Z');assert.equal(a.finishedAt,'2026-12-31T08:30:37.594Z');assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),537);
 assert.equal(a.gates.canonicalRecheckMatched,true);assert.equal(a.gates.managerBinding,true);assert.equal(a.projectionWithheldWithoutPostHeader,false);
 const rows=a.projection.rows;
 assert.deepEqual(rows.map(r=>[r.firstLeg.outputUnits,r.secondLeg.outputUnits,r.firstLeg.simulatedGasUnits,r.secondLeg.simulatedGasUnits]),[
 ['19','9211','42649','37205'],['19','9169','37269','37364'],
 ['196','99125','42649','37113'],['193','97806','47933','37364'],
 ['1961','930625','42649','64619'],['1814','923051','75255','37364'],
 ['19618','5746091','42649','279285'],['11609','5909651','310629','42625'],
 ['24522','6491943','42649','324906'],['13115','6676308','355902','42625'],
 ['39236','8060808','42649','438106'],['16263','8278900','467654','42625'],
 ['98088','10627298','42653','718900'],['21353','10870243','752727','42625'],
 ['196171','11887870','42649','972163'],['23825','12128980','1004646','42625']]);
 for(const r of rows){const p=BigInt(r.principalUnits),o=BigInt(r.secondLeg.outputUnits),gross=o-p,loan=(p*5n+9999n)/10000n;
  assert.equal(r.secondLeg.spec.amountInUnits,r.firstLeg.outputUnits);assert.equal(r.firstLeg.sourceBackedSimulatedFullInputDelta,true);assert.equal(r.secondLeg.sourceBackedSimulatedFullInputDelta,true);
  assert.equal(r.costProjection.grossDeltaUnits,String(gross));assert.equal(r.costProjection.illustrativeAfterCostsDeltaUnits,String(gross-loan-50000n));
  assert.equal(r.costProjection.illustrativeZeroLoanFeeAfterReserveDeltaUnits,String(gross-50000n));assert.ok(gross<0n&&gross-loan-50000n<0n);assert.equal(r.executable,false);
 }
 for(const flag of ['sourceBytecodeEquivalence','independentlyVerifiedInitialized','tokenBehaviorVerified','settledInputVerified','realExecutionFeesVerified','loanAvailabilityVerified','currentVerified','candidateEligible','executable'])assert.equal(a[flag],false);
});
test('actual study replay rejects fabricated profit or second-leg amount mutation and wrong archive hash',()=>{
 const a=actual(),b=structuredClone(a);b.projection.rows[0].costProjection.grossDeltaUnits='1';assert.throws(()=>replay(b),/archive_replay_mismatch/);
 const c=structuredClone(a);c.journal[6].spec.amountInUnits='20';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,buildManifest(),c.journal),/journal_quote_spec/);
 assert.throws(()=>readVerifiedEvidence(path('result.json.gz'),'0'.repeat(64),rr,path('journal.jsonl.gz'),jg,jr),/gzip_digest/);
});
