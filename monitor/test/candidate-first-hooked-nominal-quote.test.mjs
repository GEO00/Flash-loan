import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {AbiCoder,keccak256} from 'ethers';
import {buildManifest,verifyPriorNominal,decodeNominal,chainDisposition,observe,replay,bytes,sha,journalBytes,nextRequest,classifyRpcEnvelope,normalizeJournalEntry,START,LIMITS} from '../candidate-first-hooked-nominal-quote.mjs';
import {validateNominalScope,mockTransport,mockExclusiveLock,readVerifiedEvidence} from '../candidate-first-hooked-nominal-quote-runner.mjs';
const abi=AbiCoder.defaultAbiCoder(),P=JSON.parse(readFileSync(new URL('../../docs/evidence/base-2027-01-01-first-candidate-hooked-nominal-quote-proposal.json',import.meta.url))),m=buildManifest(),prior=verifyPriorNominal(),event=prior.journal[1].result,t0=Date.parse(START)+1000;
const wire=(id,s)=>({jsonrpc:'2.0',id,method:s.method,params:s.params});
const v3=(a=2n,p=3n,c=0n,g=100n)=>abi.encode(['uint256','uint160','uint32','uint256'],[a,p,c,g]),v4=(a=2n,g=100n)=>abi.encode(['uint256','uint256'],[a,g]);
const nominal=amountOut=>({status:'nominal_output_observed',amountOut:String(amountOut)});
const actualInput=BigInt(P.fixedObservedLegs.v4.amountIn);
const cap=BigInt(m.chainCapRaw);
const flags=['transactionPrestateVerified','transactionBodyRootVerified','permissionlessSettlementVerified','tokenTransferBehaviorVerified','allInProfitVerified','profitDetermined','v3FullInputVerified','currentVerified','executable','executionAdmitted','hooklessEligible'];
test('frozen prior real event identity independently replayed, immutable 41-template scope and explicit historical-only flags',()=>{
 assert.equal(prior.fixture,false);assert.equal(prior.requests,25);assert.equal(prior.failure,null);assert.equal(prior.head.hash,P.anchors.event.hash);assert.equal(prior.projection.canonicalRecheckMatched,true);
 assert.equal(validateNominalScope(m),true);assert.equal(m.requests.length,41);assert.equal(m.requests.filter(s=>s.identityId).length,22);assert.equal(m.requests.filter(s=>s.conditional).length,2);
 for(const s of m.requests.filter(s=>s.identityId)){
  const old=prior.journal[s.identityId-1];assert.equal(s.method,old.method);assert.deepEqual(s.params,[...old.params.slice(0,-1),P.anchors.parent.hash]);
 }
 for(const a of ['parent','event']){
  assert.deepEqual(m.requests.find(s=>s.role===a+'_v3_nominal').params,[P.quoteCalls.v3,P.anchors[a].hash]);
  assert.deepEqual(m.requests.find(s=>s.role===a+'_v4_observed').params,[P.quoteCalls.v4Observed,P.anchors[a].hash]);
 }
 for(const k of flags)assert.equal(m[k],false);
 const x=structuredClone(m);x.requests.find(s=>s.role==='parent_axis_historical_implementation_slot').params[0]='0x0000000000000000000000000000000000000000';assert.equal(validateNominalScope(x),false);
});
test('canonical ABI only, signed-compatible positive amount, bounded gas, no arbitrary revert interpretation',()=>{
 const x=decodeNominal('v3',v3());assert.equal(x.amountOut,'2');assert.equal(x.v3FullInputVerified,false);assert.equal(x.initializedTicksCrossed,'0');
 const y=decodeNominal('v4',v4());assert.equal(y.fullSpecifiedSimulatedDeltaConditional,true);assert.equal(y.amountOut,'2');
 assert.throws(()=>decodeNominal('v3',v3(0n)),/quote_value_invalid/);assert.throws(()=>decodeNominal('v3',v3(1n,0n)),/quote_value_invalid/);
 assert.throws(()=>decodeNominal('v3',v3(1n<<255n)),/quote_value_invalid/);
 assert.throws(()=>decodeNominal('v3',v3(1n,1n,0n,30000001n)),/quote_value_invalid/);
 assert.throws(()=>decodeNominal('v4',v4(1n<<127n)),/quote_value_invalid/);assert.throws(()=>decodeNominal('v4',v4(1n,0n)),/quote_value_invalid/);
 assert.throws(()=>decodeNominal('v4','0x12345678'+v4().slice(2)),/abi_invalid/);assert.throws(()=>decodeNominal('v4',v4()+'00'),/abi_invalid/);
 const badTick=v3().slice(0,2+64*2)+'01'+'00'.repeat(31)+v3().slice(2+64*3);
 assert.throws(()=>decodeNominal('v3',badTick),/abi_invalid/);
});
test('chained amount is exactly same anchor V3 nominal canonical positive output in cap; fixed observed amount reuse; no substituted key',()=>{
 assert.deepEqual(chainDisposition('parent',null),{status:'unavailable_no_canonical_v3'});
 assert.deepEqual(chainDisposition('parent',nominal(0)),{status:'unavailable_no_canonical_v3'});
 assert.deepEqual(chainDisposition('event',nominal(cap+1n)),{status:'unavailable_v3_exceeds_cap'});
 assert.deepEqual(chainDisposition('event',nominal(actualInput)),{status:'reuse_fixed_v4'});
 for(const anchor of ['parent','event'])for(const amount of [1n,actualInput+1n,cap]){
  const d=chainDisposition(anchor,nominal(amount));assert.equal(d.status,'separate_fixed_key_quote');
  const s=d.request,raw=s.params[0].data;assert.equal(s.params[0].to,P.quoteCalls.v4Observed.to);assert.equal(s.params[1],P.anchors[anchor].hash);
  assert.equal(raw.slice(0,10),'0xaa9d21cb');
  const [t]=abi.decode(['tuple(tuple(address,address,uint24,int24,address),bool,uint128,bytes)'],'0x'+raw.slice(10));
  const [key,zeroForOne,input,hookData]=t;
  assert.deepEqual([...key].map(x=>typeof x==='string'?x.toLowerCase():String(x)),[P.poolKey.currency0,P.poolKey.currency1,String(P.poolKey.fee),String(P.poolKey.tickSpacing),P.poolKey.hooks]);
  assert.equal(zeroForOne,true);assert.equal(input,amount);assert.equal(hookData,'0x');
  assert.equal(keccak256(abi.encode(['tuple(address,address,uint24,int24,address)'],[key])),P.poolKey.poolId);
  const old=P.quoteCalls.v4Observed.data,word=i=>raw.slice(10+i*64,10+(i+1)*64),oldWord=i=>old.slice(10+i*64,10+(i+1)*64);
  assert.equal(raw.length,old.length);for(let i=0;i<10;i++)if(i!==7)assert.equal(word(i),oldWord(i));assert.equal(BigInt('0x'+word(7)),amount);
 }
 assert.throws(()=>chainDisposition('latest',nominal(1)),/fixed_scope_refused/);
});
test('RPC quote errors are raw bounded evidence, never decoded as output; identity RPC errors fail closed',()=>{
 const template=m.requests.find(s=>s.role==='parent_v3_nominal'),s={id:34,...template},raw={jsonrpc:'2.0',id:34,error:{code:3,message:'execution reverted',data:'0x'+v3().slice(2)}};
 const r=classifyRpcEnvelope(raw,s);assert.deepEqual(r,{kind:'rpcError',rpcError:raw.error});
 const j=normalizeJournalEntry(s,r,new Date(t0).toISOString(),new Date(t0).toISOString());assert.equal(j.result,undefined);assert.deepEqual(j.rpcError,raw.error);
 assert.throws(()=>classifyRpcEnvelope({...raw,id:1},{id:1,...m.requests[0]}),/provider_rpc_error/);
 assert.throws(()=>classifyRpcEnvelope({...raw,id:'34'},s),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(s,{kind:'rpcError',rpcError:{code:3,message:'x'.repeat(LIMITS.maxResponseBytes)}},new Date(t0).toISOString(),new Date(t0).toISOString()),/response_too_large/);
});
async function wrongParent({pace=1,head=event,fixture=true}={}){
 let t=t0;const calls=[],journal=[];
 const a=await observe(async q=>{calls.push(q);return {kind:'result',result:q.id===1?'0x2105':head};},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*pace},fixture,onJournal:r=>journal.push(r)});
 assert.deepEqual(journal,a.journal);return {a,calls};
}
test('known actual event cannot stand in for missing parent header; no quote calls or final projection, fixture remains explicit',async()=>{
 const {a,calls}=await wrongParent();assert.equal(a.fixture,true);assert.equal(calls.length,2);assert.equal(a.failure.reason,'header_identity_mismatch');assert.equal(a.projection.anchors,null);assert.equal(a.projectionWithheldWithoutFinalHeaders,true);
 assert.equal(a.gates.parentIdentityReads,0);for(const k of flags)assert.equal(a[k],false);
 assert.deepEqual(replay(a,m),a);const forged=structuredClone(a);forged.projection.anchors={parent:{v3:{status:'nominal_output_observed',amountOut:'999999'}}};assert.throws(()=>replay(forged,m),/archive_replay_mismatch/);
 const altered={...event,number:P.anchors.parent.numberHex,hash:P.anchors.parent.hash};const bad=await wrongParent({head:altered});assert.equal(bad.calls.length,2);assert.equal(bad.a.failure.reason,'header_identity_mismatch');
});
test('immutable manifest, missing pacing, ending window, journal duplicate scope and actual archive reader refusal',async()=>{
 let calls=0;const bad=structuredClone(m);bad.requests[1].params[0]='latest';await assert.rejects(observe(async()=>{calls++},{m:bad,approvedSHA:sha(bytes(bad)),now:()=>t0}),/manifest_scope/);assert.equal(calls,0);
 await assert.rejects(observe(async()=>{calls++},{m,approvedSHA:sha(bytes(m)),now:()=>Date.parse(m.endUtc)}),/start_window_closed/);assert.equal(calls,0);
 const x=await wrongParent({pace:0});assert.equal(x.calls.length,1);assert.equal(x.a.failure.reason,'fixed_acquisition_incomplete');assert.equal(nextRequest(x.a.journal,x.a.startedAt,x.a.finishedAt).role,'parent_pre');
 assert.throws(()=>nextRequest([x.a.journal[0],x.a.journal[0]],x.a.startedAt,x.a.finishedAt),/journal_scope/);
 const ar=bytes(x.a),jr=journalBytes(x.a.journal),rg=gzipSync(ar),jg=gzipSync(jr),dir=mkdtempSync(join(tmpdir(),'nominal-fixture-'));
 try {const r=join(dir,'result.gz'),j=join(dir,'journal.gz');writeFileSync(r,rg);writeFileSync(j,jg);
 assert.throws(()=>readVerifiedEvidence(r,sha(rg),sha(ar),j,sha(jg),sha(jr)),/fixture_archive_refused/);}
 finally {rmSync(dir,{recursive:true,force:true})}
});
test('private transport independently refuses modified wire, credential echo and arbitrary parent substitution',async()=>{
 let t=t0,reads=0;
 const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',m,{now:()=>t,fetcher:async(_,o)=>{reads++;const q=JSON.parse(o.body);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:q.id===1?'0x2105':event}));}});
 await rpc(wire(1,m.requests[0]));t+=LIMITS.paceMs;await assert.rejects(rpc({...wire(2,m.requests[1]),params:['latest',false]}),/fixed_scope_refused/);assert.equal(reads,1);
 const other=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',m,{now:()=>t,fetcher:async()=>new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'fixture_token'}))});await assert.rejects(other(wire(1,m.requests[0])),/credential_echo_refused/);
 const dir=mkdtempSync(join(tmpdir(),'nominal-lock-')),p=join(dir,'fixture-market-read-exclusive.lock');try{const release=mockExclusiveLock(p);assert.throws(()=>mockExclusiveLock(p),/EEXIST/);release();assert.equal(existsSync(p),false);}finally{rmSync(dir,{recursive:true,force:true});}
});
