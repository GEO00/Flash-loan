import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {openRetrospectiveRangeLedger,planFixedRanges,RETROSPECTIVE_LEDGER_POLICY as R} from '../retrospective-range-ledger.mjs';
import {replayEvidence} from '../v3-shock-range-parity.mjs';
const T='2026-12-31T05:50:00.000Z',ms=Date.parse(T),stamp=n=>new Date(n).toISOString(),sha=x=>createHash('sha256').update(x).digest('hex'),dig=s=>sha(s),bh=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const heads=(n=100,count=21)=>Array.from({length:count},(_,i)=>({number:String(n+i),hash:bh(n+i),parentHash:bh(n+i-1)}));
const confirmation=(over={})=>({confirmationId:'c1',accountScope:'separate_synthetic_retrospective_allocation',periodStartUtc:'2026-12-01T00:00:00.000Z',periodEndUtc:'2027-01-01T00:00:00.000Z',confirmedAtUtc:T,confirmedRemainingCu:7000000,retrospectiveAllocationCu:100000,sourceReceiptSHA256:dig('q1'),sourceType:'synthetic_quota_fixture',callerAttested:true,otherServiceCommitmentsExcluded:true,...over});
const segment=(id='s1',h=heads(),over={})=>({segmentId:id,chainId:8453,sourceType:'synthetic_head_fixture',sourceReceiptSHA256:dig(id),heads:h,...over});
const reserve=(i,id='s1',over={})=>({reservationId:id+'_r'+i,segmentId:id,rangeIndex:i,confirmationId:'c1',...over});
const receipt=(i,h=heads(100+i*10,10),over={})=>({receiptId:'receipt'+i,reservationId:'s1_r'+i,sourceReceiptSHA256:dig('receipt'+i),observedAtUtc:T,sourceType:'synthetic_range_receipt_fixture',outcome:'observed',reason:null,logReads:1,headerReads:2,chainReads:0,returnedLogs:0,observedHeads:h,...over});
const setup=t=>{const dir=mkdtempSync(join(tmpdir(),'retrospective-range-ledger-')),path=join(dir,'range.sqlite');t.after(()=>rmSync(dir,{recursive:true,force:true}));return path;};
test('fixed bounded chunks preserve exact consecutive identities and shorter final part',()=>{
 const result=planFixedRanges(heads());assert.deepEqual(result.map(r=>[r.fromBlock,r.toBlock,r.heads.length]),[['100','109',10],['110','119',10],['120','120',1]]);
 assert.equal(R.rangeReservedCu,100);assert.equal(R.dailyVerificationReservedCu,10000);assert.equal(R.sharedReserveCu,6000000);
 assert.throws(()=>planFixedRanges([heads()[0],heads()[2]]),/nonconsecutive/);
 assert.throws(()=>planFixedRanges([heads()[0],{...heads()[1],parentHash:bh(999)}]),/nonconsecutive_or_reorg/);
 assert.throws(()=>planFixedRanges([]),/head_count/);
});
test('explicit quota allocation, shared reserve, freshness, provenance and monotonic reconfirmation',t=>{
 let clock=ms;const l=openRetrospectiveRangeLedger(setup(t),{clock:()=>clock});t.after(()=>l.close());l.registerSegment(segment());
 assert.throws(()=>l.reserveNextRange(reserve(0)),/fresh_current_quota/);
 assert.throws(()=>l.confirm(confirmation({otherServiceCommitmentsExcluded:false})),/quota_or_separate_allocation/);
 assert.throws(()=>l.confirm(confirmation({retrospectiveAllocationCu:1100001})),/invalid_allocation/);
 l.confirm(confirmation({retrospectiveAllocationCu:10100}));assert.equal(l.confirm(confirmation({retrospectiveAllocationCu:10100})).status,'duplicate_confirmation');
 assert.throws(()=>l.confirm(confirmation({retrospectiveAllocationCu:10000})),/confirmation_conflict/);
 l.reserveNextRange(reserve(0));l.recordReceipt(receipt(0));assert.equal(l.inspect().conservativeCommittedCu,10100);assert.equal(l.inspect().actualRemainingQuotaCu,null);assert.equal(l.inspect().networkAllowed,false);
 assert.throws(()=>l.reserveNextRange(reserve(1)),/insufficient_separate_quota/);
 clock+=1000;assert.throws(()=>l.confirm(confirmation({confirmationId:'c2',sourceReceiptSHA256:dig('q2'),confirmedAtUtc:stamp(clock),retrospectiveAllocationCu:10101})),/scope_changed_or_quota_widened/);
 l.confirm(confirmation({confirmationId:'c2',sourceReceiptSHA256:dig('q2'),confirmedAtUtc:stamp(clock),retrospectiveAllocationCu:10100}));
 assert.equal(l.inspect().availableForNewReservationsCu,0);clock+=86400001;assert.equal(l.inspect().availableForNewReservationsCu,null);
});
test('restart retains unknown reservation, advance only by explicit finalization, no auto retries or refunds',t=>{
 const path=setup(t);let l=openRetrospectiveRangeLedger(path,{clock:()=>ms});l.confirm(confirmation());l.registerSegment(segment());
 assert.throws(()=>l.reserveNextRange(reserve(1)),/not_next_cursor_range/);
 const a=l.reserveNextRange(reserve(0));assert.equal(a.status,'range_reserved_unknown');assert.equal(a.lastReservedBlock,'109');assert.equal(a.estimatedRecordedDebitCu,0);assert.equal(a.conservativeCommittedCu,10100);
 l.close();l=openRetrospectiveRangeLedger(path,{clock:()=>ms});assert.equal(l.inspect().pendingReservationId,'s1_r0');assert.equal(l.reserveNextRange(reserve(0)).status,'duplicate_range_reserved');
 assert.throws(()=>l.reserveNextRange(reserve(1)),/unresolved_prior_reservation/);
 assert.throws(()=>l.recordReceipt(receipt(0,heads(101,10))),/receipt_head_scope_mismatch/);
 const lost=receipt(0,null,{outcome:'unavailable',reason:'crash_unknown',returnedLogs:null,logReads:0,headerReads:0});
 assert.equal(l.recordReceipt(lost).status,'receipt_recorded_unavailable');assert.equal(l.recordReceipt(lost).status,'duplicate_receipt');
 assert.equal(l.inspect().gapRanges,1);assert.equal(l.inspect().conservativeCommittedCu,10100);
 assert.throws(()=>l.reserveNextRange(reserve(0,'s1',{reservationId:'retry'})),/not_next_cursor_range/);
 l.reserveNextRange(reserve(1));l.recordReceipt(receipt(1));l.reserveNextRange(reserve(2));l.recordReceipt(receipt(2,heads(120,1)));assert.equal(l.inspect().lastReservedBlock,'120');assert.equal(l.inspect().nextPlanned,null);assert.equal(l.inspect().estimatedRecordedDebitCu,200);assert.equal(l.inspect().coverageVerified,false);l.close();
});
test('new segments must chain to previous cursor; explicit persisted gap/reorg blocks, no silent substitution',t=>{
 const path=setup(t);let l=openRetrospectiveRangeLedger(path,{clock:()=>ms});l.confirm(confirmation());l.registerSegment(segment('a',heads(100,10)));l.registerSegment(segment('b',heads(110,2)));assert.equal(l.inspect().plannedRanges,2);
 const bad=segment('gap',heads(113,2));assert.match(l.registerSegment(bad).status,/segment_blocked_segment_gap/);assert.equal(l.inspect().reorgOrSegmentGapBlocked,true);assert.equal(l.inspect().incidents[0].expectedNextBlock,'112');
 l.close();l=openRetrospectiveRangeLedger(path,{clock:()=>ms});assert.equal(l.registerSegment(bad).status,'duplicate_blocked_segment');assert.throws(()=>l.reserveNextRange(reserve(0,'a')),/cursor_blocked/);l.close();
 const path2=setup(t);l=openRetrospectiveRangeLedger(path2,{clock:()=>ms});l.registerSegment(segment('a',heads(100,10)));
 const wrong=[{...heads(110,1)[0],parentHash:bh(999)}];assert.equal(l.registerSegment(segment('fork',wrong)).status,'segment_blocked_segment_reorg');l.close();
});
test('overrun and explicit reorg outcome are retained and block further spend; no receipt retry',t=>{
 const l=openRetrospectiveRangeLedger(setup(t),{clock:()=>ms});t.after(()=>l.close());l.confirm(confirmation());l.registerSegment(segment());l.reserveNextRange(reserve(0));
 assert.equal(l.recordReceipt(receipt(0,heads(100,10),{headerReads:3})).status,'receipt_recorded_overrun');assert.equal(l.inspect().overrun,true);assert.equal(l.inspect().estimatedRecordedDebitCu,120);assert.equal(l.inspect().conservativeCommittedCu,10120);assert.throws(()=>l.reserveNextRange(reserve(1)),/cursor_blocked/);
 assert.throws(()=>l.recordReceipt(receipt(0,heads(100,10),{receiptId:'retry2',sourceReceiptSHA256:dig('retry2')})),/unknown_or_finalized/);
 const l2=openRetrospectiveRangeLedger(setup(t),{clock:()=>ms});t.after(()=>l2.close());l2.confirm(confirmation());l2.registerSegment(segment());l2.reserveNextRange(reserve(0));l2.recordReceipt(receipt(0,null,{outcome:'reorg',reason:'header_hash_changed',returnedLogs:null}));assert.equal(l2.inspect().reorgOrSegmentGapBlocked,true);assert.throws(()=>l2.reserveNextRange(reserve(1)),/cursor_blocked/);
});
test('two processes atomically reserve the same next range once; crash preserves reservation and cap',async t=>{
 const path=setup(t),l=openRetrospectiveRangeLedger(path,{clock:()=>ms});l.confirm(confirmation());l.registerSegment(segment());l.close();
 const mod=new URL('../retrospective-range-ledger.mjs',import.meta.url).href;
 const launch=r=>new Promise((resolve,reject)=>{const script=`import {openRetrospectiveRangeLedger} from ${JSON.stringify(mod)};const l=openRetrospectiveRangeLedger(${JSON.stringify(path)},{clock:()=>${ms}});try{console.log(l.reserveNextRange(${JSON.stringify(r)}).status)}catch(e){console.log(e.message)}process.exit(0)`;const proc=spawn(process.execPath,['--input-type=module','-e',script],{stdio:['ignore','pipe','pipe']});let out='',err='';proc.stdout.on('data',d=>out+=d);proc.stderr.on('data',d=>err+=d);proc.on('error',reject);proc.on('close',c=>c===0?resolve(out.trim()):reject(Error(err)));});
 const result=await Promise.all([launch(reserve(0)),launch(reserve(0)),launch(reserve(0,'s1',{reservationId:'other'}))]);assert.equal(result.filter(x=>x==='range_reserved_unknown').length,1);assert.ok(result.every(x=>['range_reserved_unknown','duplicate_range_reserved','unresolved_prior_reservation'].includes(x)),JSON.stringify(result));
 const after=openRetrospectiveRangeLedger(path,{clock:()=>ms});assert.equal(after.inspect().reservedRanges,1);assert.equal(after.inspect().conservativeCommittedCu,10100);assert.equal(after.inspect().pendingUnknownRanges,1);after.close();
});
test('actual archived 570-block 62-call result replays offline; 57 ranges, historical 3500 CU proxy vs conservative reservation',async t=>{
 const base=new URL('../../docs/evidence/base-2026-12-31-v3-shock-range-parity-',import.meta.url),rd=n=>readFileSync(new URL(base.href+n));
 const db=rd('declaration.json'),ab=rd('result.json.gz'),jb=rd('journal.jsonl.gz');assert.equal(sha(db),'0502cd1a25578e1405e57954ef5ecebbf2b5eaf06a8efeb7d1ec0c98d9bf750b');assert.equal(sha(ab),'f4124055f5820f9e10d36e3c7f4f313c0fbf1e15ac5f904959505409f39204c7');assert.equal(sha(jb),'d5bc415d75a4109213563761df359a1948f745f56ffa945cbedee379d3f10513');
 const d=JSON.parse(db),a=JSON.parse(gunzipSync(ab)),journal=gunzipSync(jb).toString().trim().split('\n').map(JSON.parse);await replayEvidence(a,d,journal);
 assert.equal(a.requests,62);assert.equal(a.coverage.comparedBlocks,570);assert.equal(a.originMethodCUProxy,3500);
 const l=openRetrospectiveRangeLedger(setup(t),{clock:()=>ms});t.after(()=>l.close());l.confirm(confirmation());
 const all=d.ranges.flatMap(r=>r.heads);l.registerSegment(segment('archive',all,{sourceReceiptSHA256:sha(db)}));assert.equal(l.inspect().plannedRanges,57);
 for(const [i,r] of d.ranges.entries()){
  l.reserveNextRange(reserve(i,'archive'));const returnedLogs=a.blocks.filter(b=>BigInt(b.head.number)>=BigInt(r.fromBlock)&&BigInt(b.head.number)<=BigInt(r.toBlock)).reduce((n,b)=>n+b.rangeCount,0);
  const raw=journal.find(j=>j.role==='range'&&j.rangeIndex===i);assert(raw);
  l.recordReceipt(receipt(i,r.heads,{reservationId:'archive_r'+i,sourceReceiptSHA256:sha(JSON.stringify(raw)),headerReads:i===0||i===56?2:0,chainReads:i===0?1:0,returnedLogs}));
 }
 const out=l.inspect();assert.equal(out.plannedRanges,57);assert.equal(out.reservedRanges,57);assert.equal(out.pendingUnknownRanges,0);assert.equal(out.lastReservedBlock,'77512494');assert.equal(out.estimatedRecordedDebitCu,3500);assert.equal(out.conservativeCommittedCu,15700);assert.equal(out.verificationReservedCu,10000);assert.equal(out.coverageVerified,false);assert.equal(out.networkAllowed,false);
});
test('unrecognized database and memory path fail closed',t=>{const path=setup(t);writeFileSync(path,'not sqlite');assert.throws(()=>openRetrospectiveRangeLedger(path));assert.throws(()=>openRetrospectiveRangeLedger(':memory:'),/absolute_local_db_path_required/);});

test('internal segment gap and reorg preserve explicit incident and cannot silently recover cursor',t=>{
 for(const [h,reason] of [[[heads()[0],heads()[2]],'internal_segment_gap_or_overlap'],[[heads()[0],{...heads()[1],parentHash:bh(999)}],'internal_segment_reorg']]){
  const path=setup(t);let l=openRetrospectiveRangeLedger(path,{clock:()=>ms});l.confirm(confirmation());
  const x=segment('invalid',h);assert.equal(l.registerSegment(x).status,'segment_blocked_'+reason);assert.equal(l.inspect().plannedRanges,0);assert.equal(l.inspect().incidents[0].failedHeadIndex,1);assert.equal(l.inspect().incidents[0].expectedNextBlock,'101');l.close();
  l=openRetrospectiveRangeLedger(path,{clock:()=>ms});assert.equal(l.registerSegment(x).status,'duplicate_blocked_segment');assert.throws(()=>l.registerSegment(segment('corrected',heads(100,2))),/cursor_blocked/);l.close();
 }
});
