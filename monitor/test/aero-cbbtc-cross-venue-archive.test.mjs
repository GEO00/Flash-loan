import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildManifest,replayEvidence} from '../aero-cbbtc-cross-venue-acquire.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-cbbtc-cross-venue-',sha=x=>createHash('sha256').update(x).digest('hex');
function archive(name,gzSHA,rawSHA,size){const b=readFileSync(new URL(prefix+name,dir));assert.equal(sha(b),gzSHA);const raw=gunzipSync(b,{maxOutputLength:size});assert.equal(raw.length,size);assert.equal(sha(raw),rawSHA);return raw;}
test('actual compressed-only cbBTC cohort exact journal replay, all 16 non-atomic conditional chains and observed losses',async()=>{
 const a=JSON.parse(archive('result.json.gz','131cf8e4bb24c1086b694c8788f41d92bc30547e3043cc47396ead59f7c12b12','17559c1382cb05329239ba9c32f5dbaaf9227881036829a3c9b6440487547990',551739));
 const lines=archive('journal.jsonl.gz','57e3d83a31588e8e413569a9b133b368c7152e934a9127af6cfdce504c6e4b7c','e7a0a058a768ce52dfbcff8abeaa12b61c0bfbb49b6171119ccb22593f1e862f',487095).toString().trim().split('\n').map(JSON.parse);
 assert.deepEqual(lines,a.journal);const m=await buildManifest(),b=await replayEvidence(a,m,lines);
 assert.equal(a.sourceType,'historical_conditional_non_atomic_view_chain');assert.equal(a.requests,143);assert.equal(b.status,'observed_conditional_view_chains');assert.equal(a.canonicalRecheckMatched,true);
 assert.deepEqual(a.coverage,{plannedRows:16,conditionalQuotedRows:16,quoteUnavailableRows:0,canonicalWithheldRows:0,incompleteRows:0,notAttemptedRows:0,uniqueV3:16,uniqueAero:10,cacheHits:6,grossConditionalPositiveRows:0,afterReferenceFeeConditionalPositiveRows:0,afterAssumedGasConditionalPositiveRows:0});
 assert.equal(Math.min(...lines.slice(1).map((l,i)=>Date.parse(l.startedAt)-Date.parse(lines[i].finishedAt))),525);
 assert.equal(a.journal.filter(r=>r.role==='base_fee').length,10);assert.equal(a.journal.filter(r=>r.role==='metaquoter_quote').length,10);
 for(const r of a.rows){assert.equal(r.legs[0].amountOutUnits,r.legs[1].inputUnits);assert.equal(r.actualConsumedInputVerified,false);assert.equal(r.executable,false);assert.equal(r.candidateEligible,false);assert.equal(r.loanAvailability,'unknown');const leg=r.legs.find(l=>l.poolId===m.plan.aeroContext.poolId);assert.equal(leg.receiptIds.length,6);assert.equal(leg.baseFeeBps,'30');assert.equal(leg.totalFeeBps,'30');assert.equal(leg.mevFeeBps,'0');assert.ok(BigInt(r.grossConditionalUsdcUnits)<0n);}
 const best=n=>a.rows.filter(r=>r.principalUnits===n).reduce((x,y)=>BigInt(x.grossConditionalUsdcUnits)>BigInt(y.grossConditionalUsdcUnits)?x:y);
 assert.deepEqual([best('10000000').rowIndex,best('10000000').grossConditionalUsdcUnits,best('10000000').afterReferenceFeeConditionalUsdcUnits,best('10000000').afterAssumedGasConditionalUsdcUnits],[5,'-21476','-26476','-76476']);
 assert.deepEqual([best('1000000000').rowIndex,best('1000000000').grossConditionalUsdcUnits,best('1000000000').afterReferenceFeeConditionalUsdcUnits,best('1000000000').afterAssumedGasConditionalUsdcUnits],[15,'-4276344','-4776344','-4826344']);
 assert.equal(a.actualExecutionGasUsdcUnits,null);assert.equal(a.currentVerified,false);
});
