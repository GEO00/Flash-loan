// Fixed historical target, offline only. Receipt-compatible inverse constraints
// do not reconstruct a transaction prefix or prove state/settlement/profit.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {replay as replayReceipts} from './base-published-arb-cases.mjs';
import {replay as replayState,KEYS} from './v4-published-cycle-state.mjs';
import {replay as replayBitmap} from './v4-published-bitmap.mjs';
import {replay as replayAdjacent} from './v4-published-adjacent-bitmap.mjs';
import {quoteLocalV4ExactInput} from './v4-local-exact-step.mjs';
import {sqrtPriceAtTick} from './v3-local-quote.mjs';

const PINS=Object.freeze({
 receipts:['base-2026-12-31-published-arb-cases-','2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5','92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c','e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb','70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94','21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'],
 state:['base-2026-12-31-v4-published-cycle-state-','0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367','d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019','1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0','55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265','3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'],
 bitmap:['base-2026-12-31-v4-published-bitmap-','740d66a9b3243c298bc25ca6b40098fa10383d8a3a1a43c84de0e3fd9f604132','082c2a9be2520580ed408cf0c7af8df3e37813add02c25e1701884d34ab7e2dd','ad14dead88e7a909513b093859c8d3a7e29b834c501218f79003605e4a8a367c','be436914bb61bb2f40a2f802130fa7feac6bb202345c2500f0e46e274e7545bb','6aa7b2d3c4f613e7f81f9fa9ac477013f3b7946110540ccf3d0a594c9f0302ee'],
 adjacent:['base-2026-12-31-v4-published-adjacent-bitmap-','c1072f9fa881ded0e661a4b7a7f38df4a813231268cabb78ba667ba95e0f19e9','b138a28e1ebfdb6d7436e67508d03e61d2d642568cfc2c9870b05be6267e4c28','15cb12a0490a11dc95ccecf7b936c64b3a409f39218b84bc7299208cc4427aed','6b094ec321388725dd87e71f95fb8b541835ed9bc844c2c27e502606543c9dc6','cb6a20172fc841d0d5ab062c0c7fd8810ee93ff9a0353de9842b8162f6f88128']
});
const ok=(v,r)=>{if(!v)throw Error(r)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const readDefault=n=>readFileSync(new URL('../docs/evidence/'+n,import.meta.url));
const Q=1n<<96n,MAX256=(1n<<256n)-1n,MIN=sqrtPriceAtTick(-887272),MAX=sqrtPriceAtTick(887272);
const ceil=(n,d)=>(n+d-1n)/d;
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
const TX='0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17';
const MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b';
const FLAG=Object.freeze({transactionBoundaryStateVerified:false,fullStateVerified:false,transactionTrieInclusionVerified:false,receiptTrieInclusionVerified:false,actualHistoricalRouteRecreated:false,settlementVerified:false,profitVerified:false,currentVerified:false,candidateEligible:false,executable:false});
function load(pin,replay,read){
 const [prefix,mh,rzh,rh,jzh,jh]=pin;
 const get=(suffix,dig)=>{const b=read(prefix+suffix);ok(Buffer.isBuffer(b)&&b.length<=12*1024*1024&&sha(b)===dig,'archive_pin');return b};
 const unzip=(suffix,z,r)=>{const b=gunzipSync(get(suffix,z),{maxOutputLength:12*1024*1024});ok(sha(b)===r,'archive_pin');return b};
 const m=JSON.parse(get('manifest.json',mh)),a=JSON.parse(unzip('result.json.gz',rzh,rh)),j=unzip('journal.jsonl.gz',jzh,jh).toString().trimEnd().split('\n').map(JSON.parse);
 return replay(a,m,j);
}
// Solve the inverse of the ordinary (non-overflow) partial exact-input step.
// Conditional only: fixed L, same fee, no initialized crossing or price-limit
// hit, one step, and exact-input (as opposed to exact-output) mode.
export function conditionalStartPriceInterval({direction,liquidity,finalPrice,usableInput,output}){
 const L=BigInt(liquidity),y=BigInt(finalPrice),u=BigInt(usableInput),o=BigInt(output);
 ok(['zeroForOne','oneForZero'].includes(direction)&&L>0n&&L<(1n<<128n)&&y>MIN&&y<MAX&&u>0n&&u<(1n<<127n)&&o>0n&&o<(1n<<127n),'inverse_input_bounds');
 let lo,hi;
 if(direction==='zeroForOne'){
  // y = ceil(A*x/(A+u*x)), A=L*2^96, and observed output =
  // floor(L*(x-y)/2^96). Each condition provides a closed integer interval.
  const A=L*Q, upperDen=A-y*u, lowerDen=A-(y-1n)*u;
  ok(upperDen>0n&&lowerDen>0n,'inverse_unbounded_or_overflow_branch');
  lo=max((y-1n)*A/lowerDen+1n,y+ceil(o*Q,L));
  hi=min(y*A/upperDen,y+ceil((o+1n)*Q,L)-1n);
  ok(lo<=hi&&lo>y&&hi<MAX&&u*hi<=MAX256&&A+u*hi<=MAX256,'inverse_empty_or_overflow_branch');
 }else{
  // y = x + floor(u*2^96/L); output = floor(L*2^96*(y-x)/(y*x)).
  lo=hi=y-u*Q/L;
  ok(lo>MIN&&lo<y&&L*Q*(y-lo)/(y*lo)===o,'inverse_empty');
 }
 return {minimumSqrtPriceX96:String(lo),maximumSqrtPriceX96:String(hi),integerCount:String(hi-lo+1n),conditionalOnly:true};
}
export function buildTransactionPoolEventAnalysis(read=readDefault){
 const r=load(PINS.receipts,replayReceipts,read),s=load(PINS.state,replayState,read),b=load(PINS.bitmap,replayBitmap,read),a=load(PINS.adjacent,replayAdjacent,read);
 ok(r.sourceType==='historical_base_published_arb_cases'&&r.status==='observed_published_case_receipts_only'&&r.failure===null&&r.projection.allHeadersReconciled&&r.projection.fixture===false,'receipt_scope');
 ok(s.sourceType==='historical_v4_published_cycle_state_only'&&s.requests===43&&s.failure===null&&s.projection.canonicalRecheckMatched&&s.projection.fixture===false,'state_scope');
 ok(b.sourceType==='historical_v4_published_bitmap'&&b.requests===11&&b.failure===null&&b.projection.canonicalRecheckMatched&&b.projection.fixture===false,'bitmap_scope');
 ok(a.sourceType==='historical_v4_published_adjacent_bitmap'&&a.requests===7&&a.failure===null&&a.projection.canonicalRecheckMatched&&a.projection.fixture===false,'adjacent_scope');
 const c=r.projection.caseRows.find(x=>x.publishedCase.caseId==='aft2026-09'),receipt=c?.receipt,views=s.projection.headViews,parent=views.parent,event=views.event;
 ok(receipt?.transactionHash===TX&&receipt.status==='1'&&receipt.transactionIndex==='0xbe'&&receipt.blockHash===event.head.hash&&event.head.parentHash===parent.head.hash&&receipt.logs.length===3&&c.headerHashReconstructed&&c.headerRecheckMatched,'target_scope');
 const headers=r.journal.filter(x=>x.method==='eth_getBlockByNumber'&&x.result?.hash===event.head.hash).map(x=>x.result);
 ok(headers.length===2&&headers.every(h=>Array.isArray(h.transactions)&&h.transactions.length===210&&h.transactions[190]===TX)&&eq(headers[0].transactions,headers[1].transactions),'target_header_scope');
 const eventRows=receipt.logs.map(l=>{
  const e=l.classification;
  ok(l.address===MANAGER&&e.kind==='swap_v4_signature_layout','target_event_scope');
  return {poolId:e.indexedPoolId,logIndex:l.logIndex,amount0:e.amount0,amount1:e.amount1,sqrtPriceX96:e.sqrtPriceX96,tick:e.tick,liquidity:e.liquidity,feePips:e.feeRawWord};
 });
 ok(eq(eventRows.map(l=>l.logIndex),['505','506','507'])&&eq(eventRows.slice(0,2).map(l=>l.poolId),KEYS.slice(0,2).map(k=>k.poolId))&&eventRows[2].poolId==='0xd840e12d89a5303b554a76c5915b86cf3d504b41bccd0b8c49190c942ea90a16','target_key_order');
 const rows=eventRows.slice(0,2).map((e,i)=>{
  const key=KEYS[i],p=parent.keys.find(x=>x.key.poolId===e.poolId),t=event.keys.find(x=>x.key.poolId===e.poolId),w=b.projection.rows.find(x=>x.headRole==='parent'&&x.poolId===e.poolId);
  const extra=i===0?a.projection.rows.find(x=>x.headRole==='parent'&&x.poolId===e.poolId):null;
  ok(p&&t&&w&&w.blockHash===parent.head.hash&&w.tickSpacing===key.tickSpacing&&p.state.storageViewParity&&t.state.storageViewParity&&parent.managerBinding&&event.managerBinding&&[parent,event].every(h=>h.runtime.manager_code.knownRuntimeMatched&&h.runtime.state_view_code.knownRuntimeMatched),'state_identity');
  if(i===0)ok(extra?.word===-194&&extra.blockHash===w.blockHash&&extra.tickSpacing===w.tickSpacing&&extra.popcount===0&&extra.bitmap==='0','adjacent_identity');
  const z=BigInt(e.amount0)<0n,amountIn=z?-BigInt(e.amount0):-BigInt(e.amount1),out=z?BigInt(e.amount1):BigInt(e.amount0);
  ok(amountIn>0n&&out>0n&&z===w.zeroForOne&&z===(i===0),'amount_sign');
  const bitmapWords=[w,...(extra?[extra]:[])].map(({word,bitmap})=>({word,bitmap,ticks:[]}));
  const state={...p.state,sourceType:'historical_tick_evidence_unverified',blockHash:parent.head.hash,poolId:key.poolId,hooks:key.hooks,feeMode:'static',tickSpacing:key.tickSpacing,coverageMode:'traversed_interval',bitmapWords};
  const model=quoteLocalV4ExactInput({state,zeroForOne:z,amountInUnits:String(amountIn),sqrtPriceLimitX96:String(z?MIN+1n:MAX-1n),maxSteps:64});
  const eventParity=model.status==='model_full_input'&&model.completeInput&&model.outputUnits===String(out)&&model.consumedInputUnits===String(amountIn)&&model.finalSqrtPriceX96===e.sqrtPriceX96&&String(model.finalTick)===e.tick&&model.finalLiquidity===e.liquidity&&String(model.combinedFeePips)===e.feePips;
  const terminalStateMatches=t.state.sqrtPriceX96===e.sqrtPriceX96&&String(t.state.tick)===e.tick&&t.state.liquidity===e.liquidity&&String(t.state.lpFeePips)===e.feePips&&t.state.protocolFeePacked===0;
  // Do not infer inverse constraints if the actual target observation and
  // model do not agree, or the modeling trace traverses multiple steps.
  const conditionalSingleStepCompatible=eventParity&&model.trace.length===1&&model.initializedTicksCrossed.length===0&&model.completeTraversedBitmapCoverage&&p.state.liquidity===t.state.liquidity&&p.state.protocolFeePacked===0&&t.state.protocolFeePacked===0&&String(p.state.lpFeePips)===e.feePips&&BigInt(e.sqrtPriceX96)!==sqrtPriceAtTick(Number(e.tick))&&BigInt(e.sqrtPriceX96)!==sqrtPriceAtTick(Number(e.tick)+1)&&BigInt(e.sqrtPriceX96)!==(z?MIN+1n:MAX-1n);
  const inverse=conditionalSingleStepCompatible?conditionalStartPriceInterval({direction:z?'zeroForOne':'oneForZero',liquidity:e.liquidity,finalPrice:e.sqrtPriceX96,usableInput:model.trace[0].amountInExcludingFeeUnits,output:String(out)}):null;
  return {poolId:key.poolId,name:key.name,logIndex:e.logIndex,direction:z?'zeroForOne':'oneForZero',observedInputUnits:String(amountIn),observedOutputUnits:String(out),observedEvent:e,parentState:p.state,eventEndState:t.state,modelStatus:model.status,modeledOutputUnits:model.outputUnits,modeledFinalSqrtPriceX96:model.finalSqrtPriceX96??null,modeledFinalTick:model.finalTick??null,modeledFinalLiquidity:model.finalLiquidity??null,modeledFeePips:model.combinedFeePips??null,modeledFeeUnits:model.combinedFeeUnits??null,initializedTicksCrossed:model.initializedTicksCrossed??null,visitedBitmapWords:model.visitedBitmapWords??null,oneStep:model.trace?.length===1,completeTraversedBitmapCoverage:!!model.completeTraversedBitmapCoverage,eventParity,terminalStateMatches,conditionalSingleStepCompatible,inverseConditionalStartPrice:inverse,parentPriceInsideConditionalInterval:inverse?BigInt(inverse.minimumSqrtPriceX96)<=BigInt(p.state.sqrtPriceX96)&&BigInt(p.state.sqrtPriceX96)<=BigInt(inverse.maximumSqrtPriceX96):null};
 });
 const alt=KEYS[2],altParent=parent.keys.find(x=>x.key.poolId===alt.poolId),altEnd=event.keys.find(x=>x.key.poolId===alt.poolId);
 ok(altParent&&altEnd&&!eventRows.some(e=>e.poolId===alt.poolId),'alternate_scope');
 return {schemaVersion:1,sourceType:'actual_archived_receipt_parent_state_conditional_compatibility',archivePins:Object.fromEntries(Object.entries(PINS).map(([k,v])=>[k,v[1]])),transactionHash:TX,eventBlockHash:event.head.hash,parentBlockHash:parent.head.hash,targetIndex:190,sourceHeaderReportedTransactionCount:210,sourceHeaderReportedPrecedingCount:190,sourceHeaderReportedFollowingCount:19,headerHashListMatched:true,prefixReceiptCoverage:null,rows,observedOriginalSwaps:3,originalHooklessSwapsCompared:rows.length,exactParentModelMatches:rows.filter(x=>x.eventParity).length,exactTerminalStateMatches:rows.filter(x=>x.terminalStateMatches).length,conditionalSingletonParentMatches:rows.filter(x=>x.inverseConditionalStartPrice?.integerCount==='1'&&x.parentPriceInsideConditionalInterval).length,excludedOriginalHookedEvent:eventRows[2],alternateHooklessClosingPool:{poolId:alt.poolId,notInTargetReceipt:true,identicalObservedAnchorState:eq(altParent.state,altEnd.state),intermediateStateUnknown:true},conditionalAssumptions:['Ordinary non-overflow, exact-input partial swap step (not exact-output or price-limit hit).','Same starting/ending active liquidity and static zero-protocol-fee configuration as parent.','No initialized tick crossing or additional swap steps for the target leg.','Parent tick bitmap is sufficient for the modeled traversal, not independently observed at target index.'],interpretation:'Exact parent-state arithmetic matches two actual emitted swap tuples and their event-end state; under the single-step conditions the inverse initial price is singleton. This is compatibility with parent state, not proof other intra-block transactions did not change or restore it. No original hooked leg quote, exact immediate prestate, full prefix receipt/body or world state proof, independent settlement or economic opportunity is established. No RPC or transaction replay.',...FLAG};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildTransactionPoolEventAnalysis(),null,2));
