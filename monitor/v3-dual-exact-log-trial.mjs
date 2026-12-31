// Fixed WETH dual stream comparison: archive and declaration pins,
// no arbitrary network scope, no retries or candidate decision.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readArchive} from './v3-dual-subscription.mjs';
import {acquireExactLogs,makeScopedTransport,replayExactLogs,compareStreamReceipts} from './v3-stream-exact-log-check.mjs';
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-dual-exact-logs-';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const DECLARATION_SHA='abb322ac3adb80107c9b12e28b9f8c835af49753d1de24448b651c7ca900f1f1';
const raw=fs.readFileSync(new URL(prefix+'declaration.json',root));
const ensure=(ok,r)=>{if(!ok)throw Error(r)};
ensure(sha(raw)===DECLARATION_SHA,'declaration_changed');export const D=JSON.parse(raw);
const a=readArchive(new URL('base-2026-12-31-v3-dual-subscription-result.json',root),D.streamRawSHA256);
const core=({number,hash,parentHash,timestampSeconds})=>({number,hash,parentHash,timestampSeconds});
ensure(a.status==='observed'&&a.projection.bothAcknowledged&&a.projection.bothUnsubscribed&&!a.projection.continuityBreak&&a.declarationSHA256===D.streamDeclarationSHA256&&eq(a.projection.selected.map(core),D.blocks)&&eq(a.declaration.addresses,D.addresses),'stream_scope_mismatch');
const payloads=a.journal.filter(r=>r.direction==='receive').map(r=>({elapsedMs:r.elapsedMs,message:JSON.parse(r.raw)}));
const logSub=payloads.find(x=>x.message.id===3)?.message?.result;ensure(typeof logSub==='string','missing_log_subscription');
const streamLogs=payloads.filter(x=>x.message.method==='eth_subscription'&&x.message.params.subscription===logSub).map(x=>({log:x.message.params.result,elapsedMs:x.elapsedMs}));
ensure(streamLogs.length===a.projection.logs.length,'stream_log_count_mismatch');
const streamHeads=a.projection.selected.map(h=>({head:core(h),elapsedMs:h.elapsedMs}));
export function compareObserved(archive){return compareStreamReceipts({declaration:D,exactArchive:archive,streamLogs,streamHeads});}
export async function verifyResult(archive,journal){await replayExactLogs(D,archive,journal);return compareObserved(archive);}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  ensure(process.argv.length===2,'no_arguments');
  const j=new URL(prefix+'journal.jsonl',root),f=new URL(prefix+'result.json',root);
  ensure(![j,f,new URL(prefix+'result.json.gz',root),new URL(prefix+'journal.jsonl.gz',root)].some(p=>fs.existsSync(p)),'already_acquired');
  const rpc=makeScopedTransport(D,process.env.BASE_RPC_URL||'');fs.writeFileSync(j,'',{flag:'wx'});
  const archive=await acquireExactLogs(D,rpc,{onJournal:r=>fs.appendFileSync(j,JSON.stringify(r)+'\n')});
  fs.writeFileSync(f,JSON.stringify(archive,null,2)+'\n',{flag:'wx'});
  const lines=fs.readFileSync(j,'utf8').trim().split('\n').map(JSON.parse);
  await replayExactLogs(D,archive,lines);
  if(archive.status!=='observed')throw Error('acquisition_partial');
  const comparison=compareObserved(archive);
  fs.writeFileSync(new URL(prefix+'comparison.json',root),JSON.stringify(comparison,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({status:archive.status,requests:archive.requests,blocks:comparison.sampledBlocks,expected:comparison.expectedLogCount,stream:comparison.retainedStreamLogCount,matched:comparison.matchingLogCount,matchingBlocks:comparison.exactObservedAgreementBlocks,currentVerified:false,executable:false}));
 }catch{console.error('Fixed exact log comparison unavailable');process.exitCode=1;}
}

