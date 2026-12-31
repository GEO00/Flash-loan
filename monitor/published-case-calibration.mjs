// Offline reported-case calibration: event arithmetic, not balance/ownership/net profit.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {AbiCoder,keccak256} from 'ethers';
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
function verifiedProjection(read){
 const m=JSON.parse(readOne(read,'manifest.json',pins.manifest)),a=JSON.parse(readOne(read,'result.json.gz',pins.rg,pins.rr)),j=readOne(read,'journal.jsonl.gz',pins.jg,pins.jr).toString().trimEnd().split('\n').map(JSON.parse);
 const v=replayPublished(a,m,j),q=v.projection;guard(v.status==='observed_published_case_receipts_only'&&v.failure===null&&v.requests===45&&q.caseCount===11&&q.allHeadersReconciled===true&&!q.fixture,'case_corpus_unavailable');
 return {q,j};
}
export function calibratePublishedCase(read=name=>readFileSync(new URL(name,root))){
 const {q}=verifiedProjection(read);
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
// Match every transfer in the cited case; do not infer balance deltas from logs.
export function calibratePublishedFlashLoan(read=name=>readFileSync(new URL(name,root))){
 const {q}=verifiedProjection(read),r=q.caseRows.find(x=>x.publishedCase.caseId==='aft2026-08')?.receipt;
 guard(r?.status==='1'&&r.outerFrom===r.outerTo&&r.logs.length===14,'flash_loan_case_scope');
 const token='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',lender='0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb',actor='0x76722fb037c6303f1218533ae81c960cc8691a11',first='0xb32d856cad3d2ef07c94867a800035e37241247c',router='0x89384c517aa0faa96a311c705e389b206659cb47',pool='0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38',residualAddress='0xebdef90adcd0cef650afd081375570b391a6880a';
 guard(r.outerFrom===actor,'outer_scope');
 const transfers=r.logs.filter(l=>l.classification.kind==='transfer_erc20_layout');
 guard(transfers.length===9,'transfer_count');
 const expected=[[token,lender,actor],[token,actor,first],[WETH,first,actor],[WETH,actor,router],[token,pool,router],[WETH,router,pool],[token,router,actor],[token,actor,residualAddress],[token,actor,lender]];
 const amounts=expected.map(([asset,from,to],i)=>{const l=transfers[i],c=l.classification;guard(l.address===asset&&c.from===from&&c.to===to,'transfer_scope');return uint(c.rawValue)});
 const [principal,spend,receivedWeth,forwardedWeth,poolReturn,poolInput,actorReturn,residual,repayment]=amounts;
 guard(principal===spend&&principal===repayment&&receivedWeth===forwardedWeth&&poolInput===forwardedWeth&&poolReturn===actorReturn&&actorReturn-principal===residual&&residual>0n,'emission_arithmetic');
 const swap=r.logs.filter(l=>l.address===pool&&l.classification.kind==='swap_extended_uint128_signature_layout');
 guard(swap.length===1&&swap[0].classification.amount0===poolInput.toString()&&swap[0].classification.amount1===(-poolReturn).toString(),'swap_layout_mismatch');
 const exec=uint(r.executionGasProductWei),l1=r.observedReceiptFeeFields.l1Fee,operator=r.observedReceiptFeeFields.operatorFee,subset=l1===null?null:exec+uint(l1);
 const block=q.blocks.find(b=>b.blockHash===r.blockHash);guard(block?.prePostMatched,'block_scope');
 return {sourceType:'historical_published_flash_loan_transfer_layout_calibration',transactionHash:r.transactionHash,blockNumber:r.blockNumber,blockHash:r.blockHash,parentHash:block.parentHash,transactionIndex:r.transactionIndex,
  sourceTokenAddress:token,intermediateTokenAddress:WETH,observedFundingTransferUnits:principal.toString(),observedRepaymentTransferUnits:repayment.toString(),observedIntermediateTransferUnits:poolInput.toString(),observedReturnTransferUnits:actorReturn.toString(),observedResidualTransferUnits:residual.toString(),grossEmissionDeltaPartsPerBillion:(residual*1000000000n/principal).toString(),
  outerExecutionGasProductWei:exec.toString(),outerL1FeeWei:l1,outerOperatorFeeWei:operator,observedOuterCostSubsetWei:subset?.toString()??null,
  // USDC smallest units vs ETH wei: residual whole USDC / subset ETH. Floor is an arithmetic ceiling, not an observed exchange rate.
  feeSubsetBreakEvenWholeUsdcPerEthFloor:subset&&subset>0n?(residual*10n**12n/subset).toString():null,
  lenderIdentityVerified:false,venueIdentityVerified:false,tokenBehaviorVerified:false,actualBalanceChangesVerified:false,ownershipVerified:false,costPayerAssociationVerified:false,actualAllInProfitVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
// Decode identity keys from a fixed historical calldata archive, never replay transaction input.
export function calibratePublishedV4Cycle(read=name=>readFileSync(new URL(name,root))){
 const {q,j}=verifiedProjection(read),r=q.caseRows.find(x=>x.publishedCase.caseId==='aft2026-09')?.receipt;
 guard(r?.status==='1'&&r.logs.length===3,'v4_case_scope');
 const t=j.find(x=>x.role==='tx'&&x.params[0]===r.transactionHash)?.result;
 guard(t?.input.startsWith('0x4d26cdc3'),'v4_identity_input_scope');
 const abi=AbiCoder.defaultAbiCoder(),types=['address','address','uint24','int24','address'];
 const manager='0x498581ff718922c3f8e6a244956af099b2652b2b',zero='0x'+'0'.repeat(40);
 const keys=r.logs.map((l,i)=>{
  const s=l.classification,offset=10+64*(3+i*5),raw='0x'+t.input.slice(offset,offset+320);
  guard(l.address===manager&&s.kind==='swap_v4_signature_layout'&&s.indexedSender===r.outerTo&&raw.length===322&&keccak256(raw)===s.indexedPoolId,'v4_identity_mismatch');
  const k=abi.decode(types,raw);guard(abi.encode(types,k).toLowerCase()===raw.toLowerCase(),'v4_key_noncanonical');
  return {poolId:s.indexedPoolId,currency0:k[0].toLowerCase(),currency1:k[1].toLowerCase(),fee:Number(k[2]),tickSpacing:Number(k[3]),hook:k[4].toLowerCase(),hookless:k[4]===zero,amount0:s.amount0,amount1:s.amount1};
 });
 const [a,b,c]=keys;
 guard(a.currency0===zero&&c.currency0===zero&&a.currency1===b.currency1&&b.currency0===c.currency1&&a.hookless&&b.hookless&&!c.hookless,'v4_currency_or_hook_scope');
 const input=-BigInt(a.amount0),out=BigInt(c.amount0),difference=out-input;
 guard(input>0n&&difference>0n&&BigInt(a.amount1)>0n&&BigInt(b.amount0)>0n&&BigInt(a.amount1)+BigInt(b.amount1)===0n&&BigInt(b.amount0)+BigInt(c.amount1)===0n,'v4_signed_layout_arithmetic');
 const exec=uint(r.executionGasProductWei),l1=r.observedReceiptFeeFields.l1Fee,operator=r.observedReceiptFeeFields.operatorFee,subset=l1===null?null:exec+uint(l1);
 const block=q.blocks.find(b=>b.blockHash===r.blockHash);guard(block?.prePostMatched,'block_scope');
 return {sourceType:'historical_v4_swap_layout_key_calibration',transactionHash:r.transactionHash,blockNumber:r.blockNumber,blockHash:r.blockHash,parentHash:block.parentHash,transactionIndex:r.transactionIndex,keys,observedSignedNativeInputUnits:input.toString(),observedSignedNativeOutputUnits:out.toString(),observedSignedNativeDifferenceUnits:difference.toString(),outerExecutionGasProductWei:exec.toString(),outerL1FeeWei:l1,outerOperatorFeeWei:operator,observedOuterCostSubsetWei:subset?.toString()??null,arithmeticComparisonOnlyUnits:subset===null?null:(difference-subset).toString(),thirdHookless:false,managerHistoricalIdentityVerified:false,hookBehaviorVerified:false,actualSettlementVerified:false,actualAllInProfitVerified:false,ownershipVerified:false,costPayerAssociationVerified:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(process.argv[2]==='--flash-loan'?calibratePublishedFlashLoan():process.argv[2]==='--v4'?calibratePublishedV4Cycle():calibratePublishedCase(),null,2));
