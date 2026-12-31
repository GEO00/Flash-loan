import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn} from 'node:child_process';
import {openPaperBudgetLedger,PAPER_LEDGER_POLICY as P} from '../paper-budget-ledger.mjs';
const T='2026-12-20T12:00:00.000Z',ms=Date.parse(T),stamp=n=>new Date(n).toISOString(),hex=c=>c.repeat(64);
const confirmation=(over={})=>({confirmationId:'c1',accountScope:'opaque_scope',periodStartUtc:'2026-12-01T00:00:00.000Z',periodEndUtc:'2027-01-01T00:00:00.000Z',confirmedAtUtc:T,confirmedRemainingCu:7000000,sourceReceiptSHA256:hex('a'),sourceType:'synthetic_quota_fixture',callerAttested:true,...over});
const window=(i,over={})=>({windowId:'w'+i,scheduledStartUtc:T,slot:i,confirmationId:'c1',...over});
const receipt=(i,over={})=>({receiptId:'r'+i,windowId:'w1',sourceReceiptSHA256:hex(i===1?'b':'c'),observedAtUtc:T,sourceType:'synthetic_receipt_fixture',receivedNotificationBytes:10,controlCu:40,httpCu:100,final:false,...over});
const setup=t=>{const dir=mkdtempSync(join(tmpdir(),'paper-budget-ledger-')),path=join(dir,'quota.sqlite');t.after(()=>rmSync(dir,{recursive:true,force:true}));return path;};
test('explicit quota confirmation, exact conservative centi-CU caps and persisted no auto-refund',t=>{
 const path=setup(t);let l=openPaperBudgetLedger(path,{clock:()=>ms});assert.equal(P.windowCentiCu,23004000);assert.equal(P.sharedReserveCentiCu,600000000);
 assert.throws(()=>l.reserve(window(1)),/current_quota_confirmation_required/);assert.throws(()=>l.confirm(confirmation({callerAttested:false})),/quota_not_confirmed/);
 assert.equal(l.confirm(confirmation()).status,'confirmation_recorded');assert.equal(l.confirm(confirmation()).status,'duplicate_confirmation');
 assert.throws(()=>l.confirm(confirmation({confirmedRemainingCu:1})),/confirmation_id_conflict/);
 let r=l.reserve(window(1));assert.equal(r.status,'window_reserved_unknown');assert.equal(r.conservativeCommittedCentiCu,P.windowCentiCu);assert.equal(r.actualRemainingQuotaCu,null);assert.equal(r.networkAllowed,false);
 assert.equal(l.reserve(window(1)).status,'duplicate_window_reserved');assert.throws(()=>l.reserve(window(1,{windowId:'w_other'})),/day_slot_already_reserved/);
 l.close();l=openPaperBudgetLedger(path,{clock:()=>ms});assert.equal(l.inspect().reservedUnknownWindows,1);assert.equal(l.inspect().conservativeCommittedCentiCu,P.windowCentiCu);
 r=l.recordReceipt(receipt(1,{final:true}));assert.equal(r.status,'receipt_recorded_final');assert.equal(r.estimatedRecordedDebitCentiCu,14040);assert.equal(r.conservativeCommittedCentiCu,P.windowCentiCu);assert.equal(r.closedReportedWindows,1);
 assert.equal(l.recordReceipt(receipt(1,{final:true})).status,'duplicate_receipt');assert.throws(()=>l.recordReceipt(receipt(1,{final:false})),/receipt_id_conflict/);assert.throws(()=>l.recordReceipt(receipt(2)),/unknown_or_closed_window/);l.close();
});
test('freshness, shared reserve, conservative reconfirmation, period and daily uniqueness',t=>{
 const path=setup(t);let clock=ms,l=openPaperBudgetLedger(path,{clock:()=>clock});
 assert.throws(()=>l.confirm(confirmation({confirmedAtUtc:stamp(ms-86400001)})),/stale_or_future/);
 l.confirm(confirmation({confirmedRemainingCu:6230040}));l.reserve(window(1));assert.throws(()=>l.reserve(window(2)),/insufficient_confirmed_quota/);
 clock+=1000;assert.throws(()=>l.confirm(confirmation({confirmationId:'c2',sourceReceiptSHA256:hex('d'),confirmedAtUtc:stamp(clock),confirmedRemainingCu:6230041})),/confirmation_not_monotone_or_widened/);
 const c2=confirmation({confirmationId:'c2',sourceReceiptSHA256:hex('d'),confirmedAtUtc:stamp(clock),confirmedRemainingCu:6230040});l.confirm(c2);assert.equal(l.inspect().availableForNewReservationsCentiCu,0);
 assert.throws(()=>l.confirm({...c2,confirmationId:'c3',sourceReceiptSHA256:hex('e'),confirmedAtUtc:stamp(clock+1)}),/stale_or_future/);
 clock+=86400001;assert.equal(l.inspect().availableForNewReservationsCentiCu,null);assert.equal(l.inspect().confirmationStatus,'stale_or_outside_period');assert.throws(()=>l.reserve(window(2,{confirmationId:'c2',scheduledStartUtc:stamp(clock)})),/stale_or_outside/);l.close();
});
test('receipt overrun retained, no auto-refund or new windows; exact provenance uniqueness',t=>{
 const l=openPaperBudgetLedger(setup(t),{clock:()=>ms});t.after(()=>l.close());l.confirm(confirmation({confirmedRemainingCu:30000000}));l.reserve(window(1));
 l.recordReceipt(receipt(1));assert.equal(l.recordReceipt(receipt(1)).status,'duplicate_receipt');assert.throws(()=>l.recordReceipt(receipt(2,{sourceReceiptSHA256:hex('b')})),/receipt_provenance_reused/);
 const r=l.recordReceipt(receipt(2,{receivedNotificationBytes:5500001,controlCu:40,httpCu:10000,final:true}));
 assert.equal(r.status,'receipt_recorded_overrun');assert.equal(r.overrun,true);assert.ok(r.conservativeCommittedCentiCu>P.windowCentiCu);assert.throws(()=>l.reserve(window(2)),/prior_window_budget_overrun/);
});
test('separate concurrent processes reserve one UTC day/slot exactly once, crash exit after commit leaves unknown',async t=>{
 const path=setup(t),l=openPaperBudgetLedger(path,{clock:()=>ms});l.confirm(confirmation({confirmedRemainingCu:30000000}));l.close();
 const module=new URL('../paper-budget-ledger.mjs',import.meta.url).href;
 const work=(win)=>new Promise((resolve,reject)=>{const source=`import {openPaperBudgetLedger} from ${JSON.stringify(module)};const l=openPaperBudgetLedger(${JSON.stringify(path)},{clock:()=>${ms}});try{console.log(l.reserve(${JSON.stringify(win)}).status);process.exit(0)}catch(e){console.log(e.message);process.exit(0)}`;const p=spawn(process.execPath,['--input-type=module','-e',source],{stdio:['ignore','pipe','pipe']});let out='',err='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',reject);p.on('close',c=>c===0?resolve(out.trim()):reject(Error(err)));});
 const results=await Promise.all([work(window(1)),work(window(1)),work(window(1,{windowId:'other'}))]);assert.equal(results.filter(r=>r==='window_reserved_unknown').length,1);assert.ok(results.every(r=>['window_reserved_unknown','duplicate_window_reserved','day_slot_already_reserved'].includes(r)),JSON.stringify(results));
 const reopened=openPaperBudgetLedger(path,{clock:()=>ms});assert.equal(reopened.inspect().reservedUnknownWindows,1);assert.equal(reopened.inspect().conservativeCommittedCentiCu,P.windowCentiCu);reopened.close();
 const at=stamp(ms+300000),overlapRace=await Promise.all([work(window(2,{scheduledStartUtc:at})),work(window(3,{scheduledStartUtc:at}))]);
 assert.deepEqual(overlapRace.sort(),['scheduled_window_overlap','window_reserved_unknown']);
 const after=openPaperBudgetLedger(path,{clock:()=>ms});assert.equal(after.inspect().reservedUnknownWindows,2);after.close();
});
test('corrupt or unrelated database fails closed, no in-memory operation',t=>{const path=setup(t);writeFileSync(path,'not sqlite');assert.throws(()=>openPaperBudgetLedger(path,{clock:()=>ms}));assert.throws(()=>openPaperBudgetLedger(':memory:'),/absolute_local_database_path_required/);});

