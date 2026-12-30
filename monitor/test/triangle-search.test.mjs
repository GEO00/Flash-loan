import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTriangles,MAX_TRIANGLE_QUOTE_ATTEMPTS,MAX_TRIANGLE_POOLS_PER_PAIR} from '../triangle-search.mjs';

const addr=n=>'0x'+n.toString(16).padStart(40,'0');
const P=addr(1),A=addr(2),B=addr(3);
const initial=90071992547409931n;
const pool=(n,token0,token1,venue='dex-'+n)=>({address:addr(n),venue,id:'pool-'+n,token0,token1,descriptor:{testOnly:true}});
const graph=[
  pool(101,P,A,'uni'),pool(102,P,A,'slipstream'),
  pool(201,A,B,'sushi'),pool(202,A,B,'pancake'),
  pool(301,B,P,'aerodrome'),pool(302,B,P,'uni')
];
const params=(pools=graph,quote=async(_p,_a,_b,amount)=>amount+1n,beamWidth=2)=>({
  principalToken:P,intermediateTokens:[A,B],principalUnits:initial,pools,quote,beamWidth
});

function assertCoverage(report){
  const c=report.coverage;
  assert.equal(c.possibleCycles,c.unsearchedCycles+c.blockedBeforeClosingCycles+c.attemptedClosures);
  assert.equal(c.quotedCycles,report.routes.filter(r=>r.status==='quoted').length);
  assert.equal(c.quoteAttempts,c.permutations.reduce((n,p)=>n+p.hops.reduce((m,h)=>m+h.attempted,0),0));
  assert.equal(c.failedQuoteAttempts,report.routes.filter(r=>r.status==='unavailable'&&r.legs.length>0).length);
  assert.equal(c.exhaustive,false);
  for(const perm of c.permutations){
    assert.equal(perm.possibleCycles,perm.unsearchedCycles+perm.blockedBeforeClosingCycles+perm.attemptedClosures);
    assert.equal(perm.attemptedClosures,perm.quotedCycles+perm.failedClosures);
    for(const hop of perm.hops)assert.equal(hop.attempted,hop.quoted+hop.failed);
  }
  for(const r of report.routes){
    for(let i=0;i<r.legs.length;i++){
      const l=r.legs[i];assert.equal(l.tokenIn,r.tokenOrder[i]);assert.equal(l.tokenOut,r.tokenOrder[i+1]);
      assert.equal(l.amountInUnits,i===0?r.principalUnits:r.legs[i-1].amountOutUnits);
      assert.ok(!('descriptor'in l));
    }
    assert.equal(new Set(r.legs.map(l=>l.address)).size,r.legs.length);
    if(r.status==='quoted'){
      assert.equal(r.legs.length,3);assert.equal(r.tokenOrder[0],r.tokenOrder[3]);
      assert.equal(new Set(r.tokenOrder.slice(0,3)).size,3);
      assert.equal(r.returnedUnits,r.legs[2].amountOutUnits);
      assert.ok(r.legs.every(l=>l.status==='quoted'&&BigInt(l.amountOutUnits)>0n));
    }else{
      assert.equal(r.returnedUnits,null);
      if(r.legs.length)assert.equal(r.legs.at(-1).amountOutUnits,null);
    }
  }
}

test('dynamic cross-venue paths both permutations, exact bigint chaining and nonlinear second hop can favor smaller first prefix',async()=>{
  const calls=[];
  const quote=async(p,from,to,amount)=>{
    assert.ok(graph.includes(p),'original descriptor object is given to the venue');
    calls.push({p,from,to,amount});
    assert.equal(typeof amount,'bigint');
    if(from===P&&to===A)return p.address===addr(101)?1000n:999n;
    if(from===A&&to===B)return amount===999n&&p.address===addr(202)?200n:100n;
    if(from===B&&to===P)return amount*(p.address===addr(301)?3n:1n);
    // Reverse ordering also uses actual preceding output, not initial unit size.
    if(from===P&&to===B)return p.address===addr(301)?300n:299n;
    if(from===B&&to===A)return amount+10n;
    return amount*2n;
  };
  const report=await searchTriangles(params(graph,quote));
  assert.equal(report.status,'complete');
  assertCoverage(report);
  assert.equal(report.coverage.quoteAttempts,20);
  assert.equal(calls.length,20);
  const forward=report.routes.filter(r=>r.status==='quoted'&&r.tokenOrder[1]===A);
  const best=forward.reduce((x,y)=>BigInt(x.returnedUnits)>BigInt(y.returnedUnits)?x:y);
  assert.deepEqual(best.legs.map(l=>l.venue),['slipstream','pancake','aerodrome']);
  assert.deepEqual(best.legs.map(l=>l.amountInUnits),[String(initial),'999','200']);
  assert.equal(best.returnedUnits,'600');
  assert.ok(report.routes.some(r=>r.status==='quoted'&&r.tokenOrder[1]===B));
});

