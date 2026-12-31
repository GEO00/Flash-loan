// Offline reported-case calibration: event arithmetic, not balance/ownership/net profit.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {replay as replayPublished} from './base-published-arb-cases.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-published-arb-cases-';
const sha=b=>createHash('sha256').update(b).digest('hex'),guard=(v,r)=>{if(!v)throw Error(r)};
const pins=Object.freeze({manifest:'2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5',rg:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rr:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb',jg:'70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94',jr:'21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'});
const WETH='0x4200000000000000000000000000000000000006',WETH_EVENT_TOPIC='0x7fcf532c15f0a6db0bd6d0e038bea71d30d808c7d98cb3bf7268a95bf5081b65';
const INTERMEDIATE='0x24c151f039b1e2f0f4e60a77d7e565de4bb61f21';
const uint=s=>{guard(typeof s==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(s),'invalid_raw_uint');return BigInt(s)};
function readOne(read,name,expected,raw){
 const b=read(prefix+name);guard(Buffer.isBuffer(b)&&b.length<=4*1024*1024&&sha(b)===expected,'archive_digest');
 if(!raw)return b;const z=gunzipSync(b,{maxOutputLength:4*1024*1024});guard(sha(z)===raw,'raw_digest');return z;
}
export function calibratePublishedCase(read=name=>readFileSync(new URL(name,root))){
 const m=JSON.parse(readOne(read,'manifest.json',pins.manifest)),a=JSON.parse(readOne(read,'result.json.gz',pins.rg,pins.rr)),j=readOne(read,'journal.jsonl.gz',pins.jg,pins.jr).toString().trimEnd().split('\n').map(JSON.parse);
 const v=replayPublished(a,m,j),q=v.projection;guard(v.status==='observed_published_case_receipts_only'&&v.failure===null&&v.requests===45&&q.caseCount===11&&q.allHeadersReconciled===true&&!q.fixture,'case_corpus_unavailable');
 const control=q.caseRows.find(r=>r.publishedCase.caseId==='aft2025-01'),example=q.caseRows.find(r=>r.publishedCase.caseId==='aft2025-02');
 guard(control?.receipt.status==='1'&&example?.receipt.status==='1'&&control.receipt.outerTo===example.receipt.outerTo&&control.receipt.logs.length===0,'matched_case_scope');
 const logs=example.receipt.logs.filter(l=>l.address===WETH&&l.classification.kind==='transfer_erc20_layout');
 const received=logs.filter(l=>l.classification.to===INTERMEDIATE),sent=logs.filter(l=>l.classification.from===INTERMEDIATE);
 guard(received.length===1&&sent.length===1,'weth_emission_scope');
 const i=uint(sent[0].classification.rawValue),o=uint(received[0].classification.rawValue),diff=o-i;
 const rawWordEvents=example.receipt.logs.filter(l=>l.address===WETH&&l.topics[0]===WETH_EVENT_TOPIC&&l.topics.length===2&&l.topics[1]==='0x'+'0'.repeat(24)+INTERMEDIATE.slice(2)&&/^0x[0-9a-f]{64}$/.test(l.data));
 guard(rawWordEvents.length===1&&BigInt(rawWordEvents[0].data)===diff&&diff>0n,'raw_word_contradiction');
 const exec=uint(example.receipt.executionGasProductWei),l1=example.receipt.observedReceiptFeeFields.l1Fee,operator=example.receipt.observedReceiptFeeFields.operatorFee,subset=l1===null?null:exec+uint(l1);
 return {sourceType:'historical_emitted_weth_accounting_calibration',caseCount:q.caseCount,matchedControlHasNoReceiptLogs:true,controlHash:control.receipt.transactionHash,exampleHash:example.receipt.transactionHash,sameOuterRecipientObserved:true,distinctOuterSendersObserved:control.receipt.outerFrom!==example.receipt.outerFrom,intermediateIsOuterParty:INTERMEDIATE===example.receipt.outerFrom||INTERMEDIATE===example.receipt.outerTo,tokenAddress:WETH,intermediateAddress:INTERMEDIATE,
  observedInputTransferUnits:i.toString(),observedOutputTransferUnits:o.toString(),observedEmittedTransferDifferenceUnits:diff.toString(),grossEmissionDeltaPartsPerBillion:(diff*1000000000n/i).toString(),sameDifferenceRawUnclassifiedEventWord:BigInt(rawWordEvents[0].data).toString(),
  outerExecutionGasProductWei:exec.toString(),outerL1FeeWei:l1,outerOperatorFeeWei:operator,observedOuterCostSubsetWei:subset?.toString()??null,
  arithmeticComparisonOnlyUnits:subset===null?null:(diff-subset).toString(),costPayerAssociationVerified:false,tokenBehaviorVerified:false,actualBalanceChangesVerified:false,actualAllInProfitVerified:false,ownershipVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(calibratePublishedCase(),null,2));
