// Pure bounded follow-up scaffold, no network transport or CLI.
// Separate prospective range evidence and exact spot receipts; never quotes/execution.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import {getAddress,keccak256} from 'ethers';
import {buildDeclaration as rangeDeclaration,replayEvidence as replayRange,bytes,journalBytes} from './weth-prospective-range.mjs';
import {ABI,slotAbi,decodeChunk,project,conditionalRows} from './v3-flow-stratified-spot.mjs';
import {readVerifiedEvidence as readTemporal,AGGREGATE_ABI} from './v3-temporal-spot-aggregate.mjs';
import {MULTICALL} from './v3-state-aggregate.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(x,r)=>{if(!x)throw Error(r)},lo=x=>String(x).toLowerCase(),addr=getAddress,qty=x=>'0x'+BigInt(x).toString(16),source=n=>sha(readFileSync(new URL(n,import.meta.url)));
const refs=Object.freeze({flow:'e5122d442cdc86e3dfd2a3422fc5852b0ea4ffae9daa2dc790ed570cc5826825',temporal:'efbd734287eac9208c468191265cda55a3fd47e50a2039d6e4fca0ef16d2c0a3',range:'b1d6a056142d75338b0e74117590cbf4f6b0dfe30c7b7c126f8a684e22c6b610',temporalDeclaration:'7e361cc513c44e07875a2d3c8c2e9d5f721483a3a55a012676d84e404a220434',temporalResultGzip:'5c5ff87b01f28ece32cb8f65f0c5e32ff9afb70279e9af8245a418f6e7085e79'});
const B=Object.freeze({hardMaxOriginReads:45,paceMs:525,minimumObservedPaceMs:520,timeoutMs:12000,maxResponseBytes:1000000,maxArchiveBytes:48*1024*1024,maxJournalBytes:24*1024*1024,subcallGasLimit:500000,maximumSubcallsPerChunk:24,outerGasLimit:'0xe4e1c0'});
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',WETH='0x4200000000000000000000000000000000000006',AAVE='0xa238dd80c259a72e81d7e4664a9801593f98d1c5';
const digestPattern=/^[a-f0-9]{64}$/,hashPattern=/^0x[a-f0-9]{64}$/;
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
const validHead=h=>h&&typeof h.number==='string'&&/^[1-9][0-9]*$/.test(h.number)&&hashPattern.test(h.hash)&&hashPattern.test(h.parentHash)&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0&&eq(h,core(h));
const readPinned=(n,h)=>{const b=readFileSync(new URL(n,dir));ok(b.length<=B.maxArchiveBytes&&sha(b)===h,'prior_archive_digest');return b;};
let priorPromise;
async function priorContext(){if(!priorPromise)priorPromise=(async()=>{
 ok(source('./v3-flow-stratified-spot.mjs')===refs.flow&&source('./v3-temporal-spot-aggregate.mjs')===refs.temporal&&source('./weth-prospective-range.mjs')===refs.range,'prior_source_changed');
 const dr=readPinned('base-2026-12-31-v3-temporal-spot-aggregate-declaration.json',refs.temporalDeclaration),d=JSON.parse(dr);
 ok(bytes(d).equals(dr),'prior_noncanonical');
 const prior=await readTemporal(new URL('base-2026-12-31-v3-temporal-spot-aggregate-result.json.gz',dir),refs.temporalResultGzip);
 ok(prior.status==='observed'&&prior.coverage.middleIndependentRawMatches===88&&prior.blocks.length===3&&prior.blocks.every(b=>b.canonicalRecheckMatched),'prior_scope');
 const ids=rangeDeclaration().addresses,pools=d.pools.filter(p=>ids.includes(p.poolId)).sort((a,b)=>a.poolId.localeCompare(b.poolId)),tokens=d.tokens.filter(t=>[USDC,WETH].includes(t.address));
 ok(pools.length===4&&tokens.length===2&&tokens.find(t=>t.address===USDC).decimals===6&&tokens.find(t=>t.address===WETH).decimals===18&&pools.every(p=>p.token0===WETH&&p.token1===USDC&&[100,500].includes(p.feePips)&&p.tickSpacing===(p.feePips===100?1:10)),'prior_pool_scope');
 const runtimeAddresses=[...pools.map(p=>p.poolId),...new Set(pools.map(p=>lo(p.factory))),lo(MULTICALL)];
 const runtime=runtimeAddresses.map(address=>{const r=d.runtimeReferences.expected.find(x=>x.address===address);ok(r&&prior.blocks.every(b=>b.runtimes.some(x=>x.address===address&&x.keccak256===r.hash)),'runtime_pin scope');return r;});
 ok(runtime.length===7,'runtime_count');
 return {pools,tokens,runtime};
 })(); return priorPromise;}
