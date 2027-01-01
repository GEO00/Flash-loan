// Fixed archive chronology. No network, no intra-block state reconstruction,
// and no claim that an unobserved event means an unchanged pool.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {replay,normalizeRange,POOLS,TOPICS} from './aero-token-pool-activity.mjs';
const dir=new URL('../docs/evidence/',import.meta.url);
const prefix='base-2026-12-31-aero-token-pool-activity-';
const pin=Object.freeze({manifest:'fc21e9118af48940d42cc6fe9daa8192370e91e61b47910a8aa0544b63d1748c',resultGzip:'3abf2591baddb693bb05772206fb719e6720b53f674888fa337e141043e17fa8',resultRaw:'8dd76f0dc30a824f618d155c7023f0ba7e209618fa6ad111e84c84d823b4d00f',journalGzip:'be5fa5f22ee3d1c57fd84c40b11187a5e424e5ce3269b40db122a7159a88eea1',journalRaw:'26782499c311cc9a8e2fba912d920309afde14b5799c6ba84b566d1ba67b4d39'});
const BASIC='0xf634058dc94e6bf8e828e27621320c423bc8b18e',CL='0x422df9aa896e883c9cdcbad309c0785b7364a1cf',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const FIRST=77556034,LAST=77557033;
const sha=b=>createHash('sha256').update(b).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(v,r)=>{if(!v)throw Error(r);};
const flags=Object.freeze({providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,fullWindowCodeIdentityVerified:false,transactionBoundaryStateVerified:false,unchangedStateInUnobservedBlocksProven:false,currentVerified:false,exactQuoteAttempted:false,quoteEligible:false,candidateEligible:false,executable:false,profitDetermined:false,opportunityPersistenceVerified:false,inclusionVerified:false,networkAuthorized:false});
function read(n,d,cap){const b=readFileSync(new URL(prefix+n,dir));check(b.length<=cap&&sha(b)===d,'archive_digest');return b}
function readGzip(n,g,r,cap){const b=gunzipSync(read(n,g,cap),{maxOutputLength:cap});check(sha(b)===r,'archive_raw_digest');return b}
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()]};
const unique=x=>[...new Set(x)];
function gapSummary(rows){
 const b=unique(rows.map(r=>Number(r.blockNumber)));
 check(b.every((n,i)=>i===0||b[i-1]<n),'gap_order');
 const diffs=b.slice(1).map((n,i)=>n-b[i]),hist={};
 for(const d of diffs)hist[d]=(hist[d]??0)+1;
 return{uniqueEventBlocks:b.length,firstObservedEventBlock:b[0]??null,lastObservedEventBlock:b.at(-1)??null,leadingWindowBlocksWithoutReturnedEvent:b.length?b[0]-FIRST:null,trailingWindowBlocksWithoutReturnedEvent:b.length?LAST-b.at(-1):null,adjacentObservedBlockGapCount:diffs.length,minObservedBlockDifference:diffs.length?Math.min(...diffs):null,maxObservedBlockDifference:diffs.length?Math.max(...diffs):null,blockDifferenceHistogram:hist,interveningBlocksWithoutReturnedEvent:diffs.reduce((n,d)=>n+d-1,0)};
}
const eventId=r=>({poolAddress:r.poolAddress,blockNumber:r.blockNumber,blockHash:r.blockHash,transactionIndex:r.transactionIndex,transactionHash:r.transactionHash,logIndex:r.logIndex});
function byKey(a,b){
 for(const k of ['blockNumber','transactionIndex','logIndex']){
  const x=BigInt(a[k]),y=BigInt(b[k]);if(x!==y)return x<y?-1:1;
 }
 return 0;
}
export function buildAeroSmallestBundleEventChronology(){
 const m=JSON.parse(read('manifest.json',pin.manifest,1024*1024)),a=JSON.parse(readGzip('result.json.gz',pin.resultGzip,pin.resultRaw,48*1024*1024)),j=readGzip('journal.jsonl.gz',pin.journalGzip,pin.journalRaw,24*1024*1024).toString().trimEnd().split('\n').map(JSON.parse);
 check(eq(a.journal,j)&&a.journalSHA256===pin.journalRaw,'journal_binding');
 const v=replay(a,m,j);
 check(v.failure===null&&v.requests===105&&v.projection.rangeEndpointsMatched&&v.projection.completedRangeBlocks===1000&&Object.values(v.gates).every(Boolean)&&m.chainId===8453&&m.firstBlock===FIRST&&m.lastBlock===LAST&&!v.providerCompletenessProven&&!v.transactionBoundaryStateVerified&&!v.executable,'frozen_activity_scope');
 const pools=[BASIC,CL].map(a=>POOLS.find(p=>p.poolAddress===a));
 check(pools[0].factoryRole==='volatile'&&pools[1].factoryRole==='cl'&&pools[1].tickSpacing===100&&pools.every(p=>p.referenceTokenAddress===USDC)&&pools.every(p=>p.token0==='0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee')&&pools.every(p=>p.token1===USDC)&&eq(m.topics,TOPICS),'pool_scope');
 const rows=[];
 for(const r of v.journal.filter(x=>x.role==='range')){
  const q=r.params[0],decoded=normalizeRange(r.result,Number(BigInt(q.fromBlock)),Number(BigInt(q.toBlock)));
  for(const e of decoded.filter(e=>[BASIC,CL].includes(e.poolAddress))){
   const expected=e.poolAddress===BASIC?'basic':'cl';
   check(e.family===expected&&e.topics[0]===TOPICS[expected==='basic'?0:1]&&['token0_in_token1_out','token1_in_token0_out'].includes(e.direction)&&e.referenceDeltaUnits!==null&&BigInt(e.referenceDeltaUnits)!==0n&&((BigInt(e.referenceDeltaUnits)<0n)===(e.direction==='token0_in_token1_out')),'direction_scope');
   rows.push({...e,sourceOriginId:r.id});
  }
 }
 check(rows.length===103&&rows.every((r,i)=>i===0||byKey(rows[i-1],r)<0),'event_order_scope');
 check(new Set(rows.map(r=>r.blockHash+'|'+r.logIndex)).size===rows.length,'event_duplicate');
 const perPool=pools.map((p,i)=>{
  const r=rows.filter(e=>e.poolAddress===p.poolAddress),archived=v.projection.perPool.find(x=>x.poolAddress===p.poolAddress);
  const inputs=r.filter(x=>BigInt(x.referenceDeltaUnits)>0n).length,outputs=r.length-inputs;
  check(archived.classifiedSwaps===r.length&&archived.unclassifiedSwaps===0&&archived.referenceAccountingInputCount===inputs&&archived.referenceAccountingOutputCount===outputs&&r.length===(i?94:9)&&inputs===(i?25:0),'classification_binding');
  return{address:p.poolAddress,factoryRole:p.factoryRole,tickSpacing:p.tickSpacing,topic0:TOPICS[i],classifiedSwaps:r.length,referenceAccountingInputCount:inputs,referenceAccountingOutputCount:outputs,gaps:gapSummary(r)};
 });
 const blocks=group(rows,r=>r.blockNumber),transactions=group(rows,r=>r.blockHash+'|'+r.transactionIndex);
 const blockGroups=blocks.map(b=>{
  check(b.every(r=>r.blockHash===b[0].blockHash),'block_hash_conflict');
  const selected=unique(b.map(r=>r.poolAddress)).sort(),tx=group(b,r=>r.transactionIndex);
  return{blockNumber:b[0].blockNumber,blockHash:b[0].blockHash,observedEventCount:b.length,transactionCount:tx.length,observedPoolAddresses:selected,lastObservedEventByPool:selected.map(a=>eventId(b.filter(r=>r.poolAddress===a).at(-1))),crossPool:selected.length===2};
 });
 const txGroups=transactions.map(t=>{
  check(t.every(r=>r.transactionHash===t[0].transactionHash&&r.blockNumber===t[0].blockNumber),'transaction_hash_conflict');
  const selected=unique(t.map(r=>r.poolAddress)).sort();
  return {blockNumber:t[0].blockNumber,blockHash:t[0].blockHash,transactionIndex:t[0].transactionIndex,transactionHash:t[0].transactionHash,observedEventCount:t.length,observedPoolAddresses:selected,crossPool:selected.length===2};
 });
 const prev=new Map();let priorSamePoolInSameTx=0,priorSamePoolInSameBlockOtherTx=0,priorSamePoolInEarlierBlock=0;
 const events=rows.map(r=>{
  const before=prev.get(r.poolAddress);
  if(before){
   if(before.blockNumber!==r.blockNumber)priorSamePoolInEarlierBlock++;
   else if(before.transactionIndex===r.transactionIndex)priorSamePoolInSameTx++;
   else priorSamePoolInSameBlockOtherTx++;
  }
  prev.set(r.poolAddress,r);
  return {...eventId(r),sourceOriginId:r.sourceOriginId,topic0:r.topics[0],direction:r.direction,referenceAccountingDirection:BigInt(r.referenceDeltaUnits)<0n?'output':'input',referenceDeltaUnits:r.referenceDeltaUnits,supersedesPriorSamePoolObservedEvent:before?eventId(before):null};
 });
 const poolBlockCells=blockGroups.reduce((n,b)=>n+b.observedPoolAddresses.length,0),fullPoolCells=1000*2;
 return{schemaVersion:1,sourceType:'actual_historical_two_pool_returned_event_chronology',sourcePins:pin,window:{chainId:8453,firstBlock:FIRST,lastBlock:LAST,blocks:1000,providerObservedEndpoints:v.endpoints,archiveStartedAt:v.startedAt,archiveFinishedAt:v.finishedAt,historicalIdentityLastEndpointOnly:true},poolRows:perPool,events,observedEventBlockGroups:blockGroups,observedEventTransactionGroups:txGroups,counts:{classifiedReturnedEvents:rows.length,uniqueEventBlocks:blocks.length,uniqueEventTransactions:transactions.length,blocksWithMultipleEvents:blocks.filter(b=>b.length>1).length,transactionsWithMultipleEvents:transactions.filter(t=>t.length>1).length,sameBlockCrossPoolGroups:blockGroups.filter(b=>b.crossPool).length,sameTransactionCrossPoolGroups:txGroups.filter(t=>t.crossPool).length,firstObservedEventPerPool:prev.size,supersedesPriorSamePoolObservedEvent:rows.length-prev.size,priorSamePoolInSameTx,priorSamePoolInSameBlockOtherTx,priorSamePoolInEarlierBlock,observedPoolBlockCells:poolBlockCells},gaps:gapSummary(rows),groupingComparison:{everyPoolEveryBlockPollingCells:fullPoolCells,distinctReturnedEventPoolBlockCells:poolBlockCells,wholeRouteTwoPoolSamplingAtReturnedEventBlocksCells:2*blocks.length,wholeRoutePerReturnedEventCells:2*rows.length,wholeRouteBlockGroupingDifference:2*(rows.length-blocks.length),poolBlockCellDifference:fullPoolCells-poolBlockCells,wholeRouteCellDifference:fullPoolCells-2*blocks.length,actualRpcSavingsMeasured:false,measuredStateChanges:false,meaning:'Planning units only. Block groups identify returned swap logs, not proven changed state or complete events. Even for a route check triggered by one pool, both legs require freshly verified same-hash state; no counterpart carry-forward assumption.'},newRpcRequests:0,newQuoteRequests:0,...flags};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildAeroSmallestBundleEventChronology(),null,2));
