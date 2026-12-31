import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface,encodeBytes32String} from 'ethers';
import {START,END,buildManifest,observe,replay,sha,bytes,journalBytes,nextRequest,mapRawOverride} from '../aero-token-basic-fee-aware.mjs';
import {AERO_ABI} from '../aero-cbbtc-cross-venue-plan.mjs';
import {volatileInputArithmetic} from '../aero-volatile-arithmetic.mjs';
const load=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url))));
const prior=load('base-2026-12-31-aero-token-pool-identity-result.json.gz'),basic=load('base-2026-12-31-aero-basic-identity-stage-b-result.json.gz');
const historicalHeader=prior.journal.find(x=>x.role==='pre_header').result;
const ABI=new Interface(['function getPool(address,address) view returns(address)','function isPool(address) view returns(bool)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function POOL_TYPE() view returns(bytes32)','function targetToFactory(address) view returns(address)','function factoryRegistry() view returns(address)','function isPaused() view returns(bool)','function defaultFee() view returns(uint256)','function MAX_FEE() view returns(uint256)','function feeModule() view returns(address)','function feeModuleGasLimit() view returns(uint32)','function discountRegistry() view returns(address)','function mevTaxModule() view returns(address)','function mevTaxModuleGasLimit() view returns(uint32)','function metadata() view returns(uint256,uint256,uint256,uint256,address,address)','function getReserves() view returns(uint256,uint256,uint256)','function balanceOf(address) view returns(uint256)','function customFee(address) view returns(uint24)']);
const ZERO='0x'+'0'.repeat(40),word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const overrides={aero_usdc_volatile:31n,aero_weth_volatile:420n,weth_usdc_volatile:0n};
function fixture(m,s,{empty=false,thin=false}={}){
 const x=m.pools.find(p=>p.poolId===s.poolId);
 const scale=address=>10n**BigInt(m.tokens.find(t=>t.address===address).decimals);
 const factor=thin?100n:1000000n; const reserves=x?[scale(x.token0)*factor,scale(x.token1)*factor]:null;
 const fee=x&&x.quoteEligible?mapRawOverride(overrides[x.poolId],30n):null;
 if(empty&&x?.poolId==='aero_weth_volatile')reserves.fill(0n);
 switch(s.role){
 case 'chain':return '0x2105';
 case 'pre_header':case 'post_header':return historicalHeader;
 case 'control_code':return x.expectedClone;
 case 'control_lookup':return ABI.encodeFunctionResult(s.fn,[x.address]);
 case 'control_membership':return ABI.encodeFunctionResult(s.fn,[true]);
 case 'control_factory':case 'registry_membership':return ABI.encodeFunctionResult(s.fn,[x.factoryAddress]);
 case 'control_token0':return ABI.encodeFunctionResult(s.fn,[x.token0]);
 case 'control_token1':return ABI.encodeFunctionResult(s.fn,[x.token1]);
 case 'control_pool_type':return encodeBytes32String('V2_VOLATILE');
 case 'metaquoter_registry':return ABI.encodeFunctionResult(s.fn,[m.contracts.registry]);
 case 'metadata':return ABI.encodeFunctionResult(s.fn,[scale(x.token0),scale(x.token1),...reserves,x.token0,x.token1]);
 case 'reserves':return ABI.encodeFunctionResult(s.fn,[...reserves,BigInt(m.head.timestamp)]);
 case 'balance0':return word(reserves[0]);
 case 'balance1':return word(reserves[1]);
 case 'raw_override':return word(overrides[x.poolId]);
 case 'base_fee':return AERO_ABI.encodeFunctionResult(s.fn,[fee]);
 case 'direct_fee':case 'metaquoter_fee':return AERO_ABI.encodeFunctionResult(s.fn,[fee,0,false]);
 case 'base_quote':case 'total_quote':case 'metaquoter_quote':{
  const v=volatileInputArithmetic({reserve0:reserves[0],reserve1:reserves[1],tokenInIndex:s.tokenIn===x.token0?0:1,grossInput:BigInt(s.inputUnits),feeBps:fee});
  return AERO_ABI.encodeFunctionResult(s.fn,[v.formulaOutputUnits]);
 }
 }
 if(s.role.startsWith('config_'))return ABI.encodeFunctionResult(s.fn,[m.expectedFactoryConfig[s.fn]]);
 if(s.role.startsWith('code_')){const d=m.dependencies.find(x=>x.address===s.params[0]);return basic.journal.find(r=>r.id===d.priorReceiptId).result}
 throw Error('unknown fixture');
}
// The callback independently captures exact requests generated from previous
// artificial receipts. Mock quotes are synthetic math, never market data.
async function run({mutate=(s,v)=>v,empty=false,thin=false,start=Date.parse(START)+1000,stopAfter=null}={}){
 const m=buildManifest(),calls=[],j=[];let t=start;
 const a=await observe(async q=>{
  const s=nextRequest(j,new Date(start).toISOString(),new Date(t).toISOString());assert.deepEqual(q,{jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});calls.push(s);
  if(stopAfter&&q.id===stopAfter)throw Object.assign(Error('HTTP fail'),{safeCode:'http_429'});
  return {kind:'result',result:mutate(s,structuredClone(fixture(m,s,{empty,thin})),ms=>{t+=ms})};
 },{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms},onJournal:r=>j.push(r),fixture:true});
 return {a,m,calls};
}
test('manifest preserves 46 fixed pre-gates, 3 volatile route pools + reserve-only stable, 2 sizes and 2 directions',()=>{
 const m=buildManifest();assert.equal(m.fixedPreQuoteRequests.length,46);assert.equal(m.limits.maxOriginReads,119);assert.equal(m.rows.length,4);assert.equal(m.pools.length,4);
 assert.equal(m.pools.filter(x=>!x.quoteEligible).length,1);assert.equal(m.quoteContext.maxContexts,12);assert.deepEqual(m.rows.map(r=>r.principalUnits),['10000000','10000000','1000000000','1000000000']);
 assert.ok(m.rows.every(r=>r.poolIds.every(id=>m.pools.find(x=>x.poolId===id).quoteEligible)));
 assert.equal(m.modeledCosts.loanFeeBps,'5');assert.equal(m.actualExecutionGasUsdcUnits,null);assert.equal(m.loanAvailability,'unknown');
});
test('complete 119-read synthetic fixture, independently reconstructed chained inputs, six-context parity, no actual net',async()=>{
 const {a,m,calls}=await run();assert.equal(a.failure,null);assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.requests,119);assert.equal(a.status,'observed_conditional_historical_triangles');assert.equal(a.projection.quotedRows,4);assert.equal(a.projection.reconciledContexts,12);assert.equal(a.projection.rawRetainedQuoteReads,72);
 const q=calls.slice(46,-1);assert.equal(q.length,72);
 for(const row of a.projection.rows){
  assert.equal(row.legs.length,3);assert.equal(row.legs[0].inputUnits,row.principalUnits);assert.equal(row.legs[1].inputUnits,row.legs[0].amountOutUnits);assert.equal(row.legs[2].inputUnits,row.legs[1].amountOutUnits);assert.equal(row.returnedUnits,row.legs[2].amountOutUnits);
  for(const leg of row.legs){assert.equal(leg.receiptIds.length,6);assert.equal(leg.rawOverride,String(overrides[leg.poolId]));assert.equal(leg.baseFeeBps,String(mapRawOverride(overrides[leg.poolId],30n)));assert.equal(leg.mappedBaseFeeBps,leg.totalFeeBps);const specs=q.filter(x=>leg.receiptIds.includes(x.id));assert.equal(specs.length,6);assert.ok(specs.every(x=>x.inputUnits===leg.inputUnits&&x.poolId===leg.poolId));assert.deepEqual(specs.map(x=>x.params[0].from??null),[null,null,null,ZERO,ZERO,ZERO]);}
  assert.equal(BigInt(row.grossConditionalUsdcUnits),BigInt(row.returnedUnits)-BigInt(row.principalUnits));
 }
 assert.equal(a.candidateEligible,false);assert.equal(a.atomicSettlementVerified,false);assert.equal(a.actualExecutionGasUsdcUnits,null);assert.deepEqual(replay(a,m),a);
 const b=structuredClone(a);b.projection.rows[0].grossConditionalUsdcUnits='123';assert.throws(()=>replay(b,m),/archive_replay_mismatch/);
});
test('empty verified volatile reserve state abstains from all quotes, four unavailable rows and final header',async()=>{
 const {a,calls}=await run({empty:true});assert.equal(a.failure,null);assert.equal(a.status,'observed_state_only');assert.equal(a.requests,47);assert.equal(a.projection.quotedRows,0);assert.equal(a.projection.unavailableRows,4);assert.equal(a.projection.rawRetainedQuoteReads,0);assert.ok(a.projection.rows.every(x=>x.status==='unavailable_state'&&x.returnedUnits===null));assert.equal(calls.at(-1).role,'post_header');
});
test('factory or control identity drift, context fee mismatch, output parity mismatch stop and withhold all public rows',async()=>{
 const cases=[['raw_override',word(301),'raw_override_mismatch'],['raw_override',word(421),'raw_override_mismatch'],['direct_fee',AERO_ABI.encodeFunctionResult('getFee',[31,1,false]),'fee_context_mismatch'],['direct_fee',AERO_ABI.encodeFunctionResult('getFee',[31,0,true]),'fee_context_mismatch'],['config_defaultFee',word(31),'factory_config_mismatch'],['control_code','0x6000','control_identity_mismatch'],['direct_fee',AERO_ABI.encodeFunctionResult('getFee',[30,0,false]),'fee_context_mismatch'],['total_quote',word(1),'quote_parity_mismatch']];
 for(const [role,value,reason] of cases){const {a,calls}=await run({mutate:(s,v)=>s.role===role?value:v});assert.equal(calls.at(-1).role,role);assert.equal(a.failure.reason,reason);assert.equal(a.projection.pools,null);assert.equal(a.projection.quotedRows,null);assert.ok(a.projection.rows.every(r=>r.grossConditionalUsdcUnits===null));}
});
test('provider failure and post-header mismatch withhold all economic claims, retain raw exact receipts and reject replay mutation',async()=>{
 const {a}=await run({stopAfter:47});assert.equal(a.failure.reason,'http_429');assert.equal(a.requests,47);assert.equal(a.projection.quotedRows,null);
 const {a:b,m}=await run({mutate:(s,v)=>s.role==='post_header'?{...v,timestamp:'0x0'}:v});assert.equal(b.requests,119);assert.equal(b.projection.rawRetainedQuoteReads,72);assert.equal(b.projection.quotedRows,null);assert.deepEqual(replay(b,m),b);
 const c=structuredClone(b);c.journal[47].params[0].data='0x';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,m),/journal_scope/);
});
test('per-call timeout and absolute UTC cutoff refuse nominal success',async()=>{
 const {a,m}=await run({mutate:(s,v,advance)=>{if(s.id===1)advance(12001);return v}});assert.equal(a.failure.reason,'transport_time_budget');assert.equal(a.requests,1);
 const b=structuredClone(a);delete b.journal[0].error;b.journal[0].result='0x2105';b.journalSHA256=sha(journalBytes(b.journal));assert.throws(()=>replay(b,m),/journal_success_time_budget/);
 const c=await run({start:Date.parse(END)-10,mutate:(s,v,advance)=>{advance(10);return v}});assert.equal(c.a.failure.reason,'transport_time_budget');
});

test('source-defined raw override boundaries and fixed amount-share guard',async()=>{assert.deepEqual([0n,1n,31n,300n,420n].map(x=>mapRawOverride(x,30n)),[30n,1n,31n,300n,0n]);for(const x of [-1n,301n,419n,421n,1001n])assert.throws(()=>mapRawOverride(x,30n),/raw_override_mismatch/);const {a}=await run({thin:true});assert.equal(a.failure,null);assert.equal(a.projection.quotedRows,2);assert.equal(a.projection.unavailableRows,2);assert.ok(a.projection.rows.slice(2).every(x=>x.reason==='arithmetic_zero_output_or_input_share_limit'));});
