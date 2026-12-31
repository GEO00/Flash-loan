import test from 'node:test';
import assert from 'node:assert/strict';
import {readRouteEvidenceReview} from '../route-evidence-review.mjs';
import {makeServer} from '../server.mjs';

test('one fixed read-only projection gives source-local counts and same shared gate decisions',async()=>{
 const r=await readRouteEvidenceReview();assert.equal(r.schemaVersion,1);assert.equal(r.executable,false);assert.equal(r.actualExecutionVerified,false);
 assert.equal(r.historicalArchives.length,7);
 assert.deepEqual(r.historicalArchives.map(a=>a.counts.quotedRows),[48,48,48,59,22,21,32]);
 assert.deepEqual(r.historicalArchives.map(a=>a.counts.unavailableReports),[0,0,0,1,0,0,0]);
 assert.deepEqual(r.historicalArchives.map(a=>a.counts.assessmentMismatches),[0,0,0,0,22,0,0]);
 assert.ok(r.historicalArchives.every(a=>a.assessments.non_positive_estimate===a.counts.quotedRows&&a.positiveEstimated===0&&a.localReplayAdmitted===0));
 assert.equal(r.eventArchive.attempts,3);assert.equal(r.eventArchive.verifiedJournalReceipts,24);
 assert.ok(r.eventArchive.routes.every(x=>x.mode==='live'&&x.assessment.status==='withheld'&&x.assessment.reasonCodes.includes('live_head_advanced')&&x.economics.estimatedNetUsdcUnits===null));
 assert.match(r.notice,/overlap/);assert.equal(Object.hasOwn(r,'totalOpportunities'),false);
});
test('local API returns exact offline projection, rejects arbitrary source/POST/cross-origin, never invokes RPC',async t=>{
 const s=makeServer({rpcFactory:()=>{throw Error('Unexpected RPC');},scanFn:()=>{throw Error('Unexpected scan');}});
 await new Promise(res=>s.listen(0,'127.0.0.1',res));t.after(()=>s.close());
 const url='http://127.0.0.1:'+s.address().port+'/api/route-evidence-review';
 const r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 assert.deepEqual(await r.json(),await readRouteEvidenceReview());
 assert.equal((await fetch(url+'?archive=other')).status,400);
 assert.equal((await fetch(url,{method:'POST'})).status,405);
 assert.equal((await fetch(url,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
});
test('failed archive review is unavailable, not an empty result or provider error leakage',async t=>{
 const s=makeServer({routeEvidenceReviewFn:async()=>{throw Error('private path information');}});
 await new Promise(res=>s.listen(0,'127.0.0.1',res));t.after(()=>s.close());
 const r=await fetch('http://127.0.0.1:'+s.address().port+'/api/route-evidence-review');
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'Fixed route evidence review unavailable'});
});
