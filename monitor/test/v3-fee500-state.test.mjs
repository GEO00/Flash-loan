import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readVerifiedFee500State} from '../v3-fee500-state-replay.mjs';
import {readFee500StateEvidence,decodeFee500StateEvidence} from '../v3-fee500-state-archive.mjs';
import {quoteLocalV3} from '../v3-local-quote.mjs';
test('actual fixed 500-pip same-block independently captured state, source bound and strict pace',async()=>{
 const a=await readVerifiedFee500State();
 assert.equal(a.head.number,'77474371');assert.equal(a.snapshots.length,2);
 assert.equal(a.preflight.requests,27);assert.equal(a.state.requests,39);
 assert.equal(a.preflight.minGapMs,521);assert.equal(a.state.minGapMs,520);assert.equal(a.strictPacingPassed,true);
 assert.deepEqual(a.snapshots.map(p=>p.feePips),['500','500']);assert.deepEqual(a.snapshots.map(p=>p.tickSpacing),[10,10]);
 assert.deepEqual(a.snapshots.map(p=>p.bitmapWords.map(w=>w.word)),[[-81,-80,-79],[-81,-80,-79]]);
 assert.equal(a.executable,false);assert.equal(a.currentVerified,false);assert.equal(a.local500ArithmeticVerified,false);
 assert.deepEqual(a,JSON.parse(readFee500StateEvidence('base-2026-12-31-v3-fee500-state-reconciliation.json')));
 for(const snapshot of a.snapshots){const q=quoteLocalV3({snapshot,tokenIn:snapshot.token1,amountInUnits:'10000000'});assert.equal(q.status,'unavailable');assert.deepEqual(q.reasonCodes,['unsupported_fee_tier']);}
});
test('compressed byte pins refuse wrong bytes and arbitrary paths',()=>{
 const name='base-2026-12-31-v3-fee500-state-state-result.json';const gz=readFileSync(new URL('../../docs/evidence/'+name+'.gz',import.meta.url)),bad=Buffer.from(gz);bad[20]^=1;
 assert.throws(()=>decodeFee500StateEvidence(name,bad),/gzip_digest_mismatch/);
 assert.throws(()=>decodeFee500StateEvidence(name,readFee500StateEvidence(name)),/gzip_digest_mismatch/);
 assert.throws(()=>readFee500StateEvidence('../unknown'),/unknown_evidence/);
});