function verifyRangeBytes(rangeArtifact,journalArtifact,declarationArtifact,pins){
 for(const key of ['resultGzip','resultRaw','journalGzip','journalRaw','declaration'])ok(digestPattern.test(pins[key]),'source_digest_missing');
 const parse=(b,g,r,max)=>{ok(Buffer.isBuffer(b)&&b.length<=max&&sha(b)===g,'range_compressed_digest');const raw=gunzipSync(b,{maxOutputLength:max});ok(sha(raw)===r,'range_decoded_digest');return raw;};
 const rd=rangeDeclaration();ok(Buffer.isBuffer(declarationArtifact)&&sha(declarationArtifact)===pins.declaration&&bytes(rd).equals(declarationArtifact),'range_declaration_mismatch');
 const raw=parse(rangeArtifact,pins.resultGzip,pins.resultRaw,B.maxArchiveBytes),jr=parse(journalArtifact,pins.journalGzip,pins.journalRaw,B.maxJournalBytes),a=JSON.parse(raw),lines=jr.length?jr.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(lines).equals(jr),'range_noncanonical');replayRange(a,rd,lines);ok(a.sourceType==='actual_historical_range_flow_only'&&a.projection.rangeEndpointsMatched===true&&a.currentVerified===false&&a.exactQuoteAttempted===false&&a.candidateEligible===false&&a.executable===false,'actual_range_required');
 return a;
}
function deriveScopes(projection){
 ok(Array.isArray(projection.selection)&&projection.selection.length===2&&eq(projection.selection.map(x=>x.sign),['positive','negative'])&&Array.isArray(projection.anchors),'range_selection_shape');
 const hmap=new Map(),strata=[];
 for(const s of projection.selection){
  if(s.selected===null){strata.push({sign:s.sign,selected:null,status:'no_qualifying_event',headHashes:[]});continue;}
  const x=projection.anchors.find(x=>x.selectedBlock===s.selected.blockNumber&&x.expectedHash===s.selected.blockHash);
  if(!x||x.status!=='historical_exact_selected_anchor'||!x.exactLogIdentityMatched){strata.push({sign:s.sign,selected:s.selected,status:'withheld_unreconciled_anchor',headHashes:[]});continue;}
  ok(validHead(x.event)&&validHead(x.parent)&&x.event.number===x.selectedBlock&&x.event.hash===x.expectedHash&&x.event.parentHash===x.parent.hash&&BigInt(x.parent.number)+1n===BigInt(x.event.number)&&x.parent.timestampSeconds<=x.event.timestampSeconds,'anchor_identity');
  for(const h of [x.parent,x.event]){if(hmap.has(h.hash))ok(eq(h,hmap.get(h.hash)),'head_conflict');else hmap.set(h.hash,h);}
  strata.push({sign:s.sign,selected:s.selected,status:'historical_exact_anchor',headHashes:[x.parent.hash,x.event.hash]});
 }
 const heads=[...hmap.values()].sort((x,y)=>BigInt(x.number)<BigInt(y.number)?-1:1);
 ok(heads.length<=4&&new Set(heads.map(h=>h.number)).size===heads.length,'head_scope');return {strata,heads};
}
async function buildPlan(projection,pins,fixture,sourceRangeFinishedAt=null){
 const {strata,heads}=deriveScopes(projection),{pools,tokens,runtime}=await priorContext(),requests=[],blocks=[];
 if(heads.length)requests.push({method:'eth_chainId',params:[],role:'chain'});
 const sub=(target,fn,args=[],poolId=null,iface=ABI)=>({target:addr(target),fn,poolId,callData:iface.encodeFunctionData(fn,args),gasLimit:B.subcallGasLimit});
 for(const head of heads){
  const subs=[...pools.map(p=>sub(p.factory,'getPool',[p.token0,p.token1,p.feePips],p.poolId)),...tokens.map(t=>sub(t.address,'decimals')),sub(AAVE,'FLASHLOAN_PREMIUM_TOTAL'),...pools.flatMap(p=>['factory','token0','token1','fee','tickSpacing','slot0','liquidity'].map(fn=>sub(p.poolId,fn,[],p.poolId,fn==='slot0'?slotAbi(p.venue):ABI)))],chunks=[subs.slice(0,24),subs.slice(24)];
  ok(subs.length===35,'getter_scope');
  const rows=['10000000','1000000000'].flatMap(principalUnits=>pools.flatMap(x=>pools.filter(y=>x.poolId!==y.poolId).map(y=>({pair:'WETH',principalUnits,poolIds:[x.poolId,y.poolId],tokenOrder:[USDC,WETH,USDC]}))));
  ok(rows.length===24,'route_scope');blocks.push({head,pairs:['WETH'],pools,tokens,runtime,chunks,rows});
  const add=s=>requests.push({...s,head});
  add({method:'eth_getBlockByNumber',params:[qty(head.number),false],role:'pre_header'});
  for(const r of runtime)add({method:'eth_getCode',params:[addr(r.address),head.hash],role:'runtime',address:r.address,expected:r.hash});
  for(const [chunkIndex,c] of chunks.entries())add({method:'eth_call',params:[{to:addr(MULTICALL),data:AGGREGATE_ABI.encodeFunctionData('multicall',[c.map(({target,gasLimit,callData})=>({target,gasLimit,callData}))]),gas:B.outerGasLimit},head.hash],role:'aggregate',chunkIndex});
  add({method:'eth_getBlockByNumber',params:[qty(head.number),false],role:'post_header'});
 }
 const maxOriginReads=heads.length?1+11*heads.length:0;
 ok(requests.length===maxOriginReads&&maxOriginReads<=B.hardMaxOriginReads,'read_scope');
 return {schemaVersion:1,profile:'weth_prospective_historical_spot_liquidity_v1',sourceType:fixture?'synthetic_planning_fixture':'predeclared_actual_exact_prospective_scope',chainId:8453,provider:'alchemy_base_mainnet_api_key',sourcePins:pins,sourceRangeFinishedAt,sourceSHA256:{collector:source('./weth-prospective-spot.mjs'),...refs},strata,blocks,requests:requests.map((s,i)=>({...s,id:i+1})),bounds:{...B,maxOriginReads},plannedHeads:heads.length,plannedPoolHeads:heads.length*4,plannedRows:heads.length*24,plannedSubcalls:heads.length*35,gasReserveUsdcUnits:'50000',loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,independentDirectGetterParityAtNewHeads:false,providerCompletenessProven:false,sourceBytecodeEquivalent:false,currentVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false,networkAuthorized:false};
}
// Actual evidence requires exact compressed and raw archive pins plus replay. No wire available.
export async function deriveDeclaration({rangeArtifact,journalArtifact,declarationArtifact,pins}){const a=verifyRangeBytes(rangeArtifact,journalArtifact,declarationArtifact,pins);return buildPlan(a.projection,structuredClone(pins),false,a.finishedAt);}
// Fixture plans cannot be promoted to actual; no actual enrollment through this export.
export async function deriveFixtureDeclaration(projection){return buildPlan(projection,null,true);}
function time(t){const k=Date.parse(t);ok(typeof t==='string'&&Number.isSafeInteger(k)&&new Date(k).toISOString()===t,'invalid_time');return k;}
function safeReason(e){return /^[a-z0-9_]{1,80}$/.test(e?.message)?e.message:'validation_error';}
export function projectJournal(d,lines,{startedAt,finishedAt,sourceType}){
 ok(time(finishedAt)>=time(startedAt)&&(d.sourceRangeFinishedAt===null||time(startedAt)>=time(d.sourceRangeFinishedAt)),'acquisition_time');
 ok(Array.isArray(lines)&&lines.length<=d.bounds.maxOriginReads&&d.bounds.maxOriginReads<=B.hardMaxOriginReads&&journalBytes(lines).length<=B.maxJournalBytes,'journal_cap');
 ok((d.sourceType==='synthetic_planning_fixture'&&sourceType==='synthetic_transport_fixture')||(d.sourceType==='predeclared_actual_exact_prospective_scope'&&sourceType==='actual_historical_aggregate_spot_liquidity'),'source_type');
 const blocks=d.blocks.map(b=>({head:b.head,canonicalRecheckMatched:false,status:'not_started',subs:[],runtimes:[],headerIds:[],observation:null,rows:conditionalRows(b,null)}));
 let last=null,failure=null,current=null;
 for(const [i,r] of lines.entries()){
  const s=d.requests[i];ok(s&&r.id===i+1&&r.id===s.id&&r.method===s.method&&r.role===s.role&&eq(r.params,s.params)&&r.headHash===(s.head?.hash??null),'journal_scope');
  const st=time(r.startedAt),en=time(r.finishedAt);ok(st>=time(startedAt)&&en>=st&&en<=time(finishedAt)&&(last===null||st-last>=B.minimumObservedPaceMs)&&['result','error'].filter(k=>Object.hasOwn(r,k)).length===1,'journal_time_or_shape');last=en;
  const b=d.blocks.find(x=>x.head.hash===s.head?.hash);if(b)current=blocks.find(x=>x.head.hash===b.head.hash);
  try{
   if(r.error){ok(/^[a-z0-9_]{1,80}$/.test(r.error),'bad_error');throw Error(r.error);}
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');continue;}
   current.status='incomplete';
   if(s.role==='pre_header'||s.role==='post_header'){
    ok(eq(core(normalizeHead(r.result)),s.head)&&reconstructHeaderHash(r.result)===s.head.hash,'canonical_header_mismatch');current.headerIds.push(r.id);
    if(s.role==='post_header'){const obs=project(b,current.subs,current.runtimes,current.headerIds);current.rows=conditionalRows(b,obs);current.observation=obs;current.canonicalRecheckMatched=true;current.status='historical_aggregate_spot_liquidity_observed';current=null;}
   }else if(s.role==='runtime'){ok(typeof r.result==='string'&&/^0x(?:[0-9a-f]{2})+$/.test(r.result)&&keccak256(r.result)===s.expected,'runtime_mismatch');current.runtimes.push({address:s.address,keccak256:s.expected,journalId:r.id});}
   else if(s.role==='aggregate')current.subs.push(...decodeChunk(r.result,b,s.chunkIndex,r));
   else throw Error('role_invalid');
  }catch(e){failure={id:r.id,role:r.role,headHash:s.head?.hash??null,reason:safeReason(e)};ok(i===lines.length-1,'journal_after_failure');break;}
 }
 if(!failure&&lines.length!==d.requests.length){const s=d.requests[lines.length];failure={id:s.id,role:s.role,headHash:s.head?.hash??null,reason:'incomplete_scope'};}
 if(failure&&current){current.status='withheld_incomplete_canonical_or_identity';current.observation=null;current.canonicalRecheckMatched=false;current.rows=conditionalRows(d.blocks.find(b=>b.head.hash===current.head.hash),null);}
 const rows=blocks.flatMap(b=>b.rows),count=x=>rows.filter(r=>r.status===x).length,complete=blocks.filter(b=>b.canonicalRecheckMatched);
 return {schemaVersion:1,sourceType,declarationSHA256:sha(bytes(d)),status:failure?'partial_or_unavailable':d.blocks.length?'observed_aggregate_spot_liquidity_only':'no_qualified_anchors',failure,startedAt,finishedAt,requests:lines.length,journalSHA256:sha(journalBytes(lines)),journal:lines,blocks,coverage:{plannedRows:d.plannedRows,plannedPoolHeads:d.plannedPoolHeads,plannedSubcalls:d.plannedSubcalls,completeHeads:complete.length,observedPoolHeads:complete.reduce((n,b)=>n+b.observation.pools.length,0),grossNonpositiveCeilings:count('conditional_ceiling_gross_nonpositive'),referenceFeeNonpositiveCeilings:count('conditional_ceiling_reference_fee_nonpositive'),assumedReserveNonpositiveCeilings:count('conditional_ceiling_assumed_reserve_nonpositive'),inconclusiveCeilings:count('conditional_ceiling_inconclusive_not_a_quote'),withheldRows:rows.filter(r=>r.status.startsWith('withheld')).length},independentDirectGetterParityAtNewHeads:false,providerCompletenessProven:false,sourceBytecodeEquivalent:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
export function replayEvidence(a,d,lines=a.journal){ok(a.declarationSHA256===sha(bytes(d))&&a.requests===lines.length&&eq(a.journal,lines)&&a.journalSHA256===sha(journalBytes(lines)),'archive_scope');const result=projectJournal(d,lines,{startedAt:a.startedAt,finishedAt:a.finishedAt,sourceType:a.sourceType});ok(eq(result,a),'archive_replay_mismatch');return a;}