test('tie order is deterministic independent of pool list ordering and beam width 1 remains bounded',async()=>{
  const tied=async()=>5n;
  const first=await searchTriangles(params(graph,tied,1));
  const reordered=await searchTriangles(params(graph.slice().reverse(),tied,1));
  assert.deepEqual(first,reordered);
  assertCoverage(first);
  assert.equal(first.coverage.quoteAttempts,12);
  assert.equal(first.coverage.unsearchedCycles,12);
  assert.ok(first.routes.some(r=>r.status==='quoted'&&r.tokenOrder[1]===A&&r.legs[0].address===addr(101)&&r.legs[1].address===addr(201)));
});

test('failed/malformed quote evidence withheld at the failed leg; blocked and pruned paths are separate coverage lanes',async()=>{
  const calls=[];
  const failed=async(p,from,to,amount)=>{
    calls.push({p,from,to,amount});
    if(from===P&&to===A&&p.address===addr(102))throw Error('first unavailable');
    if(from===A&&to===B&&p.address===addr(201))return 1; // not bigint
    if(from===B&&to===P&&p.address===addr(302))return 0n;
    return amount+1n;
  };
  const report=await searchTriangles(params(graph,failed,2));
  assert.equal(report.status,'partial');
  assertCoverage(report);
  assert.equal(report.coverage.quoteAttempts,calls.length);
  assert.ok(report.coverage.blockedBeforeClosingCycles>0);
  assert.ok(report.coverage.unsearchedCycles>0);
  assert.ok(report.routes.some(r=>r.reason==='hop_1_quote_unavailable'&&r.legs.length===1));
  assert.ok(report.routes.some(r=>r.reason==='hop_2_quote_unavailable'&&r.legs.length===2));
  assert.ok(report.routes.some(r=>r.reason==='hop_3_quote_unavailable'&&r.legs.length===3));
});

test('globally aliased pool addresses across both pair and venue records excluded before any quote',async()=>{
  const alias={...pool(888,A,B,'alias'),address:graph[0].address.toUpperCase().replace(/^0X/,'0x')};
  const submitted=[...graph,alias];
  const quoted=[];
  const report=await searchTriangles(params(submitted,async(p,_from,_to,amount)=>{quoted.push(p.address.toLowerCase());return amount+1n;}));
  assert.equal(report.status,'partial');
  assert.equal(report.coverage.submittedPools,7);
  assert.equal(report.coverage.eligiblePools,5);
  assert.equal(report.coverage.excludedAliasedPools.length,2);
  assert.ok(!quoted.includes(graph[0].address));
  assertCoverage(report);
});

test('graph without connecting edge never reports a completed route, including a graph with no registered pools',async()=>{
  for(const disconnected of [[],[graph[0],graph[1]],[graph[0],graph[4]]]){
    const report=await searchTriangles(params(disconnected));
    assert.equal(report.status,'unavailable');assert.equal(report.coverage.possibleCycles,0);assert.equal(report.coverage.quotedCycles,0);
    assert.ok(report.routes.every(r=>r.status==='unavailable'&&r.returnedUnits===null));
    assertCoverage(report);
  }
});

test('reject invalid token set, malformed graph, bounds and unsupported amount before quote invocation',async()=>{
  let calls=0;
  const quote=async()=>{calls++;return 1n;};
  const base=params(graph,quote);
  for(const invalid of [
    {...base,principalToken:'0x0'},
    {...base,intermediateTokens:[P,A]},
    {...base,intermediateTokens:[A]},
    {...base,principalUnits:1},
    {...base,principalUnits:0n},
    {...base,principalUnits:1n<<256n},
    {...base,beamWidth:0},
    {...base,beamWidth:3},
    {...base,pools:[pool(400,P,addr(4))]},
    {...base,pools:[{...graph[0],descriptor:null}]},
    {...base,pools:[{...graph[0],address:addr(0)}]},
    {...base,pools:[...Array(20)].map((_,i)=>pool(500+i,P,A))},
    {...base,pools:Array(58).fill(graph[0])}
  ])await assert.rejects(()=>searchTriangles(invalid));
  assert.equal(calls,0);
});

test('19 pools per pair with width 2 never exceeds 190 attempts and reports all unsearched cycle combinations',async()=>{
  const many=[];
  for(let i=0;i<MAX_TRIANGLE_POOLS_PER_PAIR;i++){
    many.push(pool(1000+i,P,A),pool(2000+i,A,B),pool(3000+i,B,P));
  }
  let calls=0;
  const report=await searchTriangles(params(many,async(_p,_from,_to,amount)=>{calls++;return amount+1n;}));
  assert.equal(report.status,'complete');
  assert.equal(report.coverage.quoteAttempts,MAX_TRIANGLE_QUOTE_ATTEMPTS);
  assert.equal(calls,190);
  assert.equal(report.coverage.quotedCycles,76);
  assert.equal(report.coverage.possibleCycles,2*19*19*19);
  assert.equal(report.coverage.unsearchedCycles,2*19*19*19-76);
  assert.equal(report.coverage.allRegisteredCyclesQuoted,false);
  assertCoverage(report);
});
