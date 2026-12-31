import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildManifest,observe,replay,bytes,sha,journalBytes,nextRequest,normalizeJournalEntry,classifyRpcEnvelope,START,END,LIMITS} from '../v4-published-cost-reference.mjs';
import {validateCostScope,mockTransport,verifyPositivePrecedingQuotes} from '../v4-published-cost-reference-runner.mjs';
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-published-cycle-state-result.json.gz',import.meta.url))));
const HEADERS=Object.fromEntries(['parent','event'].map(k=>[k,prior.journal.find(r=>r.role===k+'_pre').result]));
let m=buildManifest();const t0=Date.parse(START)+1000;
const word=v=>'0x'+BigInt(v).toString(16).padStart(64,'0');
const fixture=s=>{
 if(s.role==='chain')return '0x2105';if(s.method==='eth_getBlockByNumber')return HEADERS[s.role.split('_')[0]];
 switch(s.role){
 case 'address_provider':return word(m.addresses.provider);
 case 'price_oracle':return word(m.addresses.oracle);
 case 'base_currency':return word(0);
 case 'currency_unit':return word(100000000);
 case 'weth_price':return word(s.headRole==='parent'?240000000001n:260000000001n);
 case 'usdc_price':return word(s.headRole==='parent'?99999999n:100000001n);
 default:throw Error('unexpected_fixture');
 }
};
async function run({mutate=(s,v)=>v,waitScale=1,clock=t0}={}){
 let t=clock;const calls=[],durable=[];
 const a=await observe(async q=>{calls.push(q);const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});return {kind:'result',result:mutate(s,structuredClone(fixture(s)))};},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);return {a,calls};
}
test('17-read exact source-bound manifest, distinct parent/event USD oracle bindings and original receipt fee-subset only',()=>{
 assert.ok(validateCostScope(m));assert.equal(m.requests.length,17);assert.equal(LIMITS.minPaceMs,535);
 assert.equal(m.receiptReference.receiptGasSubsetWei,'367961741176');assert.equal(m.receiptReference.receiptOperatorFeeWei,null);
 assert.equal(m.heads.parent.numberHex,'0x1db0b86');assert.equal(m.heads.event.numberHex,'0x1db0b87');
 assert.deepEqual(m.requests.map(r=>r.role),['chain','parent_pre','event_pre',...Array.from({length:2},()=>['address_provider','price_oracle','base_currency','currency_unit','weth_price','usdc_price']).flat(),'parent_post','event_post']);
 assert.ok(m.requests.filter(r=>r.method==='eth_call').every(r=>r.params[1]===m.heads[r.headRole].hash));
 const b=structuredClone(m);b.requests[3].params[0].data='0xdeadbeef';assert.equal(validateCostScope(b),false);
 const c=structuredClone(m);c.requests[9].params[1]=m.heads.parent.hash;assert.equal(validateCostScope(c),false);
});
test('Full synthetic mock transport uses exact original subset and conservative integer ceil under each distinct price ratio',async()=>{
 const {a,calls}=await run();assert.equal(calls.length,17);assert.equal(a.status,'observed_historical_oracle_cost_reference_only');assert.equal(a.failure,null);assert.equal(a.projection.reconciledHeads,2);assert.deepEqual(replay(a,m),a);
 const [p,e]=a.projection.rows;
 for(const r of [p,e]){const n=367961741176n*BigInt(r.wethPrice)*1000000n,d=10n**18n*BigInt(r.usdcPrice);assert.equal(r.originalReceiptGasSubsetReferenceUsdcUnits,String((n+d-1n)/d));assert.equal(r.originalReceiptGasSubsetWei,'367961741176');}
 assert.notEqual(p.originalReceiptGasSubsetReferenceUsdcUnits,e.originalReceiptGasSubsetReferenceUsdcUnits);
 for(const k of ['oracleSourceRuntimeVerified','feedFreshnessVerified','operatorFeeKnown','actualRouteGasVerified','actualAllInCostVerified','settlementVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
});
test('Wrong provider/oracle/USD currency/unit or malformed/nonpositive price stops fixed scope and withholds both heads',async()=>{
 for(const [id,value,reason] of [[4,word(0),'provider_binding_mismatch'],[5,word(0),'oracle_binding_mismatch'],[6,word(1),'currency_mismatch'],[7,word(1000000),'unit_mismatch'],[8,word(0),'price_not_positive'],[9,'0x1','abi_invalid']]){
  const {a,calls}=await run({mutate:(s,v)=>s.id===id?value:v});assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.rows,null);assert.equal(a.projection.reconciledHeads,0);
 }
});
test('Separate historical final header reconstruction required even after all 12 oracle returns; no partial values',async()=>{
 const {a,calls}=await run({mutate:(s,v)=>s.role==='event_post'?{...v,gasUsed:'0x0'}:v});
 assert.equal(calls.length,17);assert.equal(a.failure.reason,'header_reconstruction_mismatch');assert.equal(a.projection.rawRetainedOracleReads,12);assert.equal(a.projection.rows,null);assert.equal(a.projectionWithheldWithoutBothHeaders,true);
});
test('Scope mutation, pacing and unknown provider error fail closed; replay detects forged projection',async()=>{
 let calls=0;const bad=structuredClone(m);bad.requests[3].params[0].to=m.addresses.oracle;
 await assert.rejects(observe(async()=>{calls++;},{m:bad,approvedSHA:sha(bytes(bad)),now:()=>t0}),/manifest_scope/);assert.equal(calls,0);
 const early=await run({waitScale:0});assert.equal(early.calls.length,1);assert.equal(early.a.failure.reason,'fixed_acquisition_incomplete');
 const err=await run({mutate:()=>{throw Error('untrusted_sensitive_provider_error')}});assert.equal(err.a.failure.reason,'transport_failed');assert.doesNotMatch(JSON.stringify(err.a),/untrusted_sensitive/);
 const a=structuredClone(early.a);a.projection.rows=[];assert.throws(()=>replay(a,m),/archive_replay_mismatch/);assert.deepEqual(nextRequest(early.a.journal,early.a.startedAt,early.a.finishedAt),early.a.failure.reason==='fixed_acquisition_incomplete'?m.requests[1]:null);
});
test('Production positive quote gate cannot acquire from absent or stale fixture; mock transport only accepts manifest scope',async()=>{
 assert.throws(()=>verifyPositivePrecedingQuotes(0));
 let t=t0,wire=0;
 const rpc=mockTransport('https://base-mainnet.g.alchemy.com/v2/fixture_token',{...m},{now:()=>t,fetcher:async(_,opts)=>{wire++;const q=JSON.parse(opts.body),s=m.requests[q.id-1];return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:fixture(s)}));}});
 const req=({id,method,params})=>({jsonrpc:'2.0',id,method,params});
 await rpc(req(m.requests[0]));assert.equal(wire,1);t+=LIMITS.paceMs;
 await assert.rejects(rpc({...req(m.requests[1]),method:'eth_call'}),/fixed_scope_refused/);assert.equal(wire,1);
});
test('Strict JSONRPC envelopes and bounded canonical oracle ABI decoding',()=>{
 const s=m.requests[0];assert.deepEqual(classifyRpcEnvelope({jsonrpc:'2.0',id:1,result:'0x2105'},s),{kind:'result',result:'0x2105'});
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:'1',result:'0x2105'},s),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(s,{kind:'result',result:'x'.repeat(LIMITS.maxResponseBytes)},new Date(t0).toISOString(),new Date(t0).toISOString()),/response_too_large/);
});
test('Root-pinned actual positive quote archive independently replays before cost acquisition',()=>{
 const q=verifyPositivePrecedingQuotes(Date.parse(START));
 assert.equal(q.manifestSHA256,'086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f');
 assert.equal(q.requests,45);assert.equal(q.positiveGrossRows,7);
 assert.equal(q.finishedAt,'2026-12-31T10:58:38.301Z');
});
