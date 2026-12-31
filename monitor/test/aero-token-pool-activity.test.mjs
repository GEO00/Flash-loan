import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {PREFIX,START,END,LIMITS,POOLS,TOPICS,buildManifest,fixedRequests,normalizeRange,summarizeRows,projectJournal,bytes,sha,journalBytes} from '../aero-token-pool-activity.mjs';

const pre=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-v4-event-census-journal.jsonl.gz',import.meta.url))).toString().trimEnd().split('\n').map(JSON.parse);
const header=w=>pre.find(r=>r.role===w).result;
const basic=new Interface(['event Swap(address indexed sender,address indexed to,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out)']);
const cl=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const at='0x'+'11'.repeat(20),recipient='0x'+'22'.repeat(20);
const hash=n=>'0x'+n.toString(16).padStart(64,'0'),hex=n=>'0x'+n.toString(16);
function event(i,vals,patch={}){
 const pool=POOLS[i],abi=pool.factoryRole==='cl'?cl:basic;
 const enc=abi.encodeEventLog('Swap',[at,recipient,...vals]);
 return {address:pool.poolAddress,blockNumber:hex(77556035),blockHash:hash(101),transactionHash:hash(102),transactionIndex:'0x0',logIndex:'0x0',removed:false,...enc,...patch};
}
const basicIn=[10n,0n,0n,90n],clIn=[100n,-1n,2n**96n,0n,0n];
test('Aero activity manifest scope has exactly 105 fixed origins and 100 nonoverlapping combined address/topic ranges',()=>{
 const s=fixedRequests();assert.equal(s.length,105);assert.equal(LIMITS.maxOriginReads,105);assert.equal(LIMITS.minPaceMs,535);
 assert.deepEqual(s.slice(0,3).map(r=>r.role),['chain','first_pre','last_pre']);assert.deepEqual(s.slice(-2).map(r=>r.role),['last_post','first_post']);
 const ranges=s.filter(r=>r.role==='range');assert.equal(ranges.length,100);
 for(const [i,r] of ranges.entries()){assert.equal(r.id,4+i);assert.equal(r.method,'eth_getLogs');assert.deepEqual(r.params[0].address,POOLS.map(p=>p.poolAddress));assert.deepEqual(r.params[0].topics,[TOPICS]);assert.equal(BigInt(r.params[0].fromBlock),77556034n+10n*BigInt(i));assert.equal(BigInt(r.params[0].toBlock),77556043n+10n*BigInt(i));}
 assert.equal(new Set(POOLS.map(p=>p.poolAddress)).size,8);
 const copy=fixedRequests();copy[3].params[0].address.pop();assert.equal(fixedRequests()[3].params[0].address.length,8);
});
test('Aero activity actual manifest cannot be built without actual prior identity frozen and replayed',()=>{
 // Before root freezes the real prerequisite this is closed. Afterward the
 // same test must inspect exact 68-read dependency rather than bypass it.
 const hasPrior=existsSync(new URL('../../docs/evidence/base-2026-12-31-aero-token-pool-identity-result.json.gz',import.meta.url));
 const frozen=!readFileSync(new URL('../aero-token-pool-activity.mjs',import.meta.url),'utf8').includes('const IDENTITY_PIN=null;');
 if(!frozen){assert.throws(()=>buildManifest(),/prior_identity_not_frozen/);return;}
 assert.ok(hasPrior);const m=buildManifest();assert.equal(m.source.priorIdentity.manifestSHA256.length,64);assert.deepEqual(m.requests,fixedRequests());assert.equal(m.executable,false);
});
test('Aero event decoder uses per-address strict ABI and pool-accounting signs; complex Basic/CL directions stay unclassified',()=>{
 const rows=normalizeRange([event(0,basicIn),event(1,clIn,{logIndex:'0x1'}),event(0,[10n,20n,1n,2n],{logIndex:'0x2'}),event(4,[0n,0n,1n,2n],{logIndex:'0x3'}),event(7,[0n,99n,2n**96n,0n,0n],{logIndex:'0x4'})],77556034,77556043);
 assert.equal(rows[0].family,'basic');assert.equal(rows[0].referenceDeltaUnits,'-90');assert.equal(rows[0].direction,'token0_in_token1_out');
 assert.equal(rows[1].family,'cl');assert.equal(rows[1].referenceDeltaUnits,'-1');assert.equal(rows[1].fields.liquidity,'0');
 assert.ok(rows.slice(2).every(r=>r.direction==='unclassified'&&r.referenceDeltaUnits===null));
 const weth=normalizeRange([event(5,basicIn)],77556034,77556043);assert.equal(weth[0].referenceDeltaUnits,'-90');
 const legacy=normalizeRange([event(7,clIn)],77556034,77556043);assert.equal(legacy[0].referenceDeltaUnits,'100'); // USDC token0 for legacy control
});
test('Aero event decoder rejects wrong address/topic, ABI width, removed logs, out-of-range and duplicate identity',()=>{
 const x=event(0,basicIn);
 for(const patch of [{address:POOLS[1].poolAddress},{address:'0x'+'ff'.repeat(20)},{removed:true},{blockHash:'0x'+'0'.repeat(64)},{blockNumber:hex(77556044)},{transactionIndex:'0x00'},{topics:[...x.topics,'0x'+'0'.repeat(64)]},{data:x.data+'00'},{topics:[x.topics[0],'0x'+'ff'.repeat(32),x.topics[2]]}]){
  assert.throws(()=>normalizeRange([{...x,...patch}],77556034,77556043));
 }
 assert.throws(()=>normalizeRange([x,x],77556034,77556043));
 assert.throws(()=>normalizeRange([event(1,[1n,-1n,0n,0n,0n])],77556034,77556043));
});
test('Aero scope summarizes each pool independently and chooses largest magnitude tie by chronology',()=>{
 const rows=normalizeRange([event(0,[100n,0n,0n,400n],{logIndex:'0x2'}),event(0,[0n,400n,100n,0n],{logIndex:'0x1'}),event(1,clIn,{logIndex:'0x3'}),event(0,[1n,1n,1n,1n],{logIndex:'0x4'})],77556034,77556043);
 const s=summarizeRows(rows);assert.equal(s.returnedSwapLogs,4);assert.equal(s.perPool.length,8);
 const r=s.perPool[0];assert.equal(r.returnedSwapLogs,3);assert.equal(r.classifiedSwaps,2);assert.equal(r.unclassifiedSwaps,1);assert.equal(r.referenceAccountingInputCount,1);assert.equal(r.referenceAccountingOutputCount,1);assert.equal(r.selectedAnchor.logIndex,'1');assert.equal(r.selectedAnchor.referenceDeltaUnits,'400');
 assert.equal(s.perPool[4].returnedSwapLogs,0);assert.equal(s.perPool[4].selectedAnchor,null);
});
const start=Date.parse(START)+1000;
function fixture(){
 return fixedRequests().map((s,i)=>({id:s.id,role:s.role,method:s.method,params:s.params,startedAt:new Date(start+i*600).toISOString(),finishedAt:new Date(start+i*600+50).toISOString(),result:s.role==='chain'?'0x2105':s.role==='range'?(i===3?[event(0,basicIn),event(1,clIn,{logIndex:'0x1'})]:[]):header(s.role)}));
}
const project=(j)=>projectJournal(j,new Date(start).toISOString(),j.at(-1)?.finishedAt??new Date(start).toISOString());
test('Aero activity synthetic range journal with historical endpoint headers fully reconciles or withholds every tally',()=>{
 const j=fixture(),r=project(j);assert.equal(r.failure,null);assert.equal(r.gates.rangeEndpointsMatched,true);assert.equal(r.projection.returnedSwapLogs,2);assert.equal(r.projection.completedRangeBlocks,1000);
 const partial=project(j.slice(0,104));assert.equal(partial.gates.rangeEndpointsMatched,false);assert.equal(partial.projection.rawRetainedRangeBlocks,1000);assert.equal(partial.projection.completedRangeBlocks,0);assert.equal(partial.projection.returnedSwapLogs,null);assert.equal(partial.projection.perPool,null);
 const bad=structuredClone(j);bad[104].result.hash=hash(999);const p=project(bad);assert.equal(p.failure.reason,'header_identity_mismatch');assert.equal(p.projection.perPool,null);
});
test('Aero activity scope fails closed after malformed range, inconsistent identities, endpoint bloom or pace violation',()=>{
 const j=fixture();
 const wrong=structuredClone(j.slice(0,4));wrong[3].result[0].address=POOLS[1].poolAddress;assert.equal(project(wrong).failure.reason,'invalid_event_range');
 const inconsistent=structuredClone(j.slice(0,4));inconsistent[3].result[1].transactionHash=hash(999);assert.equal(project(inconsistent).failure.reason,'event_identity_conflict');
 const endpoint=structuredClone(j.slice(0,4));endpoint[3].result=[event(0,basicIn,{blockNumber:hex(77556034),blockHash:hash(100)})];assert.equal(project(endpoint).failure.reason,'event_bloom_mismatch');
 const pace=structuredClone(j.slice(0,2));pace[1].startedAt=new Date(start+200).toISOString();assert.throws(()=>project(pace));
 const wrongRequest=structuredClone(j.slice(0,4));wrongRequest[3].params[0].address.pop();assert.throws(()=>project(wrongRequest));
});
