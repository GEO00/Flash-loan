import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildAeroSmallestBundleEventChronology} from '../aero-smallest-bundle-event-chronology.mjs';
const x=buildAeroSmallestBundleEventChronology(),basic='0xf634058dc94e6bf8e828e27621320c423bc8b18e',cl='0x422df9aa896e883c9cdcbad309c0785b7364a1cf';
const id=r=>({poolAddress:r.poolAddress,blockNumber:r.blockNumber,blockHash:r.blockHash,transactionIndex:r.transactionIndex,transactionHash:r.transactionHash,logIndex:r.logIndex});
test('actual selected archive reconstructs observed 103-event order and signed USDC accounting fields independently',()=>{
 const raw=gunzipSync(readFileSync(new URL('../../docs/evidence/base-2026-12-31-aero-token-pool-activity-journal.jsonl.gz',import.meta.url))).toString().trimEnd().split('\n').map(JSON.parse);
 const independently=[];
 for(const origin of raw.filter(r=>r.role==='range')){
  for(const r of origin.result.filter(r=>[basic,cl].includes(r.address.toLowerCase()))){
   const words=r.data.slice(2).match(/.{64}/g).map(w=>BigInt('0x'+w));
   let delta;
   if(r.address.toLowerCase()===basic){
    assert.ok(words[0]>0n&&words[1]===0n&&words[2]===0n&&words[3]>0n);
    delta=-words[3];
   }else{
    const signed=n=>n>=2n**255n?n-2n**256n:n;
    delta=signed(words[1]);
    assert.ok((signed(words[0])>0n&&delta<0n)||(signed(words[0])<0n&&delta>0n));
   }
   independently.push({poolAddress:r.address.toLowerCase(),blockNumber:String(BigInt(r.blockNumber)),blockHash:r.blockHash.toLowerCase(),transactionIndex:String(BigInt(r.transactionIndex)),transactionHash:r.transactionHash.toLowerCase(),logIndex:String(BigInt(r.logIndex)),sourceOriginId:origin.id,topic0:r.topics[0].toLowerCase(),referenceDeltaUnits:String(delta),referenceAccountingDirection:delta<0n?'output':'input'});
  }
 }
 independently.sort((a,b)=>Number(a.blockNumber)-Number(b.blockNumber)||Number(a.transactionIndex)-Number(b.transactionIndex)||Number(a.logIndex)-Number(b.logIndex));
 assert.equal(independently.length,103);
 const prev=new Map();
 for(const [i,r] of independently.entries()){
  const out=x.events[i];
  for(const [k,v] of Object.entries(r))assert.equal(out[k],v,k);
  assert.deepEqual(out.supersedesPriorSamePoolObservedEvent,prev.has(r.poolAddress)?id(prev.get(r.poolAddress)):null);
  prev.set(r.poolAddress,r);
 }
});
test('actual unique blocks and transactions, same-block collisions and predecessor gaps are fully accounted',()=>{
 assert.deepEqual(x.counts,{classifiedReturnedEvents:103,uniqueEventBlocks:82,uniqueEventTransactions:103,blocksWithMultipleEvents:16,transactionsWithMultipleEvents:0,sameBlockCrossPoolGroups:4,sameTransactionCrossPoolGroups:0,firstObservedEventPerPool:2,supersedesPriorSamePoolObservedEvent:101,priorSamePoolInSameTx:0,priorSamePoolInSameBlockOtherTx:17,priorSamePoolInEarlierBlock:84,observedPoolBlockCells:86});
 assert.deepEqual(x.poolRows.map(p=>[p.classifiedSwaps,p.referenceAccountingInputCount,p.referenceAccountingOutputCount,p.gaps.uniqueEventBlocks,p.gaps.maxObservedBlockDifference]),[[9,0,9,9,292],[94,25,69,77,105]]);
 assert.deepEqual(x.observedEventBlockGroups.filter(b=>b.crossPool).map(b=>b.blockNumber),['77556267','77556554','77556555','77556999']);
 assert.equal(x.observedEventTransactionGroups.filter(b=>b.crossPool).length,0);
 for(const b of x.observedEventBlockGroups){
  const rows=x.events.filter(r=>r.blockHash===b.blockHash);
  assert.equal(b.observedEventCount,rows.length);
  assert.deepEqual(b.lastObservedEventByPool,b.observedPoolAddresses.map(a=>id(rows.filter(r=>r.poolAddress===a).at(-1))));
 }
 const g=x.gaps;
 assert.equal(g.minObservedBlockDifference,1);assert.equal(g.maxObservedBlockDifference,101);
 assert.equal(g.leadingWindowBlocksWithoutReturnedEvent+g.trailingWindowBlocksWithoutReturnedEvent+g.interveningBlocksWithoutReturnedEvent+g.uniqueEventBlocks,1000);
 assert.equal(Object.values(g.blockDifferenceHistogram).reduce((s,n)=>s+n,0),81);
 assert.equal(Object.entries(g.blockDifferenceHistogram).reduce((s,[k,v])=>s+Number(k)*v,0),g.lastObservedEventBlock-g.firstObservedEventBlock);
});
test('whole-route event-block sample cells are separately counted; no claim of completeness, state, inclusion, RPC savings or profit',()=>{
 const c=x.groupingComparison;
 assert.equal(c.everyPoolEveryBlockPollingCells,2000);
 assert.equal(c.distinctReturnedEventPoolBlockCells,86);
 assert.equal(c.wholeRouteTwoPoolSamplingAtReturnedEventBlocksCells,164);
 assert.equal(c.wholeRoutePerReturnedEventCells,206);assert.equal(c.wholeRouteBlockGroupingDifference,42);
 assert.equal(c.poolBlockCellDifference,1914);
 assert.equal(c.wholeRouteCellDifference,1836);
 assert.equal(c.actualRpcSavingsMeasured,false);assert.equal(c.measuredStateChanges,false);
 for(const k of ['providerCompletenessProven','headerConsensusIndependentlyVerified','fullWindowCodeIdentityVerified','transactionBoundaryStateVerified','unchangedStateInUnobservedBlocksProven','currentVerified','exactQuoteAttempted','quoteEligible','candidateEligible','executable','profitDetermined','opportunityPersistenceVerified','inclusionVerified','networkAuthorized'])assert.equal(x[k],false,k);
 assert.equal(x.newRpcRequests,0);assert.equal(x.newQuoteRequests,0);
});
