import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {makeHistoricalSizeHoldout} from '../size-holdout.mjs';
import {SIX_FAMILY_PROFILE} from '../triangle-profile.mjs';
import {PINNED_ROUTE_ARCHIVE_IDS,projectPinnedRouteArchive,readPinnedRouteArchive} from '../route-archive-envelope.mjs';

const evidence='../../docs/evidence/';
const archiveBytes=id=>readFile(new URL(evidence+id,import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const decoded=(id,bytes)=>id.endsWith('.gz')?gunzipSync(bytes,{maxOutputLength:1024*1024}):bytes;
const HOLDOUTS=PINNED_ROUTE_ARCHIVE_IDS.filter(x=>x.includes('size-holdout'));
const PREFIX='base-2026-12-30-';
const TRIANGLE_COUNTS=[
 ['triangle-result.json',3,1,89,59,30,0],
 ['expanded-triangle-0-result.json',1,0,33,22,11,22],
 ['expanded-triangle-1-result.json',1,0,37,21,16,0],
 ['six-family-result.json',1,0,46,32,14,0],
];
function assertQuote(row,raw,report,source){
 const e=row.evidence;
 assert.ok(e);assert.equal(row.archiveRowStatus,'quoted');assert.equal(e.schemaVersion,1);assert.equal(e.mode,'historical');assert.equal(e.chainId,8453);assert.equal(e.executable,false);assert.equal(e.assessment.executable,false);assert.equal(e.replayAdmission.status,'blocked');
 assert.deepEqual(e.source,source);assert.deepEqual(row.source,source);
 assert.equal(e.block.hash,report.block.hash);assert.equal(e.block.number,report.block.number);
 assert.equal(e.observedHead.hash,report.observedHead.hash);assert.equal(e.observedAtUtc,report.finishedAt);assert.notEqual(e.observedAtUtc,report.block.timestamp);
 assert.equal(e.quote.principalUnits,raw.principalUnits);assert.equal(e.quote.returnedUnits,raw.returnedUnits);
 assert.equal(e.quote.grossUsdcUnits,String(BigInt(raw.returnedUnits)-BigInt(raw.principalUnits)));
 assert.equal(e.economics.actualExecutionGasUsdcUnits,null);
 assert.equal(e.economics.gasBasis.kind,'explicit_reserve');assert.equal(e.economics.loanFeeReference.status,'observed');assert.equal(e.economics.loanAvailability.status,'observed_available');
 const legs=raw.candidateEvidence.legs;
 assert.equal(e.route.legCount,legs.length);assert.deepEqual(e.route.poolIds,raw.candidateEvidence.poolIds);
 for(const [i,l] of e.route.legs.entries()){
  assert.equal(l.poolId,legs[i].poolId);assert.equal(l.tokenIn,legs[i].tokenIn);assert.equal(l.tokenOut,legs[i].tokenOut);assert.equal(l.amountInUnits,legs[i].amountInUnits);assert.equal(l.amountOutUnits,legs[i].amountOutUnits);assert.equal(l.block.hash,report.block.hash);
  assert.equal(l.descriptorId,(legs.length===2?[raw.buyPool,raw.sellPool]:raw.legs)[i].id);
 }
 assert.equal(e.assessment.estimatedNetUsdcUnits,e.economics.estimatedNetUsdcUnits);
 assert.ok(BigInt(e.assessment.estimatedNetUsdcUnits)<0n);
}
test('all three actual holdout receipt replays produce 144 distinct fixed rows in v1 envelopes',async()=>{
 let count=0;
 for(const [sampleIndex,id] of HOLDOUTS.entries()){
  const input=await archiveBytes(id),bytes=decoded(id,input),a=JSON.parse(bytes),projection=projectPinnedRouteArchive({archiveId:id,bytes:input});
  assert.deepEqual(projection,await readPinnedRouteArchive(id));
  assert.equal(projection.archiveSha256,sha(bytes));assert.equal(projection.lane,'fixed_size_holdout');assert.equal(projection.executable,false);
  assert.deepEqual(projection.counts,{sampleAttempts:1,unavailableReports:0,recordedRows:48,quotedRows:48,unavailableRows:0,assessmentMismatches:0});
  const s=projection.samples[0];assert.equal(s.sampleIndex,sampleIndex);
  // Actual recorded provider receipts, no network. Verify ordered method and
  // exact parameters, replay the original fixed probe, then compare its result
  // to the normalized source-bound route observations.
  let cursor=0,now=Date.parse(a.report.startedAt),mismatch;
  const replay=await makeHistoricalSizeHoldout({fixturePaceMs:0})({targetBlock:a.targetBlock,now:()=>now,rpc:async(method,params)=>{
   const r=a.requests[cursor++];
   try{assert.ok(r);assert.equal(method,r.method);assert.deepEqual(params,r.params);assert.equal(r.httpStatus,200);}catch(e){mismatch=e;throw e;}
   now=Date.parse(r.completedAt);
   if(r.error)throw Error(r.error);
   return structuredClone(r.response);
  }});
  assert.equal(mismatch,undefined);assert.equal(cursor,116);assert.deepEqual(replay.routes,a.report.routes);
  for(const [i,row] of s.rows.entries()){
   assertQuote(row,replay.routes[i],a.report,{sourceType:'historical_archive',archiveId:id,archiveSha256:sha(bytes),sampleIndex,routeIndex:i,receiptVerification:'archive_sha_bound'});
   assert.equal(row.assessmentMismatch,false);assert.equal(row.evidence.assessment.status,'non_positive_estimate');
   assert.equal(row.evidence.economics.estimatedNetUsdcUnits,replay.routes[i].estimatedNetUsdcUnits);count++;
  }
  // No request payloads, provider URLs or API-key fields in the projection.
  assert.doesNotMatch(JSON.stringify(projection),/"(?:endpoint|requests|apiKey|token)"\s*:/);
 }
 assert.equal(count,144);
});
test('actual triangle archives retain each denominator, route identity, V2 binding and known archived/current mismatches',async()=>{
 for(const [filename,sampleAttempts,unavailableReports,recordedRows,quotedRows,unavailableRows,assessmentMismatches] of TRIANGLE_COUNTS){
  const id=PREFIX+filename,input=await archiveBytes(id),a=JSON.parse(input),projection=projectPinnedRouteArchive({archiveId:id,bytes:input});
  assert.equal(projection.archiveSha256,sha(input));
  assert.deepEqual(projection.counts,{sampleAttempts,unavailableReports,recordedRows,quotedRows,unavailableRows,assessmentMismatches});
  const original=a.samples??[a];
  const v2=[];
  for(const [i,s] of projection.samples.entries()){
   const report=original[i].report;
   if(report===null){assert.equal(s.status,'unavailable_report');assert.equal(s.counts,null);assert.deepEqual(s.rows,[]);continue;}
   assert.equal(s.rows.length,report.routes.length);
   for(const [j,row] of s.rows.entries()){
    const raw=report.routes[j];
    if(raw.status!=='quoted'){assert.equal(row.evidence,null);assert.equal(row.assessmentMismatch,null);assert.equal(row.reason,raw.reason);continue;}
    assertQuote(row,raw,report,{sourceType:'historical_archive',archiveId:id,archiveSha256:sha(input),sampleIndex:s.sampleIndex,routeIndex:j,receiptVerification:'archive_sha_bound'});
    assert.equal(row.archivedAssessment.status,raw.assessment);
    if(filename==='expanded-triangle-0-result.json'){
     // Archive recorded unsupported intermediate; the current validated gate
     // now interprets that exact old flow, with its old assessment intact.
     assert.equal(row.assessmentMismatch,true);assert.equal(row.archivedAssessment.status,'withheld');
     assert.equal(row.archivedAssessment.grossUsdcUnits,null);assert.equal(row.evidence.assessment.status,'non_positive_estimate');
    }else assert.equal(row.assessmentMismatch,false);
    if(filename==='six-family-result.json'){
     assert.equal(row.evidence.route.graphProfile,SIX_FAMILY_PROFILE);
     for(const l of row.evidence.route.legs.filter(x=>x.venue==='uniswap-v2')){v2.push(l);assert.equal(l.factory,report.venueBindings.uniswapV2.factory.toLowerCase());}
    }else assert.equal(row.evidence.route.graphProfile,null);
   }
  }
  if(filename==='six-family-result.json')assert.ok(v2.length>0);
 }
});
test('unknown paths, byte tampering, alternate compression and cross-sample substitution fail before projection',async()=>{
 const [id,gzId]=HOLDOUTS,bytes=await archiveBytes(id),gz=await archiveBytes(gzId);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:'../../.env',bytes}),/unknown_pinned_route_archive/);
 await assert.rejects(readPinnedRouteArchive('constructor'),/unknown_pinned_route_archive/);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:id,bytes:JSON.parse(bytes)}),/invalid_pinned_archive_bytes/);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:id,bytes:Buffer.alloc(0)}),/invalid_pinned_archive_bytes/);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:id,bytes:Buffer.alloc(4*1024*1024+1)}),/invalid_pinned_archive_bytes/);
 const altered=Buffer.from(bytes);altered[altered.length-1]^=1;
 assert.throws(()=>projectPinnedRouteArchive({archiveId:id,bytes:altered}),/pinned_archive_digest_mismatch/);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:id,bytes:gz}),/pinned_archive_digest_mismatch/);
 const raw=decoded(gzId,gz);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:gzId,bytes:raw}),/pinned_archive_digest_mismatch/);
 assert.throws(()=>projectPinnedRouteArchive({archiveId:gzId,bytes:gzipSync(raw,{level:1})}),/pinned_archive_digest_mismatch/);
 const forged=JSON.parse(bytes);forged.report.routes[0].candidateEvidence.observedHead=forged.report.block;
 assert.throws(()=>projectPinnedRouteArchive({archiveId:id,bytes:Buffer.from(JSON.stringify(forged))}),/pinned_archive_digest_mismatch/);
});
