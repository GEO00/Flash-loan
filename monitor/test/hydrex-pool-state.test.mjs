import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {join} from 'node:path';
import {START,END,LIMITS,buildManifest,observe,replay,bytes,sha,journalBytes,nextRequest,classifyRpcEnvelope,normalizeJournalEntry} from '../hydrex-pool-state.mjs';
const prior=JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-hydrex-registry-identity-result.json.gz',import.meta.url))));
const header=prior.journal.find(r=>r.role==='pre_header').result;
const ABI=new Interface(['function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function globalState() view returns(uint160,int24,uint16,uint8,uint16,bool)','function liquidity() view returns(uint128)','function tickSpacing() view returns(int24)','function plugin() view returns(address)','function getReserves() view returns(uint128,uint128)']);
const getters={factory:'factory',token0:'token0',token1:'token1',global_state:'globalState',liquidity:'liquidity',tick_spacing:'tickSpacing',plugin:'plugin',stored_reserves:'getReserves'};
const zero='0x'+'0'.repeat(40),opaquePlugin='0x'+'9'.repeat(40),t0=Date.parse(START)+1000;
function fixture(s,m,codes={}){
 const p=m.pools.find(p=>p.pairId===s.pairId);
 switch(s.role){
 case 'chain':return '0x2105';
 case 'pre_header':case 'post_header':return header;
 case 'pool_code':return codes[s.pairId]??'0x6000';
 case 'factory':case 'token0':case 'token1':return ABI.encodeFunctionResult(getters[s.role],[p[s.role]]);
 case 'global_state':return ABI.encodeFunctionResult('globalState',[2n**96n,-1,100,129,10,true]);
 case 'liquidity':return ABI.encodeFunctionResult('liquidity',[p.pairId==='weth_usdc'?0:2n**127n]);
 case 'tick_spacing':return ABI.encodeFunctionResult('tickSpacing',[60]);
 case 'plugin':return ABI.encodeFunctionResult('plugin',[p.pairId==='weth_usdc'?zero:opaquePlugin]);
 case 'stored_reserves':return ABI.encodeFunctionResult('getReserves',[0,2n**128n-1n]);
 default:throw Error('fixture_unexpected');
 }
}
async function run({codes={},mutate=(s,v)=>v,start=t0,waitScale=1}={}){
 const m=buildManifest(),calls=[],durable=[];let t=start;
 const a=await observe(async q=>{
  const s=m.requests[q.id-1];assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(q);
  return {kind:'result',result:mutate(s,structuredClone(fixture(s,m,codes)))};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);return {a,m,calls};
}
test('Hydrex fixed 30-read stage runs all pool code checks before any of 24 source ABI getter reads',()=>{
 const m=buildManifest();assert.equal(LIMITS.minPaceMs,535);assert.equal(m.limits.maxOriginReads,30);assert.equal(m.head.number,'77557033');assert.equal(m.pools.length,3);
 assert.deepEqual(m.requests.slice(0,5).map(x=>x.role),['chain','pre_header','pool_code','pool_code','pool_code']);
 assert.equal(m.requests.at(-1).role,'post_header');
 for(const [i,p] of m.pools.entries()){
  assert.deepEqual(m.requests[2+i].params,[p.address,m.head.hash]);const rows=m.requests.filter(x=>x.pairId===p.pairId&&x.method==='eth_call');
  assert.deepEqual(rows.map(r=>r.role),Object.keys(getters));
  for(const r of rows){assert.deepEqual(r.params,[{to:p.address,data:ABI.encodeFunctionData(getters[r.role],[])},m.head.hash]);}
 }
 assert.deepEqual(m.pools.map(p=>p.address),prior.projection.pairs.map(p=>p.address));
 assert.ok(m.requests.every(r=>!JSON.stringify(r.params).includes('0x'+opaquePlugin.slice(2))));
 m.pools[0].address=zero;assert.notEqual(buildManifest().pools[0].address,zero);
});
test('Hydrex wrong chain, wrong preheader or bad first pool runtime fail before any getter and preserve null projection',async()=>{
 for(const [id,raw,reason] of [[1,'0x1','wrong_chain'],[2,{...header,hash:'0x'+'0'.repeat(64)},'header_identity_mismatch'],[3,'0x','runtime_invalid'],[3,'0x6000','archive_runtime_mismatch']]){
  const {a,m,calls}=await run({mutate:(s,v)=>s.id===id?raw:v});
  assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.rawRetainedGetterReads,0);assert.equal(a.projection.rows,null);assert.equal(a.projection.reconciledPools,0);
  assert.equal(a.projectionWithheldWithoutPostHeader,true);assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);assert.deepEqual(replay(a,m),a);
 }
});
test('Hydrex altered manifest, stale window and early pacing refuse additional network calls in mock',async()=>{
 let calls=0;const m=buildManifest();m.requests[3].params[0]=opaquePlugin;
 await assert.rejects(observe(async()=>{calls++;},{m,approvedSHA:sha(bytes(m)),now:()=>t0}),/manifest_scope/);
 const good=buildManifest();
 await assert.rejects(observe(async()=>{calls++;},{m:good,approvedSHA:sha(bytes(good)),now:()=>Date.parse(END)}),/start_window_closed/);assert.equal(calls,0);
 const r=await run({waitScale:0});assert.equal(r.calls.length,1);assert.equal(r.a.failure.reason,'fixed_acquisition_incomplete');assert.equal(r.a.projection.rows,null);
});
test('Hydrex receipt mutation and partial-summary mutation fail replay',async()=>{
 const {a,m}=await run();
 const b=structuredClone(a);b.projection.rows=[];assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
 const c=structuredClone(a);c.journal[0].method='eth_getCode';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,m),/journal_scope/);
 const d=structuredClone(a);d.journal.push({...d.journal.at(-1),id:4});d.journalSHA256=sha(journalBytes(d.journal));assert.throws(()=>replay(d,m),/journal_scope/);
});
test('Hydrex transport envelope and response cap reject malformed results, no raw error detail',async()=>{
 const s=buildManifest().requests[0];
 assert.deepEqual(classifyRpcEnvelope({jsonrpc:'2.0',id:1,result:'0x2105'},s),{kind:'result',result:'0x2105'});
 assert.throws(()=>classifyRpcEnvelope({jsonrpc:'2.0',id:1,error:{code:-1}},s),/provider_rpc_error/);
 assert.throws(()=>normalizeJournalEntry(s,{kind:'result',result:'x'.repeat(LIMITS.maxResponseBytes)},new Date(t0).toISOString(),new Date(t0).toISOString()),/response_too_large/);
 const {a}=await run({mutate:()=>{throw Error('opaque_error_body')}});assert.equal(a.failure.reason,'transport_failed');assert.doesNotMatch(JSON.stringify(a),/opaque_error_body/);
});
// Optional separately retrieved static public verifier bytes, no chain/state
// results in the fixture or committed implementation/source copies.
if(process.env.FLASH_HYDREX_POOL_REFERENCE_DIR){
 const dir=process.env.FLASH_HYDREX_POOL_REFERENCE_DIR,w=JSON.parse(readFileSync(new URL('../../docs/evidence/HYDREX_POOL_SOURCE_REFERENCE.json',import.meta.url))),codes={};
 const m=buildManifest();
 for(const p of m.pools){
  const b=readFileSync(join(dir,p.pairId+'.json')),v=w.pools.find(x=>x.address===p.address);assert.equal(sha(b),v.archive.responseSha256);
  codes[p.pairId]=JSON.parse(b).runtimeBytecode.onchainBytecode;
 }
 test('Hydrex full synthetic state replay using actual static verifier archives, zero liquidity and opaque plugin preserved without calls to plugin',async()=>{
  const {a,m,calls}=await run({codes});assert.equal(calls.length,30);assert.equal(a.status,'observed_historical_pool_state_only');assert.equal(a.failure,null);assert.equal(a.projection.reconciledPools,3);assert.equal(a.projection.rawRetainedGetterReads,24);
  assert.equal(a.gates.matchedPoolRuntimeCount,3);assert.equal(a.gates.verifiedIdentityCount,3);assert.deepEqual(replay(a,m),a);
  const [p,q]=a.projection.rows;assert.equal(p.activeLiquidity,'0');assert.equal(p.pluginAddress,zero);assert.equal(q.pluginAddress,opaquePlugin);assert.deepEqual(p.storedReserves,{reserve0:'0',reserve1:String(2n**128n-1n)});assert.equal(q.activeLiquidity,String(2n**127n));
  assert.deepEqual(p.globalState,{sqrtPriceX96:String(2n**96n),tick:-1,lastFeePips:100,pluginConfig:129,communityFeeRaw:10,unlocked:true});
  assert.ok(m.requests.every(r=>!JSON.stringify(r.params).includes(opaquePlugin)));
  for(const flag of ['sourceBytecodeEquivalence','tokenBehaviorVerified','pluginRuntimeVerified','pluginConfigurationIndependentlyVerified','feeContextVerified','tokenHoldingsVerified','tradableDepthVerified','currentVerified','quoteAttempted','candidateEligible','executable'])assert.equal(a[flag],false);
 });
 test('Hydrex bad second/third immutables or runtime checks stop before FIRST getter',async()=>{
  const flip=(v,n)=>v.slice(0,2+2*n)+(v[2+2*n]==='0'?'1':'0')+v.slice(2+2*n+1);
  for(const [id,off,reason] of [[4,2192,'pool_immutable_mismatch'],[5,596,'pool_immutable_mismatch'],[5,2334,'pool_immutable_mismatch'],[5,0,'archive_runtime_mismatch']]){
   const {a,calls}=await run({codes,mutate:(s,v)=>s.id===id?flip(v,off):v});
   assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.rawRetainedGetterReads,0);assert.equal(a.projection.rows,null);
  }
 });
 test('Hydrex correct canonical getter decoding forbids identity mismatches and malformed state/boolean/sign extension',async()=>{
  const invalidBool=ABI.encodeFunctionResult('globalState',[2n**96n,-1,100,129,10,true]).slice(0,-1)+'2';
  const invalidTick=ABI.encodeFunctionResult('tickSpacing',[60]).replace(/^0x0/,'0x1');
  for(const [id,raw,reason] of [[6,ABI.encodeFunctionResult('factory',[zero]),'pool_factory_mismatch'],[7,ABI.encodeFunctionResult('token0',[zero]),'pool_token_mismatch'],[9,invalidBool,'abi_invalid'],[11,invalidTick,'abi_invalid']]){
   const {a,calls}=await run({codes,mutate:(s,v)=>s.id===id?raw:v});assert.equal(calls.length,id);assert.equal(a.failure.reason,reason);assert.equal(a.projection.rows,null);
  }
 });
 test('Hydrex missing final canonical header withholds every raw state row even after 24 getter responses',async()=>{
  const {a,calls}=await run({codes,mutate:(s,v)=>s.role==='post_header'?{...v,gasUsed:'0x0'}:v});
  assert.equal(calls.length,30);assert.equal(a.failure.reason,'header_reconstruction_mismatch');assert.equal(a.projection.rawRetainedGetterReads,24);assert.equal(a.projection.rows,null);assert.equal(a.projection.reconciledPools,0);
 });
}
