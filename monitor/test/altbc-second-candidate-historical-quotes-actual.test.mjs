import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {keccak256} from 'ethers';
import {readVerifiedEvidence} from '../altbc-second-candidate-historical-quotes-runner.mjs';
const file=n=>new URL('../../docs/evidence/base-2026-12-31-second-candidate-altbc-historical-quotes-'+n,import.meta.url);
test('actual ALTBC frozen 57-origin archive: four endpoint quotes and unresolved linked runtime',()=>{
 const a=readVerifiedEvidence(file('result.json.gz'),'2ffa0e629add1d3862a50d073c392e42476ddd714a3010b7ac7236a05cebdaca','ead695e6a0428fbaa4555ddb5881cdb7439780179b1748fe8382c9addf85fce4',file('journal.jsonl.gz'),'b8fdb6399b30a7157babf01f5cb53371838b6896cbcbaee45fbf0158aa40de18','53891a90b70caa597b6fc4eceb60c8830423942b5b1407bde921d4390f656579');
 assert.equal(a.fixture,false); assert.equal(a.requests,57); assert.equal(a.failure,null);
 assert.equal(a.status,'observed_historical_nominal_quote_reference_only');
 assert.equal(a.projection.canonicalRecheckMatched,true);
 assert.equal(a.projection.lnExactCompiledHypothesisMatchedBoth,false);
 assert.equal(a.projection.independentlyVerifiedLibrarySourceRuntime,false);
 const rows=a.projection.projectionRows;
 for(const [key,expected,delta] of [['parent_pool1_simSwap','86453432','-5295'],['parent_pool2_simSwap','372290804','-25210'],['event_pool1_simSwap','86459111','384'],['event_pool2_simSwap','372295396','-20618']]){
  const r=rows[key]; assert.equal(r.amountOutRaw,expected); assert.equal(r.receiptOutputDeltaRaw,delta);
  assert.equal(r.lpFeeAmountYRaw,'0'); assert.equal(r.protocolFeeAmountYRaw,'0');
  assert.equal(r.exactReceiptComparisonQualified,false); assert.equal(r.exactReceiptOutputAndFeeMatch,null);
 }
 for(const head of ['parent','event']){
  for(const pool of ['pool1','pool2']) assert.equal(rows[head+'_'+pool+'_code'].matchedReviewedStaticReconstruction,true);
  assert.equal(rows[head+'_ln_code'].keccak256,'0xf33a1c6814a7adb27ec964927894ae0a4b33ea1474e41037a77d0daac41906b6');
 }
 const parent=BigInt(rows.parent_pool1_simSwap.receiptOutputDeltaRaw)+BigInt(rows.parent_pool2_simSwap.receiptOutputDeltaRaw);
 const end=BigInt(rows.event_pool1_simSwap.receiptOutputDeltaRaw)+BigInt(rows.event_pool2_simSwap.receiptOutputDeltaRaw);
 assert.equal(parent,-30505n);assert.equal(end,-20234n);
 assert.equal(17446n+parent,-13059n);assert.equal(17446n+end,-2788n);
 assert.equal(7718n+parent,-22787n);assert.equal(7718n+end,-12516n);
});

test('actual linked library matches prior code-prefix digests, not complete deployment identity',()=>{
 const h=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-ln-compiler-hypothesis.json',import.meta.url))).hypothesis;
 const a=readVerifiedEvidence(file('result.json.gz'),'2ffa0e629add1d3862a50d073c392e42476ddd714a3010b7ac7236a05cebdaca','ead695e6a0428fbaa4555ddb5881cdb7439780179b1748fe8382c9addf85fce4',file('journal.jsonl.gz'),'b8fdb6399b30a7157babf01f5cb53371838b6896cbcbaee45fbf0158aa40de18','53891a90b70caa597b6fc4eceb60c8830423942b5b1407bde921d4390f656579');
 const rows=a.journal.filter(r=>r.role.endsWith('_ln_code'));
 assert.equal(rows.length,2);
 for(const row of rows){
  const b=Buffer.from(row.result.slice(2),'hex');
  assert.equal(b.length,12398);assert.equal(b.readUInt16BE(b.length-2),51);
  const split=b.length-2-b.readUInt16BE(b.length-2);
  assert.equal(split,12345);
  const trailer=b.subarray(split).toString('hex');
  assert.equal(trailer,'a2646970667358221220430898667e04a4739e62f0c141bd2d1364b54fba9831e2da7369e599222b990c64736f6c63430008180033');
  assert.notEqual(trailer,h.metadataTrailerHex);
  assert.equal(trailer.slice(0,20),h.metadataTrailerHex.slice(0,20));
  assert.equal(trailer.slice(-22),h.metadataTrailerHex.slice(-22));
  assert.equal(createHash('sha256').update(b.subarray(0,split)).digest('hex'),h.hypotheticalAddressPatchedRuntimeWithoutCBOR.sha256);
  assert.equal(keccak256(b.subarray(0,split)),h.hypotheticalAddressPatchedRuntimeWithoutCBOR.keccak256);
  assert.notEqual(keccak256(b),h.hypotheticalAddressPatchedRuntime.keccak256);
 }
});
