// Bounded, exact-unit beam search over one three-token pool graph.
// No network clients, asset discovery, price assumptions, execution or signing.
// The caller supplies verified pools and an exact-block quote function.
import {triangleProfileLimits} from './triangle-profile.mjs';
export const MAX_TRIANGLE_POOLS_PER_PAIR=19;
export const MAX_TRIANGLE_BEAM_WIDTH=2;
export const MAX_TRIANGLE_PARALLELISM=3;
export const MAX_TRIANGLE_QUOTE_ATTEMPTS=2*MAX_TRIANGLE_POOLS_PER_PAIR*(1+2*MAX_TRIANGLE_BEAM_WIDTH);
const MAX_UINT256=(1n<<256n)-1n;
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const ZERO='0x'+'0'.repeat(40);
const LABEL=/^[a-z0-9][a-z0-9._:-]{0,119}$/i;
function addressKey(value){
  if(typeof value!=='string'||!ADDRESS.test(value)||value.toLowerCase()===ZERO)throw Error('Invalid graph address');
  return value.toLowerCase();
}
function validUnits(value){return typeof value==='bigint'&&value>0n&&value<=MAX_UINT256;}
function pairKey(a,b){return a<b?a+':'+b:b+':'+a;}
function compareStrings(a,b){return a<b?-1:a>b?1:0;}
function rank(prefixes){
  return prefixes.slice().sort((a,b)=>a.output>b.output?-1:a.output<b.output?1:compareStrings(a.key,b.key));
}
// Start at most `limit` requests at once within a hop. Results, including
// failures, are collected by task index rather than completion time. On an
// unexpected internal error, stop issuing work and wait for already-started
// requests to settle before returning the error.
async function mapOrderedBounded(items,limit,fn){
  const results=new Array(items.length);
  let next=0,stopped=false,internalError;
  async function worker(){
    while(!stopped&&next<items.length){
      const index=next++;
      try{results[index]=await fn(items[index]);}
      catch(error){if(!stopped){stopped=true;internalError=error;}}
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},()=>worker()));
  if(stopped)throw internalError;
  return results;
}
function validateGraph({principalToken,intermediateTokens,pools,principalUnits,quote,beamWidth,parallelism,maxPoolsPerPair}){
  if(!Array.isArray(intermediateTokens)||intermediateTokens.length!==2||!validUnits(principalUnits)||
      typeof quote!=='function'||!Number.isInteger(beamWidth)||beamWidth<1||beamWidth>MAX_TRIANGLE_BEAM_WIDTH||
      !Number.isInteger(parallelism)||parallelism<1||parallelism>MAX_TRIANGLE_PARALLELISM)
    throw Error('Invalid triangle search arguments');
  const tokens=[principalToken,...intermediateTokens], keys=tokens.map(addressKey);
  if(new Set(keys).size!==3)throw Error('Triangle requires three distinct tokens');
  if(!Array.isArray(pools)||pools.length>3*maxPoolsPerPair)throw Error('Triangle pool limit exceeded');
  const pairs=new Map([[pairKey(keys[0],keys[1]),[]],[pairKey(keys[0],keys[2]),[]],[pairKey(keys[1],keys[2]),[]]]);
  const aliases=new Map();
  const records=[];
  for(const pool of pools){
    if(!pool||typeof pool!=='object'||Array.isArray(pool)||typeof pool.venue!=='string'||!LABEL.test(pool.venue)||
        typeof pool.id!=='string'||!LABEL.test(pool.id)||!pool.descriptor||typeof pool.descriptor!=='object'||Array.isArray(pool.descriptor))
      throw Error('Invalid triangle pool descriptor');
    const addr=addressKey(pool.address), t0=addressKey(pool.token0), t1=addressKey(pool.token1);
    if(t0===t1||!pairs.has(pairKey(t0,t1)))throw Error('Pool outside the requested triangle');
    const list=pairs.get(pairKey(t0,t1));
    if(list.length>=maxPoolsPerPair)throw Error('Triangle pair pool limit exceeded');
    // Snapshot metadata for deterministic reports. Keep the exact original pool
    // reference opaque for the root's verified venue descriptor/caller binding.
    const info={address:addr,venue:pool.venue,id:pool.id,original:pool};
    list.push(info);records.push(info);
    aliases.set(addr,(aliases.get(addr)||0)+1);
  }
  const excluded=records.filter(p=>aliases.get(p.address)>1).sort((a,b)=>compareStrings(a.address,b.address)||compareStrings(a.venue,b.venue)||compareStrings(a.id,b.id));
  for(const [key,list] of pairs){
    pairs.set(key,list.filter(p=>aliases.get(p.address)===1).sort((a,b)=>compareStrings(a.address,b.address)));
  }
  return {keys,tokens,pairs,excluded,records};
}

