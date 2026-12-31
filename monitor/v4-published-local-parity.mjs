// Offline, pinned actual historical state + observed bitmap + nominal quotes.
// Computes a complete traversed interval only. No network, no settlement engine.
// Actual local fork results are independently verified before comparing 21 swaps.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {pathToFileURL} from 'node:url';
import {replay as replayState} from './v4-published-cycle-state.mjs';
import {replay as replayQuotes} from './v4-published-cycle-quotes.mjs';
import {replay as replayBitmap} from './v4-published-bitmap.mjs';
import {replay as replayAdjacent} from './v4-published-adjacent-bitmap.mjs';
import {quoteLocalV4ExactInput} from './v4-local-exact-step.mjs';
import {analyzeFixedForkCosts,ceilUsdc} from './v4-fork-cost-analysis.mjs';

const PINS=Object.freeze({
 state:['base-2026-12-31-v4-published-cycle-state-','0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367','d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019','1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0','55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265','3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'],
 quote:['base-2026-12-31-v4-published-cycle-quotes-','086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f','14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326','3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4','1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef','50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6'],
 bitmap:['base-2026-12-31-v4-published-bitmap-','740d66a9b3243c298bc25ca6b40098fa10383d8a3a1a43c84de0e3fd9f604132','082c2a9be2520580ed408cf0c7af8df3e37813add02c25e1701884d34ab7e2dd','ad14dead88e7a909513b093859c8d3a7e29b834c501218f79003605e4a8a367c','be436914bb61bb2f40a2f802130fa7feac6bb202345c2500f0e46e274e7545bb','6aa7b2d3c4f613e7f81f9fa9ac477013f3b7946110540ccf3d0a594c9f0302ee']
});
const ADJACENT_PIN=Object.freeze(['base-2026-12-31-v4-published-adjacent-bitmap-','c1072f9fa881ded0e661a4b7a7f38df4a813231268cabb78ba667ba95e0f19e9','b138a28e1ebfdb6d7436e67508d03e61d2d642568cfc2c9870b05be6267e4c28','15cb12a0490a11dc95ccecf7b936c64b3a409f39218b84bc7299208cc4427aed','6b094ec321388725dd87e71f95fb8b541835ed9bc844c2c27e502606543c9dc6','cb6a20172fc841d0d5ab062c0c7fd8810ee93ff9a0353de9842b8162f6f88128']);
const FORK_PINS=Object.freeze({parent:'4440d1b4aa0f40e697090051d5005b78ab8b70adf6c9f99a79b3b00225771430',event:'9f0ba6730235ead6ee73f5b5c339345d8749a77e0f57f435c89081213b52fbc1'});
const MAX=1461446703485210103287273052203988822378723970342n,MIN=4295128739n;
const MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b';
const SWAP=new Interface(['event Swap(bytes32 indexed id,address indexed sender,int128 amount0,int128 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick,uint24 fee)']);
const ORDER=['0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a','0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0','0xd3020570106c58635ff7f549659c4c310409c9a5d698cb826842bc8a39e3ce81'];
const ok=(x,r)=>{if(!x)throw Error(r)},sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const read=n=>readFileSync(new URL('../docs/evidence/'+n,import.meta.url));
function load(pin,replay){
 const [prefix,mh,rzh,rh,jzh,jh]=pin,m=read(prefix+'manifest.json'),rz=read(prefix+'result.json.gz'),jz=read(prefix+'journal.jsonl.gz');
 ok(sha(m)===mh&&sha(rz)===rzh&&sha(jz)===jzh,'archive_pin');const r=gunzipSync(rz,{maxOutputLength:12*1024*1024}),j=gunzipSync(jz,{maxOutputLength:6*1024*1024});ok(sha(r)===rh&&sha(j)===jh,'archive_pin');
 return replay(JSON.parse(r),JSON.parse(m),j.toString().trimEnd().split('\n').map(JSON.parse));
}
function modelInput(s,b,role,legIndex,adjacent=null){
 const poolId=ORDER[legIndex],h=s.projection.headViews[role],k=h.keys.find(x=>x.key.poolId===poolId),w=b.projection.rows.find(x=>x.headRole===role&&x.poolId===poolId);
 ok(k&&w&&h.head.hash===w.blockHash&&w.zeroForOne===(legIndex===1)&&k.key.tickSpacing===w.tickSpacing&&k.state.storageViewParity&&h.managerBinding&&h.runtime.manager_code.knownRuntimeMatched&&h.runtime.state_view_code.knownRuntimeMatched,'state_scope_mismatch');
 const bitmapWords=[{word:w.word,bitmap:w.bitmap,ticks:[]}];
 if(adjacent&&legIndex===1){const extra=adjacent.projection.rows.find(x=>x.headRole===role&&x.poolId===poolId);ok(extra?.word===-194&&extra.blockHash===w.blockHash&&extra.tickSpacing===w.tickSpacing&&extra.zeroForOne===w.zeroForOne&&extra.popcount===0&&extra.bitmap==='0','adjacent_scope_mismatch');bitmapWords.push({word:extra.word,bitmap:extra.bitmap,ticks:[]})}
 return {state:{...k.state,sourceType:'historical_tick_evidence_unverified',blockHash:w.blockHash,poolId,hooks:k.key.hooks,feeMode:'static',tickSpacing:w.tickSpacing,coverageMode:'traversed_interval',bitmapWords},zeroForOne:w.zeroForOne,sqrtPriceLimitX96:String(w.zeroForOne?MIN+1n:MAX-1n),maxSteps:64};
}
function modelRow(inputs,role,principalUnits){
 let amount=principalUnits,legs=[];
 for(let k=0;k<3;k++){
  const r=quoteLocalV4ExactInput({...inputs[role][k],amountInUnits:amount});
  if(!r.completeInput||r.status!=='model_full_input'||r.outputUnits==='0'){
   return {rowId:role+':'+principalUnits,headRole:role,principalUnits,status:'model_withheld',closingOutputUnits:null,grossDeltaUnits:null,legs,blocker:{legIndex:k,poolId:ORDER[k],reason:r.reason??(r.outputUnits==='0'?'zero_output':'partial_input'),missingCoverage:r.missingCoverage??null},followingLegsNotAttempted:2-k};
  }
  legs.push({legIndex:k,poolId:ORDER[k],amountInUnits:amount,outputUnits:r.outputUnits,consumedInputUnits:r.consumedInputUnits,remainingInputUnits:r.remainingInputUnits,combinedFeeUnits:r.combinedFeeUnits,protocolFeeUnits:r.protocolFeeUnits,lpFeeUnits:r.lpFeeUnits,combinedFeePips:r.combinedFeePips,finalSqrtPriceX96:r.finalSqrtPriceX96,finalTick:r.finalTick,finalLiquidity:r.finalLiquidity,initializedTicksCrossed:r.initializedTicksCrossed,visitedBitmapWords:r.visitedBitmapWords,coverageMode:r.coverageMode,completeTraversedBitmapCoverage:r.completeTraversedBitmapCoverage,wholeWordLiquidityCoverage:r.wholeWordLiquidityCoverage});
  amount=r.outputUnits;
 }
 return {rowId:role+':'+principalUnits,headRole:role,principalUnits,status:'model_full_route',closingOutputUnits:amount,grossDeltaUnits:String(BigInt(amount)-BigInt(principalUnits)),legs,blocker:null,followingLegsNotAttempted:0};
}
function forkRows(role,verified){
 const f=read('base-2026-12-31-v4-published-cycle-local-fork-recovery-v1-'+role+'-result.json');
 ok(sha(f)===FORK_PINS[role],'fork_pin');const a=JSON.parse(f);
 return a.rows.filter(r=>r.status==='measured_local_flash_cycle').map(r=>{
  const v=verified.rows.find(x=>x.rowId===r.rowId);ok(v&&v.localTransactionHash===r.localTransactionHash&&v.settlementVerifiedLocalOnly&&v.snapshotReverted,'fork_validation_missing');
  const logs=r.receipt.logs.filter(x=>x.address.toLowerCase()===MANAGER&&x.topics[0]===SWAP.getEvent('Swap').topicHash);
  ok(logs.length===3,'fork_swap_log_count');
  const legs=logs.map((log,i)=>{
   ok(log.transactionHash===r.localTransactionHash&&log.blockHash===r.localBlockHash&&log.removed===false&&log.topics.length===3&&log.data.length===386,'fork_swap_log_identity');
   const x=SWAP.parseLog(log).args,e=SWAP.encodeEventLog('Swap',x);ok(eq(e.topics,log.topics)&&e.data===log.data&&x.id===ORDER[i]&&x.sender.toLowerCase()===a.probe,'fork_swap_log_scope');
   const down=i===1,inn=-(down?x.amount0:x.amount1),out=down?x.amount1:x.amount0;
   ok(inn>0n&&out>0n,'fork_swap_direction');
   return {poolId:x.id,amountInUnits:String(inn),outputUnits:String(out),finalSqrtPriceX96:String(x.sqrtPriceX96),finalLiquidity:String(x.liquidity),finalTick:Number(x.tick),combinedFeePips:Number(x.fee)};
  });
  return {rowId:r.rowId,reference:v,legs};
 });
}
const ceil=(n,d)=>(n+d-1n)/d;
function addScenario(r,ref,measured){
 if(r.status!=='model_full_route')return {...r,costScenario:null,actualAllInCostUnits:null};
 const gross=BigInt(r.grossDeltaUnits),p=BigInt(r.principalUnits),fee=ceil(p*5n,10000n);
 // Fixed modeled gas sensitivity for every modeled row; measured gas only for exact known seven.
 const gas=367900n,wei=gas*BigInt(ref.historicalBaseFeePerGasWei),cost=ceilUsdc(String(wei),ref.wethPrice,ref.usdcPrice);
 return {...r,costScenario:{assumedGasUnits:String(gas),historicalBaseFeePerGasWei:ref.historicalBaseFeePerGasWei,modeledExecutionBaseFeeOnlyWei:String(wei),modeledExecutionBaseFeeOnlyUsdcUnits:String(cost),zeroFinancingDeltaUnits:String(gross-cost),fiveBpsLoanReferenceUnits:String(fee),fiveBpsDeltaUnits:String(gross-cost-fee),actualLocalGasUsedUnits:measured?.reference.localGasUsedUnits??null,actualLocalLenderFeeUnits:measured?.reference.localMorphoFeeUnits??null,actualLocalReceiptReferenceDeltaUnits:measured?.reference.historicalBaseOnlyDeltaUnits??null,actualLocalSettlementVerified:!!measured,actualAllInCostUnits:null,actualNetUnits:null}};
}
const COARSE=Object.freeze([...new Set(['10000','25000','122875',...Array.from({length:20},(_,i)=>String((i+1)*50000))])].sort((a,b)=>Number(a)-Number(b)));
const score=(r,obj)=>BigInt(obj==='gross'?r.grossDeltaUnits:r.costScenario[obj]);
const best=(rows,obj)=>rows.filter(r=>r.status==='model_full_route').sort((a,b)=>{let d=score(b,obj)-score(a,obj);return d>0n?1:d<0n?-1:Number(BigInt(a.principalUnits)-BigInt(b.principalUnits))})[0]??null;
function optimize(inputs,role,ref,forks){
 const samples=[],seen=new Set(),cap=80;
 const run=(size,phase)=>{
  ok(!seen.has(size)&&samples.length<cap&&BigInt(size)>=10000n&&BigInt(size)<=1000000n,'optimizer_scope');seen.add(size);
  samples.push({...addScenario(modelRow(inputs,role,size),ref,forks.find(x=>x.rowId===role+':'+size)),phase});
 };
 COARSE.forEach(x=>run(x,'coarse_grid'));
 for(let round=1;round<=9&&samples.length<cap;round++){
  const points=[...seen].map(BigInt).sort((a,b)=>a<b?-1:1),proposals=new Set();
  for(const objective of ['gross','zeroFinancingDeltaUnits','fiveBpsDeltaUnits']){
   const r=best(samples,objective);if(!r)continue;
   const a=BigInt(r.principalUnits),i=points.indexOf(a);
   for(const [lo,hi] of [[points[i-1],a],[a,points[i+1]]])if(lo!==undefined&&hi!==undefined&&hi-lo>1n){const mid=String((lo+hi)/2n);if(!seen.has(mid))proposals.add(mid)}
  }
  if(!proposals.size)break;
  for(const x of proposals)if(samples.length<cap)run(x,'refine_'+round);
 }
 const top=obj=>{const r=best(samples,obj);return r?{principalUnits:r.principalUnits,objectiveUnits:String(score(r,obj)),modelReferenceOnly:true,actualLocalMeasured:!!r.costScenario.actualLocalSettlementVerified}:null};
 return {headRole:role,minimumPrincipalUnits:'10000',maximumPrincipalUnits:'1000000',maxEvaluations:cap,coarseGrid:[...COARSE],evaluations:samples,evaluatedCount:samples.length,modeledCompleteCount:samples.filter(x=>x.status==='model_full_route').length,withheldCount:samples.filter(x=>x.status!=='model_full_route').length,bestEvaluatedGross:top('gross'),bestEvaluatedZeroFinancingScenario:top('zeroFinancingDeltaUnits'),bestEvaluatedFiveBpsScenario:top('fiveBpsDeltaUnits'),positiveGrossModeledCount:samples.filter(x=>x.status==='model_full_route'&&BigInt(x.grossDeltaUnits)>0n).length,positiveZeroFinancingScenarioCount:samples.filter(x=>x.status==='model_full_route'&&BigInt(x.costScenario.zeroFinancingDeltaUnits)>0n).length,globalOptimum:null,continuousOptimum:null,exhaustive:false,currentVerified:false,candidateEligible:false,executable:false};
}
export function buildPublishedLocalParity({benchmarkRepeats=0,includeAdjacent=false}={}){
 ok(typeof includeAdjacent==='boolean','invalid_coverage_mode');
 ok(Number.isInteger(benchmarkRepeats)&&benchmarkRepeats>=0&&benchmarkRepeats<=30,'invalid_benchmark_repeats');
 const s=load(PINS.state,replayState),q=load(PINS.quote,replayQuotes),b=load(PINS.bitmap,replayBitmap),cost=analyzeFixedForkCosts();
 ok(s.requests===43&&q.requests===45&&b.requests===11&&[s,q,b].every(x=>x.failure===null&&x.projection.canonicalRecheckMatched&&x.projection.fixture===false)&&q.projection.rows.length===12&&b.projection.rows.length===6&&cost.localSuccessfulRows===7,'archive_scope');
 const adjacent=includeAdjacent?load(ADJACENT_PIN,replayAdjacent):null;
 if(adjacent)ok(adjacent.sourceType==='historical_v4_published_adjacent_bitmap'&&adjacent.status==='observed_historical_adjacent_bitmap_only'&&adjacent.requests===7&&adjacent.failure===null&&adjacent.projection.canonicalRecheckMatched&&adjacent.projection.fixture===false&&adjacent.projection.rows.length===2,'adjacent_archive_scope');
 const inputs=Object.fromEntries(['parent','event'].map(role=>[role,[0,1,2].map(i=>modelInput(s,b,role,i,adjacent))]));
 const forks=Object.fromEntries(['parent','event'].map(role=>[role,forkRows(role,cost)]));
 const rows=q.projection.rows.map(nominal=>{
  const r=modelRow(inputs,nominal.headRole,nominal.principalUnits),f=forks[r.headRole].find(x=>x.rowId===r.rowId);
  const comparisons=r.legs.map((leg,i)=>{
   const n=nominal.legs[i],fields=['poolId','amountInUnits','outputUnits'],localFields=[...fields,'finalSqrtPriceX96','finalLiquidity','finalTick','combinedFeePips'];
   return {legIndex:i,archivedQuoterOutputUnits:n.outputUnits,nominalAmountParity:fields.every(k=>leg[k]===n[k]),actualLocalSwapLogCompared:!!f,actualLocalSwapLogParity:f?localFields.every(k=>leg[k]===f.legs[i][k]):null};
  });
  return {...r,comparisons,archivedNominalClosingUnits:nominal.costProjection.closingOutputUnits,closingParity:r.status==='model_full_route'?r.closingOutputUnits===nominal.costProjection.closingOutputUnits:null,actualLocalFullCycleMeasured:!!f};
 });
 const all=rows.flatMap(r=>r.comparisons),local=all.filter(x=>x.actualLocalSwapLogCompared);
 const parity={plannedNominalLegs:36,modeledNominalLegs:all.length,matchedNominalLegs:all.filter(x=>x.nominalAmountParity).length,plannedRows:12,modeledCompleteRows:rows.filter(x=>x.status==='model_full_route').length,matchedCompleteRows:rows.filter(x=>x.closingParity).length,withheldRows:rows.filter(x=>x.status!=='model_full_route').map(x=>({rowId:x.rowId,headRole:x.headRole,...x.blocker})),actualLocalLegs:21,comparedActualLocalLegs:local.length,matchedActualLocalLegs:local.filter(x=>x.actualLocalSwapLogParity).length,initializedCrossingsInComputedLegs:rows.flatMap(r=>r.legs).reduce((a,b)=>a+b.initializedTicksCrossed.length,0)};
 // Do not run the broader arithmetic study if a computed comparison disagrees
 // or the 21 independent (local only) observed swap logs are not all matched.
 ok(parity.matchedNominalLegs===parity.modeledNominalLegs&&parity.matchedActualLocalLegs===21,'parity_failure_optimizer_withheld');
 const run=()=>Object.fromEntries(['parent','event'].map(role=>[role,optimize(inputs,role,cost.historicalOracleHeads[role],forks[role])]));
 const optimizer=run(),times=[];
 for(let i=0;i<benchmarkRepeats;i++){const start=performance.now(),r=run();times.push(performance.now()-start);ok(eq(r,optimizer),'nondeterministic_optimizer_result')}
 times.sort((a,b)=>a-b);
 const cpuTiming=times.length?{repeats:times.length,evaluationsPerRun:optimizer.parent.evaluatedCount+optimizer.event.evaluatedCount,medianMs:times.length%2?times[(times.length-1)/2]:(times[times.length/2-1]+times[times.length/2])/2,p95Ms:times[Math.ceil(times.length*.95)-1],outputsIdentical:true,includesArchiveLoad:false,includesRPC:false,includesExecution:false,meaning:'CPU-only frozen state search, not live event-to-trade latency.'}:null;
 return {schemaVersion:1,sourceType:'actual_historical_bitmap_traversed_interval_model_parity',sourcePins:{...Object.fromEntries(Object.entries(PINS).map(([k,v])=>[k,v[1]])),...(includeAdjacent?{adjacent:ADJACENT_PIN[1]}:{})},coverageScope:includeAdjacent?'initial_plus_pinned_adjacent_eth_usdt_word':'initial_directional_words_only',forkResultPins:FORK_PINS,rows,parity,optimizer,cpuTiming,historicalHindsightOnly:true,nominalParityOnCoveredSamplesOnly:true,allTickCoverageVerified:false,actualAllInCostDetermined:false,actualLiveProfitDetermined:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildPublishedLocalParity({includeAdjacent:process.argv.includes('--adjacent'),benchmarkRepeats:process.argv.includes('--benchmark')?20:0}),null,2));
