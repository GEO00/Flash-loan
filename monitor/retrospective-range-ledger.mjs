// Offline retrospective range cursor + conservative budget ledger. Not a provider,
// scheduler, billing meter or authorization. One local account/month allocation.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {existsSync,openSync,closeSync,lstatSync,readFileSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {DEFAULT_PAPER_POLICY as P,BILLING_ASSUMPTIONS as B,RETROSPECTIVE_RANGE_POLICY as R} from './paper-monitor-budget.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex'),hash=x=>sha(JSON.stringify(x)),ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const policySHA='0064bb967e292a345d5bb3ba4b8e0ef1a8b115c5a5ddb93e1ed86115666548b1';
ok(sha(readFileSync(new URL('paper-monitor-budget.mjs',import.meta.url)))===policySHA,'range_policy_changed');
const CAP=R.maxBlocksPerRange,PER=B.methodCu.eth_getLogs+R.headerReadsPerRange*B.methodCu.eth_getBlockByNumber,RESERVE=P.sharedReserveCu,VERIFY=R.verificationCuPerDay,FRESH=86400000,MAX_HEADS=3000;
export const RETROSPECTIVE_LEDGER_POLICY=Object.freeze({schemaVersion:1,policySHA,rangeMaxBlocks:CAP,rangeReservedCu:PER,dailyVerificationReservedCu:VERIFY,sharedReserveCu:RESERVE,maximumMonthlyCu:B.freeMonthlyCu,maxConfirmationAgeMs:FRESH,maxHeadsPerSegment:MAX_HEADS,retries:0,refundPolicy:'never_auto_refund',cursorPolicy:'reserve_once_then_explicitly_finalize_or_declare_gap',networkAllowed:false,executable:false});
const deny={authorizationRequired:true,networkAllowed:false,currentVerified:false,coverageVerified:false,actualAccountUsageCu:null,actualRemainingQuotaCu:null,executable:false};
const id=x=>{ok(typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x),'invalid_id');return x};
const digest=x=>{ok(typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&!/^0+$/.test(x),'invalid_digest');return x};
const integer=(x,min,max)=>{ok(Number.isSafeInteger(x)&&x>=min&&x<=max,'invalid_integer');return x};
const stamp=x=>{ok(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,'invalid_timestamp');return x};
const block=x=>{ok(typeof x==='string'&&/^[1-9]\d{0,15}$/.test(x)&&BigInt(x)<=BigInt(Number.MAX_SAFE_INTEGER),'invalid_block');return x};
const bh=x=>{ok(typeof x==='string'&&/^0x[a-f0-9]{64}$/.test(x)&&!/^0x0+$/.test(x),'invalid_block_hash');return x};
function core(h){ok(h&&typeof h==='object','invalid_head');const out={number:block(h.number),hash:bh(h.hash),parentHash:bh(h.parentHash)};ok(out.hash!==out.parentHash,'same_parent_hash');return out;}
function normalizeHeads(h,max=MAX_HEADS,requireChain=true){ok(Array.isArray(h)&&h.length>0&&h.length<=max,'head_count_outside_cap');const a=h.map(core);ok(new Set(a.map(x=>x.hash)).size===a.length,'duplicate_head_hash');if(requireChain)for(let i=1;i<a.length;i++)ok(BigInt(a[i].number)===BigInt(a[i-1].number)+1n&&a[i].parentHash===a[i-1].hash,'nonconsecutive_or_reorg_heads');return a;}
export function planFixedRanges(heads){const a=normalizeHeads(heads),ranges=[];for(let i=0;i<a.length;i+=CAP){const h=a.slice(i,i+CAP);ranges.push({index:ranges.length,fromBlock:h[0].number,toBlock:h.at(-1).number,heads:h,reservedCu:PER});}return ranges;}
function conf(c){
 ok(c&&c.callerAttested===true&&c.otherServiceCommitmentsExcluded===true&&['caller_attested_quota_confirmation','synthetic_quota_fixture'].includes(c.sourceType),'quota_or_separate_allocation_unconfirmed');
 const out={confirmationId:id(c.confirmationId),accountScope:id(c.accountScope),periodStartUtc:stamp(c.periodStartUtc),periodEndUtc:stamp(c.periodEndUtc),confirmedAtUtc:stamp(c.confirmedAtUtc),confirmedRemainingCu:integer(c.confirmedRemainingCu,0,B.freeMonthlyCu),retrospectiveAllocationCu:integer(c.retrospectiveAllocationCu,0,B.freeMonthlyCu),sourceReceiptSHA256:digest(c.sourceReceiptSHA256),sourceType:c.sourceType,callerAttested:true,otherServiceCommitmentsExcluded:true};
 const a=Date.parse(out.periodStartUtc),b=Date.parse(out.periodEndUtc),t=Date.parse(out.confirmedAtUtc);ok(a<b&&b-a<=32*FRESH&&a<=t&&t<b&&out.retrospectiveAllocationCu<=Math.max(0,out.confirmedRemainingCu-RESERVE),'invalid_allocation_or_period');return out;
}
function segment(s){
 ok(s&&s.chainId===8453&&['caller_attested_archived_heads','synthetic_head_fixture'].includes(s.sourceType),'invalid_segment_scope');
 return {segmentId:id(s.segmentId),chainId:8453,sourceType:s.sourceType,sourceReceiptSHA256:digest(s.sourceReceiptSHA256),heads:normalizeHeads(s.heads,MAX_HEADS,false)};
}
function receipt(r){
 ok(r&&['caller_attested_archived_range_receipt','synthetic_range_receipt_fixture'].includes(r.sourceType)&&['observed','observed_difference','unavailable','reorg','gap'].includes(r.outcome),'invalid_receipt_outcome');
 const out={receiptId:id(r.receiptId),reservationId:id(r.reservationId),sourceReceiptSHA256:digest(r.sourceReceiptSHA256),observedAtUtc:stamp(r.observedAtUtc),sourceType:r.sourceType,outcome:r.outcome,reason:r.reason===null?null:id(r.reason),
  logReads:integer(r.logReads,0,1000),headerReads:integer(r.headerReads,0,1000),chainReads:integer(r.chainReads,0,1000),returnedLogs:r.returnedLogs===null?null:integer(r.returnedLogs,0,R.maxLogsPerRange),observedHeads:r.observedHeads===null?null:normalizeHeads(r.observedHeads,CAP)};
 const observed=['observed','observed_difference'].includes(out.outcome);
 ok(observed?out.reason===null&&out.returnedLogs!==null&&out.observedHeads!==null&&out.logReads===1:out.reason!==null&&out.returnedLogs===null&&out.observedHeads===null,'outcome_payload_mismatch');
 return {...out,debitCu:out.logReads*B.methodCu.eth_getLogs+out.headerReads*B.methodCu.eth_getBlockByNumber+out.chainReads*B.methodCu.eth_chainId};
}
function openFile(path){ok(typeof path==='string'&&isAbsolute(path)&&path.length<4096,'absolute_local_db_path_required');if(!existsSync(path)){try{const f=openSync(path,'wx',0o600);closeSync(f);}catch(e){if(e.code!=='EEXIST')throw e;}}ok(lstatSync(path).isFile()&&!lstatSync(path).isSymbolicLink(),'local_database_file_required');}
export function openRetrospectiveRangeLedger(path,{clock=Date.now}={}){
 openFile(path);ok(typeof clock==='function','invalid_clock');const db=new DatabaseSync(path);let closed=false;
 const stmt=q=>db.prepare(q),txn=fn=>{ok(!closed,'ledger_closed');db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){try{db.exec('ROLLBACK');}catch{}throw e;}};
 try{db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF;');txn(()=>{
  const v=stmt('PRAGMA user_version').get().user_version;if(v===0){ok(stmt("SELECT count(*) n FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").get().n===0,'unrecognized_database');db.exec(`
  CREATE TABLE ledger_policy(version INTEGER PRIMARY KEY CHECK(version=1),sha TEXT NOT NULL);
  CREATE TABLE confirmations(seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, provenance TEXT UNIQUE NOT NULL, payloadHash TEXT NOT NULL,payload TEXT NOT NULL);
  CREATE TABLE segments(seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, provenance TEXT UNIQUE NOT NULL, payloadHash TEXT NOT NULL,payload TEXT NOT NULL);
  CREATE TABLE ranges(seq INTEGER PRIMARY KEY,segmentId TEXT NOT NULL REFERENCES segments(id),rangeIndex INTEGER NOT NULL,payload TEXT NOT NULL,fromBlock INTEGER NOT NULL,toBlock INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'planned',reservationId TEXT UNIQUE,reservationHash TEXT,reservedAtUtc TEXT,confirmationId TEXT REFERENCES confirmations(id),debitCu INTEGER NOT NULL DEFAULT 0,UNIQUE(segmentId,rangeIndex),UNIQUE(fromBlock,toBlock));
  CREATE TABLE verification_days(utcDay TEXT PRIMARY KEY,reservedCu INTEGER NOT NULL);
  CREATE TABLE receipts(id TEXT PRIMARY KEY,provenance TEXT UNIQUE NOT NULL,reservationId TEXT UNIQUE NOT NULL REFERENCES ranges(reservationId),payloadHash TEXT NOT NULL,payload TEXT NOT NULL);
  CREATE TABLE incidents(id TEXT PRIMARY KEY,payloadHash TEXT NOT NULL,payload TEXT NOT NULL);
  PRAGMA user_version=1;`);stmt('INSERT INTO ledger_policy VALUES(1,?)').run(policySHA);}else ok(v===1&&stmt('SELECT sha FROM ledger_policy WHERE version=1').get()?.sha===policySHA,'unsupported_ledger');
 });}catch(e){db.close();throw e;}
 const now=()=>{const t=clock();ok(Number.isSafeInteger(t)&&t>=0&&t<=8640000000000000,'invalid_clock');return t;};
 const latest=()=>{const r=stmt('SELECT payload FROM confirmations ORDER BY seq DESC LIMIT 1').get();return r?JSON.parse(r.payload):null;};
 const getIncident=()=>stmt('SELECT count(*) n FROM incidents').get().n>0;
 function summary(){
  const c=latest(),t=now(),fresh=c&&t>=Date.parse(c.confirmedAtUtc)&&t-Date.parse(c.confirmedAtUtc)<=FRESH&&t<Date.parse(c.periodEndUtc);
  const rs=stmt('SELECT * FROM ranges ORDER BY seq').all(),used=rs.filter(r=>r.reservationId!==null),days=stmt('SELECT reservedCu FROM verification_days').all(),verificationReservedCu=days.reduce((n,r)=>n+r.reservedCu,0),debit=used.reduce((n,r)=>n+r.debitCu,0),committed=verificationReservedCu+used.reduce((n,r)=>n+Math.max(PER,r.debitCu),0);
  ok(Number.isSafeInteger(committed)&&Number.isSafeInteger(debit),'ledger_numeric_overflow');const over=used.some(r=>r.debitCu>PER||r.state==='overrun'),reorg=used.some(r=>r.state==='reorg')||getIncident();
  const available=!fresh?null:over||reorg?0:Math.max(0,c.retrospectiveAllocationCu-committed);
  const next=rs.find(r=>r.state==='planned'),last=used.at(-1),resolved=used.filter(r=>r.state!=='reserved_unknown').at(-1),pending=used.find(r=>r.state==='reserved_unknown');
  return {confirmation:c,confirmationStatus:!c?'not_confirmed':fresh?'caller_attested_fresh':'stale_or_outside_period',plannedRanges:rs.length,reservedRanges:used.length,pendingUnknownRanges:used.filter(r=>r.state==='reserved_unknown').length,gapRanges:used.filter(r=>['unavailable','gap','reorg','overrun'].includes(r.state)).length,differenceRanges:used.filter(r=>r.state==='observed_difference').length,verificationReservedCu,estimatedRecordedDebitCu:debit,conservativeCommittedCu:committed,availableForNewReservationsCu:available,overrun:over,reorgOrSegmentGapBlocked:reorg,nextPlanned:next?{segmentId:next.segmentId,rangeIndex:next.rangeIndex,fromBlock:String(next.fromBlock),toBlock:String(next.toBlock)}:null,lastReservedBlock:last?String(last.toBlock):null,lastReservedHash:last?JSON.parse(last.payload).heads.at(-1).hash:null,lastResolvedBlock:resolved?String(resolved.toBlock):null,pendingReservationId:pending?.reservationId??null,...deny};
 }
 function confirm(input){return txn(()=>{
  const x=conf(input),h=hash(x),old=stmt('SELECT payloadHash FROM confirmations WHERE id=?').get(x.confirmationId);
  if(old){ok(old.payloadHash===h,'confirmation_conflict');return {status:'duplicate_confirmation',...summary()};}
  ok(!stmt('SELECT 1 FROM confirmations WHERE provenance=?').get(x.sourceReceiptSHA256),'confirmation_provenance_reused');
  const prev=latest(),t=now(),at=Date.parse(x.confirmedAtUtc);ok(at<=t&&t-at<=FRESH&&t<Date.parse(x.periodEndUtc),'stale_or_future_quota_confirmation');
  if(prev)ok(prev.accountScope===x.accountScope&&prev.sourceType===x.sourceType&&prev.periodStartUtc===x.periodStartUtc&&prev.periodEndUtc===x.periodEndUtc&&at>Date.parse(prev.confirmedAtUtc)&&x.confirmedRemainingCu<=prev.confirmedRemainingCu&&x.retrospectiveAllocationCu<=prev.retrospectiveAllocationCu,'scope_changed_or_quota_widened');
  stmt('INSERT INTO confirmations(id,provenance,payloadHash,payload) VALUES(?,?,?,?)').run(x.confirmationId,x.sourceReceiptSHA256,h,JSON.stringify(x));return {status:'confirmation_recorded',...summary()};
 });}
 function registerSegment(input){return txn(()=>{
  const x=segment(input),h=hash(x),old=stmt('SELECT payloadHash FROM segments WHERE id=?').get(x.segmentId),incident=stmt('SELECT payloadHash FROM incidents WHERE id=?').get(x.segmentId);
  if(old){ok(old.payloadHash===h,'segment_id_conflict');return {status:'duplicate_segment',...summary()};}
  if(incident){ok(incident.payloadHash===h,'segment_id_conflict');return {status:'duplicate_blocked_segment',...summary()};}
  ok(!getIncident()&&!summary().reorgOrSegmentGapBlocked,'cursor_blocked');ok(!stmt('SELECT 1 FROM segments WHERE provenance=?').get(x.sourceReceiptSHA256),'segment_provenance_reused');
  const last=stmt('SELECT payload FROM segments ORDER BY seq DESC LIMIT 1').get(),prev=last?JSON.parse(last.payload):null,tail=prev?.heads.at(-1),first=x.heads[0];
  for(let i=1;i<x.heads.length;i++){const prior=x.heads[i-1],actual=x.heads[i],reason=BigInt(actual.number)!==BigInt(prior.number)+1n?'internal_segment_gap_or_overlap':actual.parentHash!==prior.hash?'internal_segment_reorg':null;
   if(reason){stmt('INSERT INTO incidents VALUES(?,?,?)').run(x.segmentId,h,JSON.stringify({segment:x,reason,failedHeadIndex:i,expectedNextBlock:String(BigInt(prior.number)+1n),expectedParentHash:prior.hash}));return {status:'segment_blocked_'+reason,...summary()};}}

  if(prev){ok(prev.sourceType===x.sourceType,'segment_source_type_changed');const reason=BigInt(first.number)!==BigInt(tail.number)+1n?'segment_gap_or_overlap':first.parentHash!==tail.hash?'segment_reorg':null;
   if(reason){stmt('INSERT INTO incidents VALUES(?,?,?)').run(x.segmentId,h,JSON.stringify({segment:x,reason,expectedNextBlock:String(BigInt(tail.number)+1n),expectedParentHash:tail.hash}));return {status:'segment_blocked_'+reason,...summary()};}}
  stmt('INSERT INTO segments(id,provenance,payloadHash,payload) VALUES(?,?,?,?)').run(x.segmentId,x.sourceReceiptSHA256,h,JSON.stringify(x));
  for(const r of planFixedRanges(x.heads))stmt('INSERT INTO ranges(segmentId,rangeIndex,payload,fromBlock,toBlock) VALUES(?,?,?,?,?)').run(x.segmentId,r.index,JSON.stringify(r),Number(r.fromBlock),Number(r.toBlock));
  return {status:'segment_planned',...summary()};
 });}
 function reserveNextRange(input){return txn(()=>{
  const x={reservationId:id(input.reservationId),segmentId:id(input.segmentId),rangeIndex:integer(input.rangeIndex,0,MAX_HEADS),confirmationId:id(input.confirmationId)},h=hash(x);
  const old=stmt('SELECT * FROM ranges WHERE reservationId=?').get(x.reservationId);if(old){ok(old.reservationHash===h,'reservation_id_conflict');return {status:'duplicate_range_reserved',range:JSON.parse(old.payload),rangeState:old.state,...summary()};}
  const s=summary(),c=s.confirmation,t=now(),date=new Date(t).toISOString(),day=date.slice(0,10);ok(c&&x.confirmationId===c.confirmationId&&s.confirmationStatus==='caller_attested_fresh','fresh_current_quota_confirmation_required');
  ok(!s.overrun&&!s.reorgOrSegmentGapBlocked,'cursor_blocked');ok(s.pendingUnknownRanges===0,'unresolved_prior_reservation');
  ok(s.nextPlanned&&x.segmentId===s.nextPlanned.segmentId&&x.rangeIndex===s.nextPlanned.rangeIndex,'not_next_cursor_range');
  const row=stmt('SELECT * FROM ranges WHERE segmentId=? AND rangeIndex=?').get(x.segmentId,x.rangeIndex),seg=JSON.parse(stmt('SELECT payload FROM segments WHERE id=?').get(x.segmentId).payload);
  ok((seg.sourceType==='synthetic_head_fixture')===(c.sourceType==='synthetic_quota_fixture'),'segment_confirmation_source_mismatch');
  const need=PER+(stmt('SELECT 1 FROM verification_days WHERE utcDay=?').get(day)?0:VERIFY);ok(s.availableForNewReservationsCu>=need,'insufficient_separate_quota');
  stmt('INSERT OR IGNORE INTO verification_days VALUES(?,?)').run(day,VERIFY);
  stmt("UPDATE ranges SET state='reserved_unknown',reservationId=?,reservationHash=?,reservedAtUtc=?,confirmationId=? WHERE seq=? AND state='planned'").run(x.reservationId,h,date,x.confirmationId,row.seq);
  return {status:'range_reserved_unknown',range:JSON.parse(row.payload),...summary()};
 });}
 function recordReceipt(input){return txn(()=>{
  const x=receipt(input),h=hash(x),old=stmt('SELECT payloadHash FROM receipts WHERE id=?').get(x.receiptId);
  if(old){ok(old.payloadHash===h,'receipt_id_conflict');return {status:'duplicate_receipt',...summary()};}
  ok(!stmt('SELECT 1 FROM receipts WHERE provenance=?').get(x.sourceReceiptSHA256),'receipt_provenance_reused');
  const row=stmt('SELECT * FROM ranges WHERE reservationId=?').get(x.reservationId);ok(row&&row.state==='reserved_unknown','unknown_or_finalized_reservation');
  const c=JSON.parse(stmt('SELECT payload FROM confirmations WHERE id=?').get(row.confirmationId).payload),r=JSON.parse(row.payload),obs=Date.parse(x.observedAtUtc);
  ok((c.sourceType==='synthetic_quota_fixture')===(x.sourceType==='synthetic_range_receipt_fixture'),'receipt_source_mismatch');ok(obs>=Date.parse(row.reservedAtUtc)&&obs<=now(),'receipt_time_mismatch');
  if(x.observedHeads!==null)ok(eq(x.observedHeads,r.heads),'receipt_head_scope_mismatch_use_explicit_reorg_or_gap');
  const invalidBudget=x.logReads>1||x.headerReads>R.headerReadsPerRange||x.chainReads>1||x.debitCu>PER;
  const state=invalidBudget?'overrun':x.outcome;stmt('INSERT INTO receipts VALUES(?,?,?,?,?)').run(x.receiptId,x.sourceReceiptSHA256,x.reservationId,h,JSON.stringify(x));
  stmt('UPDATE ranges SET state=?,debitCu=? WHERE reservationId=?').run(state,x.debitCu,x.reservationId);
  return {status:'receipt_recorded_'+state,...summary()};
 });}
 function inspect(){return txn(()=>({...summary(),segments:stmt('SELECT payload FROM segments ORDER BY seq').all().map(r=>JSON.parse(r.payload)),ranges:stmt('SELECT * FROM ranges ORDER BY seq').all().map(r=>({segmentId:r.segmentId,...JSON.parse(r.payload),state:r.state,reservationId:r.reservationId,reservedAtUtc:r.reservedAtUtc,debitCu:r.debitCu})),receipts:stmt('SELECT payload FROM receipts ORDER BY id').all().map(r=>JSON.parse(r.payload)),incidents:stmt('SELECT payload FROM incidents ORDER BY id').all().map(r=>JSON.parse(r.payload))}));}
 return Object.freeze({confirm,registerSegment,reserveNextRange,recordReceipt,inspect,close(){if(!closed){closed=true;db.close();}}});
}
