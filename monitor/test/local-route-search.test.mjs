import test from 'node:test';
import assert from 'node:assert/strict';
import {readPinnedV3State} from '../v3-local-state-normalize.mjs';
import {makeLocalRouteSearch,searchLocalRoutes} from '../local-route-search.mjs';
import {CANDIDATE_GATE_CONSTANTS as C} from '../candidate-gate.mjs';
const scope=(await readPinnedV3State()).snapshots.slice(0,2);
const amounts=['10000000','100000000','1000000000','10000000000'];
test('real same-block two-pool graph discovers both directions and exact local size chaining without claiming net or current quote',()=>{
 const r=searchLocalRoutes({snapshots:scope,amountsUsdcUnits:amounts,maxHops:2});
 assert.deepEqual(r.rows.map(x=>x.returnedUnits),['9998874','9997114','99988299','99970701','999838081','999575922',null,null]);
 assert.deepEqual(r.rows[0].venues,['pancakeswap-v3','uniswap-v3']);
 assert.deepEqual(r.rows[1].venues,['uniswap-v3','pancakeswap-v3']);
 assert.deepEqual(r.coverage,{distinctPoolPaths:2,declaredAmounts:4,possiblePathSizeRows:8,attemptedRows:8,quotedRows:6,unavailableRows:2,unsearchedRows:0,uniqueQuoteCalls:14,cacheHits:0,maximumPaths:64,maximumQuoteCalls:128});
 assert.ok(r.rows.every(x=>x.executable===false&&x.estimatedNetUsdcUnits===null));assert.equal(r.executable,false);
 assert.ok(r.rows.slice(-2).every(x=>x.reasonCodes.includes('unknown_bitmap_word')));
 for(const x of r.rows.filter(x=>x.status==='local_amount_estimate_only')){
  assert.equal(x.legs[0].amountOutUnits,x.legs[1].amountInUnits);
  assert.equal(x.grossUsdcUnits,String(BigInt(x.returnedUnits)-BigInt(x.principalUnits)));
  assert.ok(x.reasonCodes.includes('freshness_not_assessed'));
 }
});
test('bounded graph counts unsearched rows and withheld partial legs separately',()=>{
 const r=searchLocalRoutes({snapshots:scope,amountsUsdcUnits:amounts,maxHops:2,maximumPaths:2,maximumQuoteCalls:3});
 assert.equal(r.coverage.attemptedRows,2);assert.equal(r.coverage.unsearchedRows,6);assert.equal(r.coverage.quotedRows,1);assert.equal(r.coverage.unavailableRows,1);
 assert.equal(r.rows[1].returnedUnits,null);assert.equal(r.rows[1].reasonCodes[0],'local_quote_budget_exhausted');
});
test('synthetic triangle graph discovers two true ordered three-leg closures, never repeated pool or intermediate',()=>{
 const [x]=scope;
 // Synthetic registry test only, no assertion that these pools exist.
 const [a,b,c]=[C.usdc,C.usdbc,C.weth];
 const pool=(n,t,u)=>({...x,poolAddress:'0x'+n.repeat(40),token0:[t,u].sort()[0],token1:[t,u].sort()[1]});
 const snapshots=[pool('1',a,b),pool('2',b,c),pool('3',c,a)];
 const quote=({amountInUnits})=>({status:'quoted',amountOutUnits:String(BigInt(amountInUnits)+1n),consumedInputUnits:amountInUnits,finalSqrtPriceX96:'1',finalTick:0,initializedTicksCrossed:0,executable:false});
 const r=makeLocalRouteSearch({quote})({snapshots,amountsUsdcUnits:['10000000'],maxHops:3});
 assert.equal(r.rows.length,2);assert.ok(r.rows.every(x=>x.poolIds.length===3&&new Set(x.poolIds).size===3&&new Set(x.tokenOrder.slice(0,-1)).size===3&&x.returnedUnits==='10000003'&&x.estimatedNetUsdcUnits===null));
 assert.equal(r.executable,false);
});
test('mixed block, duplicate pool, unsupported token/fee, invalid amount or invalid budget fail before local quote',()=>{
 for(const mutate of [x=>x.snapshots[1].block={...x.snapshots[1].block,number:'77438099'},x=>x.snapshots[1].poolAddress=x.snapshots[0].poolAddress,x=>x.snapshots[1].token1='0x'+'12'.repeat(20),x=>x.snapshots[1].feePips='500',x=>x.amountsUsdcUnits=['01'],x=>x.maximumQuoteCalls=999]){
  const q=structuredClone({snapshots:scope,amountsUsdcUnits:['10000000']});mutate(q);
  assert.throws(()=>makeLocalRouteSearch({quote:()=>{throw Error('must not quote');}})(q),/Invalid local route research scope/);
 }
});

test('independent actual held-out quoter results agree with every covered graph route, larger uncovered sizes abstain',async()=>{
 const {verifyPinnedHoldout}=await import('../v3-local-holdout.mjs');
 const archive=await verifyPinnedHoldout(),r=searchLocalRoutes({snapshots:scope,amountsUsdcUnits:amounts,maxHops:2});
 assert.equal(r.rows.length,archive.rows.length);
 for(const [i,row] of r.rows.entries()){
  const actual=archive.rows[i];assert.equal(row.principalUnits,actual.amount);
  if(row.status==='local_amount_estimate_only'){assert.equal(actual.status,'exact');assert.equal(row.returnedUnits,actual.returnedUnits);assert.equal(row.grossUsdcUnits,actual.grossUsdcUnits);}
  else {assert.equal(actual.status,'model_abstains');assert.equal(row.returnedUnits,null);}
 }
});