import {gunzipSync} from 'node:zlib';
import {createWethScopedSequence} from './weth-scoped-sequence.mjs';
import {v3ReceiptSHA256} from './v3-state-delta.mjs';
export const EXACT_RESULT_SHA='c43acfc8b2c63f01338ba47098314438cd9f8581d7ab72f27cca95b60b5318c6';
export const EXACT_JOURNAL_SHA='d519f0fa373719086ea3e08f91a994b3c7b03bca2e40528708a2f184bd07c168';
export const COMPARISON_SHA='baa2596c8b6da7932a291107479975e5393046cbba60fe1849cf733c35da4e19';
const pins={
 'result.json':{raw:EXACT_RESULT_SHA,rawBytes:140364,gzip:'25dbf74fad463a79c151ec0580be5cecc17c84b79afd29f220c36c2cf1b0daa6',gzipBytes:26522},
 'journal.jsonl':{raw:EXACT_JOURNAL_SHA,rawBytes:98249,gzip:'fc6ac1c28eaa2653c0f2c59c9469a833e6b1b12c877ae5147af25a2c4d4a6c73',gzipBytes:23444}
};
function readPinned(name){
 const p=pins[name],file=new URL(prefix+name+'.gz',root);
 ensure(p&&fs.statSync(file).size===p.gzipBytes,'compressed_length_mismatch');
 const gz=fs.readFileSync(file);ensure(sha(gz)===p.gzip,'compressed_digest_mismatch');
 const raw=gunzipSync(gz,{maxOutputLength:p.rawBytes});ensure(raw.length===p.rawBytes&&sha(raw)===p.raw,'raw_digest_mismatch');return raw;
}
export async function readPinnedExactComparison(){
 const archive=JSON.parse(readPinned('result.json')),journal=readPinned('journal.jsonl').toString('utf8').trim().split('\n').map(JSON.parse);
 const comparisonRaw=fs.readFileSync(new URL(prefix+'comparison.json',root));ensure(sha(comparisonRaw)===COMPARISON_SHA,'comparison_digest_mismatch');
 const comparison=await verifyResult(archive,journal);ensure(eq(comparison,JSON.parse(comparisonRaw)),'comparison_replay_mismatch');return {archive,journal,comparison};
}
// Anchor the scheduler at the independently rechecked first observed
// head, not at an invented pre-stream state. All following original
// notifications (including teardown logs) run through the actual coordinator.
export async function replayScopedCoordinator(){
 const {archive,journal}=await readPinnedExactComparison();
 const c=createWethScopedSequence();
 const anchor=D.blocks[0],headSub=payloads.find(x=>x.message.id===2)?.message?.result;
 ensure(typeof headSub==='string'&&archive.blocks[0].head.hash===anchor.hash&&archive.blocks[0].logCount===0,'anchor_scope_invalid');
 ensure(c.anchor({chainId:8453,header:anchor,callerAttested:true}).status==='observed_hints_only','anchor_failed');
 const following=new Set(D.blocks.slice(1).map(h=>h.hash));
 const updates=[];
 for(const x of payloads){
  if(x.message.method!=='eth_subscription')continue;
  const n=x.message.params.result;
  if(x.message.params.subscription===headSub&&following.has(n.hash)){
   const r=c.ingestHead(n);ensure(r.status!=='resync_required','coordinator_head_failed');
   updates.push({kind:'head',elapsedMs:x.elapsedMs,hash:n.hash,state:r.blocks.at(-1).status});
  }else if(x.message.params.subscription===logSub&&following.has(n.blockHash)){
   const r=c.ingestLog(n);ensure(r.status!=='resync_required','coordinator_log_failed');
   updates.push({kind:'log',elapsedMs:x.elapsedMs,hash:n.blockHash,state:r.blocks.find(b=>b.head.hash===n.blockHash)?.status??'future_hint_buffered'});
  }
 }
 const streamOnly=c.state();
 ensure(streamOnly.blocks.length===5&&streamOnly.blocks.every(b=>b.receiptCount===null),'stream_silence_became_receipt');
 for(const row of journal.filter(r=>r.method==='eth_getLogs'&&following.has(r.params[0].blockHash))){
  const receipt={method:row.method,params:row.params,result:row.result,callerAttested:true};receipt.receiptSHA256=v3ReceiptSHA256(receipt);
  const r=c.ingestReceipt(receipt);ensure(r.status!=='resync_required','coordinator_receipt_failed');
 }
 const afterReceipts=c.state();
 ensure(afterReceipts.blocks.length===5&&afterReceipts.blocks.every(b=>b.receiptCount!==null&&b.comparison===null),'coordinator_scope_invalid');
 ensure(afterReceipts.blocks.reduce((n,b)=>n+b.receiptCount,0)===12,'coordinator_log_count_invalid');
 const disconnected=c.markTransportLost();ensure(disconnected.status==='resync_required'&&disconnected.blocks.length===0,'coordinator_disconnect_failed');
 return {schemaVersion:1,source:'original_six_head_dual_stream_plus_exact_historical_receipts',anchor,updates,streamOnly,afterReceipts,afterDisconnect:disconnected,currentVerified:false,executable:false};
}
