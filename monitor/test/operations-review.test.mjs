import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readOperationsReview} from '../operations-review.mjs';

const digest=data=>createHash('sha256').update(data).digest('hex');
const read=async source=>{
 const bytes=await readFile(new URL('../../docs/evidence/'+source.name,import.meta.url));
 assert.equal(digest(bytes),source.sha);
 return JSON.parse(bytes);
};
test('operations review is a fixed historical snapshot with deduplicated quote-size observations',async()=>{
 const r=await readOperationsReview();
 assert.equal(r.mode,'historical_operations_review');
 assert.equal(r.executable,false);
 assert.equal(r.chainId,8453);
 assert.equal(r.blockNumber,'77189766');
 assert.equal(r.blockTimestamp,'2026-12-30T10:58:48.000Z');
 assert.equal(r.sourceArchives.length,4);
 assert.equal(r.sourceSnapshotSha,digest(JSON.stringify(r.sourceArchives)));
 const [prior,cbeth,six,wsteth]=await Promise.all(r.sourceArchives.map(read));
 const reports=[...prior.samples.map(s=>s.report).filter(Boolean),cbeth.report,six.report,wsteth.report];
 const unique=new Set();let raw=0;
 for(const report of reports){
  assert.equal(report.mode,'historical');
  assert.equal(report.executable,false);
  for(const row of report.routes.filter(x=>x.status==='quoted')){
   const key=JSON.stringify([report.block.hash,row.principalUnits,row.tokenOrder,row.legs.map(l=>[l.venue,l.address])]);
   unique.add(key);raw++;
   assert.ok(BigInt(row.returnedUnits)-BigInt(row.principalUnits)<0n);
  }
 }
 assert.equal(raw,134);
 assert.equal(unique.size,104);
 assert.deepEqual(r.counts,{
  quotedPathSizeObservations:104,positiveGross:0,executedTradesInResearch:0,
  completedReports:5,completedSamples:5,baselineCompletedSamples:3,baselineQuotedPathSizeObservations:81,
  unavailableSamples:1,rawQuotedPathSizeReceipts:134,repeatedPathSizeReceipts:30
 });
 assert.equal(r.counts.baselineQuotedPathSizeObservations+r.sixFamily.counts.additional+r.expandedAsset.counts.quotedCycles,r.counts.quotedPathSizeObservations);
 assert.equal(r.sixFamily.counts.repeated,30);
 assert.equal(r.sixFamily.counts.quotedCycles,32);
 assert.equal(r.expandedAsset.counts.quotedCycles,21);
});
test('operations review retains sample provenance, incomplete coverage and exact signed USDC unit strings',async()=>{
 const r=await readOperationsReview();
 assert.equal(r.samples.length,4);
 assert.deepEqual(r.samples.map(s=>[s.label,s.amountUsdc,s.quotedCycles,s.bestGrossUsdcUnits,s.bestNetUsdcUnits]),[
  ['WETH / cbBTC','100',30,'-25354','-125354'],
  ['WETH / cbBTC','1000',29,'-669552','-1219552'],
  ['EURC / USDbC','1000',0,null,null],
  ['WETH / cbETH','1000',22,'-167222091','-167772091']
 ]);
 assert.equal(r.samples[2].status,'unavailable');
 assert.equal(r.samples[2].possibleCycles,null);
 assert.equal(r.samples[2].attemptedClosures,null);
 assert.equal(r.samples[3].originalAssessmentMismatchCount,22);
 assert.ok(r.samples.every(s=>r.sourceArchives.some(a=>a.name===s.source)));
 assert.equal(r.expandedAsset.sourceSHA256,r.sourceArchives.find(s=>s.name===r.expandedAsset.source).sha);
 assert.equal(r.sixFamily.sourceSHA256,r.sourceArchives.find(s=>s.name===r.sixFamily.source).sha);
 assert.equal(r.sixFamily.baselineSHA256,r.sourceArchives.find(s=>s.name===r.sixFamily.baselineSource).sha);
 assert.equal(r.expandedAsset.bestGrossUsdcUnits,'-303323224');
 assert.equal(r.expandedAsset.bestNetUsdcUnits,'-303873224');
});
test('operations review explicitly withholds unsupported trading metrics and identifies verification checkpoint',async()=>{
 const r=await readOperationsReview();
 assert.deepEqual(r.metrics,{
  realizedProfit:null,successRate:null,roi:null,mevSavings:null,tradingVolume:null,
  liquidity:null,marketDepth:null,aiAccuracy:null
 });
 assert.equal(r.observedLenderFeeBps,'5');
 assert.equal(r.assumedGasReserveUsdcUnits,'50000');
 assert.equal(r.actualGasMeasured,false);
 assert.equal(r.actualExecutionVerified,false);
 const archives=await Promise.all(r.sourceArchives.map(read));
 const reports=[...archives[0].samples.map(s=>s.report).filter(Boolean),...archives.slice(1).map(a=>a.report)];
 for(const report of reports){
  assert.equal(report.loanAvailability.feeReferenceStatus,'observed');
  assert.equal(report.loanAvailability.feeBasisPoints,r.observedLenderFeeBps);
  for(const route of report.routes.filter(q=>q.status==='quoted')){
   assert.equal(route.candidateEvidence.gasReserveUnits,r.assumedGasReserveUsdcUnits);
   assert.equal(route.candidateEvidence.gasBasis.kind,'explicit_reserve');
  }
 }
 assert.deepEqual(r.testCounts,{monitor:302,localEvm:69,legacy:16,total:387,
  asOfCommit:'869ffe4ea35aea6e228a4baa70d7ba5c030e3d95',sourceTree:'616fd03d514c69de128d9081033269405a58858b'});
 assert.equal(r.testCounts.monitor+r.testCounts.localEvm+r.testCounts.legacy,r.testCounts.total);
 assert.match(r.notice,/bounded and incomplete/);
 assert.match(r.notice,/not a production readiness claim/);
 assert.match(r.notice,/No actual execution or gas measurement/);
});
