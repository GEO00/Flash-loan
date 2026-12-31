// Offline supplemental consistency checks only. No receipt/transaction trie
// reconstruction, no execution/root/completeness claim. Fixed actual sources.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {buildDeclaration,replayEvidence,receiptBloom} from './v3-shock-transaction-receipts.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(p,r)=>{if(!p)throw Error(r)};
const H=/^0x[0-9a-f]{64}$/,B=/^0x[0-9a-f]{512}$/,A=/^0x[0-9a-f]{40}$/,Q=/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/;
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
const pins={
 receiptsGzip:'3f0716ca1317ed9321f8ce379ea05d8192e571e7acaa93984b3468520111c147',receiptsRaw:'57a4d6c2aa6646750e6fe0e551145fb81311433570a8204355196906367678a6',
 journalGzip:'1255e915bf0813e8795ea6195346a5597b48c73042c7a817778430f3cf31e2e1',journalRaw:'2b93fec0f6f6e58797f127fb03ba30dd3191fa1ab549c76e507456edd118acd4',
 exactJournalGzip:'fece7582597a6ce1931e4cb845e41d543ec5f85be4e250b98ac99342bfe61b83',exactJournalRaw:'a0ff6584fbd1002eb440494579628a4f6d954cf74fd4dbc2edc6e8a737e38afd'
};
ok(sha(readFileSync(new URL('v3-shock-transaction-receipts.mjs',import.meta.url)))==='7fe45e2639e4c46974cd7191440993d2463102e235cc78aee52954f833794cf0','receipt_source_changed');
function read(name,p,r){const gz=readFileSync(new URL(name,dir));ok(sha(gz)===p,'archive_digest_mismatch');const raw=gunzipSync(gz,{maxOutputLength:48*1024*1024});ok(sha(raw)===r,'raw_digest_mismatch');return raw;}
function reportedHeader(raw,expected){
 const head=core(normalizeHead(raw));ok(eq(head,expected)&&reconstructHeaderHash(raw)===head.hash,'canonical_header_mismatch');
 ok(B.test(raw.logsBloom)&&Array.isArray(raw.transactions)&&raw.transactions.length<=100000&&raw.transactions.every(x=>typeof x==='string'&&H.test(x))&&new Set(raw.transactions).size===raw.transactions.length,'reported_transaction_hash_list_invalid');
 return {head,bloom:raw.logsBloom,transactions:[...raw.transactions]};
}
// Testable consistency helper. A caller-created header/receipt is not actual
// evidence; only the pinned archive reader below contributes actual rows.
export function checkReceiptAgainstReportedBlock({header,expectedHead,receipt,expectedTransaction}={}){
 try{
  const b=reportedHeader(header,expectedHead);
  ok(receipt&&receipt.transactionHash===expectedTransaction.hash&&Q.test(receipt.transactionIndex)&&BigInt(receipt.transactionIndex)===BigInt(expectedTransaction.index)&&receipt.blockHash===b.head.hash&&Q.test(receipt.blockNumber)&&BigInt(receipt.blockNumber)===BigInt(b.head.number),'receipt_identity_mismatch');
  const i=BigInt(receipt.transactionIndex);ok(i<BigInt(b.transactions.length)&&b.transactions[Number(i)]===receipt.transactionHash,'reported_transaction_index_hash_mismatch');
  ok(B.test(receipt.logsBloom)&&Array.isArray(receipt.logs)&&receipt.logs.length<=4096&&receipt.logs.every(l=>l&&A.test(l.address)&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(x=>H.test(x))),'receipt_bloom_inputs_malformed');
  const computed=receiptBloom(receipt.logs);ok(computed===receipt.logsBloom,'receipt_bloom_mismatch');
  ok((BigInt(computed)&~BigInt(b.bloom))===0n,'receipt_bloom_not_subset_of_block');
  return {status:'provider_reported_membership_and_bloom_consistent',transactionHash:receipt.transactionHash,transactionIndex:String(i),reportedBlockTransactionCount:b.transactions.length,receiptBloomMatched:true,receiptBloomSubsetOfHeader:true,reportedTransactionIndexHashMatched:true,transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,currentVerified:false,executable:false};
 }catch(e){return {status:'withheld_or_mismatch',reason:/^[a-z_0-9]+$/.test(e?.message)?e.message:'invalid_supplemental_input',transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,currentVerified:false,executable:false};}
}
export async function verifyPinnedReceiptSupplement(){
 const a=JSON.parse(read('base-2026-12-31-v3-shock-transaction-receipts-result.json.gz',pins.receiptsGzip,pins.receiptsRaw));
 const jl=read('base-2026-12-31-v3-shock-transaction-receipts-journal.jsonl.gz',pins.journalGzip,pins.journalRaw).toString('utf8').trimEnd().split('\n').map(JSON.parse);
 const exact=read('base-2026-12-31-v3-shock-exact-journal.jsonl.gz',pins.exactJournalGzip,pins.exactJournalRaw).toString('utf8').trimEnd().split('\n').map(JSON.parse);
 const d=await buildDeclaration();await replayEvidence(a,d,jl);
 ok(a.sourceType==='actual_historical_provider_receipt_identity'&&a.currentVerified===false&&a.executable===false,'not_actual_receipt_source');
 const rows=[],blocks=[];
 for(const b of d.blocks){
  const pre=jl.find(r=>r.anchorIndex===b.anchorIndex&&r.role==='event_pre'&&r.result),post=jl.find(r=>r.anchorIndex===b.anchorIndex&&r.role==='event_post'&&r.result);
  const olderPre=exact.find(r=>r.eventHash===b.head.hash&&r.role==='event_pre'&&r.result),olderPost=exact.find(r=>r.eventHash===b.head.hash&&r.role==='event_post'&&r.result);
  let header=null,reason=null,transactionCount=null;
  try{
   ok(pre&&post&&olderPre&&olderPost,'missing_header_recheck');
   const views=[pre,post,olderPre,olderPost].map(r=>reportedHeader(r.result,b.head));
   ok(views.every(v=>eq(v,views[0])),'reported_header_transaction_list_conflict');header=pre.result;transactionCount=views[0].transactions.length;
  }catch(e){reason=/^[a-z_0-9]+$/.test(e?.message)?e.message:'invalid_reported_header';}
  const blockRows=[];
  for(const t of b.transactions){
   const entry=a.transactions.find(x=>x.transactionHash===t.hash&&x.anchorIndex===b.anchorIndex),raw=entry?.observation&&jl.find(j=>j.id===entry.observation.journalId&&j.role==='receipt'&&j.result);
   let checked;
   if(!entry||entry.status!=='historical_provider_receipt_identity_matched'||!raw||!header)checked={status:'withheld_or_unavailable',reason:reason??'receipt_or_post_header_unavailable',transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,currentVerified:false,executable:false};
   else checked=checkReceiptAgainstReportedBlock({header,expectedHead:b.head,receipt:raw.result,expectedTransaction:t});
   const row={anchorIndex:b.anchorIndex,transactionHash:t.hash,transactionIndex:t.index,originalReceiptStatus:entry?.status??'unavailable',...checked};blockRows.push(row);rows.push(row);
  }
  blocks.push({anchorIndex:b.anchorIndex,head:b.head,reportedTransactionCount:transactionCount,matchingHeaderHashLists:header?4:0,observedScopedTransactions:b.transactions.length,checksMatched:blockRows.filter(r=>r.status==='provider_reported_membership_and_bloom_consistent').length,transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,currentVerified:false,executable:false});
 }
 return {schemaVersion:1,source:'independent_offline_supplemental_receipt_block_consistency',sourceSHA256:pins,originalReceiptStatus:a.status,blocks,rows,coverage:{plannedRows:8,retainedRows:rows.length,matched:rows.filter(r=>r.status==='provider_reported_membership_and_bloom_consistent').length,mismatch:rows.filter(r=>r.status==='withheld_or_mismatch').length,withheld:rows.filter(r=>r.status==='withheld_or_unavailable').length},transactionRootProven:false,receiptRootProven:false,providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false,
  notice:'Provider-reported ordered transaction hash lists agree across archived exact header observations, and sampled receipt blooms are subsets of committed header blooms. No transaction or receipt trie reconstruction, complete watched-log proof, transaction state, price or execution evidence.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ok(process.argv.length===2,'no_arguments');console.log(JSON.stringify(await verifyPinnedReceiptSupplement(),null,2));}catch{console.error('Fixed supplemental receipt verification unavailable');process.exitCode=1;}}
