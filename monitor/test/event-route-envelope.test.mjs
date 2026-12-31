import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {projectEventRouteArchive} from '../event-route-envelope.mjs';
import {readFixedPath} from '../event-quote-freshness.mjs';

const id='base-2026-12-31-event-quote-result.json';
const bytes=readFileSync(new URL('../../docs/evidence/'+id,import.meta.url));
const declaration=readFileSync(new URL('../../docs/evidence/base-2026-12-31-event-quote-declaration.json',import.meta.url));
const archive=JSON.parse(bytes);
const digest=createHash('sha256').update(bytes).digest('hex');
test('actual 24 event quote receipts normalize through the shared gate, all three advanced-head routes withheld',async()=>{
 const p=await projectEventRouteArchive(bytes,declaration);
 assert.equal(p.archiveSha256,digest);assert.equal(p.attempts,3);assert.equal(p.verifiedJournalReceipts,24);assert.equal(p.positiveCandidates,0);assert.equal(p.executable,false);
 assert.equal(p.routes.length,3);
 const pinned=['77438098','77438101','77438104'],completion=['77438100','77438103','77438106'];
 for(const [i,r] of p.routes.entries()){
  assert.equal(r.schemaVersion,1);assert.equal(r.executable,false);assert.equal(r.mode,'live');
  assert.equal(r.source.archiveId,id);assert.equal(r.source.archiveSha256,digest);assert.equal(r.source.sourceType,'event_quote_archive');assert.equal(r.source.routeIndex,i);assert.equal(r.source.receiptVerification,'exact_receipt_replay');
  assert.equal(r.block.number,pinned[i]);assert.equal(r.observedHead.number,completion[i]);
  assert.equal(r.observedAtUtc,new Date(Date.parse(archive.startedAt)+archive.attempts[i].completedElapsedMs).toISOString());
  assert.equal(r.route.legCount,2);assert.deepEqual(r.route.legs.map(l=>l.descriptorId),['pancakeswap-v3-100','uniswap-v3-100']);assert.equal(r.route.legs[0].amountOutUnits,r.route.legs[1].amountInUnits);
  assert.equal(r.quote.principalUnits,'10000000');assert.equal(r.quote.returnedUnits,'9998874');assert.equal(r.quote.grossUsdcUnits,'-1126');
  assert.equal(r.economics.feeCeilUnits,'5000');assert.equal(r.economics.gasReserveUnits,'50000');assert.equal(r.economics.actualExecutionGasUsdcUnits,null);assert.equal(r.economics.estimatedNetUsdcUnits,null);
  assert.equal(r.economics.loanAvailability.status,'unknown');
  assert.equal(r.assessment.status,'withheld');assert.ok(r.assessment.reasonCodes.includes('live_head_advanced'));assert.equal(r.assessment.estimatedNetUsdcUnits,null);assert.equal(r.replayAdmission.status,'blocked');
 }
 // Two timestamps are identical despite strictly later head identity.
 assert.equal(p.routes[0].block.timestamp,p.routes[0].observedHead.timestamp);
 assert.equal(p.routes[2].block.timestamp,p.routes[2].observedHead.timestamp);
 assert.deepEqual(await projectEventRouteArchive(),p);
});
test('byte mutations cannot be re-labeled as trusted event source or declaration',async()=>{
 for(const fake of [Buffer.from('{}'),Buffer.concat([bytes,Buffer.from(' ')]),Buffer.from(bytes.toString().replace('77438100','77438098')),Buffer.from(bytes.toString().replace('superseded_by_observed_head','same_latest_observed_head')),Buffer.from(bytes.toString().replace('9998874','10010000'))]){
  await assert.rejects(projectEventRouteArchive(fake,declaration),/event_archive_sha_mismatch/);
 }
 await assert.rejects(projectEventRouteArchive(bytes,Buffer.from(declaration.toString().replace('"fee":100','"fee":500'))),/event_declaration_sha_mismatch/);
});
test('event replay independently rejects mutated canonical header even though route quote ABIs agree',async()=>{
 const attempt=archive.attempts[0],rows=archive.journal.filter(x=>x.attempt===0);let i=0;
 await assert.rejects(readFixedPath(attempt.head,async(method,params)=>{
  const j=i++,row=rows[j];
  assert.equal(method,row.method);assert.deepEqual(params,row.params);
  return j===7?{...row.result,hash:'0x'+'f'.repeat(64)}:row.result;
 }),/canonical_recheck_mismatch/);
 assert.equal(i,8);
});
