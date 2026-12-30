import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {scanTriangles} from '../triangle-market.mjs';
import {analyzeTriangleArchive} from '../triangle-analysis.mjs';

const root=new URL('../../docs/evidence/',import.meta.url);
const declaration=readFileSync(new URL('base-2026-12-30-expanded-triangle-declaration.json',root));
const bytes=readFileSync(new URL('base-2026-12-30-expanded-triangle-1-result.json',root));
const sha=x=>createHash('sha256').update(x).digest('hex');
const a=JSON.parse(bytes),d=JSON.parse(declaration);
test('actual wstETH sample provenance, pacing and all observed economic outcomes are preserved',()=>{
 assert.equal(sha(bytes),'bfa39fdcc188c7e2ae3c168b8e15468b0f5bbba572fd72c69fb8a9b2039edc46');
 assert.equal(a.declarationSHA256,sha(declaration));assert.equal(a.sampleIndex,1);
 assert.deepEqual(a.requested.intermediates,d.samples[1].intermediates);
 assert.equal(a.requested.amount,d.samples[1].amount);
 assert.equal(a.sourceCommit,'467cf7c02bbd146d287ffda6ca3dad9922a1e670');
 assert.equal(a.sourceTree,'041d6e242307c2ad59bb87ce9961423376c5e840');
 assert.equal(a.endpoint,'https://mainnet.base.org');assert.equal(a.retries,0);
 assert.equal(a.networkUsed,true);assert.equal(a.error,null);assert.equal(a.stopped,null);
 assert.equal(a.requestCount,152);assert.equal(a.requests.length,152);
 assert.equal(a.report.rpcCalls,152);
 const tag='0x'+BigInt(d.targetBlock).toString(16);
 let last=Date.parse(a.startedAt);
 for(const [i,row] of a.requests.entries()){
  const start=Date.parse(row.startedAt),end=Date.parse(row.completedAt);
  assert.ok(start-last>=(i?d.paceMsAfterCompletion:0));
  assert.ok(end>=start);last=end;
  assert.equal(row.httpStatus,200);
  assert.ok(['eth_chainId','eth_getBlockByNumber','eth_call'].includes(row.method));
  if(row.method==='eth_call')assert.equal(row.params[1],tag);
  if(row.method==='eth_getBlockByNumber'&&row.params[0]===tag)assert.equal(row.response.hash,d.targetBlockHash);
  if(row.error)assert.equal(row.error,'RPC eth_call failed or returned mismatched response');
 }
 assert.equal(a.requests.filter(r=>r.error).length,11);
 assert.ok(Date.parse(a.finishedAt)>=last);
 assert.equal(a.report.block.hash,d.targetBlockHash);
 assert.equal(a.report.status,'partial');
 assert.deepEqual(analyzeTriangleArchive(a.report),a.analysis);
 const s=a.analysis.samples[0];
 assert.equal(s.status,'analyzed');assert.equal(s.validQuoted,21);
 assert.equal(s.coverage.possibleCycles,2736);assert.equal(s.coverage.unsearchedCycles,1699);
 assert.equal(s.coverage.blockedBeforeClosingCycles,1012);assert.equal(s.coverage.failedClosures,4);
 assert.equal(s.coverage.submittedPools,37);assert.equal(s.coverage.discoveryUnavailable,20);
 assert.equal(s.malformedRows.length,0);assert.equal(s.assessmentMismatches.length,0);
 for(const counts of Object.values(s.positiveCounts))assert.deepEqual(counts,{positive:0,known:21});
 const best=s.outcomes.find(o=>o.index===s.rankings.grossUsdcUnits[0]);
 assert.equal(best.grossUsdcUnits,'-303323224');
 assert.equal(best.afterObservedAaveFeeAndGasReserveUnits,'-303873224');
 assert.equal(best.counterfactualZeroLoanFeeWithGasReserveUnits,'-303373224');
 assert.equal(a.report.executable,false);assert.ok(a.report.routes.every(r=>r.executable===false));
});

test('replay all 152 original historical request/response pairs offline through graph discovery and quote pipeline',async()=>{
 // No network: all response bytes are from the frozen receipt; the recorded
 // clock and zero replay pacing are explicit, not a new observation.
 let cursor=0,time=Date.parse(a.report.startedAt);
 const replay=await scanTriangles({...a.requested,paceMs:0,now:()=>time,rpc:async(method,params)=>{
  const r=a.requests[cursor++];
  assert.ok(r,'Unexpected extra request');
  assert.equal(method,r.method);assert.deepEqual(params,r.params);
  time=Date.parse(r.completedAt);
  if(r.error)throw Error(r.error);
  return structuredClone(r.response);
 }});
 assert.equal(cursor,a.requests.length);
 const normalized=x=>{const y=structuredClone(x);delete y.startedAt;delete y.finishedAt;delete y.rpcScheduling.paceMs;return y;};
 assert.deepEqual(normalized(replay),normalized(a.report));
 assert.deepEqual(analyzeTriangleArchive(replay).samples[0].positiveCounts,a.analysis.samples[0].positiveCounts);
});
