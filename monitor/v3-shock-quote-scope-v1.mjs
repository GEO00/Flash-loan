// Offline provisional/synthetic shock cohort planning only. A manifest for
// actual historical acquisition requires an independently reconciled sealed
// trigger+parent archive and separate approval. This module cannot authorize it.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildV3MarketScope} from './v3-market-scope.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(x,r)=>{if(!x)throw Error(r)};
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const H=/^0x[0-9a-f]{64}$/i;
const hash=x=>{ok(typeof x==='string'&&H.test(x)&&!/^0x0+$/i.test(x),'invalid_hash');return lower(x)};
const n=x=>{ok(typeof x==='string'&&/^(0|[1-9][0-9]{0,76})$/.test(x),'invalid_integer');return BigInt(x)};
const signed=x=>{ok(typeof x==='string'&&/^(0|-?[1-9][0-9]{0,76})$/.test(x),'invalid_signed_delta');return BigInt(x)};
const abs=x=>x<0n?-x:x;
const hdr=h=>{ok(h&&n(h.number)>0n&&n(h.number)<=BigInt(Number.MAX_SAFE_INTEGER)&&Number.isSafeInteger(h.timestampSeconds)&&h.timestampSeconds>0,'invalid_header');const out={number:h.number,hash:hash(h.hash),parentHash:hash(h.parentHash),timestampSeconds:h.timestampSeconds};ok(out.hash!==out.parentHash,'invalid_header');return out;};
const source=(name,digest)=>{const b=readFileSync(new URL('../docs/evidence/'+name,import.meta.url));ok(sha(b)===digest,'scope_source_changed');return JSON.parse(b)};
const pinned={marketScope:'58405ef77df38419e94d755ea1fcd83c8480623c1d2e895739942f9665f605f5',eurcDeclaration:'810879b6c09abcb2526370dc343e746a179a7ea34d2e2ca0e2121f79df090065',usdbcDeclaration:'29db6a0dc050f1e204fed220638353cc3fac6eb8a61c51bd56ea82f5c54c06fe'};
ok(sha(readFileSync(new URL('v3-market-scope.mjs',import.meta.url)))===pinned.marketScope,'market_scope_changed');
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',TOKENS={WETH:'0x4200000000000000000000000000000000000006',cbBTC:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',EURC:'0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',USDbC:'0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca'};
const BINDINGS={'uniswap-v3':{factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',quoter:'0x3d4e44eb1374240ce5f1b871ab261cd16335b76a'},'pancakeswap-v3':{factory:'0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865',quoter:'0xb048bbc1ee6b733fffcfb9e9cef7375518e25997'}};
const market=buildV3MarketScope('weth-cbbtc-usdc-common-low-fees-v2');
const eurc=source('base-2026-12-31-eurc-stable-cross-venue-declaration.json',pinned.eurcDeclaration),usdbc=source('base-2026-12-31-v3-local-state-declaration.json',pinned.usdbcDeclaration);
const precision={WETH:18,cbBTC:8,EURC:6,USDbC:6};
const fixedIds={
 WETH:['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0xd0b53d9277642d899df5c87a3966a349a798f224','0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','0xb775272e537cc670c65dc852908ad47015244eaf'],
 cbBTC:['0xe9e25e35aa99a2a60155010802b81a25c45ba185','0xfbb6eed8e7aa03b138556eedaf5d271a5e1e43ef','0xb94b22332abf5f89877a14cc88f2abc48c34b3df','0x26e263efdc91f0d3279e2ec2bd58a7ca5c2fce62'],
 EURC:['0x6a1c74e023fe2619516f89408e9d8c541e4e3eef','0x7279c08a36333e12c3fc81747963264c100d66fb','0x1ca42c7219f0cb1b67927e26502320cb98f725bd','0xbcc009c3ae38374944b73bb00334f50aa7bfd29a'],
 USDbC:['0x06959273e9a65433de71f5a452d529544e07ddd0','0x29ed55b18af0add137952cb3e29fb77b32fce426']
};
const freeze=x=>{if(x&&typeof x==='object'){for(const y of Object.values(x))freeze(y);Object.freeze(x);}return x;};
const groups=Object.keys(fixedIds).map(symbol=>{
 const pools=fixedIds[symbol].map((poolId,i)=>{
  const expectedVenue=i<(symbol==='USDbC'?1:2)?'uniswap-v3':'pancakeswap-v3',feePips=symbol==='USDbC'||i%2===0?100:500;
  let p;
  if(symbol==='WETH'||symbol==='cbBTC')p=market.pools.find(x=>x.poolId===poolId);
  else if(symbol==='EURC')p=eurc.pools.find(x=>lower(x.address)===poolId);
  else{const raw=usdbc.pools.find(x=>lower(x.pool)===poolId);p=raw&&{...raw,feePips:usdbc.fee,token0:lower(usdbc.token0),token1:lower(usdbc.token1)};}
  ok(p&&p.venue===expectedVenue&&p.feePips===feePips&&lower(p.factory)===BINDINGS[expectedVenue].factory&&eq([p.token0,p.token1],[USDC,TOKENS[symbol]].sort()),'fixed_pool_identity_mismatch');
  return {poolId,venue:expectedVenue,feePips,token0:p.token0,token1:p.token1,...BINDINGS[expectedVenue],precision:[p.token0===USDC?6:precision[symbol],p.token1===USDC?6:precision[symbol]],priorRegistrationOnly:true};
 });
 return {symbol,intermediate:TOKENS[symbol],intermediateDecimals:precision[symbol],pools};
});
const byPool=new Map(groups.flatMap(g=>g.pools.map(p=>[p.poolId,{p,g}])));
ok(byPool.size===14,'watched_scope_mismatch');
export const SHOCK_QUOTE_SCOPE=freeze({schemaVersion:1,chainId:8453,scopeId:'native-usdc-v3-shock-before-after-v1',sourceSHA256:pinned,principalToken:USDC,groups,addresses:groups.flatMap(g=>g.pools.map(p=>p.poolId)),amountsUsdcUnits:['10000000','1000000000'],maximumAnchors:2,thresholdUnits:'1000000000',maximumOriginReads:215,minimumObservedPaceMs:520,requestedPaceMs:525,noRetries:true,currentVerified:false,executable:false});
const rowKey=r=>[r.anchorIndex,r.phase,r.principalUnits,...r.poolIds].join('|');
const pairKey=r=>[r.anchorIndex,r.principalUnits,...r.poolIds].join('|');
export function planShockQuotePreview({selection,sourceType}={}){
 ok(['synthetic_trigger_fixture','provisional_stream_preview'].includes(sourceType),'actual_manifest_requires_sealed_independent_reconciliation');
 ok(selection&&Array.isArray(selection.anchors)&&selection.anchors.length<=2&&selection.currentVerified===false&&selection.executable===false&&selection.missingAnchors===2-selection.anchors.length,'selection_scope_mismatch');
 let previous=null,plannedOriginReads=1;const anchors=[],rows=[];
 for(const [anchorIndex,a] of selection.anchors.entries()){
  ok(['provisional_observed_trigger','withheld'].includes(a.status),'invalid_anchor_status');
  const h=hdr(a.head),parent=a.parent===null?null:hdr(a.parent),p=byPool.get(lower(a.poolId));ok(p,'unknown_trigger_pool');
  ok(a.venue===p.p.venue&&a.feePips===p.p.feePips&&lower(a.token0)===p.p.token0&&lower(a.token1)===p.p.token1,'trigger_pool_identity_mismatch');
  ok(!previous||BigInt(h.number)>BigInt(previous.number)&&h.hash!==previous.hash,'trigger_order_mismatch');previous=h;
  if(parent)ok(BigInt(parent.number)+1n===BigInt(h.number)&&h.parentHash===parent.hash&&parent.timestampSeconds<=h.timestampSeconds,'parent_event_not_contiguous');
  const t=a.trigger;ok(t&&['single_swap','cumulative_signed_pool_block'].includes(t.method)&&t.thresholdUnits==='1000000000'&&Array.isArray(a.qualifyingLogIdentities)&&a.qualifyingLogIdentities.length>0&&a.qualifyingLogIdentities.length<=1024,'trigger_evidence_missing');
  ok(abs(signed(t.method==='single_swap'?t.signedNativeUsdcDeltaUnits:t.cumulativeSignedNativeUsdcDeltaUnits))>=1000000000n,'trigger_below_threshold');
  ok(typeof t.logIndex==='string'&&/^(?:0x(?:0|[1-9a-f][0-9a-f]{0,15})|0|[1-9][0-9]{0,15})$/i.test(t.logIndex),'invalid_trigger_log_index');hash(t.transactionHash);
  const g=p.g,n=g.pools.length,paths=g.pools.flatMap(first=>g.pools.filter(second=>second.poolId!==first.poolId&&(first.poolId===p.p.poolId||second.poolId===p.p.poolId)).map(second=>[first.poolId,second.poolId]));
  ok(paths.length===2*(n-1),'fixed_route_denominator');
  const fixedReadsPerHead=2+2+1+n+n+4+4*n,maximumQuoteViewsPerHead=2*(n+2*(n-1));
  // Upper budget deliberately counts both observations separately even
  // where adjacent anchors share a head. No favorable dedup assumption.
  const maximumOriginReads=2*(fixedReadsPerHead+maximumQuoteViewsPerHead)+1;plannedOriginReads+=maximumOriginReads;
  const blocked=a.status==='withheld'||!parent;
  anchors.push({anchorIndex,triggerPoolId:p.p.poolId,group:g.symbol,head:h,parent,status:blocked?'withheld_anchor':'provisional_requires_exact_trigger_reconciliation',reason:blocked?(a.reason||'parent_or_trigger_withheld'):null,trigger:{method:t.method,logIndex:t.logIndex,transactionHash:lower(t.transactionHash),signedNativeUsdcDeltaUnits:t.signedNativeUsdcDeltaUnits,cumulativeSignedNativeUsdcDeltaUnits:t.cumulativeSignedNativeUsdcDeltaUnits,thresholdUnits:t.thresholdUnits},expectedPaths:paths.length,plannedRows:paths.length*4,fixedReadsPerHead,maximumQuoteViewsPerHead,maximumOriginReads});
  for(const [phase,head] of [['parent',parent],['event',h]])for(const principalUnits of SHOCK_QUOTE_SCOPE.amountsUsdcUnits)for(const poolIds of paths){
   const pathPools=poolIds.map(id=>byPool.get(id).p);
   rows.push({anchorIndex,phase,head,principalUnits,poolIds:[...poolIds],venues:pathPools.map(x=>x.venue),fees:pathPools.map(x=>x.feePips),tokenOrder:[USDC,g.intermediate,USDC],precisionOrder:[6,g.intermediateDecimals,6],status:blocked?'withheld_anchor':'planned_not_authorized',executable:false,currentVerified:false,candidateEligible:false});
  }
 }
 ok(plannedOriginReads<=215&&rows.length<=48&&new Set(rows.map(rowKey)).size===rows.length,'plan_budget_or_denominator_invalid');
 return {schemaVersion:1,sourceType,scopeId:SHOCK_QUOTE_SCOPE.scopeId,chainId:8453,sourceSHA256:pinned,anchors,rows,coverage:{selectedAnchors:anchors.length,missingAnchors:selection.missingAnchors,plannedRows:rows.length,maximumRows:48,plannedOriginReads:anchors.length?plannedOriginReads:0,maximumOriginReads:215,quoteAuthorized:false},sourceReconciled:false,actualQuoteManifestAvailable:false,providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false,notice:'Provisional denominator only. Actual manifest requires independently replayed sealed stream plus exact event/parent header and exact-hash trigger-log reconciliation, separate approval; no pricing or economic selection.'};
}
// Pure paired research comparison test seam. Actual quote data is deliberately
// not accepted until an exact independently verified receipt adapter exists.
export function compareSyntheticShockQuotes({selection,quotes=[],feeReferences=[],sourceType}={}){
 ok(sourceType==='synthetic_quote_fixture','actual_quote_receipt_adapter_required');
 const plan=planShockQuotePreview({selection,sourceType:'synthetic_trigger_fixture'}),planned=new Map(plan.rows.map(r=>[rowKey(r),r]));
 ok(Array.isArray(quotes)&&quotes.length<=planned.size&&Array.isArray(feeReferences)&&feeReferences.length<=4,'comparison_scope_mismatch');
 const refs=new Map(),observed=new Map(),legsByKey=new Map();
 for(const f of feeReferences){
  const id=[f.anchorIndex,f.phase].join('|'),expected=plan.rows.find(r=>r.anchorIndex===f.anchorIndex&&r.phase===f.phase);
  ok(expected?.head&&eq(hdr(f.head),expected.head)&&!refs.has(id)&&f.sourceType==='synthetic_premium_reference','invalid_fee_reference_scope');
  ok(f.premiumBps===null||typeof f.premiumBps==='string'&&n(f.premiumBps)<=1000n,'invalid_premium_reference');refs.set(id,f.premiumBps);
 }
 for(const q of quotes){
  const k=rowKey(q),r=planned.get(k);ok(r&&r.head&&r.status==='planned_not_authorized'&&!observed.has(k)&&eq(hdr(q.head),r.head)&&q.sourceType==='synthetic_quote_fixture'&&['quoted','unavailable'].includes(q.status)&&Array.isArray(q.legs)&&q.legs.length<=2,'quote_row_scope_mismatch');
  let input=r.principalUnits;
  for(const [i,l] of q.legs.entries()){
   ok(l.poolId===r.poolIds[i]&&l.venue===r.venues[i]&&l.feePips===r.fees[i]&&l.tokenIn===r.tokenOrder[i]&&l.tokenOut===r.tokenOrder[i+1]&&l.amountInUnits===input&&eq(hdr(l.head),r.head)&&['quoted','unavailable'].includes(l.status),'quote_leg_scope_mismatch');
   const lk=[r.head.hash,l.poolId,l.tokenIn,input].join('|');
   if(l.status==='quoted')ok(n(l.amountOutUnits)>0n&&n(l.amountOutUnits)<1n<<255n,'invalid_quote_amount');
   else ok(l.amountOutUnits===null&&typeof l.reason==='string'&&/^[a-z0-9_]+$/.test(l.reason)&&i===q.legs.length-1&&q.status==='unavailable','unavailable_leg_mismatch');
   const val={status:l.status,amountOutUnits:l.amountOutUnits,reason:l.reason??null};
   ok(!legsByKey.has(lk)||eq(legsByKey.get(lk),val),'conflicting_same_block_leg');legsByKey.set(lk,val);
   if(l.status==='quoted')input=l.amountOutUnits;
  }
  ok(q.status==='quoted'?q.legs.length===2&&q.legs.every(l=>l.status==='quoted')&&q.returnedUnits===input:q.returnedUnits===null,'quote_return_mismatch');
  observed.set(k,q);
 }
 const reserve=50000n,rows=plan.rows.map(r=>{
  const q=observed.get(rowKey(r)),status=r.status==='withheld_anchor'?'withheld_anchor':!q?'not_observed':q.status==='quoted'?'quoted_synthetic_fixture':'quote_unavailable';
  const pre={...r,status,returnedUnits:null,grossUsdcUnits:null,premiumBps:null,illustrativeFeeUnits:null,feeOnlyEstimateUnits:null,assumedGasReserveUnits:String(reserve),afterAssumedReserveEstimateUnits:null,loanAvailability:'unknown',actualGasUsdcUnits:null,sourceType:'synthetic_quote_fixture'};
  const premium=refs.get([r.anchorIndex,r.phase].join('|'))??null;pre.premiumBps=premium;
  if(status==='quoted_synthetic_fixture'){
   const principal=BigInt(r.principalUnits),returned=BigInt(q.returnedUnits),gross=returned-principal;pre.returnedUnits=q.returnedUnits;pre.grossUsdcUnits=String(gross);
   if(premium!==null){const fee=(principal*BigInt(premium)+9999n)/10000n;pre.illustrativeFeeUnits=String(fee);pre.feeOnlyEstimateUnits=String(gross-fee);pre.afterAssumedReserveEstimateUnits=String(gross-fee-reserve);}
  }else if(q?.status==='unavailable')pre.reason=q.legs.find(l=>l.status==='unavailable')?.reason??'quote_unavailable';
  return pre;
 });
 const byId=new Map(rows.map(r=>[rowKey(r),r])),delta=(a,b)=>a===null||b===null?null:String(BigInt(b)-BigInt(a));
 const pairs=rows.filter(r=>r.phase==='parent').map(a=>{
  const b=byId.get(rowKey({...a,phase:'event'}));ok(b,'pair_denominator_mismatch');
  const matched=a.status==='quoted_synthetic_fixture'&&b.status==='quoted_synthetic_fixture';
  const newlyPositive=(x,y)=>x===null||y===null?null:BigInt(x)<=0n&&BigInt(y)>0n;
  return {anchorIndex:a.anchorIndex,principalUnits:a.principalUnits,poolIds:a.poolIds,parentStatus:a.status,eventStatus:b.status,status:matched?'paired_synthetic_quotes':'pair_unavailable',
   parentGrossUsdcUnits:a.grossUsdcUnits,eventGrossUsdcUnits:b.grossUsdcUnits,grossChangeUsdcUnits:delta(a.grossUsdcUnits,b.grossUsdcUnits),newPositiveGrossFixture:newlyPositive(a.grossUsdcUnits,b.grossUsdcUnits),
   parentFeeOnlyEstimateUnits:a.feeOnlyEstimateUnits,eventFeeOnlyEstimateUnits:b.feeOnlyEstimateUnits,feeOnlyChangeUnits:delta(a.feeOnlyEstimateUnits,b.feeOnlyEstimateUnits),newPositiveFeeOnlyFixture:newlyPositive(a.feeOnlyEstimateUnits,b.feeOnlyEstimateUnits),
   parentAfterAssumedReserveEstimateUnits:a.afterAssumedReserveEstimateUnits,eventAfterAssumedReserveEstimateUnits:b.afterAssumedReserveEstimateUnits,afterAssumedReserveChangeUnits:delta(a.afterAssumedReserveEstimateUnits,b.afterAssumedReserveEstimateUnits),newPositiveAfterAssumedReserveFixture:newlyPositive(a.afterAssumedReserveEstimateUnits,b.afterAssumedReserveEstimateUnits),currentVerified:false,candidateEligible:false,executable:false};
 });
 return {schemaVersion:1,sourceType:'synthetic_quote_fixture',scopeId:plan.scopeId,rows,pairs,coverage:{plannedRows:plan.rows.length,retainedRows:rows.length,plannedPairs:plan.rows.length/2,matchedPairs:pairs.filter(p=>p.status==='paired_synthetic_quotes').length,unavailablePairs:pairs.filter(p=>p.status==='pair_unavailable').length,uniqueSyntheticLegKeys:legsByKey.size},gasReserveBasis:'Explicit illustrative 0.05 USDC; not measured, not execution cost floor',premiumBasis:'Synthetic per-head reference only; availability unknown',sourceReconciled:false,actualQuoteManifestAvailable:false,currentVerified:false,candidateEligible:false,executable:false};
}
