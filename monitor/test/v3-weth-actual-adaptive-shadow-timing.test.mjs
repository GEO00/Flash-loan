import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {readVerifiedActual} from '../v3-weth-adaptive-shadow-transport.mjs';
const E=new URL('../../docs/evidence/',import.meta.url),p='base-2026-12-31-v3-weth-adaptive-shadow-timing-';const sha=b=>createHash('sha256').update(b).digest('hex');
function bytes(n,z,r){const b=readFileSync(new URL(p+n,E));assert.equal(sha(b),z);const raw=gunzipSync(b,{maxOutputLength:40*1024*1024});assert.equal(sha(raw),r);return raw;}
test('actual bounded prospective state-only timing: all three selected slots stale before phase B',()=>{
 const r='8b688d5853b1d94d387445469a17699dc6a30ebf837f8d0a34fcbf66dd08c612',j='37d9090369a5069af3103828928a9a73917f61bc142dd1b20a67b93c8b466512';
 const raw=bytes('result.json.gz','1765df53e6b406c033c994842b86f10dc5c1c70743275c1a4a85ce560efd23ab',r),jr=bytes('journal.jsonl.gz','5175be7d8fc35ac8d19835c877dca2594407fa8a7730b7da65d6ce3e57193a6e',j);const tmp=mkdtempSync(join(tmpdir(),'flash-weth-actual-prospective-'));
 try{const rp=join(tmp,'result.json'),jp=join(tmp,'journal.jsonl');writeFileSync(rp,raw);writeFileSync(jp,jr);const a=readVerifiedActual(rp,r,jp,j),s=a.summary,q=s.projection;
 assert.equal(a.sourceType,'actual_dedicated_bounded_adaptive_shadow_timing');assert.equal(s.status,'observed_bounded_state_timing_only');assert.equal(s.requestedOrigins,23);assert.equal(s.attemptedOrigins,23);assert.equal(s.dataIntents,18);assert.equal(s.controlIntents,5);assert.equal(s.unsubscribeAcknowledgements,2);assert.equal(q.heads,573);assert.equal(q.logs,59);assert.equal(a.journal.length,1810);
 assert.deepEqual(q.attempts.map(x=>[x.head.number,x.origins,x.reason,x.completedElapsedMs-x.trigger.selectedElapsedMs]),[['77844178',6,'stale_before_phase_b',4620],['77844206',6,'stale_before_phase_b',246],['77844227',6,'stale_before_phase_b',1262]]);
 assert.ok(q.attempts.every(x=>x.stateSnapshots===null&&x.conditionalCoverageRows===null&&x.arithmeticRows===null&&!x.amountQuoteComputed));assert.equal(s.wireTimings.filter(x=>x.method==='eth_call').length,3);assert.equal(s.wireTimings.filter(x=>x.method==='eth_getBlockByNumber').length,0);
 for(const k of ['providerCompletenessProven','currentVerified','amountQuoteComputed','candidateEligible','executable'])assert.equal(a[k],false,k);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
