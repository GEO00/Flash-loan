// Frozen offline cohort-v1 pattern and control rule. No pricing, token path,
// historical identity, economic opportunity, transaction-body or live claim.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {buildManifest} from './base-fixed-receipt-census.mjs';
import {readVerifiedEvidence} from './base-fixed-receipt-census-runner.mjs';
const evidence=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-fixed-receipt-census-';
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)};
const lower=x=>typeof x==='string'?x.toLowerCase():null,hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x),addr=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/.test(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),qty=x=>{ok(typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(x),'raw_quantity_invalid');return BigInt(x)};
const FLAGS=Object.freeze({historicalPoolIdentityVerified:false,transactionBodyRootVerified:false,tokenIdentityVerified:false,actualSettlementVerified:false,allInProfitVerified:false,wholeMarketCoverage:false,currentVerified:false,candidateEligible:false,executable:false});
export const COHORT_RULE=Object.freeze({id:'cohort-v1',candidate:'Successful nondeposit receipt with at least two canonical directional scoped Swap event shapes across at least two distinct exact frozen pool keys.',successfulControl:'First five SHA-256 ranks per block among successful nondeposit receipts with zero recognized canonical scoped Swap shapes (or all if fewer).',revertedControl:'First five SHA-256 ranks per block among reverted nondeposit receipts (or all if fewer).',rank:'SHA256 UTF-8 cohort-v1|lowercase transaction hash; lexical ascending digest then lowercase transaction hash for tie.',scope:'Receipt event pattern only: registry identities were identified later; neither token cycles, market-wide recall nor economic opportunities are inferred.'});
export function controlRank(txHash){const h=lower(txHash);ok(hash(h),'tx_hash_invalid');return sha(Buffer.from('cohort-v1|'+h,'utf8'))}
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const count=(rows,p)=>rows.filter(p).length;
const sorted=(a,b)=>a<b?-1:a>b?1:0;
function keyOf(l,keys){const a=lower(l.address);return keys.find(k=>k.address===a&&(k.swapKind!=='v4'||lower(l.topics[1])===k.key))}
function blockRows(row,receipts,keys){
 ok(row&&row.receiptContentsCommitted===true&&Array.isArray(row.scopedEvents)&&Array.isArray(receipts)&&receipts.length===row.verifiedReceiptCount&&Array.isArray(keys)&&keys.length>0,'receipt_projection_unavailable');
 const head=row.head?.hash;ok(hash(head)&&typeof row.head.number==='string','block_scope_invalid');
 const scope=new Set(keys.map(k=>k.address)),keyIds=new Set(keys.map(k=>k.key));ok(keyIds.size===keys.length&&keys.every(k=>addr(k.address)&&(k.swapKind==='v4'?hash(k.key):k.key===k.address)),'key_scope_invalid');
 const scopedByIndex=new Map();
 for(const e of row.scopedEvents){
  ok(keyIds.has(e.key)&&hash(lower(e.transactionHash))&&lower(e.blockHash)===head&&typeof e.logIndex==='string'&&/^(0|[1-9][0-9]*)$/.test(e.logIndex)&&!scopedByIndex.has(e.logIndex),'scoped_event_identity_invalid');scopedByIndex.set(e.logIndex,e);
 }
 const used=new Set(),result=[],txs=new Set();
 for(const [i,r] of receipts.entries()){
  const txHash=lower(r.transactionHash),type=qty(r.type),status=qty(r.status),index=qty(r.transactionIndex);
  ok(hash(txHash)&&!txs.has(txHash)&&lower(r.blockHash)===head&&String(qty(r.blockNumber))===row.head.number&&index===BigInt(i)&&[0n,1n,2n,4n,126n].includes(type)&&[0n,1n].includes(status)&&Array.isArray(r.logs)&&(status===1n||r.logs.length===0),'receipt_scope_invalid');
  txs.add(txHash);
  const out={blockNumber:row.head.number,blockHash:head,transactionHash:txHash,transactionIndex:String(index),receiptType:String(type),receiptStatus:String(status),deposit:type===126n,emittedLogCount:r.logs.length,scopedKeyLogCount:0,scopedAddressLogCount:0,canonicalSwapShapes:0,directionalSwapShapes:0,canonicalNondirectionalShapes:0,unrecognizedSwapShapes:0,otherScopedKeyLogs:0,unselectedManagerLogs:0,outsideFrozenKeyScopeLogs:0};
  const directionalCounts=new Map();
  for(const l of r.logs){
   const li=String(qty(l.logIndex)),address=lower(l.address);
   ok(lower(l.transactionHash)===txHash&&lower(l.blockHash)===head&&qty(l.transactionIndex)===index&&addr(address)&&Array.isArray(l.topics)&&typeof l.data==='string','raw_log_scope_invalid');
   const key=keyOf(l,keys),event=scopedByIndex.get(li);
   if(scope.has(address))out.scopedAddressLogCount++;
   if(!key){ok(!event,'unexpected_projected_event');out.outsideFrozenKeyScopeLogs++;if(scope.has(address))out.unselectedManagerLogs++;continue}
   ok(event&&event.key===key.key&&event.address===address&&lower(event.transactionHash)===txHash&&event.transactionIndex===String(index)&&eq(event.topics,l.topics)&&event.data===l.data&&!used.has(li),'projected_event_mismatch');
   used.add(li);out.scopedKeyLogCount++;
   if(event.classification==='canonical_swap_topic_and_shape'){
    ok(event.swapShape&&typeof event.swapShape.directionalPattern==='boolean','projected_swap_shape_missing');out.canonicalSwapShapes++;
    if(event.swapShape.directionalPattern){out.directionalSwapShapes++;directionalCounts.set(key.key,(directionalCounts.get(key.key)||0)+1)}else out.canonicalNondirectionalShapes++;
   }else if(event.classification==='swap_topic_shape_unrecognized'){ok(event.swapShape===null,'unrecognized_shape_invalid');out.unrecognizedSwapShapes++}
   else{ok(event.classification==='other_scoped_log'&&event.swapShape===null,'unknown_event_disposition');out.otherScopedKeyLogs++}
  }
  ok(out.scopedKeyLogCount===out.canonicalSwapShapes+out.unrecognizedSwapShapes+out.otherScopedKeyLogs&&out.scopedAddressLogCount===out.scopedKeyLogCount+out.unselectedManagerLogs&&out.emittedLogCount===out.scopedKeyLogCount+out.outsideFrozenKeyScopeLogs,'log_denominator_mismatch');
  out.distinctDirectionalPoolKeys=[...directionalCounts.keys()].sort(sorted);
  out.directionalCountsByKey=out.distinctDirectionalPoolKeys.map(key=>({key,count:directionalCounts.get(key)}));
  out.repeatedDirectionalShapes=out.directionalSwapShapes-out.distinctDirectionalPoolKeys.length;
  out.eligibleSuccessNondeposit=!out.deposit&&status===1n;
  out.candidatePattern=out.eligibleSuccessNondeposit&&out.directionalSwapShapes>=2&&out.distinctDirectionalPoolKeys.length>=2;
  out.zeroSupportedSwapLogs=out.canonicalSwapShapes===0;
  out.scopeDisposition=out.emittedLogCount===0?'no_emitted_logs':out.scopedKeyLogCount===0?'no_frozen_key_logs':out.canonicalSwapShapes===0?'frozen_key_logs_but_zero_supported_swap_shapes':out.directionalSwapShapes===0?'canonical_nondirectional_only':out.directionalSwapShapes>=2&&out.distinctDirectionalPoolKeys.length>=2?'multiple_distinct_directional_pool_keys':out.directionalSwapShapes>=2&&out.distinctDirectionalPoolKeys.length===1?'repeated_single_directional_pool_key':'single_directional_shape';
  out.reasonCodes=[];
  if(out.deposit)out.reasonCodes.push('deposit_excluded');
  else if(status===0n)out.reasonCodes.push('reverted_non_deposit');
  else if(out.candidatePattern)out.reasonCodes.push('multiple_directional_scoped_swap_shapes_not_economic');
  else out.reasonCodes.push(out.scopeDisposition);
  if(out.repeatedDirectionalShapes>0)out.reasonCodes.push('repeated_directional_pool_key');
  if(out.unrecognizedSwapShapes>0)out.reasonCodes.push('unrecognized_scoped_swap_shape');
  if(out.canonicalNondirectionalShapes>0)out.reasonCodes.push('canonical_swap_without_directional_pattern');
  if(out.unselectedManagerLogs>0)out.reasonCodes.push('unselected_manager_log_not_frozen_key');
  if(out.outsideFrozenKeyScopeLogs>0)out.reasonCodes.push('outside_frozen_pool_key_scope');
  out.controlRank=controlRank(txHash);out.selectedControl=null;Object.assign(out,FLAGS);result.push(out);
 }
 ok(used.size===scopedByIndex.size&&sum(result,'emittedLogCount')===row.verifiedLogCount&&sum(result,'scopedAddressLogCount')===row.verifiedWatchedAddressLogCount&&sum(result,'unselectedManagerLogs')===row.managerUnselectedLogs&&sum(result,'canonicalSwapShapes')===row.canonicalSwapShapeCount&&sum(result,'directionalSwapShapes')===row.directionalSwapShapeCount&&count(result,r=>r.deposit)===row.depositCount,'block_denominator_mismatch');
 const pick=(p,label)=>{const candidates=result.filter(p).sort((a,b)=>sorted(a.controlRank,b.controlRank)||sorted(a.transactionHash,b.transactionHash));const selected=candidates.slice(0,5);for(const r of selected){ok(r.selectedControl===null,'control_overlap');r.selectedControl=label}return {poolSize:candidates.length,selectedCount:selected.length,txHashes:selected.map(r=>r.transactionHash)}};
 const successful=pick(r=>r.eligibleSuccessNondeposit&&r.zeroSupportedSwapLogs,'successful_zero_supported_scoped_swaps');
 const reverted=pick(r=>!r.deposit&&r.receiptStatus==='0','reverted_non_deposit');
 return {blockNumber:row.head.number,blockHash:head,receipts:result,controls:{successfulZeroSupportedSwapLogs:successful,revertedNondeposit:reverted},denominators:denominators(result)};
}
function denominators(rows){
 const successes=rows.filter(r=>r.eligibleSuccessNondeposit),candidates=successes.filter(r=>r.candidatePattern);
 const out={allReceipts:rows.length,depositReceipts:count(rows,r=>r.deposit),nondepositRevertedReceipts:count(rows,r=>!r.deposit&&r.receiptStatus==='0'),N_nondepositReceipts:count(rows,r=>!r.deposit),N_successfulNondepositReceipts:successes.length,P_candidatePatternReceipts:candidates.length,
  successfulNondepositNoncandidateReceipts:successes.length-candidates.length,successfulZeroSupportedSwapLogsControlPool:count(successes,r=>r.zeroSupportedSwapLogs),successfulZeroSupportedSwapLogsControlsSelected:count(rows,r=>r.selectedControl==='successful_zero_supported_scoped_swaps'),revertedControlsSelected:count(rows,r=>r.selectedControl==='reverted_non_deposit'),
  noEmittedLogReceipts:count(rows,r=>r.emittedLogCount===0),emittedLogsButNoFrozenKeyLogReceipts:count(rows,r=>r.emittedLogCount>0&&r.scopedKeyLogCount===0),
  successfulCanonicalNondirectionalOnlyReceipts:count(successes,r=>r.canonicalSwapShapes>0&&r.directionalSwapShapes===0),successfulSingleDirectionalShapeReceipts:count(successes,r=>r.directionalSwapShapes===1),successfulRepeatedSingleKeyReceipts:count(successes,r=>r.directionalSwapShapes>=2&&r.distinctDirectionalPoolKeys.length===1),
  successfulReceiptsWithUnrecognizedScopedSwapShapes:count(successes,r=>r.unrecognizedSwapShapes>0),successfulReceiptsWithUnselectedManagerLogs:count(successes,r=>r.unselectedManagerLogs>0),successfulReceiptsWithOutsideFrozenKeyScopeLogs:count(successes,r=>r.outsideFrozenKeyScopeLogs>0),candidatePatternsWithRepeatedDirectionalKeys:count(candidates,r=>r.repeatedDirectionalShapes>0),
  candidatePatternsWithUnknownScopedOrManagerShapes:count(candidates,r=>r.unrecognizedSwapShapes>0||r.unselectedManagerLogs>0),
  canonicalSwapShapes:sum(rows,'canonicalSwapShapes'),directionalSwapShapes:sum(rows,'directionalSwapShapes'),unrecognizedSwapShapes:sum(rows,'unrecognizedSwapShapes'),unselectedManagerLogs:sum(rows,'unselectedManagerLogs'),actualNetPositiveEligibleDenominator:null,actualNetPositiveCount:null,marketWideRecall:null};
 ok(out.allReceipts===out.depositReceipts+out.N_nondepositReceipts&&out.N_nondepositReceipts===out.nondepositRevertedReceipts+out.N_successfulNondepositReceipts,'receipt_partition_mismatch');return out;
}
// Test seam explicitly labeled. It cannot be represented as real evidence.
export function classifyReceiptBlockFixture({row,receipts,keys}){return {sourceType:'synthetic_test_fixture',...blockRows(row,receipts,keys),...FLAGS}}
const ACTUAL_PIN=Object.freeze({manifest:'9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5',rg:'dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d',rr:'9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487',jg:'d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23',jr:'38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232'});
export function readPinnedReceiptCensusControls(){
 ok(ACTUAL_PIN!==null,'actual_census_archive_not_frozen');
 const p=ACTUAL_PIN,f=n=>new URL(prefix+n,evidence),m=buildManifest();
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'census_manifest_mismatch');
 const a=readVerifiedEvidence(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr),q=a.projection;
 ok(a.sourceType==='historical_fixed_receipt_census'&&a.status==='observed_historical_receipt_commitments_only'&&a.requests===31&&a.failure===null&&a.manifestSHA256===p.manifest&&q.fixture===false&&q.completeReceiptCensus&&q.verifiedBlocks===10&&m.heads.length===10&&q.rows.length===10&&m.keys.length===24,'actual_census_unavailable');
 ok(['wholeMarketCoverage','historicalPoolIdentityVerified','transactionBodyRootVerified','profitDetermined','candidateEligible','currentVerified','executable'].every(k=>a[k]===false),'census_boundary_mismatch');
 const blocks=q.rows.map((row,i)=>{const h=m.heads[i],raw=a.journal[2+3*i];ok(row.head.hash===h.hash&&row.head.number===String(77428676+i)&&raw.role==='receipts'&&raw.params[0]===h.hash,'frozen_head_scope');return blockRows(row,raw.result,m.keys)});
 const all=blocks.flatMap(b=>b.receipts),d=denominators(all);
 ok(d.allReceipts===q.verifiedReceipts&&d.canonicalSwapShapes===q.canonicalSwapShapeCount&&d.directionalSwapShapes===q.directionalSwapShapeCount&&sum(all,'emittedLogCount')===q.verifiedLogs,'actual_census_count_mismatch');
 return {schemaVersion:1,sourceType:'actual_fixed_receipt_pattern_census_and_negative_control_selection',rule:COHORT_RULE,firstBlock:'77428676',lastBlock:'77428685',verifiedBlocks:10,scopeKeys:24,verifiedReceiptContentOnly:true,rawReceiptArchivePin:structuredClone(p),denominators:d,blocks,...FLAGS,notice:'Candidate patterns are not demonstrated cyclic routes, profits, or eligible trades. Controls are scoped pattern-negative or reverted observations, never independently proved economic negatives. Registry identity learned later; no historical token continuity, settlement, full costs or opportunity denominator.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(readPinnedReceiptCensusControls(),null,2));
