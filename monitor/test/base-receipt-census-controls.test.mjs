import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,toBeHex} from 'ethers';
import {buildManifest,projectReceiptBlockFixture} from '../base-fixed-receipt-census.mjs';
import {bloomForLogs,receiptTrieRoot} from '../base-receipt-root.mjs';
import {COHORT_RULE,controlRank,classifyReceiptBlockFixture,readPinnedReceiptCensusControls} from '../base-receipt-census-controls.mjs';

const m=buildManifest(),blockHash='0x'+'ab'.repeat(32),from='0x'+'12'.repeat(20),to='0x'+'34'.repeat(20);
const hash=n=>'0x'+n.toString(16).padStart(64,'0'),hex=n=>'0x'+n.toString(16);
const v3=m.keys.find(k=>k.swapKind==='v3'),basic=m.keys.find(k=>k.swapKind==='basic'),v4=m.keys.find(k=>k.swapKind==='v4');
const sig3=new Interface(['event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick)']);
const sigB=new Interface(['event Swap(address indexed sender,address indexed to,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out)']);
const sig4=new Interface(['event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)']);
const V=(a=100n,b=-90n)=>[v3.address,sig3.encodeEventLog('Swap',[from,to,a,b,1n,1n,-1])];
const B=()=>[basic.address,sigB.encodeEventLog('Swap',[from,to,7n,0n,0n,6n])];
const F=()=>[v4.address,sig4.encodeEventLog('Swap',[hash(999999),from,-100n,90n,1n,1n,-1,100])];
const other=()=>[v3.address,{topics:[hash(400)],data:'0x'}];
const unknown=()=>[v3.address,{topics:[v3.swapTopic],data:'0x00'}];
const outside=()=>[from,{topics:[hash(401)],data:'0x'}];
function fixture(){
 const cases=[
  {deposit:true,events:[V(),B()]},
  {events:[V(),B(),V(),unknown(),F(),outside()]},
  {events:[V(),V()]},
  {events:[V()]},
  {events:[V(100n,90n)]},
  {events:[]},{events:[outside()]},{events:[other()]},{events:[unknown()]},{events:[F()]},
  {events:[]},{events:[]},{events:[]},
  ...Array.from({length:7},()=>({events:[],failed:true}))
 ];
 let nextLog=0;
 const receipts=cases.map((x,i)=>{
  const transactionHash=hash(i+1),logs=x.events.map(([address,e])=>({address,...e,blockHash,blockNumber:'0x1',transactionHash,transactionIndex:hex(i),logIndex:hex(nextLog++),removed:false}));
  return {type:x.deposit?'0x7e':'0x2',status:x.failed?'0x0':'0x1',cumulativeGasUsed:hex(i+1),gasUsed:'0x1',...(x.deposit?{depositNonce:'0x1',depositReceiptVersion:'0x1'}:{}),blockHash,blockNumber:'0x1',transactionHash,transactionIndex:hex(i),logs,logsBloom:bloomForLogs(logs)};
 });
 const header={hash:blockHash,number:'0x1',transactions:receipts.map(r=>r.transactionHash),gasUsed:hex(receipts.length),logsBloom:toBeHex(receipts.reduce((b,r)=>b|BigInt(r.logsBloom),0n),256),receiptsRoot:receiptTrieRoot(receipts)};
 const row={head:{hash:blockHash,number:'1'},...projectReceiptBlockFixture({header,receipts})};
 return {row,receipts,keys:m.keys};
}
test('cohort-v1 exact pattern requires success nondeposit and two distinct directional keys; no economic admission',()=>{
 const x=classifyReceiptBlockFixture(fixture()),d=x.denominators;
 assert.equal(x.sourceType,'synthetic_test_fixture');assert.equal(d.allReceipts,20);assert.equal(d.depositReceipts,1);assert.equal(d.N_nondepositReceipts,19);assert.equal(d.N_successfulNondepositReceipts,12);assert.equal(d.nondepositRevertedReceipts,7);assert.equal(d.P_candidatePatternReceipts,1);
 assert.equal(x.receipts[0].candidatePattern,false);assert.ok(x.receipts[0].reasonCodes.includes('deposit_excluded'));
 const c=x.receipts[1];assert.equal(c.candidatePattern,true);assert.equal(c.directionalSwapShapes,3);assert.equal(c.distinctDirectionalPoolKeys.length,2);assert.equal(c.repeatedDirectionalShapes,1);assert.equal(c.unrecognizedSwapShapes,1);assert.equal(c.unselectedManagerLogs,1);assert.equal(c.outsideFrozenKeyScopeLogs,2);
 assert.equal(x.receipts[2].scopeDisposition,'repeated_single_directional_pool_key');assert.equal(x.receipts[2].candidatePattern,false);
 assert.equal(x.receipts[3].scopeDisposition,'single_directional_shape');assert.equal(x.receipts[4].scopeDisposition,'canonical_nondirectional_only');assert.equal(x.receipts[4].zeroSupportedSwapLogs,false);
 assert.equal(x.receipts[5].scopeDisposition,'no_emitted_logs');assert.equal(x.receipts[6].scopeDisposition,'no_frozen_key_logs');assert.equal(x.receipts[7].scopeDisposition,'frozen_key_logs_but_zero_supported_swap_shapes');
 assert.equal(x.receipts[8].unrecognizedSwapShapes,1);assert.equal(x.receipts[9].unselectedManagerLogs,1);
 assert.equal(d.actualNetPositiveEligibleDenominator,null);assert.equal(d.actualNetPositiveCount,null);assert.equal(d.marketWideRecall,null);assert.ok(x.receipts.every(r=>r.historicalPoolIdentityVerified===false&&r.candidateEligible===false&&r.executable===false));
});
test('cohort-v1 negative controls independently rank first five per block by SHA256, not chronology or arbitrary order',()=>{
 const x=classifyReceiptBlockFixture(fixture());
 const rank=h=>createHash('sha256').update('cohort-v1|'+h.toLowerCase()).digest('hex');
 const pick=rows=>rows.map(r=>r.transactionHash).sort((a,b)=>rank(a).localeCompare(rank(b))||a.localeCompare(b)).slice(0,5);
 assert.equal(controlRank(hash(777)),rank(hash(777)));assert.equal(controlRank(hash(777).toUpperCase()),rank(hash(777)));
 assert.equal(x.controls.successfulZeroSupportedSwapLogs.poolSize,8);assert.equal(x.controls.successfulZeroSupportedSwapLogs.selectedCount,5);
 assert.deepEqual(x.controls.successfulZeroSupportedSwapLogs.txHashes,pick(x.receipts.filter(r=>r.eligibleSuccessNondeposit&&r.canonicalSwapShapes===0)));
 assert.deepEqual(x.controls.revertedNondeposit.txHashes,pick(x.receipts.filter(r=>!r.deposit&&r.receiptStatus==='0')));
 assert.equal(x.controls.revertedNondeposit.poolSize,7);assert.equal(x.denominators.successfulZeroSupportedSwapLogsControlsSelected,5);assert.equal(x.denominators.revertedControlsSelected,5);
 assert.equal(x.receipts[4].selectedControl,null);assert.equal(x.receipts[1].selectedControl,null);
 assert.ok(COHORT_RULE.rank.includes('SHA256 UTF-8 cohort-v1|'));
});
test('projection/raw mismatch, incomplete block and duplicate event identity refuse rather than invent zeros',()=>{
 for(const mutate of [
  x=>x.row.scopedEvents.pop(),x=>x.row.verifiedLogCount++,x=>x.row.depositCount++,x=>x.row.scopedEvents[0].transactionHash=hash(999),x=>x.row.scopedEvents.push(x.row.scopedEvents[0]),x=>x.receipts.pop(),x=>x.row.receiptContentsCommitted=false,x=>x.receipts[1].logs[0].data='0x00',x=>x.receipts[1].transactionHash=x.receipts[0].transactionHash
 ]){const x=fixture();mutate(x);assert.throws(()=>classifyReceiptBlockFixture(x));}
});
test('actual reader fails closed before frozen complete verified archive, afterward replays exactly fixed ten heads',()=>{
 const code=readFileSync(new URL('../base-receipt-census-controls.mjs',import.meta.url),'utf8');
 if(code.includes('const ACTUAL_PIN=null;')){assert.throws(()=>readPinnedReceiptCensusControls(),/actual_census_archive_not_frozen/);return}
 const x=readPinnedReceiptCensusControls();assert.equal(x.verifiedBlocks,10);assert.equal(x.scopeKeys,24);assert.equal(x.firstBlock,'77428676');assert.equal(x.lastBlock,'77428685');
 assert.equal(x.blocks.length,10);assert.equal(x.denominators.actualNetPositiveEligibleDenominator,null);assert.equal(x.candidateEligible,false);assert.equal(x.executable,false);
 const d=x.denominators;
 assert.deepEqual([d.allReceipts,d.depositReceipts,d.N_nondepositReceipts,d.N_successfulNondepositReceipts,d.nondepositRevertedReceipts,d.P_candidatePatternReceipts],[389,20,369,311,58,0]);
 assert.deepEqual([d.successfulZeroSupportedSwapLogsControlPool,d.successfulZeroSupportedSwapLogsControlsSelected,d.revertedControlsSelected],[303,50,42]);
 assert.deepEqual([d.noEmittedLogReceipts,d.emittedLogsButNoFrozenKeyLogReceipts,d.successfulSingleDirectionalShapeReceipts,d.successfulRepeatedSingleKeyReceipts],[176,205,8,0]);
 assert.deepEqual([d.canonicalSwapShapes,d.directionalSwapShapes,d.unrecognizedSwapShapes,d.unselectedManagerLogs,d.successfulReceiptsWithUnselectedManagerLogs,d.successfulReceiptsWithOutsideFrozenKeyScopeLogs],[8,8,0,10,9,213]);
 assert.deepEqual(x.blocks.map(b=>[b.denominators.allReceipts,b.denominators.N_nondepositReceipts,b.denominators.N_successfulNondepositReceipts,b.denominators.P_candidatePatternReceipts,b.denominators.successfulZeroSupportedSwapLogsControlsSelected,b.denominators.revertedControlsSelected]),[[49,47,37,0,5,5],[58,56,44,0,5,5],[44,42,35,0,5,5],[33,31,26,0,5,5],[35,33,29,0,5,4],[30,28,25,0,5,3],[39,37,30,0,5,5],[41,39,34,0,5,5],[24,22,21,0,5,1],[36,34,30,0,5,4]]);
 const rank=h=>createHash('sha256').update('cohort-v1|'+h.toLowerCase()).digest('hex'),allSelected=[];
 for(const b of x.blocks){
  for(const [kind,filter] of [['successfulZeroSupportedSwapLogs',r=>r.eligibleSuccessNondeposit&&r.canonicalSwapShapes===0],['revertedNondeposit',r=>!r.deposit&&r.receiptStatus==='0']]){
   const pool=b.receipts.filter(filter).map(r=>r.transactionHash).sort((a,b)=>rank(a).localeCompare(rank(b))||a.localeCompare(b));
   assert.equal(b.controls[kind].poolSize,pool.length);
   assert.deepEqual(b.controls[kind].txHashes,pool.slice(0,5));allSelected.push(...b.controls[kind].txHashes);
  }
 }
 assert.equal(allSelected.length,92);assert.equal(new Set(allSelected).size,92);
 const all=x.blocks.flatMap(b=>b.receipts);assert.equal(all.filter(r=>r.directionalSwapShapes>0).length,8);assert.ok(all.filter(r=>r.directionalSwapShapes>0).every(r=>r.directionalSwapShapes===1&&r.distinctDirectionalPoolKeys.length===1&&r.candidatePattern===false));
 assert.equal(all.reduce((n,r)=>n+r.scopedKeyLogCount,0),8);assert.equal(all.reduce((n,r)=>n+r.scopedAddressLogCount,0),18);assert.equal(all.reduce((n,r)=>n+r.outsideFrozenKeyScopeLogs,0),1295);
 assert.equal(createHash('sha256').update(JSON.stringify(x,null,2)+'\n').digest('hex'),'e2606adbd83da34150cdd9b364c8cbd59228e31e7dc00d0504d2abf21bcd762e');
});
