// Offline local reservation/debit ledger only. No provider, scheduler, wallet,
// capture authority or account usage claim. SQLite serializes writers and
// commits the conservative reservation before a caller may consider it.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {openSync,closeSync,lstatSync,existsSync,readFileSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {DEFAULT_PAPER_POLICY as P,BILLING_ASSUMPTIONS as B} from './paper-monitor-budget.mjs';
const policySHA='0064bb967e292a345d5bb3ba4b8e0ef1a8b115c5a5ddb93e1ed86115666548b1';
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(x,r)=>{if(!x)throw Error(r)};
ok(sha(readFileSync(new URL('paper-monitor-budget.mjs',import.meta.url)))===policySHA,'budget_policy_changed');
const WINDOW=P.maxReceivedBytesPerWindow*B.centiCuPerNotificationByte+100*(P.controlCuPerWindow+P.httpCuPerWindow),RESERVE=100*P.sharedReserveCu,MONTH=100*B.freeMonthlyCu,FRESH_MS=24*60*60*1000;
export const PAPER_LEDGER_POLICY=Object.freeze({schemaVersion:1,sourcePolicySHA256:policySHA,windowCentiCu:WINDOW,sharedReserveCentiCu:RESERVE,maximumMonthlyCentiCu:MONTH,windowsPerUtcDay:P.windowsPerDay,windowSeconds:P.windowSeconds,maxConfirmationAgeMs:FRESH_MS,refundPolicy:'never_automatically_refund_or_rebase',overlapPolicy:'reject_overlapping_scheduled_intervals'});
const id=x=>{ok(typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x),'invalid_id');return x};
const digest=x=>{ok(typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&!/^0+$/.test(x),'invalid_provenance_digest');return x};
const integer=(x,min,max)=>{ok(Number.isSafeInteger(x)&&x>=min&&x<=max,'invalid_integer');return x};
const stamp=x=>{ok(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,'invalid_utc_timestamp');return x};
const digestRecord=x=>sha(JSON.stringify(x));
const noAuthority={networkAllowed:false,currentVerified:false,actualAccountUsageCu:null,actualRemainingQuotaCu:null,executable:false};
function normalizeConfirmation(c){
 ok(c&&c.callerAttested===true&&['caller_attested_quota_confirmation','synthetic_quota_fixture'].includes(c.sourceType),'quota_not_confirmed');
 const out={confirmationId:id(c.confirmationId),accountScope:id(c.accountScope),periodStartUtc:stamp(c.periodStartUtc),periodEndUtc:stamp(c.periodEndUtc),confirmedAtUtc:stamp(c.confirmedAtUtc),
  confirmedRemainingCu:integer(c.confirmedRemainingCu,0,B.freeMonthlyCu),sourceReceiptSHA256:digest(c.sourceReceiptSHA256),sourceType:c.sourceType,callerAttested:true};
 const start=Date.parse(out.periodStartUtc),end=Date.parse(out.periodEndUtc),at=Date.parse(out.confirmedAtUtc);
 ok(start<end&&end-start<=32*86400000&&start<=at&&at<end,'invalid_quota_period');return out;
}
function normalizeWindow(w){
 ok(w&&typeof w==='object','invalid_window');const scheduledStartUtc=stamp(w.scheduledStartUtc);
 return {windowId:id(w.windowId),scheduledStartUtc,utcDay:scheduledStartUtc.slice(0,10),slot:integer(w.slot,1,P.windowsPerDay),confirmationId:id(w.confirmationId)};
}
function normalizeReceipt(r){
 ok(r&&typeof r==='object'&&typeof r.final==='boolean'&&['caller_attested_archived_estimate','synthetic_receipt_fixture'].includes(r.sourceType),'invalid_receipt');
 const out={receiptId:id(r.receiptId),windowId:id(r.windowId),sourceReceiptSHA256:digest(r.sourceReceiptSHA256),observedAtUtc:stamp(r.observedAtUtc),sourceType:r.sourceType,
  receivedNotificationBytes:integer(r.receivedNotificationBytes,0,10000000000),controlCu:integer(r.controlCu,0,1000000000),httpCu:integer(r.httpCu,0,1000000000),final:r.final};
 return {...out,estimatedDebitCentiCu:out.receivedNotificationBytes*B.centiCuPerNotificationByte+100*(out.controlCu+out.httpCu)};
}
function openFile(path){
 ok(typeof path==='string'&&isAbsolute(path)&&path.length<4096,'absolute_local_database_path_required');
 if(!existsSync(path)){try{const fd=openSync(path,'wx',0o600);closeSync(fd);}catch(e){if(e.code!=='EEXIST')throw e;}}
 ok(lstatSync(path).isFile()&&!lstatSync(path).isSymbolicLink(),'local_database_file_required');
}
export function openPaperBudgetLedger(path,{clock=Date.now}={}){
 openFile(path);ok(typeof clock==='function','invalid_clock');
 const db=new DatabaseSync(path);let closed=false;
 const transaction=fn=>{ok(!closed,'ledger_closed');db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){try{db.exec('ROLLBACK');}catch{}throw e;}};
 const stmt=q=>db.prepare(q);
 try{
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF;');
  transaction(()=>{
   const version=stmt('PRAGMA user_version').get().user_version;
   if(version===0){ok(stmt("SELECT count(*) AS n FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").get().n===0,'unrecognized_existing_database');db.exec(`
    CREATE TABLE ledger_policy(version INTEGER PRIMARY KEY CHECK(version=1),policySha TEXT NOT NULL);
    CREATE TABLE confirmations(seq INTEGER PRIMARY KEY, confirmationId TEXT NOT NULL UNIQUE, receiptHash TEXT NOT NULL UNIQUE, payloadHash TEXT NOT NULL, payload TEXT NOT NULL);
    CREATE TABLE windows(windowId TEXT PRIMARY KEY, utcDay TEXT NOT NULL, slot INTEGER NOT NULL, payloadHash TEXT NOT NULL,payload TEXT NOT NULL, confirmationId TEXT NOT NULL REFERENCES confirmations(confirmationId), reservedAtUtc TEXT NOT NULL, estimatedDebit INTEGER NOT NULL DEFAULT 0 CHECK(estimatedDebit>=0),finalized INTEGER NOT NULL DEFAULT 0 CHECK(finalized IN(0,1)), UNIQUE(utcDay,slot));
    CREATE TABLE receipts(receiptId TEXT PRIMARY KEY, receiptHash TEXT NOT NULL UNIQUE, windowId TEXT NOT NULL REFERENCES windows(windowId), payloadHash TEXT NOT NULL,payload TEXT NOT NULL);
    PRAGMA user_version=1;`);
    stmt('INSERT INTO ledger_policy VALUES(1,?)').run(policySHA);
   }else ok(version===1&&stmt('SELECT policySha FROM ledger_policy WHERE version=1').get()?.policySha===policySHA,'unsupported_or_changed_ledger');
  });
 }catch(e){db.close();throw e;}
 const now=()=>{const n=clock();ok(Number.isSafeInteger(n)&&n>=0&&n<=8640000000000000,'invalid_clock');return n;};
 const last=()=>{const r=stmt('SELECT * FROM confirmations ORDER BY seq DESC LIMIT 1').get();return r?JSON.parse(r.payload):null;};
 function summary(){
  const confirmation=last(),ws=stmt('SELECT estimatedDebit,finalized FROM windows').all(),committed=ws.reduce((n,w)=>n+Math.max(WINDOW,w.estimatedDebit),0),debits=ws.reduce((n,w)=>n+w.estimatedDebit,0);
  ok(Number.isSafeInteger(committed)&&Number.isSafeInteger(debits),'ledger_numeric_overflow');
  const t=now(),confirmed=confirmation?confirmation.confirmedRemainingCu*100:null,fresh=confirmation!==null&&t>=Date.parse(confirmation.confirmedAtUtc)&&t-Date.parse(confirmation.confirmedAtUtc)<=FRESH_MS&&t<Date.parse(confirmation.periodEndUtc),overrun=ws.some(w=>w.estimatedDebit>WINDOW),available=!fresh?null:overrun?0:Math.max(0,confirmed-RESERVE-committed);
  return {confirmation,confirmationStatus:confirmation===null?'not_confirmed':fresh?'caller_attested_fresh':'stale_or_outside_period',windowCentiCu:WINDOW,sharedReserveCentiCu:RESERVE,reservedWindows:ws.length,closedReportedWindows:ws.filter(w=>w.finalized).length,reservedUnknownWindows:ws.filter(w=>!w.finalized).length,estimatedRecordedDebitCentiCu:debits,conservativeCommittedCentiCu:committed,availableForNewReservationsCentiCu:available,overrun,authorizationRequired:true,...noAuthority};
 }
 function confirm(c){return transaction(()=>{
  const x=normalizeConfirmation(c),h=digestRecord(x),existing=stmt('SELECT payloadHash FROM confirmations WHERE confirmationId=?').get(x.confirmationId);
  if(existing){ok(existing.payloadHash===h,'confirmation_id_conflict');return {status:'duplicate_confirmation',...summary()};}
  ok(!stmt('SELECT 1 FROM confirmations WHERE receiptHash=?').get(x.sourceReceiptSHA256),'confirmation_provenance_reused');
  const prev=last(),t=now(),observed=Date.parse(x.confirmedAtUtc);
  ok(observed<=t&&t-observed<=FRESH_MS&&t<Date.parse(x.periodEndUtc),'stale_or_future_quota_confirmation');
  if(prev){
   ok(prev.accountScope===x.accountScope&&prev.sourceType===x.sourceType&&prev.periodStartUtc===x.periodStartUtc&&prev.periodEndUtc===x.periodEndUtc,'quota_scope_changed_new_database_required');
   // Newer lower/equal attestation may tighten this ledger, never increase
   // available funds or rebase/refund previously committed reservations.
   ok(observed>Date.parse(prev.confirmedAtUtc)&&x.confirmedRemainingCu<=prev.confirmedRemainingCu,'confirmation_not_monotone_or_widened');
  }
  stmt('INSERT INTO confirmations(confirmationId,receiptHash,payloadHash,payload) VALUES(?,?,?,?)').run(x.confirmationId,x.sourceReceiptSHA256,h,JSON.stringify(x));
  return {status:'confirmation_recorded',...summary()};
 });}
 function reserve(w){return transaction(()=>{
  const x=normalizeWindow(w),h=digestRecord(x),existing=stmt('SELECT * FROM windows WHERE windowId=?').get(x.windowId);
  if(existing){ok(existing.payloadHash===h,'window_id_conflict');return {status:'duplicate_window_reserved',windowId:x.windowId,windowState:existing.finalized?'closed_reported':'reserved_unknown',...summary()};}
  ok(!stmt('SELECT 1 FROM windows WHERE utcDay=? AND slot=?').get(x.utcDay,x.slot),'day_slot_already_reserved');
  const s=summary(),c=s.confirmation,t=now(),start=Date.parse(x.scheduledStartUtc);
  ok(c&&x.confirmationId===c.confirmationId,'current_quota_confirmation_required');
  ok(t>=Date.parse(c.confirmedAtUtc)&&t-Date.parse(c.confirmedAtUtc)<=FRESH_MS&&start>=t-300000&&start<=Date.parse(c.confirmedAtUtc)+FRESH_MS&&start>=Date.parse(c.periodStartUtc)&&start+P.windowSeconds*1000<=Date.parse(c.periodEndUtc)&&t<Date.parse(c.periodEndUtc),'stale_or_outside_quota_window');
  ok(!s.overrun,'prior_window_budget_overrun');ok(s.availableForNewReservationsCentiCu>=WINDOW,'insufficient_confirmed_quota_after_reserve');
  // Slots are logical daily labels, not scheduled times. Check all committed
  // intervals under the same write lock, even across days and after final
  // reports. Adjacent half-open intervals are permitted; this is not authority
  // to run actual captures or evidence that past captures did not overlap.
  const end=start+P.windowSeconds*1000;
  for(const row of stmt('SELECT payload FROM windows').all()){
   const priorStart=Date.parse(stamp(JSON.parse(row.payload).scheduledStartUtc)),priorEnd=priorStart+P.windowSeconds*1000;
   ok(end<=priorStart||start>=priorEnd,'scheduled_window_overlap');
  }
  stmt('INSERT INTO windows(windowId,utcDay,slot,payloadHash,payload,confirmationId,reservedAtUtc) VALUES(?,?,?,?,?,?,?)').run(x.windowId,x.utcDay,x.slot,h,JSON.stringify(x),x.confirmationId,new Date(t).toISOString());
  return {status:'window_reserved_unknown',windowId:x.windowId,windowState:'reserved_unknown',...summary()};
 });}
 function recordReceipt(r){return transaction(()=>{
  const x=normalizeReceipt(r),h=digestRecord(x),existing=stmt('SELECT payloadHash FROM receipts WHERE receiptId=?').get(x.receiptId);
  if(existing){ok(existing.payloadHash===h,'receipt_id_conflict');return {status:'duplicate_receipt',receiptId:x.receiptId,...summary()};}
  ok(!stmt('SELECT 1 FROM receipts WHERE receiptHash=?').get(x.sourceReceiptSHA256),'receipt_provenance_reused');
  const w=stmt('SELECT * FROM windows WHERE windowId=?').get(x.windowId),c=last();
  ok(w&&c&&!w.finalized,'unknown_or_closed_window');
  ok((c.sourceType==='synthetic_quota_fixture')===(x.sourceType==='synthetic_receipt_fixture'),'receipt_source_type_mismatch');
  const observed=Date.parse(x.observedAtUtc),t=now();ok(observed>=Date.parse(w.reservedAtUtc)&&observed<=t,'receipt_time_mismatch');
  const next=w.estimatedDebit+x.estimatedDebitCentiCu;ok(Number.isSafeInteger(next),'debit_overflow');
  stmt('INSERT INTO receipts VALUES(?,?,?,?,?)').run(x.receiptId,x.sourceReceiptSHA256,x.windowId,h,JSON.stringify(x));
  stmt('UPDATE windows SET estimatedDebit=?,finalized=? WHERE windowId=?').run(next,x.final?1:0,x.windowId);
  // If the estimate exceeds the reservation, retain the evidence and
  // stop future reservations. Lower use never refunds the reserved cap.
  return {status:next>WINDOW?'receipt_recorded_overrun':x.final?'receipt_recorded_final':'receipt_recorded_partial',receiptId:x.receiptId,...summary()};
 });}
 function inspect(){return transaction(()=>({...summary(),windows:stmt('SELECT * FROM windows ORDER BY reservedAtUtc,windowId').all().map(w=>({...JSON.parse(w.payload),reservedAtUtc:w.reservedAtUtc,estimatedDebitCentiCu:w.estimatedDebit,status:w.finalized?'closed_reported':'reserved_unknown'})),receipts:stmt('SELECT payload FROM receipts ORDER BY receiptId').all().map(r=>JSON.parse(r.payload))}));}
 return Object.freeze({confirm,reserve,recordReceipt,inspect,close(){if(!closed){closed=true;db.close();}}});
}