/** Search both simple oriented cycles, retaining best K actual exact-unit
 *  outputs at each intermediate token. Width is deliberately bounded and may
 *  miss a better downstream route (e.g. nonlinear or failed later quotes).
 */
export async function searchTriangles({
  principalToken,intermediateTokens,principalUnits,pools,quote,beamWidth=2,parallelism=1,graphProfile
}={}){
  const {maxPoolsPerPair,maxQuoteAttempts}=triangleProfileLimits(graphProfile);
  const {keys,tokens,pairs,excluded,records}=validateGraph({principalToken,intermediateTokens,pools,principalUnits,quote,beamWidth,parallelism,maxPoolsPerPair});
  const routes=[],permutations=[];
  let attempts=0,failedAttempts=0,quotedCycles=0,totalPossible=0,totalPruned=0,totalBlocked=0,totalAttemptedClosures=0;
  const principalUnitsString=principalUnits.toString();
  for(const order of [[0,1,2,0],[0,2,1,0]]){
    const tokenOrder=order.map(i=>tokens[i]);
    const edges=[0,1,2].map(i=>pairs.get(pairKey(keys[order[i]],keys[order[i+1]])));
    const counts=edges.map(list=>list.length);
    const possible=counts[0]*counts[1]*counts[2];
    totalPossible+=possible;
    const hops=counts.map(count=>({poolCount:count,attempted:0,quoted:0,failed:0,retained:0,pruned:0}));
    const begin={legs:[],output:principalUnits,used:new Set(),key:''};

    function unavailable(legs,reason){
      routes.push({status:'unavailable',reason,tokenOrder:tokenOrder.slice(),principalUnits:principalUnitsString,returnedUnits:null,legs});
    }
    async function extend(prefix,pool,hopIndex){
      // One address may never be reused even if another venue advertises it.
      if(prefix.used.has(pool.address))throw Error('Repeated pool in triangle prefix');
      if(attempts>=maxQuoteAttempts)throw Error('Triangle quote limit exceeded');
      const hop=hops[hopIndex],tokenIn=tokenOrder[hopIndex],tokenOut=tokenOrder[hopIndex+1],amountIn=prefix.output;
      attempts++;hop.attempted++;
      let amountOut=null;
      try{
        const observed=await quote(pool.original,tokenIn,tokenOut,amountIn);
        if(validUnits(observed))amountOut=observed;
      }catch{}
      const leg={
        address:pool.address,venue:pool.venue,id:pool.id,tokenIn,tokenOut,
        amountInUnits:amountIn.toString(),amountOutUnits:amountOut===null?null:amountOut.toString(),
        status:amountOut===null?'unavailable':'quoted'
      };
      const legs=[...prefix.legs,leg];
      if(amountOut===null){
        failedAttempts++;hop.failed++;
        return {legs,output:null};
      }
      hop.quoted++;
      return {legs,output:amountOut,used:new Set([...prefix.used,pool.address]),key:prefix.key+':'+pool.address};
    }

    // First hop always observes every available pool. The search does not
    // fabricate later legs if any required edge is missing or a quote fails.
    async function hopStage(prefixes,hopIndex){
      // Preserve the original nested iteration order. A stage barrier ensures
      // every exact prefix output is known before ranking and creating the
      // next hop's tasks, even when RPC completions arrive out of order.
      const tasks=prefixes.flatMap(prefix=>edges[hopIndex].map(pool=>({prefix,pool})));
      return mapOrderedBounded(tasks,parallelism,({prefix,pool})=>extend(prefix,pool,hopIndex));
    }
    function retainQuoted(results,hopIndex){
      const quoted=[];
      for(const result of results){
        if(result.output===null)unavailable(result.legs,`hop_${hopIndex+1}_quote_unavailable`);
        else quoted.push(result);
      }
      return quoted;
    }
    const first=retainQuoted(await hopStage([begin],0),0);
    const retainedFirst=rank(first).slice(0,beamWidth);
    hops[0].retained=retainedFirst.length;hops[0].pruned=first.length-retainedFirst.length;
    const second=retainQuoted(await hopStage(retainedFirst,1),1);
    const retainedSecond=rank(second).slice(0,beamWidth);
    hops[1].retained=retainedSecond.length;hops[1].pruned=second.length-retainedSecond.length;
    for(const result of await hopStage(retainedSecond,2)){
      if(result.output===null)unavailable(result.legs,'hop_3_quote_unavailable');
      else{
        quotedCycles++;
        routes.push({status:'quoted',tokenOrder:tokenOrder.slice(),principalUnits:principalUnitsString,
          returnedUnits:result.output.toString(),legs:result.legs});
      }
    }
    // No final pruning: every closure from each retained prefix was attempted.
    hops[2].retained=hops[2].quoted;
    if(possible===0)unavailable([],'no_registered_triangle');
    else if(hops[2].attempted===0 && hops[0].failed===0 && hops[1].failed===0)throw Error('Triangle closure invariant violated');

    // Each complete combination can be in exactly one accounting lane:
    // pruned after first/second success, blocked by first/second failed quote,
    // or attempted as a full closure (quoted or failed).
    // Global alias removal and distinct token pairs make repeat counts zero.
    const prunedAfterFirst=hops[0].pruned*counts[1]*counts[2];
    const prunedAfterSecond=hops[1].pruned*counts[2];
    const blockedByFirstFailures=hops[0].failed*counts[1]*counts[2];
    const blockedBySecondFailures=hops[1].failed*counts[2];
    const unsearched=prunedAfterFirst+prunedAfterSecond;
    const blocked=blockedByFirstFailures+blockedBySecondFailures;
    if(unsearched+blocked+hops[2].attempted!==possible)throw Error('Triangle coverage invariant violated');
    totalPruned+=unsearched;totalBlocked+=blocked;totalAttemptedClosures+=hops[2].attempted;
    permutations.push({tokenOrder:tokenOrder.slice(),hops,possibleCycles:possible,
      prunedAfterFirst,prunedAfterSecond,unsearchedCycles:unsearched,
      blockedByFirstFailures,blockedBySecondFailures,blockedBeforeClosingCycles:blocked,
      attemptedClosures:hops[2].attempted,failedClosures:hops[2].failed,quotedCycles:hops[2].quoted});
  }
  const eligible=records.length-excluded.length;
  const incomplete=excluded.length>0||failedAttempts>0||permutations.some(p=>p.possibleCycles===0);
  return {
    status:quotedCycles===0?'unavailable':incomplete?'partial':'complete',
    routes,
    coverage:{
      strategy:'exact_amount_bounded_beam',exhaustive:false,beamWidth,
      submittedPools:records.length,eligiblePools:eligible,
      excludedAliasedPools:excluded.map(p=>({address:p.address,venue:p.venue,id:p.id})),
      quoteAttempts:attempts,quoteAttemptLimit:maxQuoteAttempts,failedQuoteAttempts:failedAttempts,
      possibleCycles:totalPossible,unsearchedCycles:totalPruned,blockedBeforeClosingCycles:totalBlocked,
      attemptedClosures:totalAttemptedClosures,quotedCycles,
      allRegisteredCyclesQuoted:totalPossible>0&&quotedCycles===totalPossible,
      permutations
    },
    notice:'Complete means the bounded search finished, not an exhaustive search. Unsearched/pruned paths and failed quotes can hide better candidates. Chained amounts are independent exact-input quotes, not atomic execution, confirmed profit or gas measurements.'
  };
}
