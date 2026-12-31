import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {comparePinnedWethAmountRows,createWethAmountShadowCoordinator} from '../v3-weth-amount-only-profile.mjs';
import {readArchive} from '../v3-shock-stream.mjs';
const root=new URL('../../docs/evidence/',import.meta.url);
const pre=JSON.parse(readFileSync(new URL('base-2026-12-31-v3-weth-two-pool-aggregate-declaration.json',root)));
const pinnedRows=await comparePinnedWethAmountRows();
const returned=['9995039','9992770','998556349','998330185'];
function falseFlags(x){for(const k of ['candidateEligible','executable','currentVerified','providerCompletenessProven','sourceBytecodeEquivalence','actualSettlementVerified','transportOriginVerified','networkAuthorized'])assert.equal(x[k],false,k);}

test('actual four historical fixed rows, eight exact raw legs and prices/tick crossings',()=>{
  assert.equal(pinnedRows.sourceType,'actual_pinned_historical_amount_arithmetic_comparison_only');
  assert.equal(pinnedRows.exactRows,4);assert.equal(pinnedRows.exactLegs,8);
  assert.deepEqual(pinnedRows.rows.map(r=>r.returnedUnits),returned);
  assert.deepEqual(pinnedRows.rows.map(r=>r.grossUsdcUnits),['-4961','-7230','-1443651','-1669815']);
  for(const r of pinnedRows.rows){assert.equal(r.estimatedNetUsdcUnits,null);falseFlags(r);assert.equal(r.legs.length,2);assert.equal(r.legs[0].amountOutUnits,r.legs[1].amountInUnits);}
  falseFlags(pinnedRows);
});

// Explicit fixture. Rebound log hint and aggregate wrappers made from PRIOR
// archived direct getter bytes, NOT real live source or acquisition proof.
const streams=readArchive(new URL('base-2026-12-31-v3-shock-stream-result.json.gz',root),'9b1645f4d579440614d7c0fc5f64c198ccd9f660b61e718bd8c590a92ff0191c');
const log=streams.projection.logs.find(r=>r.afterBothAcknowledged&&!r.duplicate&&pre.pools.includes(r.address)&&r.kind==='Swap').rawLog;
const hint={...log,blockHash:pre.head.hash,blockNumber:'0x'+BigInt(pre.head.number).toString(16)};
const rows=['v3-dual-state-state','v3-fee500-state-state','v3-multipool-state-state','v3-12pool-direct','v3-temporal-spot-aggregate'].flatMap(n=>gunzipSync(readFileSync(new URL('base-2026-12-31-'+n+'-journal.jsonl.gz',root))).toString('utf8').trim().split('\n').map(JSON.parse));
const header=rows.find(r=>r.method==='eth_getBlockByNumber'&&r.result?.hash===pre.head.hash).result;
const aggregate=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const getters=new Interface(['function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])']);
function response(req,{emptyNeighborhood=false}={}){
 if(req.method==='eth_getCode')return rows.find(r=>r.method==='eth_getCode'&&r.params[1]===pre.head.hash&&r.params[0].toLowerCase()===req.params[0].toLowerCase()).result;
 if(req.method==='eth_getBlockByNumber')return header;
 const [children]=aggregate.decodeFunctionData('multicall',req.params[0].data);
 return aggregate.encodeFunctionResult('multicall',[BigInt(pre.head.number),children.map(x=>{
   let raw=rows.find(r=>r.method==='eth_call'&&r.params?.[1]===pre.head.hash&&r.params[0].to.toLowerCase()===x.target.toLowerCase()&&r.params[0].data===x.callData).result;
   if(emptyNeighborhood){const sel=x.callData.slice(0,10);
     if(sel===getters.getFunction('liquidity').selector)raw=getters.encodeFunctionResult('liquidity',[1000000000000000n]);
     if(sel===getters.getFunction('tickBitmap').selector)raw=getters.encodeFunctionResult('tickBitmap',[0n]);
     if(sel===getters.getFunction('getPopulatedTicksInWord').selector)raw=getters.encodeFunctionResult('getPopulatedTicksInWord',[[]]);
   }
   return [true,1000n,raw];
 })]);
}
function init(){
 const c=createWethAmountShadowCoordinator({startedWallMs:pre.head.timestampSeconds*1000});
 c.start(0);c.controlAck('chain','0x2105',1);c.subscriptions(2);c.controlAck('heads','0xaa',3);c.controlAck('logs','0xbb',4);c.ingestHead(header,5);c.ingestLog(hint,6);return c;
}
function complete(c,options={}){
 for(const r of c.nextReads(7))c.response(r.id,response(r,options),8);
 const a=c.nextReads(9)[0];c.response(a.id,response(a,options),10);
 const b=c.nextReads(11)[0];c.response(b.id,response(b,options),12);
 assert.equal(c.state().attempts[0].stateSnapshots?.length,2);
 return c;
}
const quote=(c,time=13,extra={})=>c.quoteCurrent({slot:1,expectedHead:pre.head,elapsedMs:time,...extra});
test('fixture complete coordinator values permit offline numerical rows only, before completion withheld',()=>{
 const c=init();assert.equal(quote(c,6).status,'withheld');complete(c);
 const q=quote(c);assert.equal(q.sourceType,'offline_caller_messages_only');assert.equal(q.status,'offline_amount_model_only');assert.deepEqual(q.rows.map(r=>r.returnedUnits),returned);falseFlags(q);
 assert.equal(c.state().origins,11);assert.deepEqual(c.state().attempts[0].arithmeticRows,[]);
 assert.equal(quote(c,14,{snapshots:c.state().attempts[0].stateSnapshots}).reason,'unexpected_shadow_quote_fields');
});
test('stale age, superseded identity, incomplete and transport loss all withhold',()=>{
 for(const reason of ['age','head','loss','teardown']){
  const c=complete(init());
  if(reason==='loss')c.markTransportLost(13);
  if(reason==='teardown')c.teardown(13);
  const q=quote(c,reason==='age'?3500:14,reason==='head'?{expectedHead:{...pre.head,number:'77474372'}}:{});
  assert.equal(q.status,'withheld',reason);assert.deepEqual(q.rows,[]);falseFlags(q);
 }
});
test('a caller monotonic clock rewind invalidates even completed state',()=>{
 const c=complete(init());assert.equal(quote(c,20).status,'offline_amount_model_only');
 c.ingestHead(header,19);assert.equal(c.state().reason,'transport_lost');assert.equal(quote(c,21).status,'withheld');
});
test('fixture structurally known empty words never extrapolate beyond coverage',()=>{
 const c=complete(init(),{emptyNeighborhood:true});
 const q=quote(c);assert.equal(q.status,'offline_amount_model_only');
 assert.ok(q.rows.some(r=>r.status==='unavailable'&&r.reasonCodes.includes('unknown_bitmap_word')));
 for(const row of q.rows.filter(r=>r.status==='unavailable')){assert.equal(row.returnedUnits,null);assert.equal(row.grossUsdcUnits,null);assert.equal(row.estimatedNetUsdcUnits,null);assert.deepEqual(row.legs,[]);falseFlags(row);}
});
