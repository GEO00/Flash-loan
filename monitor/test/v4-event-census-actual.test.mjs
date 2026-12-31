import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildManifest,bytes,sha,replay,journalBytes} from '../v4-event-census.mjs';
import {readVerifiedEvidence} from '../v4-event-census-runner.mjs';
import {decodeV4EventLogs} from '../v4-event-decoder.mjs';
const path=n=>new URL('../../docs/evidence/base-2026-12-31-v4-event-census-'+n,import.meta.url);
const mf='966ee6c13a785ea827d0bbbed1fddbdf18a105ef8981f32503518caa25f1e2c8';
const rg='ac9937aace4a465d1d03eb61a616bb542aea6b935565328145f1bc191575e073',rr='e8b854f6a3204d2a7ebbee1f3f21df7cf2e6ba543cd832d205c10d436aaeca83',jg='87f7f7f2c1524121ab19d75949a9f6ec0281bd9d69df4245d1a7cf2181cafec8',jr='6151ad2108e467254d0c536396015286bd46bef64e87c81a3073dd46e0f521ba';
const actual=()=>readVerifiedEvidence(path('result.json.gz'),rg,rr,path('journal.jsonl.gz'),jg,jr);
test('actual historical fixed 109-read V4 event census reconciles 1000 blocks and one selected unverified anchor',()=>{
 const m=buildManifest(),raw=readFileSync(path('manifest.json'));assert.equal(sha(raw),mf);assert.ok(bytes(m).equals(raw));
 const a=actual();assert.equal(a.status,'observed_historical_v4_event_census');assert.equal(a.requests,109);assert.equal(a.failure,null);
 assert.equal(a.startedAt,'2026-12-31T08:57:02.656Z');assert.equal(a.finishedAt,'2026-12-31T08:58:16.064Z');
 assert.equal(Math.min(...a.journal.slice(1).map((r,i)=>Date.parse(r.startedAt)-Date.parse(a.journal[i].finishedAt))),535);
 assert.equal(a.projection.plannedPoolBlockCells,4000);assert.equal(a.projection.rawRetainedRangeBlocks,1000);assert.equal(a.projection.completedRangeBlocks,1000);assert.equal(a.projection.returnedLogCount,1);assert.equal(a.projection.rangeEndpointsMatched,true);
 const ranges=a.journal.filter(r=>r.role==='range');assert.equal(ranges.length,100);assert.equal(ranges.filter(r=>r.result.length===0).length,99);
 const [r]=ranges.filter(r=>r.result.length);assert.equal(r.id,49);
 const [event]=decodeV4EventLogs(r.result,{fromBlock:Number(BigInt(r.params[0].fromBlock)),toBlock:Number(BigInt(r.params[0].toBlock))});
 assert.deepEqual({amount0:event.fields.amount0,amount1:event.fields.amount1,sqrt:event.fields.sqrtPriceX96,L:event.fields.liquidity,tick:event.fields.tick,fee:event.fields.feePips,classification:event.swapClassification},
 {amount0:'38364024',amount1:'-75357',sqrt:'3510311390828223577446800288',L:'78517965831',tick:'-62336',fee:'625',classification:'usdc_output'});
 const rows=a.projection.perPool;assert.deepEqual(rows.map(p=>p.classifiedSwapCount),[0,0,0,1]);assert.deepEqual(rows.map(p=>p.unclassifiedSwapCount),[0,0,0,0]);assert.deepEqual(rows.map(p=>p.eventCounts.Swap),[0,0,0,1]);
 for(const p of rows)for(const k of ['Initialize','ModifyLiquidity','Donate','ProtocolFeeUpdated'])assert.equal(p.eventCounts[k],0);
 assert.deepEqual(rows[3].selectedAnchor,{blockNumber:'77556461',blockHash:'0x79772703f3adabdbccfa6251c195d5822f80eb3b689c71edc445029b7934a365',transactionIndex:'20',transactionHash:'0xcc4a27bd259528f2903c26b786986b71779ce58a298341ae2c12c9d3bca2e190',logIndex:'109',poolId:'0x12d76c5c8ec8edffd3c143995b0aa43fe44a6d71eb9113796272909e54b8e078',usdcDeltaUnits:'38364024'});
 assert.ok(rows.slice(0,3).every(p=>p.selectedAnchor===null));
 for(const k of ['currentRuntimeIdentityVerified','currentVerified','providerCompletenessProven','headerConsensusIndependentlyVerified','transactionBoundaryStateVerified','exactQuoteAttempted','candidateEligible','executable'])assert.equal(a[k],false);
});
test('actual replay rejects fabricated extra event, changed anchor selection or archive digest',()=>{
 const a=actual(),b=structuredClone(a);b.projection.perPool[3].selectedAnchor.usdcDeltaUnits='38364025';assert.throws(()=>replay(b),/archive_replay_mismatch/);
 const c=structuredClone(a),r=c.journal.find(r=>r.id===49);r.result.push(structuredClone(r.result[0]));c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,buildManifest(),c.journal),/journal_scope|archive_replay_mismatch/);
 assert.throws(()=>readVerifiedEvidence(path('result.json.gz'),'0'.repeat(64),rr,path('journal.jsonl.gz'),jg,jr),/gzip_digest/);
});
