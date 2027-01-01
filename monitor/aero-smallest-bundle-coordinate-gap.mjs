// Exact descriptive archived coordinate comparison. No finite quote, route
// admission/rejection, transferable fee, execution, or usable-depth inference.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {buildRouteQualificationFrontier} from './route-qualification-frontier.mjs';
import {replay as replayBasic} from './aero-token-basic-fee-aware.mjs';
import {replay as replayCL} from './aero-active-cl-state.mjs';
const BASIC='0xf634058dc94e6bf8e828e27621320c423bc8b18e',CL='0x422df9aa896e883c9cdcbad309c0785b7364a1cf',TOKEN0='0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee',TOKEN1='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const anchorHash='0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e';
const pin=Object.freeze({
 basic:Object.freeze({prefix:'base-2026-12-31-aero-token-basic-fee-aware-',manifest:'8e34b4820d803a1d18a029f12206298b15824b3f868cacf562b81057739d1272',rg:'37ba3589a98732e380dad2efb2b96b4b08311372c5bccdb3b3ee61de265bb515',rr:'9a1b254b5d952be3e2d916cfabb20ab0f2e376a3838f5b0e186ef73bd2a4058f',jg:'aabba5dea22950bbdf33975df57cf9eac3c2e6ac642697b6433b223c4871d145',jr:'59e3129e9e0f073c08ac6c3ae7b893bb446da68ca3a065955b17ca9aa4e1c14b'}),
 cl:Object.freeze({prefix:'base-2026-12-31-aero-active-cl-state-',manifest:'7bbc36f7d6193465b88c2ad97bb6a81c08a584e36ae5cccabebbaadca8da4f85',rg:'48435a7d404c581f1d74cdaf2ce3ed3f2266fe78edae0420dc5d6f79af2d2aa7',rr:'f3d929b212822025a4e3e678cc3a8906951bfb47b6a754fef38018d7ab329447',jg:'f253b22d7e46f0abba43599a13a89f524144e8d156fdd94c5ef9fbaaf6842b1f',jr:'0b3b0829b44f7dc97e6f802ded2c50b99b9316d400a156403fac85ef351bbcd4'})
});
const flags=Object.freeze({quoteEligible:false,exactFullInputQuoteEligible:false,actualConsumedInputVerified:false,actualEffectiveCLFeeVerified:false,actualApplicableBasicFeeVerified:false,usableDepthVerified:false,currentVerified:false,candidateEligible:false,executable:false,profitDetermined:false,routeRejected:false,routeAdmitted:false,networkAuthorized:false});
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const p=x=>{ok(typeof x==='string'&&/^[1-9][0-9]*$/.test(x),'positive_raw_required');return BigInt(x)};
function gcd(a,b){if(a<0n)a=-a;while(b){[a,b]=[b,a%b]}return a}
function rat(n,d){ok(d>0n,'positive_denominator_required');const g=gcd(n,d);return{numerator:String(n/g),denominator:String(d/g)}}
function readArchive(s,replay,anchor){
 const f=(n,h)=>{const b=readFileSync(new URL('../docs/evidence/'+s.prefix+n,import.meta.url));ok(b.length<=16*1024*1024&&sha(b)===h,'archive_digest');return b};
 const z=(n,h,r)=>{const b=gunzipSync(f(n,h),{maxOutputLength:16*1024*1024});ok(sha(b)===r,'archive_raw_digest');return b};
 const m=JSON.parse(f('manifest.json',s.manifest)),a=JSON.parse(z('result.json.gz',s.rg,s.rr)),j=z('journal.jsonl.gz',s.jg,s.jr).toString().trimEnd().split('\n').map(JSON.parse);
 ok(eq(a.journal,j),'journal_mismatch');const v=replay(a,m,j);
 ok(v.head.number===anchor.number&&v.head.hash===anchor.hash&&v.head.parentHash===anchor.parentHash&&BigInt(v.head.timestamp)===BigInt(anchor.timestampSeconds)&&v.failure===null&&v.currentVerified===false&&v.executable===false,'archive_scope');return v;
}
export function readAeroSmallestBundleCoordinateGap(){
 const graph=buildRouteQualificationFrontier(),bundle=graph.frontier.find(r=>r.maximumPoolCount===2&&r.maximumHistoricalMissingRawPoolCount===0);
 ok(graph.anchor.chainId===8453&&graph.anchor.number==='77557033'&&graph.anchor.hash===anchorHash&&graph.actuallyEligiblePaths===0&&bundle?.maximumCompleteTopologyPaths===2&&eq(bundle.representativeBundle.poolAddresses,[CL,BASIC])&&bundle.actuallyEligiblePaths===0,'frozen_bundle_scope');
 const b=readArchive(pin.basic,replayBasic,graph.anchor),c=readArchive(pin.cl,replayCL,graph.anchor);
 ok(b.requests===119&&b.projection.canonicalRecheckMatched&&b.projection.reconciledContexts===12&&b.actualConsumedInputVerified===false&&b.sourceBytecodeEquivalence===false&&c.requests===25&&c.canonicalRecheckMatched&&c.effectiveFeeVerified===false&&c.hookDispatchInvoked===false&&c.quoteAttempted===false&&c.sourceBytecodeEquivalence===false&&c.usableDepthVerified===false,'archive_scope');
 const basic=b.projection.pools.find(x=>x.address===BASIC),cl=c.projection.selectedPools.find(x=>x.poolAddress===CL);
 ok(basic?.factoryRole==='volatile'&&basic.token0===TOKEN0&&basic.token1===TOKEN1&&basic.metadata.scale0==='1000000000000000000'&&basic.metadata.scale1==='1000000'&&basic.balance0===basic.reserve0&&basic.balance1===basic.reserve1&&cl?.token0===TOKEN0&&cl.token1===TOKEN1&&cl.tickSpacing===100,'source_token_binding');
 const getter=role=>{const x=c.projection.values.filter(v=>v.poolAddress===CL&&v.role===role);ok(x.length===1,'cl_getter_scope');return x[0]};
 const slot=getter('slot0'),dynamic=getter('dynamicFeeConfig'),blockFee=getter('blockFee');
 ok(slot.interpretation==='raw_pool_state_not_quote'&&dynamic.interpretation==='raw_configuration_not_effective_fee'&&blockFee.interpretation==='raw_configuration_not_effective_fee'&&eq(dynamic.values,['153','50000','10800000',false,'0'])&&eq(blockFee.values,['0']),'raw_cl_markers');
 const contexts=b.projection.rows.flatMap(row=>row.legs.filter(l=>l.poolId===basic.poolId).map(l=>({rowId:row.rowId,tokenIn:l.tokenIn,tokenOut:l.tokenOut,inputRaw:l.inputUnits,feeRaw:l.feeUnits,totalFeeBps:l.totalFeeBps,receiptIds:l.receiptIds,actualConsumedInputVerified:l.actualConsumedInputVerified,status:l.status})));
 ok(contexts.length===4&&contexts.every(x=>x.totalFeeBps==='31'&&x.actualConsumedInputVerified===false&&x.receiptIds.length===6&&x.status==='historical_read_only_context_parity'&&[TOKEN0,TOKEN1].includes(x.tokenIn)&&[TOKEN0,TOKEN1].includes(x.tokenOut)&&x.tokenIn!==x.tokenOut)&&contexts.filter(x=>x.tokenIn===TOKEN0).length===2&&contexts.filter(x=>x.tokenIn===TOKEN1).length===2&&new Set(contexts.map(x=>x.inputRaw)).size===4,'basic_context_scope');
 const r0=p(basic.reserve0),r1=p(basic.reserve1),s=p(slot.values[0]),Q=2n**192n,scale0=p(basic.metadata.scale0),scale1=p(basic.metadata.scale1);
 // Conventional sqrt-derived coordinate (not source-equivalence proof)
 // and raw reserve ratio in the same token ordering; scales cancel in ratio.
 const N=r1*Q,D=r0*s*s;ok(N>D,'fixed_descriptive_gap_direction_changed');
 const bn=N*9969n,bd=D*10000n;ok(bn<bd,'fixed_counterfactual_result_changed');
 return {schemaVersion:1,sourceType:'actual_archived_smallest_aero_bundle_descriptive_coordinate_gap',anchor:graph.anchor,
  frozenBundle:{poolAddresses:[CL,BASIC],topologyPaths:2,eligiblePaths:0,selection:'existing lexicographic minimum raw-state-covered bundle frontier, not economic selection'},archivePins:pin,
  tokenOrder:{token0:TOKEN0,token1:TOKEN1,normalizationScales:{scale0:basic.metadata.scale0,scale1:basic.metadata.scale1},tokenBehaviorVerified:false},
  basic:{address:BASIC,rawReserve0:basic.reserve0,rawReserve1:basic.reserve1,rawOverride:basic.rawOverride,observedContexts:contexts,contextFeeTransferable:false},
  cl:{address:CL,tickSpacing:cl.tickSpacing,sqrtPriceX96Raw:slot.values[0],rawDynamicFeeConfig:dynamic.values,rawBlockFee:blockFee.values[0],resolvedHook:cl.resolvedHook,effectiveFeeBps:null},
  descriptiveCoordinates:{unit:'normalized token1 units per token0, conditional on conventional sqrt interpretation and archived Basic scales',basicReserveRatio:rat(r1*scale0,r0*scale1),clSqrtDerived:rat(s*s*scale0,Q*scale1),basicOverCL:rat(N,D),relativeCoordinateGapBps:rat((N-D)*10000n,D)},
  hypotheticalContinuousOrdinaryMarginalModel:{conditionalOnly:true,notAppliedToRoute:true,assumptions:['Conventional sqrt-derived CL coordinate behaves as ordinary continuous marginal rate','Basic reserve ratio behaves as ordinary constant-product continuous marginal rate','Hypothetical proportional input friction factors multiply with no rounding, finite price impact, hook or discount; same direction pricing, no token or execution side effects','Basic 31 bps is a counterfactual proportional factor only, not the actual transferable fee from the four archived finite contexts'],
   maxCombinedProportionalLossBpsForNonnegativeCoordinateProduct:rat((N-D)*10000n,N),
   hypotheticalBasicFrictionBps:'31',hypotheticalOtherFrictionBps:'0',
   coordinateProductAfterHypotheticalBasicFriction:rat(bn,bd),coordinateProductMinusOneBps:rat((bn-bd)*10000n,bd),
   signedFurtherProportionalLossHeadroomBps:rat((bn-bd)*10000n,bn),
   interpretation:'Negative signed headroom in this hypothetical is not an actual route rejection, fee estimate, executable quote, finite-size bound or current profitability finding. Input fee rounding, exact hook/dynamic fee/discount context, full-input consumption and token behavior are not resolved.'},
  finiteSizeBound:null,actualCLFeeBps:null,actualApplicableBasicFeeBps:null,actualQuote:null,newRpcRequests:0,newQuoteRequests:0,...flags};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(readAeroSmallestBundleCoordinateGap(),null,2));
