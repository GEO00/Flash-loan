// Diagnostic corrected-plan only, no network capability. Root must approve a
// separately bounded collector/window. Prior failed actual attempt is immutable.
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';import {Interface,keccak256} from 'ethers';
import {declaration as oldDeclaration,requestPlan as oldPlan,replayEvidence as replayFailed} from './v3-weth-two-pool-aggregate.mjs';
import {loadPinnedTwelveInputs} from './v3-reviewed-pinned-parity-v3.mjs';
import {prepareReviewedV4} from './v3-reviewed-quote-v4.mjs';
import {quoteBoundedU500Interval} from './v3-weth-bounded-active-interval.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const ensure=(b,r)=>{if(!b)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-weth-two-pool-aggregate-';
const pins={resultGzip:'c5d1b54585f151bff2b3222d33c6ab6c7f41f324568f09087ef65de6fe6c1406',journalGzip:'4d9a4032b01f591da94e2dc82c70b887b88c9267e381f0e645c77d048bf6bccb',resultRaw:'16729df195f9c3a7c4ed321d479d96cd05177ba574cd33ddee48bb34161c5106',journalRaw:'a7e9440e9d604c2fed5ee2cea777a516f70feb6527795e20d9f13e828db6c4ff',declaration:'7bfd2b22768fba2e24de79a78ba464c7d018dcb37af08ae7a4bb3b3a5754bc07',collector:'1671e7cb0980d5b5676ccfbf581d5da37e8cfa99d1a77e994a076c864f0f1e79'};
const lower=x=>x.toLowerCase(),read=n=>readFileSync(new URL(prefix+n,dir));
ensure(sha(read('declaration.json'))===pins.declaration&&sha(readFileSync(new URL('v3-weth-two-pool-aggregate.mjs',import.meta.url)))===pins.collector,'failed_source_changed');
function pinnedRaw(n,g,r){const b=read(n+'.gz');ensure(sha(b)===g,'failed_archive_gzip_changed');const raw=gunzipSync(b,{maxOutputLength:16*1024*1024});ensure(sha(raw)===r,'failed_archive_raw_changed');return raw;}
const F=JSON.parse(pinnedRaw('result.json',pins.resultGzip,pins.resultRaw)),J=pinnedRaw('journal.jsonl',pins.journalGzip,pins.journalRaw).toString('utf8').trim().split('\n').map(JSON.parse);
await replayFailed(F,J);
ensure(F.sourceType==='actual_historical_exact_hash_aggregate'&&F.status==='partial_or_unavailable'&&F.requests===9&&F.failure?.reason==='aggregate_subcall_failed'&&F.coverage.rawChildrenMatched===20&&F.coverage.exactRows===0&&!F.canonicalRecheckMatched,'failed_terminal_scope_changed');
const D=oldDeclaration(),P=oldPlan(),H=D.head;
const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const getter=new Interface(['function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])']);
const src=await loadPinnedTwelveInputs(),entries=D.pools.map(id=>src.entries.find(e=>lower(e.snapshot.poolAddress)===id));
const decode=(iface,fn,raw)=>{ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'abi_bytes_missing');const d=iface.decodeFunctionResult(fn,raw);ensure(lower(iface.encodeFunctionResult(fn,d))===lower(raw),'abi_noncanonical');return d;};
const [oldChildren]=abi.decodeFunctionData('multicall',P[8].params[0].data);
const [oldBlock,oldResults]=decode(abi,'multicall',F.journal[8].result);
ensure(oldBlock===BigInt(H.number)&&oldResults.length===12&&oldChildren.length===12,'failed_aggregate_shape');
const [firstChildren]=abi.decodeFunctionData('multicall',P[7].params[0].data);
const [firstBlock,firstResults]=decode(abi,'multicall',F.journal[7].result);
ensure(firstBlock===BigInt(H.number)&&firstResults.length===20&&firstChildren.length===20&&firstResults.every(r=>r.success),'phase_a_archive_shape');
function priorWord(i){
 const s=entries[Math.floor(i/6)].snapshot,w=s.bitmapWords[Math.floor((i%6)/2)];ensure(w,'word_archive_missing');return {s,w};
}
const rows=[];
for(let i=0;i<12;i++){
 const {s,w}=priorWord(i),c=oldChildren[i],r=oldResults[i],ticks=w.ticks;
 const expected=i%2===0?getter.encodeFunctionData('tickBitmap',[w.word]):getter.encodeFunctionData('getPopulatedTicksInWord',[s.poolAddress,w.word]);
 ensure(c.callData===expected,'archive_call_order');
 const bits=BigInt(w.bitmap).toString(2).replaceAll('0','').length;
 ensure(bits===ticks.length,'archive_bitmap_popcount');
 if(i===9||i===11)ensure(!r.success&&r.returnData==='0x'&&r.gasUsed>=c.gasLimit&&r.gasUsed<=c.gasLimit+100000n,'failed_dense_child_changed');
 else ensure(r.success===true&&r.returnData!=='0x','unexpected_child_failure');
 rows.push({childIndex:i,poolId:lower(s.poolAddress),word:w.word,initializedTicks:bits,getter:i%2===0?'tickBitmap':'TickLens',gasLimit:String(c.gasLimit),gasUsed:String(r.gasUsed),success:r.success,resultBytes:(r.returnData.length-2)/2});
}
const selectedIdx=[2,3,4,5,8]; // U100 active + upper words full; U500 active bitmap only.
const selected=selectedIdx.map(i=>{const c=oldChildren[i];return {target:c.target,gasLimit:Number(c.gasLimit),callData:c.callData};});
const gas='0x989680'; // 10M outer cap, <= old 18M; children fixed by decoded prior exact request.
ensure(selected.reduce((n,c)=>n+c.gasLimit,0)===5500000,'corrected_child_budget');
const plan=P.map((r,i)=>i===8?{...r,params:[{...r.params[0],data:abi.encodeFunctionData('multicall',[selected]),gas},H.hash],role:'phase_b_bounded_interval'}:r);
const directRows=src.direct.rows.filter(r=>r.poolIds.length===2&&r.poolIds.every(p=>D.pools.includes(p)));
const sparse100={...entries[0].snapshot,bitmapWords:entries[0].snapshot.bitmapWords.filter(w=>[-791,-790].includes(w.word))};
const sparse500={...entries[1].snapshot,bitmapWords:[{word:-80,bitmap:entries[1].snapshot.bitmapWords.find(w=>w.word===-80).bitmap}]};
function quoteRows(a,b){
 const prepared=prepareReviewedV4({snapshot:a,observation:entries[0].observation});
 return directRows.map(r=>{
  let amount=r.principalUnits;const legs=r.legs.map(l=>{
   ensure(l.amountInUnits===amount,'chain_scope');
   const q=l.poolId===D.pools[0]?prepared.quote({tokenIn:l.tokenIn,amountInUnits:amount}):quoteBoundedU500Interval({snapshot:b,observation:entries[1].observation,tokenIn:l.tokenIn,amountInUnits:amount});
   const exact=q.status==='quoted'&&q.consumedInputUnits===amount&&q.amountOutUnits===l.amountOutUnits&&q.finalSqrtPriceX96===l.sqrtPriceX96After&&q.initializedTicksCrossed===l.initializedTicksCrossed;
   ensure(exact,'narrow_math_quote_mismatch');amount=q.amountOutUnits;
   return {poolId:l.poolId,tokenIn:l.tokenIn,amountInUnits:l.amountInUnits,amountOutUnits:amount,finalTick:q.finalTick,initializedTicksCrossed:q.initializedTicksCrossed,actualCrossedInitializedTicks:q.actualCrossedInitializedTicks??null,interval:q.interval??null};
  });
  ensure(amount===r.returnedUnits,'route_parity');return {principalUnits:r.principalUnits,poolIds:r.poolIds,returnedUnits:amount,grossUsdcUnits:String(BigInt(amount)-BigInt(r.principalUnits)),estimatedNetUsdcUnits:null,legs,executable:false};
 });
}
const parity=quoteRows(sparse100,sparse500);
export function boundedIntervalPlan(){return structuredClone({schemaVersion:1,source:'corrected_weth_historical_exact_hash_bounded_interval_plan',head:H,previousAttempt:{pins,status:F.status,failure:F.failure,requests:F.requests,matchedChildren:F.coverage.rawChildrenMatched,canonicalRecheckMatched:false},rootCauseRows:rows,rootCause:'dense TickLens enumeration exhausted fixed per-child 2M gas cap: failed children consumed approximately cap, empty returndata; exact internal failure reason not independently traced',policy:{noAutomaticRetry:true,noNetworkHere:true,currentVerified:false,candidateEligible:false,executable:false,pool100Coverage:'complete words -791 and -790 only; unknown word abstains',pool500Coverage:'one complete bitmap -80; no tick liquidity-net rows; prove strict within initialized interval or abstain',scope:'fixed $10/$1000, two directions, historical only; not a new holdout or prospective latency guarantee'},requests:plan,nominalChildGas:5500000,outerGas:gas,phaseCounts:[20,5],plannedOrigins:10,removedChildren:7,removedTickLens:4,priorObservedSuccessfulSelectedChildren:selectedIdx.map(i=>({id:i,gasUsed:String(oldResults[i].gasUsed),rawHexTextSHA256:sha(oldResults[i].returnData)})),offlineParity:{source:'prior independent actual direct archive, not a fresh aggregate result',exactRows:4,exactLegs:8,routeRows:parity}});}
export function boundedRequestPlan(){return structuredClone(plan);}
export function narrowStateProjection(){return {snapshots:structuredClone([sparse100,sparse500]),observations:structuredClone(entries.map(e=>e.observation))};}
// Strict independent verification of new corrected journal after root-specific
// collection. No ability to make or label provider observations from this file.
export function verifyCorrectedRawResults(results){
 ensure(Array.isArray(results)&&results.length===10&&results[0]==='0x2105','corrected_origin_scope');
 for(const i of [1,9]){
  const r=results[i];ensure(r?.hash===H.hash&&r.parentHash===H.parentHash&&BigInt(r.number)===BigInt(H.number)&&BigInt(r.timestamp)===BigInt(H.timestampSeconds)&&reconstructHeaderHash(r)===H.hash,'corrected_header_mismatch');
 }
 for(let i=2;i<=6;i++){ensure(results[i]===F.journal[i].result&&keccak256(results[i])===D.runtimeReferences[i-2].hash,'corrected_runtime_mismatch');}
 const verify=(i,expected,count)=>{
  const [n,returns]=decode(abi,'multicall',results[i]);ensure(n===BigInt(H.number)&&returns.length===count,'corrected_aggregate_scope');
  for(let k=0;k<count;k++){const r=returns[k];ensure(r.success&&r.gasUsed>0n&&r.gasUsed<=BigInt(expected[k].limit)+100000n&&r.returnData===expected[k].raw,'corrected_child_mismatch');}
 };
 verify(7,firstResults.map((r,i)=>({raw:r.returnData,limit:firstChildren[i].gasLimit})),20);
 verify(8,selectedIdx.map(i=>({raw:oldResults[i].returnData,limit:oldChildren[i].gasLimit})),5);
 // Raw bytes exactly match the archived independently verified same-hash
 // state; narrow snapshot projection therefore has an unambiguous identity.
 // Still no claim of provider provenance, actual runtime equivalence, live
 // success or eligibility. Caller retains/reviews raw acquisition journal.
 return {status:'corrected_raw_results_exact',rawChildrenMatched:25,exactRows:4,exactLegs:8,routeRows:quoteRows(sparse100,sparse500),providerProvenanceEstablished:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){ensure(process.argv.length===3&&process.argv[2]==='--plan','offline_plan_only');console.log(JSON.stringify(boundedIntervalPlan(),null,2));}
