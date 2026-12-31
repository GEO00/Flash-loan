import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {buildManifest,observe,replay,bytes,sha,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,journalBytes,verifyPriorCandidate,START,LIMITS} from '../candidate-second-cycle-fee-reference.mjs';
import {validateCostScope,mockTransport,readVerifiedEvidence} from '../candidate-second-cycle-fee-reference-runner.mjs';
const j=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-fixed-receipt-census-journal.jsonl.gz',import.meta.url))).toString().trimEnd().split('\n').map(JSON.parse);
const HEADER=j.find(r=>r.role==='pre_header'&&r.params[0]==='0x49d77c5').result;
const m=buildManifest(),t0=Date.parse(START)+1000;
const word=v=>'0x'+BigInt(v).toString(16).padStart(64,'0');
const fixture=s=>{
 if(s.role==='chain')return '0x2105';if(s.method==='eth_getBlockByNumber')return HEADER;
 switch(s.role){
 case 'address_provider':return word(m.addresses.provider);
 case 'price_oracle':return word(m.addresses.oracle);
 case 'base_currency':return word(0);
 case 'currency_unit':return word(100000000);
 case 'weth_price':return word(240000000001n);
 case 'usdc_price':return word(99999999n);
 default:throw Error('unexpected_fixture');
 }
};
async function run({mutate=(s,v)=>v,waitScale=1,clock=t0}={}){
 let t=clock;const calls=[],durable=[];
 const a=await observe(async q=>{calls.push(q);const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});return {kind:'result',result:mutate(s,structuredClone(fixture(s)))};},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);return {a,calls};
}
test('9-read fixed actual receipt-based manifest independently replays exact prior archive and pins second broad-layout candidate block, source oracle sequence, fee and emission',()=>{
 assert.ok(validateCostScope(m));assert.equal(m.requests.length,9);assert.equal(LIMITS.minPaceMs,1190);
 assert.equal(m.receiptReference.receiptGasSubsetWei,'6092679106681');assert.equal(m.receiptReference.receiptOperatorFeeWei,null);
 assert.equal(m.receiptReference.emittedResidualUsdcUnits,'17446');assert.equal(m.receiptReference.fundingTransferUsdcUnits,'700000000000');assert.equal(m.receiptReference.repaymentTransferUsdcUnits,'700000000000');assert.equal(m.receiptReference.forwardedResidualRecipient,'0x95b63e2a90697daa2dc2f720d938f5be103d46b4');assert.deepEqual(m.receiptReference.unknownCustomEmitters,['0x8f905f09c0c1982b7149f35e1d23bd649a65a177','0x423a5755a53055d414dee96a286df06215fadcf7']);assert.equal(m.heads.event.numberHex,'0x49d77c5');
 assert.deepEqual(verifyPriorCandidate(Date.parse(START)),m.receiptReference);assert.throws(()=>verifyPriorCandidate(0),/prior_lock_or_pace/);
 assert.deepEqual(m.requests.map(r=>r.role),['chain','event_pre','address_provider','price_oracle','base_currency','currency_unit','weth_price','usdc_price','event_post']);
 assert.ok(m.requests.filter(r=>r.method==='eth_call').every(r=>r.params[1]===m.heads.event.hash));
 const b=structuredClone(m);b.requests[2].params[0].data='0xdeadbeef';assert.equal(validateCostScope(b),false);
 const c=structuredClone(m);c.requests[6].params[1]=m.heads.event.parentHash;assert.equal(validateCostScope(c),false);
});
test('Fixture-only synthetic mock values compare actual archived residual and fee subset using conservative integer ceil; never inference of all-in profit',async()=>{
 const {a,calls}=await run();assert.equal(calls.length,9);assert.equal(a.status,'fixture_only_oracle_cost_reference');assert.equal(a.fixture,true);assert.equal(a.failure,null);assert.equal(a.projection.reconciledHeads,1);assert.deepEqual(replay(a,m),a);
 const [r]=a.projection.rows;
 const n=6092679106681n*BigInt(r.wethPrice)*1000000n,d=10n**18n*BigInt(r.usdcPrice),ref=(n+d-1n)/d;
 assert.deepEqual(r.conversionAssumedTokenDecimals,{weth:18,usdc:6});assert.equal(a.tokenDecimalsVerified,false);assert.equal(r.originalReceiptGasSubsetReferenceUsdcUnits,String(ref));assert.equal(r.originalReceiptGasSubsetWei,'6092679106681');
 assert.equal(r.emittedResidualMinusFeeSubsetReferenceUsdcUnits,String(17446n-ref));
 for(const k of ['oracleSourceRuntimeVerified','feedFreshnessVerified','operatorFeeKnown','actualRouteGasVerified','costPayerAssociationVerified','privateSubmissionCostKnown','transactionPrestateVerified','historicalPoolIdentityVerified','unknownCustomEmitterSemanticsVerified','permissionlessExecutionVerified','actualAllInCostVerified','settlementVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
});
test('Wrong chain, provider/oracle/USD currency/unit or malformed/nonpositive price stops fixed scope and withholds result',async()=>{
 for(const [id,value,reason] of [[1,'0x1','wrong_chain'],[3,word(0),'provider_binding_mismatch'],[4,word(0),'oracle_binding_mismatch'],[5,word(1),'currency_mismatch'],[6,word(1000000),'unit_mismatch'],[7,word(0),'price_not_positive'],[8,'0x1','abi_invalid']]){
  const {a,calls}=await run({mutate:(s,v)=>s.id===id?value:v});assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.rows,null);assert.equal(a.projection.reconciledHeads,0);
 }
});
test('Historical final header reconstruction required even after all 6 oracle returns; no partial valuation',async()=>{
 const {a,calls}=await run({mutate:(s,v)=>s.role==='event_post'?{...v,gasUsed:'0x0'}:v});
 assert.equal(calls.length,9);assert.equal(a.failure.reason,'header_reconstruction_mismatch');assert.equal(a.projection.rawRetainedOracleReads,6);assert.equal(a.projection.rows,null);assert.equal(a.projectionWithheldWithoutFinalHeader,true);
});
test('Scope mutation, pacing and unknown provider error fail closed; replay detects forged projection',async()=>{
 let calls=0;const bad=structuredClone(m);bad.requests[2].params[0].to=m.addresses.oracle;
 await assert.rejects(observe(async()=>{calls++;},{m:bad,approvedSHA:sha(bytes(bad)),now:()=>t0}),/manifest_scope/);assert.equal(calls,0);
 const early=await run({waitScale:0});assert.equal(early.calls.length,1);assert.equal(early.a.failure.reason,'fixed_acquisition_incomplete');
 const err=await run({mutate:()=>{throw Error('untrusted_sensitive_provider_error')}});assert.equal(err.a.failure.reason,'transport_failed');assert.doesNotMatch(JSON.stringify(err.a),/untrusted_sensitive/);
 const a=structuredClone(early.a);a.projection.rows=[];assert.throws(()=>replay(a,m),/archive_replay_mismatch/);assert.deepEqual(nextRequest(early.a.journal,early.a.startedAt,early.a.finishedAt),m.requests[1]);
});
test('Private transport only accepts immutable fixed schedule and masks credentials including echoed provider errors',async()=>{
 let t=t0,wire=0;
 const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',{...m},{now:()=>t,fetcher:async(_,opts)=>{wire++;const q=JSON.parse(opts.body),s=m.requests[q.id-1];return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:fixture(s)}));}});
 const req=({id,method,params})=>({jsonrpc:'2.0',id,method,params});
 await rpc(req(m.requests[0]));assert.equal(wire,1);t+=LIMITS.paceMs;
 await assert.rejects(rpc({...req(m.requests[1]),method:'eth_call'}),/fixed_scope_refused/);assert.equal(wire,1);
 const bad=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',m,{now:()=>t0,fetcher:async()=>new Response('{"jsonrpc":"2.0","id":1,"result":"fixture_token"}')});
 await assert.rejects(bad(req(m.requests[0])),/credential_echo_refused/);
});
test('Strict JSONRPC envelope and bounded raw oracle ABI',()=>{
 const s=m.requests[0];assert.deepEqual(classifyRpcEnvelope({jsonrpc:'2.0',id:1,result:'0x2105'},s),{kind:'result',result:'0x2105'});
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:'1',result:'0x2105'},s),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(s,{kind:'result',result:'x'.repeat(LIMITS.maxResponseBytes)},new Date(t0).toISOString(),new Date(t0).toISOString()),/response_too_large/);
});

test('Header hash reconstruction alone is insufficient: exact frozen provider transaction ordering also required',async()=>{
 const {a,calls}=await run({mutate:(s,v)=>{if(s.role==='event_post'){[v.transactions[0],v.transactions[1]]=[v.transactions[1],v.transactions[0]]}return v;}});
 assert.equal(calls.length,9);assert.equal(a.failure.reason,'header_transaction_list_mismatch');assert.equal(a.projection.rows,null);
});
test('Digest-correct fixture archive is refused by actual-only reader',async()=>{
 const {a}=await run(),raw=bytes(a),jr=journalBytes(a.journal),rg=gzipSync(raw),jg=gzipSync(jr);
 const dir=mkdtempSync(join(tmpdir(),'candidate-fee-fixture-'));
 try{const rp=join(dir,'result.gz'),jp=join(dir,'journal.gz');writeFileSync(rp,rg);writeFileSync(jp,jg);assert.throws(()=>readVerifiedEvidence(rp,sha(rg),sha(raw),jp,sha(jg),sha(jr)),/fixture_archive_refused/);}
 finally{rmSync(dir,{recursive:true,force:true})}
});