test('logical daily slots cannot overlap committed half-open intervals, including cross-midnight and final reports',t=>{
 const l=openPaperBudgetLedger(setup(t),{clock:()=>ms});t.after(()=>l.close());
 l.confirm(confirmation({confirmedRemainingCu:30000000}));
 const midnight=Date.parse('2026-12-21T00:00:00.000Z');
 l.reserve(window(1,{scheduledStartUtc:stamp(midnight-120000)}));
 assert.throws(()=>l.reserve(window(2,{scheduledStartUtc:stamp(midnight-60000)})),/scheduled_window_overlap/);
 assert.throws(()=>l.reserve(window(1,{windowId:'next',scheduledStartUtc:stamp(midnight)})),/scheduled_window_overlap/);
 const next=window(1,{windowId:'next',scheduledStartUtc:stamp(midnight+180000)});
 assert.equal(l.reserve(next).status,'window_reserved_unknown');
 assert.equal(l.reserve(next).status,'duplicate_window_reserved');
 assert.throws(()=>l.reserve({...next,scheduledStartUtc:stamp(midnight+181000)}),/window_id_conflict/);
 l.recordReceipt(receipt(1,{final:true}));
 assert.throws(()=>l.reserve(window(2,{scheduledStartUtc:stamp(midnight-60000)})),/scheduled_window_overlap/);
 assert.equal(l.inspect().reservedWindows,2);
});
