import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join}from 'node:path';import {gunzipSync,gzipSync} from 'node:zlib';
import {AbiCoder} from 'ethers';
import {buildManifest,observe,replay,bytes,sha,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,journalBytes,verifyPriorIdentity,validateIdentityResult,START,LIMITS} from '../candidate-first-historical-identity.mjs';
import {validateIdentityScope,mockTransport,readVerifiedEvidence,mockExclusiveLock} from '../candidate-first-historical-identity-runner.mjs';
const ROOT=new URL('../../docs/evidence/',import.meta.url),STATIC_DIR=new URL('../../../flash-axis-static-source-review/',import.meta.url),abi=AbiCoder.defaultAbiCoder();
const S=JSON.parse(readFileSync(new URL('base-2026-12-31-first-candidate-static-source-review.json',ROOT)));
const m=buildManifest(),t0=Date.parse(START)+1000;
const j=gunzipSync(readFileSync(new URL('base-2026-12-31-fixed-receipt-census-journal.jsonl.gz',ROOT))).toString().trimEnd().split('\n').map(JSON.parse);
const HEADER=j.find(r=>r.role==='pre_header'&&r.params[0]==='0x49d77c4').result;
const factory=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-interval-result.json.gz',ROOT)))).journal.find(x=>x.id===5).result;
const roles={v3_pool_code:'pool',v4_manager_code:'manager',v4_hook_code:'hook',axis_proxy_code:'token',axis_bound_implementation_code:'implementation'};
const haveStatic=Object.values(roles).every(k=>existsSync(new URL(k+'.json',STATIC_DIR)));
function staticCode(k){
 const p=readFileSync(new URL(k+'.json',STATIC_DIR));assert.equal(sha(p),S.staticRecords[k].responseSHA256);return JSON.parse(p).runtimeBytecode.onchainBytecode;
}
const fixture=s=>{
 if(s.role==='chain')return '0x2105';
 if(s.method==='eth_getBlockByNumber')return HEADER;
 if(s.role==='v3_factory_code')return factory;
 if(s.role==='usdc_code')return '0x6000'; // Deliberately synthetic nonempty code; no identity or behavior assertion.
 if(s.method==='eth_getCode')return haveStatic?staticCode(roles[s.role]):'0x6000';
 if(s.method==='eth_getStorageAt')return s.expected.exactWord;
 if(s.role==='hook_start')return abi.encode(['uint256'],[BigInt(m.head.timestamp)]);
 return abi.encode(s.expected.outputTypes,[s.expected.decodedExpected]);
};
const req=({id,method,params})=>({jsonrpc:'2.0',id,method,params});
async function run({mutate=(s,v)=>v,waitScale=1,clock=t0}={}){
 let t=clock;const calls=[],durable=[];
 const a=await observe(async q=>{calls.push(q);const s=m.requests[q.id-1];assert.deepEqual(q,req(s));return{kind:'result',result:mutate(s,structuredClone(fixture(s)))};},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);return {a,calls};
}
test('immutable 25 reads, exact candidate/header, factory witness, proxy slot before bound code, no arbitrary methods',()=>{
 assert.equal(validateIdentityScope(m),true);assert.equal(m.requests.length,25);assert.equal(LIMITS.minPaceMs,1190);assert.deepEqual(verifyPriorIdentity(Date.parse(START)),m.prior);
 assert.equal(m.prior.candidate,'0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891');
 assert.equal(m.requests[7].role,'axis_historical_implementation_slot');assert.equal(m.requests[8].role,'axis_bound_implementation_code');
 assert.ok(m.requests.slice(2,24).every(r=>r.params.at(-1)===m.head.hash));assert.equal(m.runtimePins.v3_factory_code.length,24535);
 const b=structuredClone(m);b.requests[8].params[0]='0x0000000000000000000000000000000000000000';assert.equal(validateIdentityScope(b),false);
});
test('header reconstruction and provider transaction hash ordering both mandatory; failed first code withholds output',async()=>{
 for(const [v,reason] of [[{...HEADER,gasUsed:'0x0'},'header_reconstruction_mismatch'],[{...HEADER,transactions:HEADER.transactions.toReversed()},'header_transaction_list_mismatch']]){
  const {a,calls}=await run({mutate:(s,r)=>s.role==='pre_header'?v:r});assert.equal(calls.length,2);assert.equal(a.failure.reason,reason);assert.equal(a.projection.projectionRows,null);
 }
 const bad=await run({mutate:(s,v)=>s.role==='v3_pool_code'?'0x6000':v});assert.equal(bad.calls.length,3);assert.equal(bad.a.failure.reason,'runtime_length_mismatch');assert.equal(bad.a.projection.projectionRows,null);
});
test('strict exact code bytes, independently matched factory length/Keccak/SHA; nonempty unknown USDC code not identity',()=>{
 assert.equal(validateIdentityResult(4,factory).matchesReviewedStaticOrPriorFactoryWitness,true);
 assert.throws(()=>validateIdentityResult(4,factory.slice(0,-2)+(factory.endsWith('00')?'01':'00')),/runtime_keccak_mismatch/);
 assert.throws(()=>validateIdentityResult(4,factory+'00'),/runtime_length_mismatch/);
 assert.throws(()=>validateIdentityResult(10,'0x'),/invalid_code/);assert.equal(validateIdentityResult(10,'0x6000').identityOrBehaviorNotProven,true);
});
test('strict canonical ABI and exact EIP1967 binding; unknown hook start states fail closed, do not guess',()=>{
 assert.equal(validateIdentityResult(8,m.requests[7].expected.exactWord).matchesSpecificallyReviewedStaticImplementation,true);
 assert.throws(()=>validateIdentityResult(8,'0x'+'00'.repeat(32)),/axis_implementation_mismatch/);
 assert.throws(()=>validateIdentityResult(8,'0x01'),/axis_implementation_mismatch/);
 assert.throws(()=>validateIdentityResult(19,abi.encode(['uint256'],[0])),/hook_start_withheld/);
 assert.throws(()=>validateIdentityResult(19,abi.encode(['uint256'],[BigInt(m.head.timestamp)+1n])),/hook_start_withheld/);
 assert.throws(()=>validateIdentityResult(20,abi.encode(['bool'],[false])),/hook_enabled_withheld/);
 assert.throws(()=>validateIdentityResult(21,abi.encode(['bool'],[false])),/hook_started_withheld/);
 assert.throws(()=>validateIdentityResult(20,'0x'+'00'.repeat(31)+'02'),/abi_invalid/);
 assert.throws(()=>validateIdentityResult(15,'0x'+'ff'.repeat(29)+'00000a'),/abi_invalid/);
 assert.throws(()=>validateIdentityResult(22,abi.encode(['bytes32'],['0x'+'00'.repeat(32)])),/getter_mismatch/);
 assert.throws(()=>validateIdentityResult(24,abi.encode(['uint8'],[18])),/getter_mismatch/);
});
test('fixture-only full schedule with exact retained public static runtime preimages (external local archive, not historical observations)',{skip:!haveStatic},async()=>{
 const {a,calls}=await run();assert.equal(calls.length,25);assert.equal(a.fixture,true);assert.equal(a.status,'fixture_only_identity_reference');assert.equal(a.failure,null);
 assert.deepEqual(a.gates,{chainMatched:true,preHeaderMatched:true,postHeaderMatched:true,matchedRuntimeCodes:6,validatedGetters:14,axisImplementationSlotMatched:true,usdcNonemptyCodeObserved:true});
 assert.equal(a.projection.projectionRows.hook_start.decoded,String(BigInt(m.head.timestamp)));assert.deepEqual(replay(a,m),a);
 for(const k of ['historicalIdentityVerified','transactionPrestateVerified','receiptSettlementVerified','usdcHistoricalProxyBehaviorVerified','tokenTransferBehaviorVerified','hooklessEligible','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 const fail=await run({mutate:(s,v)=>s.role==='axis_historical_implementation_slot'?'0x'+'00'.repeat(32):v});assert.equal(fail.calls.length,8);assert.equal(fail.a.failure.reason,'axis_implementation_mismatch');assert.equal(fail.a.projection.projectionRows,null);
 const hook=await run({mutate:(s,v)=>s.role==='hook_started'?abi.encode(['bool'],[false]):v});assert.equal(hook.calls.length,21);assert.equal(hook.a.failure.reason,'hook_started_withheld');assert.equal(hook.a.projection.projectionRows,null);
 const final=await run({mutate:(s,v)=>s.role==='post_header'?{...v,gasUsed:'0x0'}:v});assert.equal(final.calls.length,25);assert.equal(final.a.failure.reason,'header_reconstruction_mismatch');assert.equal(final.a.projection.projectionRows,null);
});
test('scope mutation, early pacing, safe failure, forged replay projection, and fixture-only archive refusal',async()=>{
 let calls=0;const bad=structuredClone(m);bad.requests[8].params[0]='0x0000000000000000000000000000000000000000';
 await assert.rejects(observe(async()=>{calls++},{m:bad,approvedSHA:sha(bytes(bad)),now:()=>t0}),/manifest_scope/);assert.equal(calls,0);
 const early=await run({waitScale:0});assert.equal(early.calls.length,1);assert.equal(early.a.failure.reason,'fixed_acquisition_incomplete');assert.deepEqual(nextRequest(early.a.journal,early.a.startedAt,early.a.finishedAt),m.requests[1]);
 const a=structuredClone(early.a);a.projection.projectionRows={};assert.throws(()=>replay(a,m),/archive_replay_mismatch/);
 const err=await run({mutate:()=>{throw Error('not_retained_sensitive_provider_message')}});assert.equal(err.a.failure.reason,'transport_failed');assert.doesNotMatch(JSON.stringify(err.a),/not_retained_sensitive/);
 const raw=bytes(early.a),jr=journalBytes(early.a.journal),rg=gzipSync(raw),jg=gzipSync(jr),dir=mkdtempSync(join(tmpdir(),'candidate-identity-fixture-'));
 try{const rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.throws(()=>readVerifiedEvidence(rp,sha(rg),sha(raw),jp,sha(jg),sha(jr)),/fixture_archive_refused/);}
 finally{rmSync(dir,{recursive:true,force:true})}
});
test('private transport frozen wire refuses arbitrary method and credential echo, strict response and shared lock',async()=>{
 let t=t0,wire=0;const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',m,{now:()=>t,fetcher:async(_,opts)=>{wire++;const q=JSON.parse(opts.body);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:fixture(m.requests[q.id-1])}));}});
 await rpc(req(m.requests[0]));assert.equal(wire,1);t+=LIMITS.paceMs;await assert.rejects(rpc({...req(m.requests[1]),method:'eth_call'}),/fixed_scope_refused/);assert.equal(wire,1);
 const bad=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',m,{now:()=>t0,fetcher:async()=>new Response('{"jsonrpc":"2.0","id":1,"result":"fixture_token"}')});await assert.rejects(bad(req(m.requests[0])),/credential_echo_refused/);
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:'1',result:'0x2105'},m.requests[0]),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(m.requests[0],{kind:'result',result:'x'.repeat(LIMITS.maxResponseBytes)},new Date(t0).toISOString(),new Date(t0).toISOString()),/response_too_large/);
 const dir=mkdtempSync(join(tmpdir(),'candidate-identity-lock-')),p=join(dir,'fixture-market-read-exclusive.lock');try{const unlock=mockExclusiveLock(p);assert.throws(()=>mockExclusiveLock(p),/EEXIST/);unlock();assert.equal(existsSync(p),false);}finally{rmSync(dir,{recursive:true,force:true});}
});
