import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {buildManifest,verifyPrior,validateCompletionResult,observe,replay,bytes,sha,journalBytes,START,LIMITS} from '../base-parent-denim-beneficiary-completion.mjs';
import {mockTransport,validateCompletionScope,readVerifiedEvidence,mockExclusiveLock} from '../base-parent-denim-beneficiary-completion-runner.mjs';
const root=new URL('../../docs/evidence/',import.meta.url);
const p=JSON.parse(gunzipSync(readFileSync(new URL('base-2027-01-01-parent-denim-system-continuation-result.json.gz',root))));
const pm=JSON.parse(readFileSync(new URL('base-2027-01-01-parent-denim-system-continuation-manifest.json',root)));
const m=buildManifest(),approvedSHA=sha(bytes(m)),parent=p.journal[1].result,t0=Date.parse(START)+1000;
const wire=({id,method,params})=>({jsonrpc:'2.0',id,method,params:structuredClone(params)});
const fixture=s=>s.id===1?'0x2105':s.id===2||s.id===5?parent:s.id===3?'0x8':'0x1234'; // only newly unrequested balance synthetic
async function run(mutate=(s,v)=>v,{viaTransport=false}={}){
 let t=t0;const calls=[],durable=[];
 const rpc=viaTransport?mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_key_2027',m,{now:()=>t,fetcher:async(_,opts)=>{const q=JSON.parse(opts.body),s=m.requests[q.id-1];calls.push(q);assert.deepEqual(q,wire(s));return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:mutate(s,structuredClone(fixture(s)))}));}}):async q=>{const s=m.requests[q.id-1];calls.push(q);return {kind:'result',result:mutate(s,structuredClone(fixture(s)))}};
 const a=await observe(rpc,{m,approvedSHA,now:()=>t,wait:async ms=>{t+=ms},onJournal:r=>durable.push(r)});assert.deepEqual(a.journal,durable);return {a,calls};
}
test('exact five origins, both old terminal digests, only unrequested balance and final header',()=>{
 assert.equal(validateCompletionScope(m),true);assert.equal(m.requests.length,5);assert.deepEqual(m.requests.map(r=>r.previousContinuationOrigin),[1,2,27,28,29]);assert.deepEqual(m.requests.map(r=>r.previousOrigin),[1,2,33,34,35]);assert.deepEqual(m.requests.map(r=>r.recheck),[true,true,true,false,false]);
 for(const s of m.requests)assert.deepEqual(s.params,pm.requests[s.previousContinuationOrigin-1].params);
 assert.equal(m.firstTerminal.reachedOrigins,9);assert.equal(m.secondTerminal.reachedOrigins,27);assert.equal(m.secondTerminal.observedBeneficiaryNonce,'0x8');assert.equal(m.secondTerminal.observedBeneficiaryCode,'0x');assert.equal(m.secondTerminal.failure.reason,'beneficiary_nonce_nonzero');
 const prior=verifyPrior(Date.parse(START));assert.equal(Object.keys(prior.validatedRows).length,32);assert.equal(prior.firstFailure.reason,'implementation_slot_mismatch');assert.equal(prior.secondFailure.reason,'beneficiary_nonce_nonzero');
 assert.equal(prior.validatedRows.local_beneficiary_code.code,'0x');assert.equal(prior.validatedRows.local_beneficiary_nonce,undefined);
 assert.equal(m.limits.maxOriginReads,5);assert.equal(m.limits.maxElapsedMs,120000);
 const bad=structuredClone(m);bad.requests[2].params[0]='0x'+'1'.repeat(40);assert.equal(validateCompletionScope(bad),false);
});
test('exact historical nonce8, deny old zero assumption, arbitrary nonzero and malformed quantity',async()=>{
 assert.deepEqual(validateCompletionResult(3,'0x8'),{nonce:'8'});
 for(const nonce of ['0x0','0x1','0x7','0x9','0x08','8',8])assert.throws(()=>validateCompletionResult(3,nonce),/beneficiary_nonce_mismatch/);
 for(const nonce of ['0x0','0x9']){
  const {a,calls}=await run((s,v)=>s.id===3?nonce:v);assert.equal(a.failure.reason,'beneficiary_nonce_mismatch');assert.equal(calls.length,3);assert.equal(a.projection.combinedProjectionRows,null);assert.equal(a.projection.conditionalSystemDeposits,null);assert.equal(a.executable,false);
 }
});
test('full fixed five-origin mocked wire merges 35 distinct original roles, preserved nonce8 and conditional deposits',async()=>{
 const {a,calls}=await run((s,v)=>v,{viaTransport:true});assert.deepEqual(calls,m.requests.map(wire));assert.equal(a.fixture,true);assert.equal(a.failure,null);assert.equal(a.requests,5);assert.equal(a.projection.uniqueOriginalRolesCombined,35);assert.equal(a.projection.firstOriginalTerminalOrigins,9);assert.equal(a.projection.secondContinuationTerminalOrigins,27);assert.equal(a.projection.priorMismatchesPreserved,true);
 const r=a.projection.combinedProjectionRows,c=a.projection.conditionalSystemDeposits;assert.equal(Object.keys(r).length,35);assert.equal(r.local_beneficiary_nonce.nonce,'8');assert.equal(r.local_beneficiary_code.code,'0x');assert.equal(r.local_beneficiary_balance.balanceWei,'4660');
 assert.equal(c.feeAccounts.local_beneficiary.nonce,'8');assert.equal(c.feeAccounts.local_beneficiary.balanceWei,'4660');assert.equal(c.feeAccounts.local_beneficiary.feeCreditObserved,false);
 assert.equal(c.generatedConditionalDeposits.length,2);assert.ok(c.generatedConditionalDeposits.every(x=>x.localExecutionVerified===false&&x.transactions.every(t=>t.executed===false)));
 for(const k of ['transactionPrestateVerified','storageProofVerified','systemDepositsExecuted','localFeeAccountingExecuted','actualSystemDepositIdentityVerified','settlementVerified','executionAdmitted','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 assert.deepEqual(replay(a,m),a);
});
test('header, malformed balance and final header fail closed before any combined output',async()=>{
 for(const [id,value,reason] of [[1,'0x1','wrong_chain'],[2,{...parent,timestampMs:'0x1'},'header_identity_mismatch'],[4,'0x00','invalid_quantity'],[5,{...parent,timestampMs:'0x1'},'header_identity_mismatch']]){
  const {a,calls}=await run((s,v)=>s.id===id?value:v);assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.combinedProjectionRows,null);assert.equal(a.projection.conditionalSystemDeposits,null);
 }
});
test('transport refuses unapproved method/address, no retry, credential echo and fixture archive refusal',async()=>{
 let t=t0,hits=0;const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_key_2027',m,{now:()=>t,fetcher:async(_,opts)=>{hits++;const q=JSON.parse(opts.body);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:fixture(m.requests[q.id-1])}))}});
 await rpc(wire(m.requests[0]));t+=1200;await rpc(wire(m.requests[1]));t+=1200;
 const bad=wire(m.requests[2]);bad.params[0]='0x'+'1'.repeat(40);await assert.rejects(rpc(bad),/fixed_scope_refused/);await assert.rejects(rpc(wire(m.requests[2])),/fixed_scope_refused/);assert.equal(hits,2);
 const echoed=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_key_2027',m,{now:()=>t0,fetcher:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_key_2027'}))});await assert.rejects(echoed(wire(m.requests[0])),/credential_echo_refused/);
 const {a}=await run(),r=bytes(a),j=journalBytes(a.journal),rg=gzipSync(r),jg=gzipSync(j),dir=mkdtempSync(join(tmpdir(),'denim-beneficiary-fixture-'));
 try{const rp=join(dir,'r.gz'),jp=join(dir,'j.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.throws(()=>readVerifiedEvidence(rp,sha(rg),sha(r),jp,sha(jg),sha(j)),/fixture_archive_refused/);const lp=join(dir,'fixture-market-read-exclusive.lock'),unlock=mockExclusiveLock(lp);assert.throws(()=>mockExclusiveLock(lp),/EEXIST/);unlock();assert.equal(existsSync(lp),false);}
 finally{rmSync(dir,{recursive:true,force:true})}
});
