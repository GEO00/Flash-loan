import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {marginalRatio,readMarginalEvidence,readLowfeeComparison} from '../active-cl-hydrex-marginal.mjs';
test('same-header actual raw marginal cycle, exact inverse, never a finite or fee-aware trade',()=>{
 const r=readMarginalEvidence();
 assert.equal(r.sourceType,'historical_same_header_fee_free_marginal_ratio');
 assert.equal(r.forward.marginalDeltaPartsPerBillion,'1354589');
 assert.equal(r.reverse.marginalDeltaPartsPerBillion,'-1352756');
 assert.equal(r.forward.numerator,r.reverse.denominator);
 assert.equal(r.forward.denominator,r.reverse.numerator);
 assert.ok(['quoteAttempted','feeContextVerified','finiteSizeVerified','currentVerified','candidateEligible','profitDetermined','executable'].every(k=>r[k]===false));
 assert.equal(r.loanAvailability,'unknown');
});
test('marginal screen refuses invalid or altered evidence and neutral Q96 stays neutral',()=>{
 const q=(2n**96n).toString(), neutral=marginalRatio(q,q,q);
 assert.equal(neutral.forward.marginalDeltaPartsPerBillion,'0');
 assert.throws(()=>marginalRatio('0',q,q),/invalid_q96/);
 assert.throws(()=>readMarginalEvidence(path=>{const b=readFileSync(new URL('../../docs/evidence/'+path,import.meta.url));if(path.endsWith('result.json.gz'))b[b.length-1]^=1;return b}),/archive_digest/);
});

test('same-header actual low-fee alternatives use both predeclared controls and hypothetical fee sensitivity only',()=>{
 const r=readLowfeeComparison();
 assert.deepEqual(r.controls.map(x=>[x.venue,x.forward.marginalDeltaPartsPerBillion,x.illustrativeBase153_954_100PipsDelta.marginalDeltaPartsPerBillion]),[['uniswap-v3','999272','-208676'],['pancakeswap-v3','1029083','-178901']]);
 assert.equal(r.controls[1].externalLmHookPointerPresent,true);
 assert.ok(r.controls.every(x=>!x.executable&&!x.feeContextVerified&&!x.finiteSizeVerified&&x.illustrativeContextOnly));
 assert.equal(r.profitDetermined,false);
});
