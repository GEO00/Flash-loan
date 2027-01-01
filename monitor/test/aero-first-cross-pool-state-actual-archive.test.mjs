import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildAeroFirstCrossPoolStateManifest,replayAeroFirstCrossPoolStateJournal} from '../aero-first-cross-pool-state-plan.mjs';

const prefix=new URL('../../docs/evidence/base-2027-01-01-aero-first-cross-pool-state',import.meta.url).href;
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=s=>readFileSync(new URL(prefix+s));
const json=s=>JSON.parse(read(s));
const lines=s=>read(s).toString('utf8').trimEnd().split('\n').map(x=>{const y=JSON.parse(x);assert.equal(JSON.stringify(y),x);return y});
test('actual Jan 1 authorized historical read archive: exact attempt, 63 origin/journal pairs and canonical endpoint replay',()=>{
 const res=json('-actual-result.json'),o=lines('-actual-origins.jsonl'),j=lines('-actual-journal.jsonl'),m=buildAeroFirstCrossPoolStateManifest(),c=res.childSummary,review=read('-actual-platform-review.json');
 assert.equal(res.attemptDigest,'2a8d46f46742867ab45b545c25da5c37430ab08731c64b58dfb8492cc7653cce');
 assert.equal(sha(review),'2a197a20f6985c8f21cc972522097e249c689c0e1e4eb31cb3b2a96959ebbb57');
 assert.equal(sha(read('-actual-result.json')),'11bea1eeed78651d0069878fb8abe3096c2e0b86d57a8a762e996f83e29dd53d');
 // Permanent process/authorization marker was independently verified privately; not published.
 assert.equal(res.status,'child_summary_verified');assert.equal(c.status,'complete_transport_only');assert.equal(c.stopReason,null);
 assert.equal(c.originsSHA256,'9fcaf8dbea96e6482aa49cc4b0544ea8900b7babb7148a5536f82e6af5689fd1');
 assert.equal(c.journalSHA256,'3228e4fc5ea6b798d794eaba89cf8095f9927eeda002eb378f8ba9823a60cecd');
 assert.equal(c.originsSHA256,sha(read('-actual-origins.jsonl')));assert.equal(c.journalSHA256,sha(read('-actual-journal.jsonl')));
 assert.equal(o.length,126);assert.equal(j.length,63);for(const k of ['reservedOrigins','dispatchedOrigins','validatedRows','journalRows'])assert.equal(c[k],63);
 assert.equal(c.externalTransactionsSent,0);assert.equal(c.retryAllowed,false);assert.equal(c.executionAdmitted,false);
 for(let i=0;i<63;i++){const row=m.requests[i],r=o[2*i],s=o[2*i+1],x=j[i];
  for(const d of [r,s]){assert.equal(d.id,row.id);assert.equal(d.anchor,row.anchor);assert.equal(d.role,row.role);assert.equal(d.method,row.method);assert.equal(d.attemptDigest,res.attemptDigest);assert.equal(d.scopeManifestSHA256,res.scopeManifestSHA256);assert.equal(d.privateManifestSHA256,res.privateManifestSHA256)}
  assert.equal(r.phase,'reservation');assert.equal(s.phase,'response_receipt');assert.equal(r.paramsSHA256,sha(JSON.stringify(row.params)));assert.equal(s.dispatched,true);assert.equal(s.safeCategory,null);assert.equal(s.semanticFailureReason,null);assert.equal(s.screenedPublicResultSHA256,sha(JSON.stringify(x.result)));assert.equal(r.startedAt,x.startedAt);assert.equal(s.finishedAt,x.finishedAt);
 }
 const p=replayAeroFirstCrossPoolStateJournal(m,j);assert.equal(p.validatedRows,63);assert.equal(p.canonicalRecheckMatched,true);assert.equal(p.journalSHA256,c.journalSHA256);assert.equal(p.failure,null);
 assert.equal(p.projection.P.basic.metadata.reserve0,'21582903183477951735188388');
 assert.equal(p.projection.P.basic.metadata.reserve1,'9400547511077');
 assert.equal(p.projection.E.basic.metadata.reserve0,'21583912460615289109757695');
 assert.equal(p.projection.E.basic.metadata.reserve1,'9400107935644');
 assert.equal(p.projection.P.cl.sqrtPriceX96,'52216638911250180309634');
 assert.equal(p.projection.E.cl.sqrtPriceX96,'52212721024805382867935');
 assert.equal(p.projection.P.cl.activeLiquidity,'4573756864503623000');
 assert.equal(p.projection.E.cl.activeLiquidity,'4573756864503623000');
 assert.equal(p.projection.ECLLastReturnedEventReconciliation.matches,true);
 assert.equal(p.projection.ECLLastReturnedEventReconciliation.expected.transactionHash,'0x37fc585bdc62b3143bb5a79820511f60f829ac2f3ff673b43cd30791fe24fcb0');
 assert.equal(p.projection.profitDetermined,false);assert.equal(p.projection.executable,false);
});
