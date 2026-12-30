import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTriangles,MAX_TRIANGLE_PARALLELISM,MAX_TRIANGLE_POOLS_PER_PAIR,MAX_TRIANGLE_QUOTE_ATTEMPTS} from '../triangle-search.mjs';

const addr=n=>'0x'+n.toString(16).padStart(40,'0');
const P=addr(1),A=addr(2),B=addr(3);
const input=90071992547409931n;
function pool(n,token0,token1){return {address:addr(n),venue:'venue-'+n,id:'pool-'+n,token0,token1,descriptor:{fixture:true}};}
function graph(size){
  return Array.from({length:size},(_,i)=>[
    pool(100+i,P,A),pool(200+i,A,B),pool(300+i,B,P)
  ]).flat();
}
const smallGraph=graph(3);
const base=({pools=smallGraph,quote,beamWidth=2,parallelism}={})=>({
  principalToken:P,intermediateTokens:[A,B],principalUnits:input,pools,quote,beamWidth,
  ...(parallelism===undefined?{}:{parallelism})
});

// Pure deterministic per-leg outcomes, including unavailable, thrown and
// malformed outputs at each stage. BigInt amount-dependence tests exact
// chaining while avoiding any assumption about network completion order.
function mixedEffect(p,from,to,amount){
  if(from===P&&to===A&&p.address===addr(100))return null;
  if(from===A&&to===B&&p.address===addr(200))throw Error('fixture failed second hop');
  if(from===B&&to===P&&p.address===addr(300))return 'not-a-bigint';
  if(from===P&&to===B&&p.address===addr(301))throw Error('failed reverse first hop');
  if(from===B&&to===A&&p.address===addr(201))return 0n;
  if(from===A&&to===P&&p.address===addr(101))return null;
  return amount+(BigInt(p.address)%7n)+1n;
}

function trackedQuote(limit,pools,effect,{reorder=true}={}){
  const starts=[],finishes=[],phaseViolations=[];
  const stages=[];
  let active=0,peak=0,current=null;
  async function quote(p,from,to,amount){
    const key=from+':'+to;
    if(current===null||current.key!==key){
      if(active!==0)phaseViolations.push({key,active});
      let release;
      const gate=new Promise(resolve=>{release=resolve;});
      current={key,active:0,next:0,gate,release,completed:[]};
      stages.push(current);
    }
    const stage=current,local=stage.next++,index=starts.length;
    starts.push({address:p.address,from,to,amount:String(amount)});
    active++;stage.active++;peak=Math.max(peak,active);
    try{
      if(!pools.includes(p))throw Error('original pool descriptor was replaced');
      // Explicit first-task barrier in every nonempty parallel stage:
      // #1 completes before #0 regardless of timers or CPU scheduling.
      // The parity fixture has >=3 tasks at every stage. For maximum graph
      // and serial runs, simple microtask yields suffice.
      if(limit>1&&reorder&&local===0)await stage.gate;
      else await Promise.resolve();
      return effect(p,from,to,amount);
    }finally{
      active--;stage.active--;stage.completed.push(local);finishes.push(index);
      if(local===1)stage.release();
    }
  }
  return {quote,starts,finishes,stages,phaseViolations,get active(){return active;},get peak(){return peak;}};
}

test('opt-in parallel widths 2 and 3 preserve exactly the serial rows, failures, coverage, input order and stage barriers',async()=>{
  for(const beamWidth of [1,2]){
    const serial=trackedQuote(1,smallGraph,mixedEffect);
    const expected=await searchTriangles(base({quote:serial.quote,beamWidth}));
    assert.equal(expected.status,'partial');
    assert.ok(expected.coverage.failedQuoteAttempts>0);
    assert.ok(expected.coverage.quotedCycles>0);
    assert.equal(serial.peak,1);
    assert.deepEqual(serial.phaseViolations,[]);
    assert.equal(serial.active,0);
    for(const parallelism of [2,MAX_TRIANGLE_PARALLELISM]){
      const concurrent=trackedQuote(parallelism,smallGraph,mixedEffect);
      const actual=await searchTriangles(base({quote:concurrent.quote,beamWidth,parallelism}));
      assert.deepEqual(actual,expected);
      assert.deepEqual(concurrent.starts,serial.starts);
      assert.notDeepEqual(concurrent.finishes,serial.finishes,'fixture must actually complete out of order');
      assert.equal(concurrent.peak,parallelism);
      assert.equal(concurrent.active,0);
      assert.deepEqual(concurrent.phaseViolations,[]);
      assert.equal(concurrent.stages.length,6);
      assert.ok(concurrent.stages.every(stage=>stage.active===0&&stage.completed.indexOf(1)<stage.completed.indexOf(0)));
    }
  }
});

test('explicit parallelism 1 and default produce identical serial order and report',async()=>{
  const a=trackedQuote(1,smallGraph,mixedEffect),b=trackedQuote(1,smallGraph,mixedEffect);
  const omitted=await searchTriangles(base({quote:a.quote}));
  const explicit=await searchTriangles(base({quote:b.quote,parallelism:1}));
  assert.deepEqual(omitted,explicit);
  assert.deepEqual(a.starts,b.starts);
  assert.deepEqual(a.finishes,b.finishes);
  assert.equal(a.peak,1);assert.equal(b.peak,1);
});

test('maximum pair graph and beam obey unchanged 190 quote budget and global in-flight limit 3',async()=>{
  const pools=graph(MAX_TRIANGLE_POOLS_PER_PAIR);
  const effect=(_p,_from,_to,amount)=>amount+1n;
  const serial=trackedQuote(1,pools,effect,{reorder:false});
  const parallel=trackedQuote(MAX_TRIANGLE_PARALLELISM,pools,effect,{reorder:false});
  const expected=await searchTriangles(base({pools,quote:serial.quote}));
  const actual=await searchTriangles(base({pools,quote:parallel.quote,parallelism:MAX_TRIANGLE_PARALLELISM}));
  assert.deepEqual(actual,expected);
  assert.deepEqual(parallel.starts,serial.starts);
  assert.equal(actual.coverage.quoteAttempts,MAX_TRIANGLE_QUOTE_ATTEMPTS);
  assert.equal(parallel.starts.length,190);
  assert.equal(parallel.peak,MAX_TRIANGLE_PARALLELISM);
  assert.equal(parallel.active,0);
  assert.deepEqual(parallel.phaseViolations,[]);
});

test('invalid parallelism rejects before quotes; empty graph handles no workers; single task stages are safe',async()=>{
  let calls=0;
  const quote=async(_p,_from,_to,amount)=>{calls++;return amount+1n;};
  for(const invalid of [0,4,-1,2.5,'2',null,false,NaN,Infinity]){
    await assert.rejects(()=>searchTriangles(base({quote,parallelism:invalid})));
  }
  assert.equal(calls,0);
  const empty=await searchTriangles(base({pools:[],quote,parallelism:3}));
  assert.equal(empty.status,'unavailable');
  assert.equal(calls,0);
  const one=graph(1);
  const report=await searchTriangles(base({pools:one,quote,parallelism:3}));
  assert.equal(report.status,'complete');
  assert.equal(report.coverage.quoteAttempts,6);
  assert.equal(calls,6);
});
