// Retrospective structural coverage of the exact frozen 24 keys on separately
// archived publication cases. No oracle labels, economic recall or live scan.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence} from './base-published-arb-cases-runner.mjs';
import {buildManifest} from './base-fixed-receipt-census.mjs';
import {buildPublishedCaseBenchmark} from './published-case-benchmark.mjs';
import {readVerifiedEvidence as replayFirstNominal} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {buildCandidatePrefixObservations} from './base-candidate-prefix-observations.mjs';
import {buildFixedReceiptEngineScopeReview} from './fixed-receipt-engine-scope-review.mjs';
const E=new URL('../docs/evidence/',import.meta.url);
const P='base-2026-12-31-published-arb-cases-';
const pin=Object.freeze({manifest:'2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5',rg:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rr:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb',jg:'70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94',jr:'21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'});
const fixedManifestHash='9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5';
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const flags=Object.freeze({exAnteDetectionVerified:false,actualAllInProfitVerified:false,actualSettlementVerified:false,marketWideRecallVerified:false,executable:false,candidateEligible:false,currentVerified:false});
const minSqrt=4295128739n,maxSqrt=1461446703485210103287273052203988822378723970342n;
function directional(l){
 const c=l.classification;
 if(!c.kind.startsWith('swap_'))return false;
 if(Object.hasOwn(c,'amount0In')){
  const [i0,i1,o0,o1]=['amount0In','amount1In','amount0Out','amount1Out'].map(k=>BigInt(c[k]));
  return (i0>0n&&i1===0n&&o0===0n&&o1>0n)||(i1>0n&&i0===0n&&o1===0n&&o0>0n);
 }
 const [x,y,p,t]=['amount0','amount1','sqrtPriceX96','tick'].map(k=>BigInt(c[k]));
 return ((x>0n&&y<0n)||(x<0n&&y>0n))&&p>=minSqrt&&p<=maxSqrt&&t>= -887272n&&t<=887272n;
}
export function buildPublishedCaseDetectorCoverage(){
 const file=n=>new URL(n,E),pfile=n=>file(P+n);
 ok(sha(readFileSync(pfile('manifest.json')))===pin.manifest,'published_manifest_pin');
 const a=readVerifiedEvidence(pfile('result.json.gz'),pin.rg,pin.rr,pfile('journal.jsonl.gz'),pin.jg,pin.jr),p=a.projection;
 ok(a.requests===45&&a.failure===null&&p.caseCount===11&&p.fixture===false&&p.allHeadersReconciled===true&&a.receiptTrieInclusionIndependentlyVerified===false,'published_scope');
 const m=buildManifest(),f=JSON.parse(readFileSync(file('base-2026-12-31-fixed-receipt-census-manifest.json')));
 ok(sha(readFileSync(file('base-2026-12-31-fixed-receipt-census-manifest.json')))===fixedManifestHash&&same(m,f)&&m.keys.length===24,'frozen_scope');
 const b=buildPublishedCaseBenchmark(),cross=buildFixedReceiptEngineScopeReview(),prefix=buildCandidatePrefixObservations();
 ok(b.caseRows.length===11&&cross.candidateRows.length===7&&prefix.receiptContentsRootVerified===true,'comparison_scope');
 const rows=p.caseRows.map((r,i)=>{
  const x=r.receipt,c=b.caseRows[i],raw=a.journal.find(z=>z.role==='receipt'&&z.params[0]===x.transactionHash)?.result;
  ok(r.publishedCase.caseId===c.caseId&&x.transactionHash===c.transactionHash&&raw?.status==='0x1'&&BigInt(raw.type)!==126n&&raw.logs.length===x.logs.length,'case_binding');
  const shapes=x.logs.filter(directional).map(l=>{
   const managerPoolId=l.classification.indexedPoolId??null,key=managerPoolId??l.address,topic=l.topics[0];
   const matches=m.keys.filter(k=>k.address===l.address&&k.key===key&&k.swapTopic===topic);
   ok(matches.length<=1,'ambiguous_scope');
   return{emitter:l.address,topic,managerPoolId,key,exactFrozenRegistryMatch:matches.length===1};
  });
  const distinct=new Set(shapes.map(s=>s.emitter+':'+s.key)),scoped=shapes.filter(s=>s.exactFrozenRegistryMatch),scopedDistinct=new Set(scoped.map(s=>s.emitter+':'+s.key));
  const broadPattern=shapes.length>=2&&distinct.size>=2,frozenPattern=scoped.length>=2&&scopedDistinct.size>=2;
  return{caseId:c.caseId,transactionHash:x.transactionHash,category:c.category,providerObservedReceipt:true,sourceLabelIndependentlyValidated:false,recognizedSwapLayouts:c.observed.swapLayoutCount,plausibleDirectionalLayouts:shapes.length,distinctKeys:distinct.size,broadPattern,scopedLayouts:scoped.length,scopedDistinctKeys:scopedDistinct.size,frozenPattern,allDirectionalLayoutsCovered:shapes.length>0&&shapes.length===scoped.length,shapes,calibratedEmissionArithmetic:!!c.observedEmissionArithmetic,originalReproductionStatus:c.originalReproductionStatus,actualAllInProfitVerified:false,exAnteDetectionVerified:false};
 });
 const aggregate=rr=>({cases:rr.length,recognizedLayouts:rr.reduce((n,r)=>n+r.recognizedSwapLayouts,0),plausibleDirectionalLayouts:rr.reduce((n,r)=>n+r.plausibleDirectionalLayouts,0),scopedLayouts:rr.reduce((n,r)=>n+r.scopedLayouts,0),broadPatternCases:rr.filter(r=>r.broadPattern).length,frozenPatternCases:rr.filter(r=>r.frozenPattern).length,casesWithAllDirectionalLayoutsCovered:rr.filter(r=>r.allDirectionalLayoutsCovered).length});
 const sourceControls=rows.filter(r=>['source_matched_no_swaps_control','source_excluded_aggregator_control'].includes(r.category)),calibrated=rows.filter(r=>r.calibratedEmissionArithmetic);
 ok(sourceControls.length===2&&calibrated.length===3,'source_category_scope');
 const first=prefix.firstCandidate,second=prefix.secondCandidate;
 ok(cross.candidateRows[0].transactionHash===first.targetTransactionHash&&cross.candidateRows[1].transactionHash===second.targetTransactionHash&&second.altbcPools.length===2,'followup_binding');
 const fpin=prefix.provenance.first,nominal=replayFirstNominal(file(fpin.prefix+'result.json.gz'),fpin.rg,fpin.rr,file(fpin.prefix+'journal.jsonl.gz'),fpin.jg,fpin.jr),q=nominal.projection.anchors;
 ok(nominal.requests===40&&nominal.failure===null&&q.parent.v3.requestedInputRaw===q.event.v3.requestedInputRaw&&q.parent.v3.v3FullInputVerified===false&&q.event.v3.v3FullInputVerified===false,'v3_endpoint_scope');
 const endpointRows=[{candidate:first.targetTransactionHash,leg:'V3 fixed original input',outputUnit:'raw AXIS',parentDeltaRaw:q.parent.v3.nominalOutputMinusEmittedRaw,eventDeltaRaw:q.event.v3.nominalOutputMinusEmittedRaw},{candidate:first.targetTransactionHash,leg:'V4 fixed original input',outputUnit:'raw USDC',parentDeltaRaw:first.v4.nominalV4FixedInputParentMinusTarget,eventDeltaRaw:first.v4.nominalV4FixedInputEndMinusTarget},...second.altbcPools.map(x=>({candidate:second.targetTransactionHash,leg:'ALTBC '+x.pool,outputUnit:'raw USDC',parentDeltaRaw:x.endpointQuotes.parent.receiptOutputDeltaRaw,eventDeltaRaw:x.endpointQuotes.event.receiptOutputDeltaRaw}))];
 // These four measurements are the *same fixed original input* per leg.
 // They do not measure candidate-level exactness or all-in return.
 const endpointComparison={separateRootVerifiedCohort:cross.sameReceiptCohort,selectedCasesWithEndpointFollowup:2,selectedCasesWithoutEndpointFollowup:5,fixedInputLegComparisons:endpointRows.length,exactParentOutputMatches:endpointRows.filter(x=>BigInt(x.parentDeltaRaw)===0n).length,exactEventEndOutputMatches:endpointRows.filter(x=>BigInt(x.eventDeltaRaw)===0n).length,rows:endpointRows,fullTransactionPrestateVerified:false,fullOriginalSettlementVerified:false};
 return{schemaVersion:1,sourceType:'actual_archived_retrospective_detector_scope_crosswalk',publicationScope:'Separate eleven provider-observed citation cases; registry selected later, hence hindsight structural test, not discovery at an information cutoff.',sourceArchive:pin,registryManifestSHA256:fixedManifestHash,publicationRows:rows,allPublicationCases:aggregate(rows),sourceLabeledControls:aggregate(sourceControls),calibratedEmissionExamples:aggregate(calibrated),endpointComparison,eligibleNetProfitableDenominator:null,economicDetectionRecall:null,missedEconomicOpportunityRate:null,economicFalsePositiveRate:null,unknowns:['All-in independently verified profit denominator absent.','Actual historical ex-ante scanner observations and transaction-local available-state cutoff absent.','Publication receipt content not independently trie-verified; ten-block receipt cohort is separate.','Static source or event arithmetic is not settlement or proof of permissionless access.'],newRpcRequests:0,...flags};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildPublishedCaseDetectorCoverage(),null,2));
