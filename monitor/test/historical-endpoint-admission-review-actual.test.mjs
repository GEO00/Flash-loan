// Actual sealed archive integration; no fixture acquisition or provider calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,unlinkSync,rmSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildHistoricalEndpointAdmissionReview} from '../historical-endpoint-admission-review.mjs';

const a=buildHistoricalEndpointAdmissionReview(),[first,second]=a.lanes;
const blockedKeys=['transactionPrestateVerified','transactionBodyRootVerified','settlementVerified','permissionlessExecutionVerified','actualRouteGasVerified','actualAllInCostVerified','profitDetermined','currentVerified','candidateEligible','executionAdmitted','executable'];
const nullKeys=['actualExecutionGasUsdcUnits','actualAllInCostUsdcUnits','estimatedNetUsdcUnits','realizedProfitUsdcUnits'];
function blocked(x){for(const k of blockedKeys)assert.equal(x[k],false,k);}
function noEconomics(x){for(const k of nullKeys)assert.equal(x[k],null,k);}
test('actual four archive replay links completed historical endpoints and receipt fee references while never granting route admission',()=>{
 assert.equal(a.sourceType,'offline_actual_historical_endpoint_admission_review');
 assert.equal(a.mode,'historical_research_only');
 assert.equal(a.asOfUtc,'2027-01-01T00:48:21.109Z');
 assert.equal(a.chainId,8453);
 assert.deepEqual(a.provenance,{actualArchiveReplays:4,originRequestsReplayed:{hooked:40,altbc:57,firstFee:9,secondFee:9},newOriginRequests:0});
 assert.deepEqual(a.counts,{selectedHistoricalStudies:2,admittedCandidates:0,localReplaysAdmitted:0,executableRows:0,eligibleOpportunityDenominator:null,profitVerifiedDenominator:null});
 assert.deepEqual(JSON.parse(JSON.stringify(a)),a);
 assert.equal(first.endpoints[1].blockHash,second.endpoints[0].blockHash);
 assert.deepEqual([first.transactionHash,second.transactionHash],['0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891','0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86']);
 for(const x of [first,second]){
  assert.equal(x.receiptFeeReference.transactionHash,x.transactionHash);
  assert.equal(x.receiptFeeReference.blockHash,x.endpoints[1].blockHash);
  assert.equal(x.receiptFeeReference.blockNumber,x.endpoints[1].blockNumber);
  assert.equal(x.replayAdmission.status,'blocked');
  assert.equal(x.replayAdmission.localReplayAdmitted,false);
  assert.equal(x.replayAdmission.executionAdmitted,false);
  blocked(x);noEconomics(x);
  for(const h of x.endpoints)blocked(h);
  assert.ok(!('candidate' in x)&&!('assessment' in x)&&!('route' in x));
  assert.equal(x.receiptFeeReference.operatorFeeKnown,false);
  assert.equal(x.receiptFeeReference.privateSubmissionCostKnown,false);
  assert.equal(x.receiptFeeReference.costPayerAssociationVerified,false);
 }
 blocked(a);noEconomics(a);
});
test('positive hooked parent and positive historical emitted fee-subset difference cannot escape nonzero-hook and state blockers',()=>{
 const [p,e]=first.endpoints;
 assert.equal(first.lane,'nominal_endpoint_only');
 assert.equal(first.nominalQuoteOrigins,5);assert.equal(first.logicalQuoteRows,6);
 assert.equal(first.receiptFeeReference.conditionalHistoricalReceiptFeeSubsetRawUsdcUnits,'1685');
 assert.equal(first.receiptFeeReference.emittedResidualRawUsdcUnits,'2529');
 assert.equal(first.receiptFeeReference.emittedResidualMinusConditionalKnownFeeSubsetRawUnits,'844');
 assert.equal(p.requestedUsdcRawUnits,'1499117');assert.equal(e.requestedUsdcRawUnits,'1499117');
 assert.deepEqual([p.nominalV3IntermediateRawUnits,e.nominalV3IntermediateRawUnits],['19709117344370735360','19643339558052056501']);
 assert.deepEqual([p.nominalChainedUsdcOutputRawUnits,e.nominalChainedUsdcOutputRawUnits],['1502519','1496594']);
 assert.deepEqual([p.nominalChainedDeltaRawUnits,e.nominalChainedDeltaRawUnits],['3402','-2523']);
 assert.deepEqual([p.nominalDeltaMinusOriginalReceiptKnownFeeReferenceRawUnits,e.nominalDeltaMinusOriginalReceiptKnownFeeReferenceRawUnits],['1717','-4208']);
 assert.deepEqual([p.nominalDeltaSign,e.nominalDeltaSign],['positive','negative']);
 assert.equal(first.endpointDeltaChangeRawUnits,'-5925');assert.equal(first.nominalSignReversal,true);
 assert.equal(first.hookAddress,'0xb0b24b89db0dafbe43c5b40226b63a179f592880');
 assert.ok(first.endpoints.every(h=>h.requestedInputConsumptionVerified===false&&h.v4SimulatedSpecifiedDeltaConditional===true));
 assert.ok(first.replayAdmission.reasonCodes.includes('endpoint_nominal_sign_reversal'));
 assert.ok(first.replayAdmission.reasonCodes.includes('nonzero_hook_permissionless_settlement_unverified'));
 assert.ok(first.replayAdmission.reasonCodes.includes('original_receipt_fee_reference_not_route_cost'));
 noEconomics(first);blocked(first);
});
test('ALTBC partial-leg substitutions retain positive arithmetic receipt reference but both endpoints reverse the residual',()=>{
 const [p,e]=second.endpoints;
 assert.equal(second.lane,'partial_leg_sensitivity');assert.equal(second.partialLegRows,4);
 assert.equal(second.receiptFeeReference.conditionalHistoricalReceiptFeeSubsetRawUsdcUnits,'9728');
 assert.equal(second.receiptFeeReference.emittedResidualRawUsdcUnits,'17446');
 assert.equal(second.receiptFeeReference.emittedResidualMinusConditionalKnownFeeSubsetRawUnits,'7718');
 assert.deepEqual(p.legs.map(x=>x.nominalMinusReceiptOutputRawUnits),['-5295','-25210']);
 assert.deepEqual(e.legs.map(x=>x.nominalMinusReceiptOutputRawUnits),['384','-20618']);
 assert.deepEqual([p.combinedNominalMinusReceiptOutputRawUnits,e.combinedNominalMinusReceiptOutputRawUnits],['-30505','-20234']);
 assert.deepEqual([p.substitutedResidualIfAllOtherTermsFixedRawUnits,e.substitutedResidualIfAllOtherTermsFixedRawUnits],['-13059','-2788']);
 assert.deepEqual([p.substitutedResidualMinusOriginalReceiptKnownFeeReferenceRawUnits,e.substitutedResidualMinusOriginalReceiptKnownFeeReferenceRawUnits],['-22787','-12516']);
 assert.equal(second.linkedLnIndependentSourceRuntimeVerified,false);
 assert.ok(second.endpoints.every(h=>h.partialLegSubstitutionOnly===true&&h.linkedLnFullRuntimeSourceMatched===false&&h.legs.every(x=>x.exactReceiptComparisonQualified===false)));
 assert.ok(second.replayAdmission.reasonCodes.includes('partial_leg_substitution_not_complete_route'));
 assert.ok(second.replayAdmission.reasonCodes.includes('linked_ln_runtime_exact_source_match_withheld'));
 noEconomics(second);blocked(second);
});
test('missing or altered retained manifest, result or journal in any actual lane fails closed (no fallback or fabricated zero)',()=>{
 const root=mkdtempSync(join(tmpdir(),'endpoint-admission-review-')),evidenceRoot=pathToFileURL(root+'/'),actualRoot=new URL('../../docs/evidence/',import.meta.url);
 const files=Object.values(a.archivePins).flatMap(x=>['manifest.json','result.json.gz','journal.jsonl.gz'].map(s=>x.prefix+s));
 try{
  for(const name of files)copyFileSync(new URL(name,actualRoot),new URL(name,evidenceRoot));
  for(const name of files){
   const f=new URL(name,evidenceRoot),original=readFileSync(f),bad=Buffer.from(original);
   bad[0]^=1;
   writeFileSync(f,bad);assert.throws(()=>buildHistoricalEndpointAdmissionReview({evidenceRoot}),/archive_digest_mismatch/,name);
   unlinkSync(f);assert.throws(()=>buildHistoricalEndpointAdmissionReview({evidenceRoot}),/ENOENT/,name);
   writeFileSync(f,original);
  }
  assert.throws(()=>buildHistoricalEndpointAdmissionReview({evidenceRoot:new URL('https://example.invalid/')}),/local_evidence_directory_required/);
 }finally{rmSync(root,{recursive:true,force:true});}
});
