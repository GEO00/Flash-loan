// Pure bounded 2–4-leg route research over one exact historical block.
// Adapters must independently authenticate pool/state/source evidence. This
// module never calls an RPC, proves freshness, computes net profit or executes.
const U256=(1n<<256n)-1n;
const fail=()=>{throw Error('Invalid bounded route discovery scope')};
const ok=v=>{if(!v)fail()};
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const address=x=>{ok(typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0{40}$/i.test(x));return x.toLowerCase()};
const hash=x=>{ok(typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0{64}$/i.test(x));return x.toLowerCase()};
const units=x=>{ok(typeof x==='string'&&/^[1-9][0-9]{0,77}$/.test(x)&&BigInt(x)<=U256);return x};
const label=x=>{ok(typeof x==='string'&&/^[a-z0-9][a-z0-9._:-]{0,119}$/.test(x));return x};
const limit=(x,min,max)=>{ok(Number.isSafeInteger(x)&&x>=min&&x<=max);return x};
const same=(a,b)=>a.chainId===b.chainId&&a.number===b.number&&a.hash===b.hash&&a.parentHash===b.parentHash&&a.timestampSeconds===b.timestampSeconds;
function blockRef(b){
 ok(shape(b,['chainId','number','hash','parentHash','timestampSeconds'])&&b.chainId===8453&&typeof b.number==='string'&&/^[1-9][0-9]{0,15}$/.test(b.number)&&BigInt(b.number)<=BigInt(Number.MAX_SAFE_INTEGER)&&Number.isSafeInteger(b.timestampSeconds)&&b.timestampSeconds>0);
 const out={chainId:b.chainId,number:b.number,hash:hash(b.hash),parentHash:hash(b.parentHash),timestampSeconds:b.timestampSeconds};
 ok(out.hash!==out.parentHash);return out;
}
function identityRef(x){
 if(x?.kind==='contract'){ok(shape(x,['kind','address']));const a=address(x.address);return {kind:'contract',address:a,key:'contract:'+a}}
 if(x?.kind==='singleton_pool_id'){ok(shape(x,['kind','managerAddress','poolId']));const managerAddress=address(x.managerAddress),poolId=hash(x.poolId);return {kind:'singleton_pool_id',managerAddress,poolId,key:'singleton:'+managerAddress+':'+poolId}}
 fail();
}
const DISPOSITIONS=new Set(['supported','unsupported','unknown']);
const FLAGS=Object.freeze({currentVerified:false,candidateEligible:false,executable:false});
const freeze=x=>Object.freeze(x);
/** A quote adapter is an optional pure synchronous local test/research seam.
 * It must return exact matching block, directed key, immutable snapshot digest,
 * full input consumption and canonical positive raw output; unknown or partial
 * results are withheld. No quote adapter means topology-only discovery.
 */
