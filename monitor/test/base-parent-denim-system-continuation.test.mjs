import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {toBeHex,keccak256} from 'ethers';
import {buildManifest,verifyPrior,validateContinuationResult,observe,replay,bytes,sha,journalBytes,nextRequest,START,LIMITS} from '../base-parent-denim-system-continuation.mjs';
import {mockTransport,validateContinuationScope,readVerifiedEvidence,mockExclusiveLock} from '../base-parent-denim-system-continuation-runner.mjs';
const root=new URL('../../docs/evidence/',import.meta.url);
const old=JSON.parse(gunzipSync(readFileSync(new URL('base-2027-01-01-parent-denim-system-identity-result.json.gz',root))));
const oldM=JSON.parse(readFileSync(new URL('base-2027-01-01-parent-denim-system-identity-manifest.json',root)));
const m=buildManifest(),approvedSHA=sha(bytes(m)),parent=old.journal[1].result,slot=old.journal[8].result,proxy=old.journal[2].result,t0=Date.parse(START)+1000;
const word=x=>toBeHex(x,32);
const wire=({id,method,params})=>({jsonrpc:'2.0',id,method,params:structuredClone(params)});
const fixtureRecord=process.env.DENIM_CONTINUATION_FIXTURE_RECORD??new URL('../../../flash-base-system-static/l1block-denim-deploy-record.json',import.meta.url);
const haveRuntime=existsSync(fixtureRecord);
function runtime(){
 const b=readFileSync(fixtureRecord);assert.equal(sha(b),'698d3d93a4047e04ae4670bceabda07fbc55327827e1ed71131c539dae31945a');
 const input=JSON.parse(b).transactions[1].transaction.input;assert.equal(sha(Buffer.from(input.slice(2),'hex')),'e04a555f1e67bbc8447dca92f32c7020a55da918da84f2d9489296cfc6059a27');
 const raw='0x'+input.slice(2+32*2);assert.equal(raw.length,2+1813*2);assert.equal(keccak256(raw),m.officialL1BlockSource.expected.runtimeKeccak);return raw;
}
function fixture(s){
 if(s.id===1)return '0x2105';if(s.id===2||s.id===29)return parent;if(s.id===3)return slot;
 if(s.id===4)return haveRuntime?runtime():'0x6000';
 const values={11:word((1798676000n<<64n)|123n),12:word(400000000n),13:word(42),14:word((2269n<<96n)|(1055762n<<64n)|10n),15:word(443),16:word(0),17:word(1234567),18:word((148n<<96n)|(100n<<64n)|20n),19:word(600),20:oldM.expectedSenderNonceFromPriorCommittedNextBlockDepositNonce,21:'0x0',22:'0x',23:proxy,24:'0x1',25:'0x10',26:proxy,27:'0x2',28:'0x20',29:proxy,30:'0x3',31:'0x30',32:'0x',33:'0x0',34:'0x40'};
 return values[s.previousOrigin];
}
async function run(mutate=(s,v)=>v,{viaTransport=false}={}){
 let t=t0;const calls=[],durable=[];
 const rpc=viaTransport?mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_key_2027',m,{now:()=>t,fetcher:async(_,opts)=>{const q=JSON.parse(opts.body),s=m.requests[q.id-1];calls.push(q);assert.deepEqual(q,wire(s));return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:mutate(s,structuredClone(fixture(s)))}));}}):async q=>{const s=m.requests[q.id-1];calls.push(q);return {kind:'result',result:mutate(s,structuredClone(fixture(s)))}};
 const a=await observe(rpc,{m,approvedSHA,now:()=>t,wait:async ms=>{t+=ms},onJournal:r=>durable.push(r)});assert.deepEqual(a.journal,durable);return {a,calls};
}
test('29 distinct continuation origins, exact old terminal nine and only fixed original unrequested roles',()=>{
 assert.equal(validateContinuationScope(m),true);assert.equal(m.requests.length,29);assert.equal(m.priorTerminal.reachedOrigins,9);assert.deepEqual(m.priorTerminal.failure,{id:9,role:'l1_block_implementation_slot',reason:'implementation_slot_mismatch'});
 assert.equal(m.priorTerminal.observedImplementationWord,slot);assert.equal(m.priorTerminal.observedImplementation,'0x8bde8f549f56d405f07e1aa15df9e1fc69839881');
 assert.deepEqual(m.requests.map(r=>r.previousOrigin),[1,2,9,...Array.from({length:26},(_,i)=>i+10)]);assert.deepEqual(m.requests.map(r=>r.recheck),[true,true,true,...Array(26).fill(false)]);
 for(const r of m.requests.filter(r=>r.previousOrigin!==10))assert.deepEqual(r.params,oldM.requests[r.previousOrigin-1].params);
 assert.equal(m.requests[3].params[0],m.priorTerminal.observedImplementation);assert.notEqual(m.requests[3].params[0],oldM.addresses.l1BlockImplementation);
 const bad=structuredClone(m);bad.requests[3].params[0]=oldM.addresses.l1BlockImplementation;assert.equal(validateContinuationScope(bad),false);
 assert.equal(verifyPrior(Date.parse(START)).oldFailure.reason,'implementation_slot_mismatch');
});
test('chain/header/implementation recheck refuse malformed or old hypothesis before code origin',async()=>{
 for(const [id,v,reason] of [[1,'0x1','wrong_chain'],[2,{...parent,timestampMs:'0x1'},'header_identity_mismatch'],[3,oldM.addresses.l1BlockImplementation.padStart(66,'0'),'implementation_slot_mismatch'],[3,word(0),'implementation_slot_mismatch']]){
  const {a,calls}=await run((s,x)=>s.id===id?v:x);assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.combinedProjectionRows,null);assert.equal(a.projection.conditionalSystemDeposits,null);assert.equal(a.executable,false);
 }
 const {a,calls}=await run((s,x)=>s.id===4?'0x6000':x);assert.equal(calls.length,4);assert.equal(a.failure.reason,'runtime_mismatch');assert.equal(a.projection.combinedProjectionRows,null);
 assert.throws(()=>validateContinuationResult(4,'0x'),/invalid_code/);assert.throws(()=>validateContinuationResult(4,'0x'+'00'.repeat(1813)),/runtime_mismatch/);
});
test('unchanged storage/native validation delegates frozen original exact role semantics',()=>{
 const byOld=i=>m.requests.find(s=>s.previousOrigin===i).id;
 for(const [i,v,e] of [[11,word(0),/parent_word_invalid/],[12,word(1n<<64n),/parent_word_invalid/],[19,word(800),/parent_word_invalid/],[20,'0x0',/sender_nonce_mismatch/],[24,'0x10000000000000000',/fee_vault_nonce_invalid/],[32,'0x6000',/sender_code_nonempty/],[33,'0x1',/beneficiary_nonce_nonzero/]])assert.throws(()=>validateContinuationResult(byOld(i),v),e);
 assert.equal(validateContinuationResult(byOld(19),word(600)).word,word(600));assert.equal(validateContinuationResult(byOld(20),oldM.expectedSenderNonceFromPriorCommittedNextBlockDepositNonce).nonce,'101301228');
});
test('full fixed 29-origin transport fixture, combined 35 role observations, old terminal mismatch retained',{skip:!haveRuntime},async()=>{
 const {a,calls}=await run((s,v)=>v,{viaTransport:true});assert.equal(calls.length,29);assert.equal(a.fixture,true);assert.equal(a.failure,null);assert.equal(a.projection.canonicalRecheckMatched,true);assert.equal(a.projection.uniqueOriginalRolesCombined,35);assert.equal(a.projection.originalTerminalOrigins,9);assert.equal(a.projection.originalMismatchPreserved,true);assert.equal(Object.keys(a.projection.combinedProjectionRows).length,35);
 const p=a.projection.combinedProjectionRows;assert.equal(p.l1_block_implementation_slot.address,m.priorTerminal.observedImplementation);assert.equal(p.l1_block_bound_code.keccak,m.officialL1BlockSource.expected.runtimeKeccak);
 const c=a.projection.conditionalSystemDeposits;assert.equal(c.generatedConditionalDeposits[0].localExpectedMillisPart,800);assert.equal(c.generatedConditionalDeposits[1].localExpectedMillisPart,0);assert.equal(c.generatedConditionalDeposits[0].expectedL1Sequence,'11');assert.equal(c.feeAccounts.base_fee_vault.balanceWei,'16');assert.equal(c.feeAccounts.operator_fee_vault.balanceWei,'48');
 assert.equal(c.generatedConditionalDeposits[0].transactions[1].sourceHash,'0xfb248d9b652889b8fb6aa7a9deaeda5879cb8a22b51f2b8e100ff18a6b915961');
 for(const k of ['transactionPrestateVerified','storageProofVerified','systemDepositsExecuted','localFeeAccountingExecuted','actualSystemDepositIdentityVerified','settlementVerified','executionAdmitted','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 assert.deepEqual(replay(a,m),a);
 const bad=await run((s,v)=>s.id===29?{...parent,timestampMs:'0x1'}:v);assert.equal(bad.a.requests,29);assert.equal(bad.a.failure.reason,'header_identity_mismatch');assert.equal(bad.a.projection.combinedProjectionRows,null);
});
test('private fixed transport rejects arbitrary origin, unpinned address, credential and pace without retry',async()=>{
 let t=t0,hits=0;
 const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_key_2027',m,{now:()=>t,fetcher:async(_,opts)=>{hits++;const q=JSON.parse(opts.body);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:fixture(m.requests[q.id-1])}))}});
 await rpc(wire(m.requests[0]));t+=1200;await rpc(wire(m.requests[1]));t+=1200;await rpc(wire(m.requests[2]));t+=1200;
 const bad=wire(m.requests[3]);bad.params[0]=oldM.addresses.l1BlockImplementation;await assert.rejects(rpc(bad),/fixed_scope_refused/);assert.equal(hits,3);await assert.rejects(rpc(wire(m.requests[3])),/fixed_scope_refused/);assert.equal(hits,3);
 const echoed=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_key_2027',m,{now:()=>t0,fetcher:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_key_2027'}))});await assert.rejects(echoed(wire(m.requests[0])),/credential_echo_refused/);
});
test('fixture archive actual-reader refusal and lock exclusivity; no fabricated zero on incomplete',async()=>{
 const {a}=await run((s,v)=>s.id===1?'0x1':v);const r=bytes(a),j=journalBytes(a.journal),rg=gzipSync(r),jg=gzipSync(j),dir=mkdtempSync(join(tmpdir(),'denim-continuation-fixture-'));
 try{const rp=join(dir,'r.gz'),jp=join(dir,'j.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.throws(()=>readVerifiedEvidence(rp,sha(rg),sha(r),jp,sha(jg),sha(j)),/fixture_archive_refused/);
  const p=join(dir,'fixture-market-read-exclusive.lock'),unlock=mockExclusiveLock(p);assert.throws(()=>mockExclusiveLock(p),/EEXIST/);unlock();assert.equal(existsSync(p),false);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
