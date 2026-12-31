// Offline reconciliation of exactly seven successful disposable local fork
// settlements. Historical execution-base-fee scenario is not actual Base cost.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {buildForkPlan,validateSuccessfulCycle} from './v4-historical-fork-benchmark-recovery.mjs';
import {replay as replayCost} from './v4-published-cost-reference.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const evidence=new URL('../docs/evidence/',import.meta.url);
const prefix='base-2026-12-31-v4-published-cycle-local-fork-recovery-v1-';
const PINS=Object.freeze({
 parent:Object.freeze({result:'4440d1b4aa0f40e697090051d5005b78ab8b70adf6c9f99a79b3b00225771430',journal:'0f16f550a60b109720dad09455020482a4c61c27a71fe16b03c171b46cebf083'}),
 event:Object.freeze({result:'9f0ba6730235ead6ee73f5b5c339345d8749a77e0f57f435c89081213b52fbc1',journal:'e9f6deeaa54f60ffdbbc235c6259db71ca50f1a4816b270a90c2ed316d7503fc'}),
 cost:Object.freeze({prefix:'base-2026-12-31-v4-published-cost-reference-',manifest:'8adb3d3adbff8b61fbd5ad3387b27526552ae6995c5ed02d3d07262213fbe010',result:'8a35307a92a03eafbd8aa15fa8e80f4b5315c765b6b659a614a7b8b201fbca45',rawResult:'9758ec2cac1ee3d4cd84f9b1830eb88a4ee47db235d0c42c6207700fcf9470dd',journal:'8ab2587e47398cf92b5b5c6080fc4f61d2e7d8f85e0cabca793db564db248cd1',rawJournal:'78f9f9f10e6dfa0ed679fc3871536a8adecc09690b5cd2c3b20f0c17850eb788'}),
 published:Object.freeze({file:'base-2026-12-31-published-arb-cases-result.json.gz',result:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rawResult:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb'})
});
const pin=(read,n,h)=>{const b=read(n);ok(Buffer.isBuffer(b)&&b.length<=12*1024*1024&&sha(b)===h,'archive_digest_mismatch');return b};
const un=(b,h)=>{const x=gunzipSync(b,{maxOutputLength:12*1024*1024});ok(sha(x)===h,'archive_raw_digest_mismatch');return x};
const lines=b=>{const text=b.toString('utf8');ok(text.endsWith('\n'),'journal_format');return text.trimEnd().split('\n').map(JSON.parse)};
const withoutKind=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=='kind'));
const uint=x=>{ok(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x),'invalid_uint');return BigInt(x)};
export function ceilUsdc(wei,wethPrice,usdcPrice){
 const w=uint(wei),eth=uint(wethPrice),usd=uint(usdcPrice);ok(eth>0n&&usd>0n,'invalid_oracle_ratio');
 const den=usd*10n**18n;return (w*eth*10n**6n+den-1n)/den;
}
function checkedCost(read){
 const p=PINS.cost,f=n=>p.prefix+n,m=JSON.parse(pin(read,f('manifest.json'),p.manifest)),a=JSON.parse(un(pin(read,f('result.json.gz'),p.result),p.rawResult)),j=lines(un(pin(read,f('journal.jsonl.gz'),p.journal),p.rawJournal));
 const r=replayCost(a,m,j);ok(r.sourceType==='historical_v4_published_oracle_cost_reference'&&r.status==='observed_historical_oracle_cost_reference_only'&&r.requests===17&&r.failure===null&&r.projection.canonicalRecheckMatched&&r.projection.reconciledHeads===2,'cost_reference_unavailable');
 const p2=PINS.published,orig=JSON.parse(un(pin(read,p2.file,p2.result),p2.rawResult)),x=orig.projection.caseRows.find(k=>k.publishedCase.caseId==='aft2026-09')?.receipt;
 ok(x?.transactionHash===m.receiptReference.transactionHash&&x.blockHash===m.receiptReference.receiptBlockHash&&uint(x.gasUsed)*uint(x.effectiveGasPrice)===uint(m.receiptReference.receiptExecutionGasProductWei),'published_receipt_mismatch');
 const heads={};for(const h of ['parent','event']){
  const view=r.projection.rows.find(x=>x.headRole===h),pre=j.find(x=>x.role===h+'_pre')?.result,post=j.find(x=>x.role===h+'_post')?.result;
  ok(view?.blockHash===pre?.hash&&post?.hash===pre.hash&&pre.baseFeePerGas===post.baseFeePerGas&&view.baseCurrency==='USD'&&view.currencyUnit==='100000000','cost_head_mismatch');
  heads[h]={...view,historicalBaseFeePerGasWei:String(BigInt(pre.baseFeePerGas))};
 }
 const priority=uint(x.effectiveGasPrice)-uint(heads.event.historicalBaseFeePerGasWei);ok(priority===30000n,'published_priority_mismatch');
 return {heads,priority,originalReceiptEffectiveGasPriceWei:x.effectiveGasPrice,originalReceiptGasUsedUnits:x.gasUsed,originalReceiptL1FeeWei:x.observedReceiptFeeFields.l1Fee,originalReceiptOperatorFeeWei:x.observedReceiptFeeFields.operatorFee};
}
function checkedFork(read,h,plan){
 const p=PINS[h],f=n=>prefix+h+'-'+n,a=JSON.parse(pin(read,f('result.json'),p.result)),j=lines(pin(read,f('journal.jsonl'),p.journal));
 ok(a.sourceType==='actual_disposable_local_historical_fork_recovery_v1'&&a.localChainId===31337&&a.externalTransactionsSent===0&&a.headRole===h&&a.failure===null&&a.positiveMeasured===a.positivePlanned&&a.positiveMeasured===(h==='parent'?4:3)&&a.rows.length===6&&a.quoteManifest===plan.quoteManifest&&a.stateManifest===plan.stateManifest&&a.anchor.hash===plan.heads[h].hash,'fork_scope_mismatch');
 ok(a.allInBaseCostDetermined===false&&a.actualLiveProfitDetermined===false&&a.productionEligible===false&&a.localFeePolicy.maxPriorityFeePerGas==='0x0','fork_boundary_mismatch');
 ok(eq(j.filter(x=>x.kind==='row').map(withoutKind),a.rows)&&eq(j.filter(x=>x.kind==='deployment').map(withoutKind),[a.deployment]),'journal_result_mismatch');
 const hashSet=new Set();
 for(const r of a.rows){
  const q=plan.heads[h].rows.find(x=>x.rowId===r.rowId);
  ok(q&&q.principalUnits===r.principalUnits&&q.positiveNominal===r.positiveNominal&&q.costProjection.closingOutputUnits===r.archivedNominalClosingUnits&&q.costProjection.grossDeltaUnits===r.archivedNominalGrossUnits,'quote_row_mismatch');
  if(!q.positiveNominal){ok(r.status==='not_attempted_optional_negative','unexpected_negative_execution');continue}
  ok(r.status==='measured_local_flash_cycle'&&r.snapshotReverted&&r.settlementVerifiedLocalOnly&&eq(r.before,a.baseline),'settlement_scope_mismatch');
  const verified=validateSuccessfulCycle({before:r.before,after:r.after,receipt:r.receipt,owner:a.owner,probe:a.probe,row:q});
  ok(eq(verified,r.cycle)&&verified.measuredLenderFeeUnits==='0'&&verified.nominalClosingDeltaUnits==='0'&&verified.nominalLegOutputDeltas.every(x=>x==='0'),'settlement_mismatch');
  ok(r.receipt.transactionHash===r.localTransactionHash&&r.receipt.blockHash===r.localBlockHash&&r.receipt.blockNumber===r.localBlockNumber&&!hashSet.has(r.localTransactionHash),'receipt_identity_mismatch');hashSet.add(r.localTransactionHash);
  ok(j.filter(x=>x.kind==='mined_block_membership'&&x.phase===r.rowId&&x.localTransactionHash===r.localTransactionHash&&x.blockHash===r.localBlockHash&&x.blockNumber===r.localBlockNumber).length===1,'local_mined_membership_missing');
  ok(uint(r.gasUsed)===BigInt(r.receipt.gasUsed)&&uint(r.effectiveGasPriceWei)===BigInt(r.receipt.effectiveGasPrice)&&r.effectiveGasPriceWei===r.baseFeePerGasWei&&uint(r.gasUsed)*uint(r.effectiveGasPriceWei)===uint(r.localExecutionGasProductWei),'local_gas_mismatch');
  ok(uint(r.before.ownerEth)-uint(r.after.ownerEth)===uint(r.localDevEthDebitWei)&&uint(r.localDevEthDebitWei)>=uint(r.localExecutionGasProductWei)&&r.observedL1FeeWei===null&&r.receipt.l1Fee===undefined&&r.receipt.operatorFee===undefined,'local_debit_mismatch');
 }
 ok(hashSet.size===a.positiveMeasured,'local_completion_mismatch');return a;
}
export function analyzeFixedForkCosts(read=n=>readFileSync(new URL(n,evidence))){
 const plan=buildForkPlan(),cost=checkedCost(read),rows=[],deployments=[];
 for(const h of ['parent','event']){
  const a=checkedFork(read,h,plan),ref=cost.heads[h],base=uint(ref.historicalBaseFeePerGasWei),usd=w=>ceilUsdc(String(w),ref.wethPrice,ref.usdcPrice);
  for(const r of a.rows.filter(x=>x.positiveNominal)){
   const g=uint(r.gasUsed),gross=uint(r.cycle.grossDeltaUnits),hist=g*base,priority=g*(base+cost.priority),dev=uint(r.localDevEthDebitWei),execution=uint(r.localExecutionGasProductWei);
   const b=usd(hist),p=usd(priority),d=usd(dev);
   rows.push({rowId:r.rowId,headRole:h,localTransactionHash:r.localTransactionHash,principalUnits:r.principalUnits,closingOutputUnits:r.cycle.returnedUsdcUnits,grossDeltaUnits:String(gross),ethIntermediateUnits:r.cycle.ethIntermediateUnits,usdtIntermediateUnits:r.cycle.usdtIntermediateUnits,localMorphoFeeUnits:'0',localGasUsedUnits:String(g),localPriorityFeePerGasWei:'0',localExecutionGasProductWei:String(execution),localDevEthDebitWei:String(dev),localDebitUnallocatedWei:String(dev-execution),localDebitOracleReferenceUsdcUnits:String(d),localDebitOracleReferenceAfterGrossUnits:String(gross-d),historicalBaseFeePerGasWei:String(base),historicalBaseOnlyWei:String(hist),historicalBaseOnlyUsdcUnits:String(b),historicalBaseOnlyDeltaUnits:String(gross-b),historicalPublishedPriorityScenarioWei:String(priority),historicalPublishedPriorityScenarioUsdcUnits:String(p),historicalPublishedPriorityScenarioDeltaUnits:String(gross-p),breakEvenGasAtHistoricalBaseOnlyMaxUnits:String((gross*10n**18n*uint(ref.usdcPrice))/(base*uint(ref.wethPrice)*10n**6n)),localActualL1FeeWei:null,localActualOperatorFeeWei:null,deploymentCostIncluded:false,settlementVerifiedLocalOnly:true,snapshotReverted:true,actualLiveProfitDetermined:false});
  }
  const g=uint(a.deployment.gasUsed);deployments.push({headRole:h,localTransactionHash:a.deployment.localTransactionHash,localGasUsedUnits:String(g),localExecutionGasProductWei:a.deployment.localExecutionGasProductWei,historicalBaseOnlyUsdcUnits:String(usd(g*base)),includedInPerRowCosts:false});
 }
 ok(rows.length===7&&new Set(rows.map(r=>r.localTransactionHash)).size===7&&rows.every(r=>BigInt(r.historicalBaseOnlyDeltaUnits)<0n),'cost_result_scope_mismatch');
 return {sourceType:'actual_disposable_local_fork_historical_fee_reference',pins:structuredClone(PINS),quoteRows:12,localSuccessfulRows:7,negativeNominalNotAttemptedRows:5,allSevenBaseFeeOnlyReferenceNegative:true,allSevenLocalDebitReferenceNegative:rows.every(x=>BigInt(x.localDebitOracleReferenceAfterGrossUnits)<0n),historicalOracleHeads:cost.heads,originalPublishedReceipt:{gasUsedUnits:cost.originalReceiptGasUsedUnits,effectiveGasPriceWei:cost.originalReceiptEffectiveGasPriceWei,l1FeeWei:cost.originalReceiptL1FeeWei,operatorFeeWei:cost.originalReceiptOperatorFeeWei,priorityDifferenceWei:String(cost.priority),meaning:'Same event block observed outer effective price minus historical base fee; sensitivity only on both heads, not our transaction.'},rows,deployments,actualAllInCostDetermined:false,actualLiveProfitDetermined:false,externalTransactionsSent:0,productionEligible:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(analyzeFixedForkCosts(),null,2));