export function discoverBoundedRoutes({
 block,principalToken,pools,amountsUnits,maxHops=4,maximumPaths=256,maximumQuoteCalls=1024,maximumTraversalSteps=200000,quote=null
}={}){
 const pin=freeze(blockRef(block)),principal=address(principalToken);
 limit(maxHops,2,4);limit(maximumPaths,1,1024);limit(maximumQuoteCalls,0,4096);limit(maximumTraversalSteps,1,500000);
 ok(Array.isArray(amountsUnits)&&amountsUnits.length>=1&&amountsUnits.length<=8&&Array.isArray(pools)&&pools.length<=64&&(quote===null||typeof quote==='function'));
 const amounts=amountsUnits.map(units).sort((a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0);
 ok(new Set(amounts).size===amounts.length);
 const poolKeys=new Set(),contractAddresses=new Set(),managers=new Set(),allTokens=new Set([principal]),graph=new Map();
 const append=(token,edge)=>{if(!graph.has(token))graph.set(token,[]);graph.get(token).push(freeze(edge))};
 for(const p of pools){
  ok(shape(p,['identity','venue','token0','token1','block','snapshotDigest','directions']));
  const pool=identityRef(p.identity),venue=label(p.venue),token0=address(p.token0),token1=address(p.token1),snapshotDigest=hash(p.snapshotDigest);
  ok(token0!==token1&&same(pin,blockRef(p.block))&&!poolKeys.has(pool.key)&&shape(p.directions,['token0To1','token1To0'])&&DISPOSITIONS.has(p.directions.token0To1)&&DISPOSITIONS.has(p.directions.token1To0));
  poolKeys.add(pool.key);allTokens.add(token0);allTokens.add(token1);
  if(pool.kind==='contract'){ok(pool.address!==token0&&pool.address!==token1);contractAddresses.add(pool.address)}
  else{ok(pool.managerAddress!==token0&&pool.managerAddress!==token1);managers.add(pool.managerAddress)}
  // Identity is globally canonical, not venue-specific; aliases can't create
  // fictitious distinct legs. Two different pool IDs on one manager are valid.
  const identity=freeze(pool);
  for(const [tokenIn,tokenOut,disposition] of [[token0,token1,p.directions.token0To1],[token1,token0,p.directions.token1To0]]){
   const directedKey=pool.key+'|'+tokenIn+'>'+tokenOut;
   append(tokenIn,{identity,poolKey:pool.key,directedKey,venue,tokenIn,tokenOut,snapshotDigest,disposition});
  }
 }
 ok(allTokens.size<=16&&[...managers].every(a=>!contractAddresses.has(a))&&[...allTokens].every(a=>!contractAddresses.has(a)&&!managers.has(a)));
 for(const edges of graph.values())edges.sort((a,b)=>compare(a.directedKey,b.directedKey));
 const paths=[],byHop=[];let traversalSteps=0,traversalComplete=true;
 // Enumerate by path length then directed identity, not profitability. A
 // separate topology budget guarantees bounded work even in dense graphs.
 for(let hopCount=2;hopCount<=maxHops;hopCount++){
  const counters={hopCount,enumeratedPaths:0,retainedPaths:0,knownUnretainedPaths:0,enumerationComplete:true};byHop.push(counters);
  function walk(token,seenTokens,seenPools,legs){
   for(const e of graph.get(token)??[]){
    if(traversalSteps===maximumTraversalSteps){traversalComplete=false;counters.enumerationComplete=false;return}
    traversalSteps++;
    if(seenPools.has(e.poolKey))continue;
    const depth=legs.length+1,closes=e.tokenOut===principal;
    if(closes){
     if(depth!==hopCount)continue;
     counters.enumeratedPaths++;
     if(paths.length<maximumPaths){paths.push([...legs,e]);counters.retainedPaths++}
     else counters.knownUnretainedPaths++;
     continue;
    }
    if(depth>=hopCount||seenTokens.has(e.tokenOut))continue;
    walk(e.tokenOut,new Set([...seenTokens,e.tokenOut]),new Set([...seenPools,e.poolKey]),[...legs,e]);
    if(!traversalComplete)return;
   }
  }
  if(traversalComplete)walk(principal,new Set([principal]),new Set(),[]);
  else counters.enumerationComplete=false;
 }
 const results=[],cache=new Map();let quoteCalls=0,cacheHits=0;
 const quoteResult=(e,input)=>{
  const key=e.directedKey+'|'+e.snapshotDigest+'|'+input;
  if(cache.has(key)){cacheHits++;return cache.get(key)}
  if(quoteCalls>=maximumQuoteCalls)return {kind:'budget'};
  quoteCalls++;
  let q,claimedQuoted=false,clean={kind:'unavailable',reason:'local_quote_unavailable'};
  try{
   q=quote(freeze({block:pin,poolIdentity:e.identity,poolKey:e.poolKey,directedKey:e.directedKey,venue:e.venue,tokenIn:e.tokenIn,tokenOut:e.tokenOut,snapshotDigest:e.snapshotDigest,amountInUnits:input}));
   claimedQuoted=q?.status==='quoted';
   if(claimedQuoted&&q.executable===false&&q.currentVerified===false&&q.poolKey===e.poolKey&&q.directedKey===e.directedKey&&q.tokenIn===e.tokenIn&&q.tokenOut===e.tokenOut&&q.snapshotDigest===e.snapshotDigest&&q.amountInUnits===input&&q.consumedInputUnits===input&&same(pin,blockRef(q.block))){
    clean={kind:'quoted',output:units(q.amountOutUnits)};
   }else if(claimedQuoted)clean={kind:'unavailable',reason:'invalid_local_quote_evidence'};
  }catch{if(claimedQuoted)clean={kind:'unavailable',reason:'invalid_local_quote_evidence'};}
  cache.set(key,clean);return clean;
 };
 for(const path of paths)for(const principalUnits of amounts){
  const tokenOrder=[principal,...path.map(e=>e.tokenOut)],poolKeys=path.map(e=>e.poolKey),directedKeys=path.map(e=>e.directedKey);
  const row={hopCount:path.length,pathKey:directedKeys.join('~'),principalUnits,tokenOrder,poolKeys,directedKeys,venues:path.map(e=>e.venue),legs:[],status:'unavailable',reasonCodes:[],returnedUnits:null,grossPrincipalUnits:null,estimatedNetUnits:null,...FLAGS};
  const unavailable=path.filter(e=>e.disposition!=='supported').map(e=>({directedKey:e.directedKey,disposition:e.disposition}));
  if(unavailable.length){row.status='unsupported_or_unknown_direction';row.reasonCodes=['local_direction_not_supported'];row.unavailableDirections=unavailable;results.push(row);continue}
  if(quote===null){row.status='no_quote_adapter';row.reasonCodes=['no_local_quote_adapter'];results.push(row);continue}
  let input=principalUnits;
  for(const e of path){
   const q=quoteResult(e,input);
   if(q.kind==='budget'){row.status=row.legs.length?'withheld_quote_budget':'unsearched_quote_budget';row.reasonCodes=['local_quote_budget_exhausted'];break}
   if(q.kind!=='quoted'){row.status='quote_unavailable';row.reasonCodes=[q.reason];break}
   row.legs.push({poolKey:e.poolKey,directedKey:e.directedKey,tokenIn:e.tokenIn,tokenOut:e.tokenOut,snapshotDigest:e.snapshotDigest,venue:e.venue,amountInUnits:input,amountOutUnits:q.output});
   input=q.output;
  }
  if(row.legs.length===path.length){row.status='local_amount_estimate_only';row.returnedUnits=input;row.grossPrincipalUnits=String(BigInt(input)-BigInt(principalUnits));row.reasonCodes=['independent_local_estimates_not_atomic_settlement','loan_availability_unknown','execution_cost_unknown','historical_scope_only'];}
  results.push(row);
 }
 const count=s=>results.filter(r=>r.status===s).length;
 const sum=k=>byHop.reduce((a,r)=>a+r[k],0),knownPathCount=sum('enumeratedPaths');
 const coverage={suppliedPools:pools.length,distinctTokens:allTokens.size,declaredAmounts:amounts.length,topologyEnumerationComplete:traversalComplete,remainingTopologyUnknown:!traversalComplete,enumeratedPathCount:knownPathCount,possiblePathSizeRows:traversalComplete?knownPathCount*amounts.length:null,knownPathSizeRowsLowerBound:knownPathCount*amounts.length,retainedPaths:paths.length,knownUnretainedPaths:sum('knownUnretainedPaths'),knownUnretainedPathSizeRows:sum('knownUnretainedPaths')*amounts.length,retainedPathSizeRows:results.length,
  unsupportedOrUnknownDirectionRows:count('unsupported_or_unknown_direction'),noQuoteAdapterRows:count('no_quote_adapter'),quotedRows:count('local_amount_estimate_only'),quoteUnavailableRows:count('quote_unavailable'),withheldQuoteBudgetRows:count('withheld_quote_budget'),unsearchedQuoteBudgetRows:count('unsearched_quote_budget'),quoteCalls,cacheHits,traversalSteps,maximumPaths,maximumQuoteCalls,maximumTraversalSteps,byHop};
 return {schemaVersion:1,mode:'bounded_historical_route_research_only',block:{...pin},principalToken:principal,rows:results,coverage,...FLAGS,lookaheadVerified:false,notice:'Historical exact-block topology and independent local estimates only; no proof of when source data became available, freshness, quote execution, settlement, net profit or eligibility. Unseen paths, unsupported directions and withheld amounts are not zero.'};
}
