/** Versioned, read-only route evidence projection.
 * Internal adapter boundary: callers must verify archive bytes/receipts or
 * independently obtain matching block-pinned RPC evidence before invoking.
 * A provenance digest supplied here is not chain verification. Never expose
 * this function as a public endpoint accepting a caller's pool attestation.
 * The existing two/three-leg gates remain the only assessment authority.
 */
import {createHash} from 'node:crypto';
import {classifyCandidate,CANDIDATE_GATE_CONSTANTS as C} from './candidate-gate.mjs';
import {classifyTriangleCandidate} from './triangle-candidate-gate.mjs';
import {SIX_FAMILY_PROFILE} from './triangle-profile.mjs';
const U256=(1n<<256n)-1n;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function requireEvidence(v){if(!v)throw Error('Invalid normalized route evidence');}
function integer(x,max=U256){requireEvidence(typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x)&&BigInt(x)<=max);return BigInt(x);}
function positive(x,max=U256){const n=integer(x,max);requireEvidence(n>0n);return n;}
function address(x){requireEvidence(typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0+$/i.test(x));return x.toLowerCase();}
function idHash(x){requireEvidence(typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0+$/i.test(x));return x.toLowerCase();}
function canonicalTimestamp(x){requireEvidence(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isSafeInteger(Date.parse(x))&&Date.parse(x)>=0&&new Date(Date.parse(x)).toISOString()===x);return x;}
function block(v){requireEvidence(record(v));return {number:String(positive(v.number,BigInt(Number.MAX_SAFE_INTEGER))),hash:idHash(v.hash),timestamp:canonicalTimestamp(v.timestamp)};}
const sameBlock=(a,b)=>a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp;
function atBlock(v,pin){
 // Legacy two-leg evidence may omit a nested timestamp, which the
 // original gate accepts when number/hash match the verified main pin.
 requireEvidence(record(v)&&String(positive(v.number,BigInt(Number.MAX_SAFE_INTEGER)))===pin.number&&idHash(v.hash)===pin.hash&&
  (v.timestamp===undefined||canonicalTimestamp(v.timestamp)===pin.timestamp));
 return {...pin};
}
function venue(v){requireEvidence(typeof v==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(v));return v;}
function descriptor(v){requireEvidence(typeof v==='string'&&/^[a-z0-9][a-z0-9_-]{0,99}$/.test(v));return v;}
function provenance(p,mode){
 requireEvidence(record(p)&&['historical_archive','event_quote_archive'].includes(p.sourceType)&&
  p.sourceType===(mode==='historical'?'historical_archive':'event_quote_archive')&&
  typeof p.archiveId==='string'&&/^[a-z0-9][a-z0-9._-]{0,159}\.json(?:\.gz)?$/.test(p.archiveId)&&
  typeof p.archiveSha256==='string'&&/^[a-f0-9]{64}$/.test(p.archiveSha256)&&!/^0+$/.test(p.archiveSha256)&&
  Number.isSafeInteger(p.sampleIndex)&&p.sampleIndex>=0&&p.sampleIndex<=100000&&
  Number.isSafeInteger(p.routeIndex)&&p.routeIndex>=0&&p.routeIndex<=100000&&
  p.receiptVerification===(mode==='historical'?'archive_sha_bound':'exact_receipt_replay'));
 return {sourceType:p.sourceType,archiveId:p.archiveId,archiveSha256:p.archiveSha256,sampleIndex:p.sampleIndex,routeIndex:p.routeIndex,receiptVerification:p.receiptVerification};
}
function routeRegistry(rows,pin){
 requireEvidence(Array.isArray(rows)&&rows.length>=2&&rows.length<=64);
 const byId=new Map();
 for(const r of rows){
  requireEvidence(record(r)&&r.status==='registered_at_block'&&(r.chainId===undefined||r.chainId===C.chainId));
  const poolId=address(r.poolId),token0=address(r.token0),token1=address(r.token1);
  requireEvidence(token0!==token1&&poolId!==token0&&poolId!==token1&&!byId.has(poolId));
  byId.set(poolId,{poolId,venue:venue(r.venue),token0,token1,block:atBlock(r.block,pin),
   ...(r.factory===undefined?{}:{factory:address(r.factory)}),...(r.descriptorId===undefined?{}:{descriptorId:descriptor(r.descriptorId)})});
 }
 return byId;
}
function routeFacts(c,pin,registry,profile){
 requireEvidence(Array.isArray(c.legs)&&[2,3].includes(c.legs.length)&&Array.isArray(c.poolIds)&&c.poolIds.length===c.legs.length);
 const poolIds=c.poolIds.map(address);requireEvidence(new Set(poolIds).size===poolIds.length);
 const principal=positive(c.principalUnits,100000000000n),returned=positive(c.returnedUnits);
 const legs=c.legs.map((l,i)=>{
  requireEvidence(record(l)&&l.source==='pinned_read_only_quote'&&(l.status===undefined||l.status==='quoted')&&(l.chainId===undefined||l.chainId===C.chainId));
  const poolId=address(l.poolId),registered=registry.get(poolId),tokenIn=address(l.tokenIn),tokenOut=address(l.tokenOut);
  requireEvidence(poolId===poolIds[i]&&registered&&registered.venue===venue(l.venue)&&tokenIn!==tokenOut&&
   ((registered.token0===tokenIn&&registered.token1===tokenOut)||(registered.token1===tokenIn&&registered.token0===tokenOut))&&
   (l.factory===undefined?registered.factory===undefined:address(l.factory)===registered.factory));
  return {poolId,venue:registered.venue,descriptorId:registered.descriptorId??null,factory:registered.factory??null,tokenIn,tokenOut,
   amountInUnits:String(positive(l.amountInUnits)),amountOutUnits:String(positive(l.amountOutUnits)),block:atBlock(l.block,pin),source:'pinned_read_only_quote'};
 });
 requireEvidence(legs[0].tokenIn===C.usdc&&legs.at(-1).tokenOut===C.usdc&&legs[0].amountInUnits===String(principal)&&legs.at(-1).amountOutUnits===String(returned));
 for(let i=1;i<legs.length;i++)requireEvidence(legs[i-1].tokenOut===legs[i].tokenIn&&legs[i-1].amountOutUnits===legs[i].amountInUnits);
 const mids=legs.slice(0,-1).map(l=>l.tokenOut);
 requireEvidence(!mids.includes(C.usdc)&&new Set(mids).size===mids.length);
 return {route:{legCount:legs.length,poolIds,legs,graphProfile:profile??null},quote:{principalUnits:String(principal),returnedUnits:String(returned),grossUsdcUnits:String(returned-principal)}};
}
function economics(c,pin,assessment){
 let fee=null,feeRef=null,gas=null,gasBasis=null,loan={status:'unknown'};
 // Expose only block-matched, arithmetically consistent positive/zero
 // recorded loan premiums and positive explicit reserves, not malformed
 // cost inputs. A stale gate cannot validate costs; check these facts
 // independently without admitting a stale result or computing live net.
 try{
  if(c.feeCeilUnits!==null&&c.feeCeilUnits!==undefined){
   const f=integer(c.feeCeilUnits),ref=c.loanFeeReference,bps=integer(ref?.basisPoints,1000n);
   requireEvidence(ref.status==='observed'&&ref.provider==='Aave V3'&&(ref.chainId===undefined||ref.chainId===C.chainId)&&
    f===(positive(c.principalUnits)*bps+9999n)/10000n);
   feeRef={status:'observed',provider:'Aave V3',basisPoints:String(bps),block:atBlock(ref.block,pin)};
   fee=String(f);
  }
 }catch{fee=null;feeRef=null;}
 try{
  if(c.gasReserveUnits!==null&&c.gasReserveUnits!==undefined){
   const g=positive(c.gasReserveUnits),b=c.gasBasis;
   requireEvidence(['explicit_reserve','block_fee_budget'].includes(b?.kind)&&(b.chainId===undefined||b.chainId===C.chainId)&&integer(b.amountUnits)===g);
   gasBasis={kind:b.kind,amountUnits:String(g),block:atBlock(b.block,pin)};gas=String(g);
  }
 }catch{gas=null;gasBasis=null;}
 try{
  const l=c.loanAvailability;
  if(record(l)&&['observed_available','observed_insufficient'].includes(l.status)){
   requireEvidence(l.provider==='Aave V3'&&address(l.asset)===C.usdc&&(l.chainId===undefined||l.chainId===C.chainId)&&
    typeof l.flashLoanEnabled==='boolean'&&typeof l.active==='boolean'&&typeof l.paused==='boolean'&&
    (l.poolAddress===undefined||address(l.poolAddress)===C.aavePool));
   loan={status:l.status,provider:'Aave V3',asset:C.usdc,block:atBlock(l.block,pin),flashLoanEnabled:l.flashLoanEnabled,active:l.active,paused:l.paused,availableLiquidityUnits:String(integer(l.availableLiquidityUnits))};
  }else if(l?.status==='unavailable')loan={status:'unavailable'};
 }catch{loan={status:'unknown'};}
 return {feeCeilUnits:fee,gasReserveUnits:gas,loanFeeReference:feeRef,gasBasis,loanAvailability:loan,
  estimatedNetUsdcUnits:assessment.estimatedNetUsdcUnits,actualExecutionGasUsdcUnits:null};
}
export function projectRouteEvidence({candidate:c,verifiedPools,nowMs,provenance:rawSource,graphProfile,venueBindings}={}){
 requireEvidence(record(c)&&['historical','live'].includes(c.mode)&&c.chainId===C.chainId&&c.source==='pinned_read_only_quotes'&&
  (c.status===undefined||c.status==='quoted')&&c.executable!==true&&Number.isSafeInteger(nowMs)&&nowMs>=0&&nowMs<=8.64e15);
 const source=provenance(rawSource,c.mode),pin=block(c.block),observedHead=block(c.observedHead);
 requireEvidence(graphProfile===undefined||graphProfile===SIX_FAMILY_PROFILE);
 const byId=routeRegistry(verifiedPools,pin),facts=routeFacts(c,pin,byId,graphProfile);
 const registryRows=[...byId.values()].sort((a,b)=>a.poolId.localeCompare(b.poolId));
 const registryEvidence={poolCount:registryRows.length,registrySha256:createHash('sha256').update(JSON.stringify(registryRows)).digest('hex'),source:'adapter_attested_archive_registry'};
 requireEvidence(facts.route.legCount===3||graphProfile===undefined);
 // Run existing shared temporal + economic policy without relabeling stale
 // live evidence as historical. Classification is not independent chain proof.
 const assess=facts.route.legCount===2?classifyCandidate:classifyTriangleCandidate;
 const assessment=assess(c,{verifiedPools,nowMs,...(graphProfile===undefined?{}:{graphProfile,venueBindings})});
 requireEvidence(assessment.executable===false);
 const reason=assessment.status==='withheld'?'assessment_withheld':
  /positive_estimate_only$/.test(assessment.status)?'requires_separate_supported_local_replay':'not_positive_under_evidence';
 return {schemaVersion:1,source,mode:c.mode,chainId:C.chainId,block:pin,observedHead,observedAtUtc:new Date(nowMs).toISOString(),
  ...facts,registryEvidence,economics:economics(c,pin,assessment),assessment,replayAdmission:{status:'blocked',reason},executable:false,
  notice:'Internal read-only projection of adapter-verified evidence. The source digest is not independent chain proof. Observed raw quotes are not current execution or profit; stale candidates remain withheld. No local replay authorization is granted by this envelope.'};
}
