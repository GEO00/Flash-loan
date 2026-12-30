import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {analyzeTriangleArchive,readTriangleArchive} from '../triangle-analysis.mjs';
const fixture=new URL('../../docs/evidence/base-2026-12-30-triangle-result.json',import.meta.url);
const archive=JSON.parse(await readFile(fixture,'utf8'));
const sample=()=>structuredClone(archive.samples[0].report);
const quote=r=>r.routes.find(x=>x.status==='quoted');
test('actual archive: all 59 closures, failed and pruned denominators, no positive even zero fee',async()=>{
 const r=await readTriangleArchive(fixture);
 assert.deepEqual(r.summary,{declaredSamples:3,analyzedSamples:2,unavailableReports:1,malformedReports:0,malformedRows:0,assessmentMismatches:0,validQuoted:59,possibleCycles:17100,prunedCycles:14529,blockedBeforeClosingCycles:2503,failedClosures:9});
 assert.equal(r.samples[0].validQuoted,30);assert.equal(r.samples[1].validQuoted,29);
 for(const [i,[gross,zero,aave]] of [['-25354','-75354','-125354'],['-669552','-719552','-1219552']].entries()){
  const s=r.samples[i],top=s.outcomes.find(x=>x.index===s.rankings.grossUsdcUnits[0]);
  assert.equal(top.grossUsdcUnits,gross);assert.equal(top.counterfactualZeroLoanFeeWithGasReserveUnits,zero);assert.equal(top.afterObservedAaveFeeAndGasReserveUnits,aave);
  assert.equal(top.observedFeeBasisPoints,'5');assert.equal(top.explicitGasReserveUnits,'50000');
  for(const v of Object.values(s.positiveCounts))assert.deepEqual(v,{positive:0,known:s.validQuoted});
 }
 assert.equal(r.executable,false);assert.match(r.inputSHA256,/^[0-9a-f]{64}$/);
});
test('corrupt amounts, leg continuity, registration, block, fee and gas do not rank',()=>{
 const mutations=[
  r=>quote(r).legs[0].amountOutUnits='0',
  r=>{const q=quote(r);q.legs[1].amountInUnits='1';q.candidateEvidence.legs[1].amountInUnits='1';},
  r=>quote(r).legs[0].address='0x'+'a'.repeat(40),
  r=>quote(r).candidateEvidence.legs[0].block.hash='0x'+'a'.repeat(64),
  r=>quote(r).candidateEvidence.feeCeilUnits='0',
  r=>quote(r).candidateEvidence.gasReserveUnits='0',
  r=>quote(r).candidateEvidence.legs[0].amountOutUnits=9007199254740993,
  r=>quote(r).candidateEvidence.source='simulation',
 ];
 for(const mutate of mutations){
  const r=sample();mutate(r);const s=analyzeTriangleArchive(r).samples[0];assert.equal(s.status,'malformed_rows');assert.equal(s.malformedRows.length,1);assert.equal(s.rankings,null);assert.equal(s.positiveCounts,null);
 }
});
test('archived versus current gate mismatch reported without silently rewriting',()=>{
 const r=sample();const q=quote(r);q.grossUsdcUnits='10000000';q.assessment='positive_estimate_only';
 const s=analyzeTriangleArchive(r).samples[0];
 assert.equal(s.status,'assessment_mismatch');assert.equal(s.assessmentMismatches.length,1);assert.equal(s.assessmentMismatches[0].archivedAssessment.grossUsdcUnits,'10000000');assert.equal(s.assessmentMismatches[0].currentAssessment.grossUsdcUnits,'-107935');assert.equal(s.rankings,null);assert.equal(s.positiveCounts,null);
});
test('lying denominators, missing rows, duplicate permutation and invalid observation fail closed',()=>{
 for(const mutate of [
  r=>r.coverage.unsearchedCycles--,
  r=>r.coverage.permutations[0].hops[1].failed++,
  r=>r.routes.pop(),
  r=>r.coverage.permutations[1]=r.coverage.permutations[0],
  r=>r.finishedAt='2026-12-30T10:58:48.000Z',
 ]){
  const r=sample();mutate(r);assert.equal(analyzeTriangleArchive(r).samples[0].status,'malformed_report');
 }
});
test('malformed failed rows distinct from genuine unavailable, duplicate route not ranked',()=>{
 const r=sample();r.routes.find(x=>x.status==='unavailable').returnedUnits='1';
 let s=analyzeTriangleArchive(r).samples[0];assert.equal(s.status,'malformed_rows');assert.equal(s.unavailableRows.length,13);assert.equal(s.malformedRows.length,1);
 const d=sample();const idx=d.routes.findIndex(x=>x.status==='quoted');const another=d.routes.findIndex((x,i)=>x.status==='quoted'&&i>idx);d.routes[another]=structuredClone(d.routes[idx]);
 s=analyzeTriangleArchive(d).samples[0];assert.equal(s.status,'malformed_rows');assert.equal(s.rankings,null);
});
test('bounded local file rejects overlarge inputs and malformed JSON',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'triangle-analysis-'));
 try{const f=join(dir,'archive.json');await writeFile(f,Buffer.alloc(4*1024*1024+1));await assert.rejects(readTriangleArchive(f),/4 MiB/);await writeFile(f,'not json');await assert.rejects(readTriangleArchive(f),SyntaxError);}finally{await rm(dir,{recursive:true,force:true});}
});

test('actual expanded archive preserves separate original gate mismatch instead of ranking corrected data as original',async()=>{
 const result=await readTriangleArchive(new URL('../../docs/evidence/base-2026-12-30-expanded-triangle-0-result.json',import.meta.url));
 assert.equal(result.summary.declaredSamples,1);
 assert.equal(result.summary.assessmentMismatches,22);
 assert.equal(result.summary.malformedRows,0);
 assert.equal(result.samples[0].coverage.quotedCycles,22);
 assert.equal(result.samples[0].rankings,null);
 assert.equal(result.samples[0].assessmentMismatches[0].archivedAssessment.status,'withheld');
 assert.equal(result.samples[0].assessmentMismatches[0].currentAssessment.status,'non_positive_estimate');
});
