// Exploratory all-emitter layout screen over the frozen complete receipt cohort.
// No identity, cyclic token route, settlement, profit, executable or recall claim.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {AbiCoder,id} from 'ethers';
import {buildManifest} from './base-fixed-receipt-census.mjs';
import {readVerifiedEvidence} from './base-fixed-receipt-census-runner.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ok=(v,s)=>{if(!v)throw Error(s)};
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const hex=(x,n)=>typeof x==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(x)&&x.length===2+2*n;
const qty=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(x);
const quantity=x=>{ok(qty(x),'raw_quantity_invalid');return BigInt(x)};
const asDec=x=>String(quantity(x)),hash=x=>hex(x,32),addr=x=>hex(x,20);
const coder=AbiCoder.defaultAbiCoder();
const DESCRIPTORS=Object.freeze([
 ['v2','Swap(address,uint256,uint256,uint256,uint256,address)',['uint256','uint256','uint256','uint256'],['amount0In','amount1In','amount0Out','amount1Out']],
 ['indexed_pair_basic','Swap(address,address,uint256,uint256,uint256,uint256)',['uint256','uint256','uint256','uint256'],['amount0In','amount1In','amount0Out','amount1Out']],
 ['v3','Swap(address,address,int256,int256,uint160,uint128,int24)',['int256','int256','uint160','uint128','int24'],['amount0','amount1','sqrtPriceX96','liquidity','tick']],
 ['extended_v3_uint128','Swap(address,address,int256,int256,uint160,uint128,int24,uint128,uint128)',['int256','int256','uint160','uint128','int24','uint128','uint128'],['amount0','amount1','sqrtPriceX96','liquidity','tick','extra0Raw','extra1Raw']],
 ['extended_v3_uint24','Swap(address,address,int256,int256,uint160,uint128,int24,uint24,uint24)',['int256','int256','uint160','uint128','int24','uint24','uint24'],['amount0','amount1','sqrtPriceX96','liquidity','tick','extra0Raw','extra1Raw']],
 ['v4','Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)',['int128','int128','uint160','uint128','int24','uint24'],['amount0','amount1','sqrtPriceX96','liquidity','tick','feeRaw']]
].map(([kind,signature,types,names])=>({kind,signature,topic:id(signature),types,names})));
const BY_TOPIC=new Map(DESCRIPTORS.map(d=>[d.topic,d]));
const MIN_SQRT=4295128739n,MAX_SQRT=1461446703485210103287273052203988822378723970342n;
const FLAGS=Object.freeze({historicalPoolIdentityVerified:false,tokenIdentityVerified:false,transactionBodyRootVerified:false,actualSettlementVerified:false,allInProfitVerified:false,completeMarketCoverage:false,currentVerified:false,candidateEligible:false,executable:false});
export const BROAD_RULE=Object.freeze({
 id:'broad-all-emitter-layout-v1',
 exploratory:true,scope:'Fixed historical ten heads, all receipt log emitters, not the original frozen 24-key cohort rule; no profit selection.',
 supportedSignatureLayouts:DESCRIPTORS.map(d=>Object.freeze({kind:d.kind,signature:d.signature,topic:d.topic})),
 canonical:'Exactly three topics. Indexed addresses must be 32-byte zero-left-padded, with V4 topic1 exactly bytes32 pool ID. Exact data length, ABI decode and round-trip encode (including signed integer extension).',
 plausibleDirection:'Basic unsigned shape requires one positive input and strictly positive opposite output, both other fields zero. Signed V3/V4 shape requires opposite nonzero signs plus inclusive protocol sqrt ratio domain 4295128739..1461446703485210103287273052203988822378723970342 and tick -887272..887272. Liquidity may be zero at terminal. No direction-to-token mapping, or fee, curve, price-tick consistency or venue assertion.',
 key:'Legacy/non-V4 key is address namespace + actual emitter regardless of signature variant. V4 key is manager emitter + pool ID namespace. Repeated same key does not count as distinct.',
 candidate:'Successful nondeposit receipt with at least two plausible directional recognized Swap shapes across at least two distinct keys. Not necessarily a cycle, trade, profit or distinct actual venues.',
 unrecognized:'Known signature with malformed layout, canonical but not plausible directional, and all unsupported/no-topic logs are counted separately; no economic negatives.'
});
function indexedAddress(x){ok(hex(x,32)&&/^0x0{24}/i.test(x),'indexed_address_invalid');return '0x'+lower(x).slice(26)}
function classify(l){
 ok(addr(l.address)&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(hash)&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(l.data),'raw_log_invalid');
 const topics=l.topics.map(lower),data=lower(l.data),emitter=lower(l.address),d=BY_TOPIC.get(topics[0]);
 if(!d)return {classification:'other_or_unsupported_topic',topic0:topics[0]??null};
 try{
  ok(topics.length===3&&hex(data,d.types.length*32),'swap_layout_invalid');
  const from=d.kind==='v4'?indexedAddress(topics[2]):indexedAddress(topics[1]);
  const recipient=d.kind==='v4'?null:indexedAddress(topics[2]);
  const values=coder.decode(d.types,data);
  ok(lower(coder.encode(d.types,values))===data,'swap_noncanonical_encoding');
  const fields=Object.fromEntries(d.names.map((n,i)=>[n,String(values[i])]));
  let directional=false,direction=null,reason=null;
  if(d.kind==='v2'||d.kind==='indexed_pair_basic'){
   if(values[0]>0n&&values[1]===0n&&values[2]===0n&&values[3]>0n){directional=true;direction='amount0In_amount1Out'}
   else if(values[1]>0n&&values[0]===0n&&values[3]===0n&&values[2]>0n){directional=true;direction='amount1In_amount0Out'}
   else reason='not_simple_opposite_unsigned_direction';
  }else{
   const a=values[0],b=values[1],p=values[2],tick=values[4];
   if(p<MIN_SQRT||p>MAX_SQRT||tick< -887272n||tick>887272n)reason='price_or_tick_domain';
   else if(a>0n&&b<0n){directional=true;direction='amount0_positive_amount1_negative'}
   else if(a<0n&&b>0n){directional=true;direction='amount0_negative_amount1_positive'}
   else reason='not_opposite_nonzero_signed_direction';
  }
  return {classification:directional?'canonical_plausible_directional':'canonical_other_direction',layout:d.kind,topic0:d.topic,emitter,plausibleKey:d.kind==='v4'?'manager:'+emitter+':'+topics[1]:'emitter:'+emitter,managerPoolId:d.kind==='v4'?topics[1]:null,indexedSender:from,indexedRecipient:recipient,direction,reason,fields,topics,data};
 }catch{return {classification:'recognized_swap_topic_noncanonical_layout',layout:d.kind,topic0:d.topic,emitter}}
}
// Explicit synthetic classifier seam, never actual archive evidence.
export function classifyBroadSwapFixture(log){return {sourceType:'synthetic_test_fixture',...classify(log),...FLAGS}}
const OPTIONAL_FEES=['l1Fee','l1GasUsed','l1GasPrice','l1FeeScalar','operatorFee','operatorFeeScalar','operatorFeeConstant','l2Fee','blobGasUsed','blobGasPrice'];
function feeFields(r){
 const o={},invalid=[];
 for(const k of ['gasUsed','effectiveGasPrice',...OPTIONAL_FEES]){
  const v=r[k];
  if(v===null||v===undefined)o[k]=null;
  else if(qty(v))o[k]=String(BigInt(v));
  else{o[k]=null;invalid.push(k)}
 }
 return {fields:o,invalidFields:invalid,executionGasProductWei:o.gasUsed!==null&&o.effectiveGasPrice!==null?String(BigInt(o.gasUsed)*BigInt(o.effectiveGasPrice)):null,feeMetadataCommittedByReceiptRoot:false,allInFeeVerified:false};
}
function receiptRows(row,receipts){
 ok(row.receiptContentsCommitted===true&&Array.isArray(receipts)&&receipts.length===row.verifiedReceiptCount,'receipt_block_unverified');
 const txs=new Set(),lis=new Set(),result=[];
 const bh=row.head.hash,bn=row.head.number;
 for(const [i,r] of receipts.entries()){
  const t=lower(r.transactionHash),type=quantity(r.type),status=quantity(r.status);
  ok(hash(t)&&!txs.has(t)&&lower(r.blockHash)===bh&&asDec(r.blockNumber)===bn&&quantity(r.transactionIndex)===BigInt(i)&&[0n,1n,2n,4n,126n].includes(type)&&[0n,1n].includes(status)&&Array.isArray(r.logs)&&(status===1n||r.logs.length===0),'receipt_scope_invalid');
  txs.add(t);const counts={canonicalPlausibleDirectional:0,canonicalOtherDirection:0,recognizedNoncanonicalLayout:0,otherOrUnsupportedTopic:0};const shapes=[],knownBad=[],otherTopicCounts=new Map();
  for(const l of r.logs){
   const li=asDec(l.logIndex);
   ok(lower(l.transactionHash)===t&&lower(l.blockHash)===bh&&asDec(l.blockNumber)===bn&&quantity(l.transactionIndex)===BigInt(i)&&!lis.has(li),'raw_log_scope_invalid');
   lis.add(li);const s=classify(l);
   if(s.classification==='canonical_plausible_directional'){counts.canonicalPlausibleDirectional++;shapes.push({logIndex:li,...s})}
   else if(s.classification==='canonical_other_direction'){counts.canonicalOtherDirection++;knownBad.push({logIndex:li,...s})}
   else if(s.classification==='recognized_swap_topic_noncanonical_layout'){counts.recognizedNoncanonicalLayout++;knownBad.push({logIndex:li,...s,topics:l.topics.map(lower),data:lower(l.data)})}
   else {counts.otherOrUnsupportedTopic++;const key=s.topic0??'(no topic0)';otherTopicCounts.set(key,(otherTopicCounts.get(key)||0)+1)}
  }
  const keys=[...new Set(shapes.map(s=>s.plausibleKey))].sort();
  const eligible=status===1n&&type!==126n,candidatePattern=eligible&&shapes.length>=2&&keys.length>=2;
  result.push({transactionHash:t,transactionIndex:String(i),receiptType:String(type),receiptStatus:String(status),deposit:type===126n,eligibleSuccessNondeposit:eligible,blockHash:bh,blockNumber:bn,emittedLogs:r.logs.length,...counts,distinctDirectionalKeys:keys,candidatePattern,shapes,knownBad,otherTopicCounts:Object.fromEntries([...otherTopicCounts].sort(([a],[b])=>a.localeCompare(b))),feeReference:candidatePattern?feeFields(r):null,...FLAGS});
 }
 ok(lis.size===row.verifiedLogCount,'log_denominator_mismatch');
 return result;
}
function denominators(rows){
 const n=f=>rows.filter(f).length,sum=k=>rows.reduce((a,r)=>a+r[k],0);
 const successes=rows.filter(r=>r.eligibleSuccessNondeposit),sc=f=>successes.filter(f).length;
 const out={allReceipts:rows.length,depositReceipts:n(r=>r.deposit),nondepositRevertedReceipts:n(r=>!r.deposit&&r.receiptStatus==='0'),N_nondepositReceipts:n(r=>!r.deposit),N_successfulNondepositReceipts:successes.length,emittedLogs:sum('emittedLogs'),canonicalPlausibleDirectional:sum('canonicalPlausibleDirectional'),canonicalOtherDirection:sum('canonicalOtherDirection'),recognizedNoncanonicalLayout:sum('recognizedNoncanonicalLayout'),otherOrUnsupportedTopic:sum('otherOrUnsupportedTopic'),P_candidatePatternReceipts:sc(r=>r.candidatePattern),successfulNondepositNoDirectional:sc(r=>r.shapes.length===0),successfulNondepositSingleDirectional:sc(r=>r.shapes.length===1),successfulNondepositRepeatedSingleKey:sc(r=>r.shapes.length>=2&&r.distinctDirectionalKeys.length===1),successfulNondepositMultipleDistinctKeys:sc(r=>r.candidatePattern),successfulNondepositWithKnownBad:sc(r=>r.knownBad.length>0),actualNetPositiveEligibleDenominator:null,actualNetPositiveCount:null,marketWideRecall:null};
 ok(out.allReceipts===out.depositReceipts+out.N_nondepositReceipts&&out.N_nondepositReceipts===out.nondepositRevertedReceipts+out.N_successfulNondepositReceipts&&out.emittedLogs===out.canonicalPlausibleDirectional+out.canonicalOtherDirection+out.recognizedNoncanonicalLayout+out.otherOrUnsupportedTopic&&out.N_successfulNondepositReceipts===out.successfulNondepositNoDirectional+out.successfulNondepositSingleDirectional+out.successfulNondepositRepeatedSingleKey+out.successfulNondepositMultipleDistinctKeys,'denominator_partition_mismatch');
 return out;
}
const P=Object.freeze({manifest:'9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5',rg:'dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d',rr:'9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487',jg:'d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23',jr:'38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232'});
export function readPinnedBroadReceiptLayoutCensus(){
 const base=new URL('../docs/evidence/',import.meta.url),f=n=>new URL('base-2026-12-31-fixed-receipt-census-'+n,base),m=buildManifest();
 ok(sha(readFileSync(f('manifest.json')))===P.manifest,'census_manifest_mismatch');
 const a=readVerifiedEvidence(f('result.json.gz'),P.rg,P.rr,f('journal.jsonl.gz'),P.jg,P.jr),q=a.projection;
 ok(a.sourceType==='historical_fixed_receipt_census'&&a.status==='observed_historical_receipt_commitments_only'&&a.requests===31&&a.failure===null&&a.manifestSHA256===P.manifest&&q.fixture===false&&q.completeReceiptCensus&&q.verifiedBlocks===10&&m.heads.length===10&&q.rows.length===10&&m.keys.length===24,'actual_census_unavailable');
 ok(['wholeMarketCoverage','historicalPoolIdentityVerified','transactionBodyRootVerified','profitDetermined','candidateEligible','currentVerified','executable'].every(k=>a[k]===false),'census_boundary_mismatch');
 const blocks=q.rows.map((row,i)=>{const h=m.heads[i],raw=a.journal[2+3*i];ok(row.head.hash===h.hash&&row.head.number===String(77428676+i)&&raw.role==='receipts'&&raw.params[0]===h.hash,'frozen_head_scope');const receipts=receiptRows(row,raw.result);return {blockNumber:row.head.number,blockHash:row.head.hash,denominators:denominators(receipts),receipts}});
 const all=blocks.flatMap(b=>b.receipts),d=denominators(all),topicCounts=new Map();
 ok(d.allReceipts===q.verifiedReceipts&&d.emittedLogs===q.verifiedLogs&&d.allReceipts===389&&d.emittedLogs===1303&&new Set(all.map(r=>r.transactionHash)).size===all.length,'actual_census_count_mismatch');
 for(const r of all)for(const [topic,n] of Object.entries(r.otherTopicCounts))topicCounts.set(topic,(topicCounts.get(topic)||0)+n);
 const candidates=all.filter(r=>r.candidatePattern);
 return {schemaVersion:1,sourceType:'actual_fixed_receipt_commitments_exploratory_all_emitter_layout_census',rule:BROAD_RULE,ruleSHA256:sha(JSON.stringify(BROAD_RULE)),rawReceiptArchivePin:{...P},firstBlock:'77428676',lastBlock:'77428685',verifiedBlocks:10,originalFrozenScopeRuleChanged:false,verifiedReceiptContentOnly:true,denominators:d,otherTopicCounts:Object.fromEntries([...topicCounts].sort(([a],[b])=>a.localeCompare(b))),candidates,blocks,...FLAGS,notice:'Receipt layout patterns only. Provider receipt transaction hashes and fee metadata are not committed by the receipt trie; all venue/token identities, chronology of state, settlement, cycle closure, all-in costs, profit and real opportunity recall remain unverified.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(readPinnedBroadReceiptLayoutCensus(),null,2));
