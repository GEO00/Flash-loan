import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverBoundedRoutes} from '../bounded-route-discovery.mjs';
import {readVerifiedEvidence as replayIdentity} from '../venue-identity-batch-runner.mjs';
import {readVerifiedEvidence as replayHydrex} from '../hydrex-pool-state-runner.mjs';
import {readVerifiedEvidence as replayControls} from '../weth-usdc-lowfee-control-state-runner.mjs';

const address=n=>'0x'+n.toString(16).padStart(40,'0'),hash=n=>'0x'+n.toString(16).padStart(64,'0');
const [A,B,C,D]=[1,2,3,4].map(address),manager=address(51);
const block={chainId:8453,number:'77557033',hash:hash(101),parentHash:hash(100),timestampSeconds:1798718166};
const pool=(i,t0,t1,directions={token0To1:'supported',token1To0:'supported'})=>({identity:{kind:'contract',address:address(100+i)},venue:'fixture',token0:t0,token1:t1,block:{...block},snapshotDigest:hash(200+i),directions});
const singleton=(i,t0,t1)=>({...pool(i,t0,t1),identity:{kind:'singleton_pool_id',managerAddress:manager,poolId:hash(500+i)}});
const sample=[pool(1,A,B),pool(2,A,B),singleton(3,B,C),singleton(4,C,D),pool(5,C,A),pool(6,D,A)];
const base={block,principalToken:A,pools:sample,amountsUnits:['100','10'],maximumPaths:256};
const quote=q=>({...q,status:'quoted',amountOutUnits:String(BigInt(q.amountInUnits)+1n),consumedInputUnits:q.amountInUnits,currentVerified:false,executable:false});
// Independent brute combinatorics by token permutation and cartesian edge
// choices; does not reuse discovery traversal or path ordering.
function independentCount(pools,principal,k){
 const tokens=[...new Set(pools.flatMap(p=>[p.token0,p.token1]))].filter(t=>t!==principal),orders=[];
 function permute(prefix,remaining){if(prefix.length===k-1){orders.push([principal,...prefix,principal]);return}for(const t of remaining)permute([...prefix,t],remaining.filter(x=>x!==t))}
 permute([],tokens);
 let count=0;for(const order of orders){
  const lists=order.slice(0,-1).map((t,i)=>pools.map((p,j)=>({p,j})).filter(({p})=>p.token0===t&&p.token1===order[i+1]||p.token1===t&&p.token0===order[i+1]).map(x=>x.j));
  function choose(i,seen){if(i===lists.length){count++;return}for(const id of lists[i])if(!seen.has(id))choose(i+1,new Set([...seen,id]))}
  choose(0,new Set());
 }
 return count;
}
test('bounded topology enumerates 2–4 leg simple directed cycles and exact independent combinatorial denominator',()=>{
 const p=discoverBoundedRoutes({...base,quote});
 assert.deepEqual(p.coverage.byHop.map(x=>x.enumeratedPaths),[2,3,4].map(k=>independentCount(sample,A,k)));
 assert.ok(p.coverage.byHop.every(x=>x.enumeratedPaths>0&&x.enumerationComplete));
 assert.equal(p.coverage.possiblePathSizeRows,p.rows.length);
 assert.equal(p.coverage.quotedRows,p.rows.length);
 for(const r of p.rows){
  assert.equal(r.poolKeys.length,r.hopCount);assert.equal(new Set(r.poolKeys).size,r.hopCount);
  assert.equal(r.tokenOrder[0],A);assert.equal(r.tokenOrder.at(-1),A);assert.equal(new Set(r.tokenOrder.slice(0,-1)).size,r.hopCount);
  assert.equal(r.grossPrincipalUnits,String(r.hopCount));assert.equal(r.estimatedNetUnits,null);assert.equal(r.executable,false);
  assert.ok(r.legs.every((e,i)=>e.amountInUnits===(i?r.legs[i-1].amountOutUnits:r.principalUnits)));
 }
 const q=discoverBoundedRoutes({...base,pools:[...sample].reverse(),amountsUnits:['10','100'],quote});
 assert.deepEqual(p,q);
 assert.equal(discoverBoundedRoutes({...base,pools:[sample[0]]}).coverage.enumeratedPathCount,0);
});
test('directed pool identity allows different singleton IDs but rejects aliases, cross-venue reuse and pool-manager collision',()=>{
 const q=discoverBoundedRoutes({...base,quote});assert.ok(q.rows.some(r=>r.hopCount===4&&r.poolKeys.filter(k=>k.startsWith('singleton:'+manager)).length===2));
 assert.throws(()=>discoverBoundedRoutes({...base,pools:[...sample,{...sample[0],venue:'duplicate'}]}));
 assert.throws(()=>discoverBoundedRoutes({...base,pools:[...sample,{...sample[2],venue:'alias'}]}));
 assert.throws(()=>discoverBoundedRoutes({...base,pools:[...sample,{...pool(7,A,D),identity:{kind:'contract',address:manager}}]}));
});
test('unsupported or unknown directed edges remain explicit with no quote calls; supported reverse remains independent',()=>{
 const one=pool(1,A,B,{token0To1:'unsupported',token1To0:'supported'}),two=pool(2,A,B);
 const p=discoverBoundedRoutes({...base,pools:[one,two],amountsUnits:['10'],quote});
 assert.equal(p.coverage.enumeratedPathCount,2);assert.equal(p.coverage.unsupportedOrUnknownDirectionRows,1);assert.equal(p.coverage.quotedRows,1);
 const withheld=p.rows.find(r=>r.status==='unsupported_or_unknown_direction');assert.equal(withheld.legs.length,0);assert.equal(withheld.returnedUnits,null);assert.equal(withheld.unavailableDirections[0].disposition,'unsupported');
 const noAdapter=discoverBoundedRoutes({...base,pools:[one,two],amountsUnits:['10']});assert.equal(noAdapter.coverage.quoteCalls,0);assert.equal(noAdapter.coverage.noQuoteAdapterRows,1);
});
test('path retention and traversal caps report known omissions and unknown possible denominator separately',()=>{
 const full=discoverBoundedRoutes(base),capped=discoverBoundedRoutes({...base,maximumPaths:1});
 assert.equal(capped.coverage.possiblePathSizeRows,full.coverage.possiblePathSizeRows);
 assert.equal(capped.coverage.retainedPaths,1);assert.equal(capped.coverage.knownUnretainedPathSizeRows,full.coverage.possiblePathSizeRows-2);
 const partial=discoverBoundedRoutes({...base,maximumTraversalSteps:2});assert.equal(partial.coverage.topologyEnumerationComplete,false);assert.equal(partial.coverage.possiblePathSizeRows,null);assert.equal(partial.coverage.remainingTopologyUnknown,true);assert.equal(partial.coverage.traversalSteps,2);
 const budget=discoverBoundedRoutes({...base,quote,maximumQuoteCalls:1});assert.equal(budget.coverage.quoteCalls,1);assert.ok(budget.coverage.withheldQuoteBudgetRows>0);assert.ok(budget.coverage.unsearchedQuoteBudgetRows>0);assert.equal(budget.coverage.quotedRows,0);
});
test('stale state, cross-chain block, malformed amounts, partial input and quote provenance mismatch fail closed',()=>{
 for(const b of [{...block,number:'77557034'},{...block,hash:hash(999)},{...block,parentHash:hash(999)},{...block,timestampSeconds:block.timestampSeconds+1},{...block,chainId:1}]){
  assert.throws(()=>discoverBoundedRoutes({...base,pools:[{...sample[0],block:b}]}));
 }
 for(const v of [1,'01','0','1.0','-1',(1n<<256n).toString()])assert.throws(()=>discoverBoundedRoutes({...base,amountsUnits:[v]}));
 for(const mutate of [r=>({...r,block:{...block,hash:hash(999)}}),r=>({...r,poolKey:'different'}),r=>({...r,directedKey:'different'}),r=>({...r,tokenIn:D}),r=>({...r,tokenOut:D}),r=>({...r,snapshotDigest:hash(999)}),r=>({...r,amountInUnits:'1'}),r=>({...r,consumedInputUnits:'1'}),r=>({...r,amountOutUnits:(1n<<256n).toString()}),r=>({...r,currentVerified:true}),r=>({...r,executable:true})]){
  const p=discoverBoundedRoutes({...base,quote:q=>mutate(quote(q))});assert.equal(p.coverage.quotedRows,0);assert.ok(p.rows.every(r=>r.status==='quote_unavailable'&&r.returnedUnits===null&&r.estimatedNetUnits===null));
 }
});
test('local quote cache binds exact direction, state digest and input; failure cannot create zero or retry',()=>{
 const calls=new Set();const p=discoverBoundedRoutes({...base,quote:q=>{const key=[q.directedKey,q.snapshotDigest,q.amountInUnits].join('|');assert.ok(!calls.has(key));calls.add(key);return q.tokenIn===A?quote(q):{status:'unavailable'};}});
 assert.equal(calls.size,p.coverage.quoteCalls);assert.ok(p.coverage.cacheHits>0);assert.equal(p.coverage.quotedRows,0);assert.ok(p.rows.every(r=>r.grossPrincipalUnits===null));
});
const sha=b=>createHash('sha256').update(b).digest('hex');
const dir=new URL('../../docs/evidence/',import.meta.url);
const pins=[
 ['aero-token-pool-identity','335add63d25157b3d677dfa21832d6780c3bc9b2ee4b4b93f29eb5930f686860','224fa9734922b2c1b438234517ffb71ce2a432d9430c43380972fc35f11d6d7a','3d2b27bef0634c0d710314c80d0ddbc6e0fa28414fc8223fd2c98ec387e8995e','513fb0f7ec9716628bf951be8a866fac69196f430cf2d711314467f4201a2882','de9a652dedd9b538fcfa2d5ad783a0f4ad83498d997bb7d85786ee01a1f9c33a'],
 ['hydrex-pool-state','bf6e646959f412fcb4a137284ec310362ccf888f1ae54c32c649b7a9d696da2c','fee95f6f5c4319ebe118c2b3a1f66b49cd8e69085817b9ad61d491bed816899e','b0d58c7c8371b4d47f3ee6b0fabfa6b5d4dc9c089db5e3b973c5296d18841ecb','dae7a23538cc9df90e5f9a6f8a76f63bf77467b717150292dabae3839f1a53a3','420c1377b5f6a1c3e8aa01603e78d9e2f048c0f83cacab2979c3688c56a3fc55'],
 ['weth-usdc-lowfee-control-state','12ea2a64fa2265ac5d48775809dcce3c3a44fb2adcf339a234c47a7f91f8cdef','f0171704ebedce5bef15be56b7e51907c183ff0023cc3c53615292da7a76fb70','10d408cb181d210d5c2ca7c4043690c7626e5837034dd72221d1ba3e724a43ad','1f7de5e01b21c7c06e654d78c2efc320a5c3cde37c465585a51b12039bf34e5a','fb1774df37497d72810de34a1c78aaf1bc5aac260704de9e3b339a100e4ffced']
];
function actualPools(){
 return pins.flatMap(([name,manifest,rg,rr,jg,jr],i)=>{
  const f=n=>new URL('base-2026-12-31-'+name+'-'+n,dir);
  assert.equal(sha(readFileSync(f('manifest.json'))),manifest);
  const args=[f('result.json.gz'),rg,rr,f('journal.jsonl.gz'),jg,jr];
  const a=i===0?replayIdentity('aero',...args):i===1?replayHydrex(...args):replayControls(...args);
  assert.equal(a.failure,null);assert.equal(a.projection.canonicalRecheckMatched,true);assert.equal(a.head.number,'77557033');
  const b={chainId:8453,number:a.head.number,hash:a.head.hash,parentHash:a.head.parentHash,timestampSeconds:Number(BigInt(a.head.timestamp))};
  const rows=i===0?a.projection.pools:a.projection.rows;
  // Identity/state observations are real. No generic direction model is
  // authorized by this archive; mark every direction unknown, not zero.
  return rows.map(r=>({identity:{kind:'contract',address:r.poolAddress??r.address??r.poolId},venue:i===0?'aero-'+r.factoryRole:i===1?'hydrex':r.venue,token0:r.token0,token1:r.token1,block:b,snapshotDigest:'0x'+rr,directions:{token0To1:'unknown',token1To0:'unknown'}}));
 });
}
test('actual same-head 13-pool archived topology benchmark compares 2/3 versus four legs; no synthetic prices',t=>{
 const p=actualPools();assert.equal(p.length,13);
 const principalToken='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',opts={block:p[0].block,principalToken,pools:p,amountsUnits:['10000000'],maximumPaths:1024};
 const baseline=discoverBoundedRoutes({...opts,maxHops:3}),expanded=discoverBoundedRoutes({...opts,maxHops:4});assert.ok(expanded.coverage.topologyEnumerationComplete);
 const counts=[2,3,4].map(k=>independentCount(p,principalToken,k));
 assert.deepEqual(expanded.coverage.byHop.map(h=>h.enumeratedPaths),counts);assert.deepEqual(baseline.coverage.byHop.map(h=>h.enumeratedPaths),counts.slice(0,2));
 assert.ok(counts[2]>0);assert.equal(expanded.coverage.quotedRows,0);assert.equal(expanded.coverage.quoteCalls,0);assert.equal(expanded.coverage.unsupportedOrUnknownDirectionRows,expanded.coverage.retainedPathSizeRows);assert.ok(expanded.rows.every(r=>r.returnedUnits===null));
 const ms=[];for(let i=0;i<30;i++){const start=performance.now();discoverBoundedRoutes({...opts,maxHops:4});ms.push(performance.now()-start)}ms.sort((a,b)=>a-b);
 t.diagnostic(JSON.stringify({actualPools:p.length,block:opts.block.number,baselinePaths:baseline.coverage.enumeratedPathCount,expandedPaths:expanded.coverage.enumeratedPathCount,pathsByHop:counts,unsupportedOrUnknownRows:expanded.coverage.unsupportedOrUnknownDirectionRows,medianTopologyMs:ms[15],quoteCalls:0,measurement:'local topology CPU only; historical archive authentication excluded'}));
});
