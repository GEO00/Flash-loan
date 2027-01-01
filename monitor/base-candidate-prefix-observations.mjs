// Chronological emitted-state checkpoints derived only from the two already
// root-verified receipt blocks and independently replayed endpoint archives.
// No RPC, trace API, transaction insertion/replay, storage prestate or quote admission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {AbiCoder,id} from 'ethers';
import {readVerifiedEvidence as replayCensus} from './base-fixed-receipt-census-runner.mjs';
import {readVerifiedEvidence as replayFirst} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {readVerifiedEvidence as replaySecond} from './altbc-second-candidate-historical-quotes-runner.mjs';
import {buildFirstCandidateConditionalPreprice} from './first-candidate-conditional-preprice.mjs';

const E=new URL('../docs/evidence/',import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex');
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isHex=(x,n)=>typeof x==='string'&&/^0x[0-9a-f]*$/i.test(x)&&x.length===2+2*n;
const quantity=x=>{ok(typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(x),'invalid_quantity');return BigInt(x)};
const dec=x=>{ok(typeof x==='string'&&/^(0|[1-9]\d*)$/.test(x),'invalid_decimal_quantity');return BigInt(x)};
const abi=AbiCoder.defaultAbiCoder();
const P=Object.freeze({
 census:{prefix:'base-2026-12-31-fixed-receipt-census-',manifest:'9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5',rg:'dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d',rr:'9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487',jg:'d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23',jr:'38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232'},
 first:{prefix:'base-2027-01-01-first-candidate-hooked-nominal-quote-',manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'},
 second:{prefix:'base-2026-12-31-second-candidate-altbc-historical-quotes-',manifest:'1b338fb08c53dfb502f6ec4259d29b1fd16b2bee81e38e61de573781faf2b4d0',rg:'2ffa0e629add1d3862a50d073c392e42476ddd714a3010b7ac7236a05cebdaca',rr:'ead695e6a0428fbaa4555ddb5881cdb7439780179b1748fe8382c9addf85fce4',jg:'b8fdb6399b30a7157babf01f5cb53371838b6896cbcbaee45fbf0158aa40de18',jr:'53891a90b70caa597b6fc4eceb60c8830423942b5b1407bde921d4390f656579'}
});
const B1={number:'77428676',hash:'0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1',receiptCount:49,logCount:100,index:47,transactionHash:'0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891'};
const B2={number:'77428677',hash:'0xf2144506b01304fac79e4f82ac10c24dc3d124e41c2e18bff9cbbabacfc621dc',receiptCount:58,logCount:151,index:39,transactionHash:'0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86'};
const V3='0xe1bfc5ada1125718b53b2affc638ba9981f6070f',MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b';
const KEY='0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa',HOOK='0xb0b24b89db0dafbe43c5b40226b63a179f592880';
const ALT=['0x8f905f09c0c1982b7149f35e1d23bd649a65a177','0x423a5755a53055d414dee96a286df06215fadcf7'];
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const TOPIC=Object.freeze({
 v3:id('Swap(address,address,int256,int256,uint160,uint128,int24)'),
 v4:id('Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)'),
 fees:id('FeesGenerated(uint256,uint256)'),
 altSwap:id('Swap(address,uint256,uint256,uint256,address)'),
 curve:id('ALTBCCurveState((uint256,uint256,uint256,uint256,uint256,uint256,uint256),uint256)')
});
const FALSE_FLAGS=Object.freeze({
 transactionBodyRootVerified:false,transactionPrestateVerified:false,fullStateVerified:false,unloggedChangesRuledOut:false,
 hookStorageAtTransactionVerified:false,tokenBalancesAtTransactionVerified:false,actualHistoricalCallModeVerified:false,
 fullInputVerified:false,permissionlessSettlementVerified:false,allInProfitVerified:false,profitDetermined:false,
 candidateEligible:false,currentVerified:false,executable:false
});
const frozenReceiptPins=()=>structuredClone(P);
function replay(p,fn){
 const file=n=>new URL(p.prefix+n,E);
 ok(sha(readFileSync(file('manifest.json')))===p.manifest,'manifest_digest');
 const a=fn(file('result.json.gz'),p.rg,p.rr,file('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.manifestSHA256===p.manifest&&a.failure===null&&a.executable===false,'archive_status');
 return a;
}
function blockFromVerified(c,index,scope){
 const row=c.projection.rows[index],raw=c.journal[2+3*index];
 ok(row.head.number===scope.number&&row.head.hash===scope.hash&&row.receiptContentsCommitted===true&&row.blockBloomMatched===true&&row.receiptAndLogOrderMatched===true&&
    row.verifiedReceiptCount===scope.receiptCount&&row.verifiedLogCount===scope.logCount&&raw.role==='receipts'&&eq(raw.params,[scope.hash]),'receipt_scope');
 return {head:row.head,receiptRoot:row.computedReceiptRoot,receiptCount:row.verifiedReceiptCount,logCount:row.verifiedLogCount,receipts:raw.result};
}
// Explicitly available for offline testing/audit. Only buildCandidatePrefixObservations
// invokes the actual projector with root-bound inputs; fixtures remain fixtures.
export function readPinnedCandidatePrefixInputs(){
 const c=replay(P.census,replayCensus),f=replay(P.first,replayFirst),a=replay(P.second,replaySecond);
 ok(c.sourceType==='historical_fixed_receipt_census'&&c.requests===31&&c.projection.completeReceiptCensus===true&&c.projection.fixture===false&&c.projection.verifiedBlocks===10,'census_unavailable');
 ok(f.sourceType==='historical_hooked_nominal_endpoint_study'&&f.fixture===false&&f.requests===40&&f.projection.canonicalRecheckMatched===true,'first_endpoint_unavailable');
 ok(a.sourceType==='historical_altbc_endblock_nominal_quotes'&&a.fixture===false&&a.requests===57&&a.projection.canonicalRecheckMatched===true,'second_endpoint_unavailable');
 return {blocks:[blockFromVerified(c,0,B1),blockFromVerified(c,1,B2)],first:f.projection.anchors,second:a.projection.projectionRows,
  conditional:buildFirstCandidateConditionalPreprice()};
}
function indexLogs(block,scope){
 ok(block.head.number===scope.number&&block.head.hash===scope.hash&&isHex(block.receiptRoot,32)&&block.receiptCount===scope.receiptCount&&block.logCount===scope.logCount&&Array.isArray(block.receipts)&&block.receipts.length===scope.receiptCount,'block_fixture_scope');
 let next=0;
 const logs=[];
 for(const [i,r] of block.receipts.entries()){
  ok(r.blockHash===scope.hash&&quantity(r.blockNumber)===BigInt(scope.number)&&quantity(r.transactionIndex)===BigInt(i)&&isHex(r.transactionHash,32)&&Array.isArray(r.logs)&&([0n,1n].includes(quantity(r.status)))&&
    (quantity(r.status)===1n||r.logs.length===0),'receipt_metadata');
  if(i===scope.index)ok(r.transactionHash===scope.transactionHash&&quantity(r.status)===1n,'target_receipt_mismatch');
  for(const l of r.logs){
   ok(l.blockHash===scope.hash&&quantity(l.blockNumber)===BigInt(scope.number)&&quantity(l.transactionIndex)===BigInt(i)&&l.transactionHash===r.transactionHash&&quantity(l.logIndex)===BigInt(next++)&&
      isHex(l.address,20)&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(t=>isHex(t,32))&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(l.data)&&l.removed!==true,'raw_log_metadata_or_order');
   logs.push({blockNumber:scope.number,blockHash:scope.hash,transactionIndex:i,transactionHash:r.transactionHash,logIndex:next-1,emitter:l.address.toLowerCase(),topics:l.topics.map(x=>x.toLowerCase()),data:l.data.toLowerCase()});
  }
 }
 ok(next===scope.logCount,'log_count_mismatch');
 return logs;
}
function decode(log,topic,types,topics=1){
 ok(log.topics.length===topics&&log.topics[0]===topic&&isHex(log.data,types.length*32),'unknown_or_malformed_scoped_event');
 const values=abi.decode(types,log.data);
 ok(abi.encode(types,values).toLowerCase()===log.data,'noncanonical_scoped_event');
 return [...values];
}
const indexedAddr=x=>isHex(x,32)&&/^0x0{24}/.test(x);
const MIN=4295128739n,MAX=1461446703485210103287273052203988822378723970342n;
function swapTuple(log,v4){
 const t=v4?['int128','int128','uint160','uint128','int24','uint24']:['int256','int256','uint160','uint128','int24'];
 ok(v4?log.topics[1]===KEY&&indexedAddr(log.topics[2]):indexedAddr(log.topics[1])&&indexedAddr(log.topics[2]),'scoped_swap_key_or_indexed_address');
 const a=decode(log,v4?TOPIC.v4:TOPIC.v3,t,3);
 ok((a[0]<0n&&a[1]>0n||a[0]>0n&&a[1]<0n)&&a[2]>=MIN&&a[2]<=MAX&&a[3]>0n&&a[4]>= -887272n&&a[4]<=887272n&&(!v4||a[5]<=1000000n),'scoped_swap_domain');
 return {amount0:String(a[0]),amount1:String(a[1]),sqrtPriceX96:String(a[2]),liquidity:String(a[3]),tick:Number(a[4]),...(v4?{fee:Number(a[5])}:{})};
}
function partition(rows,i){
 return {before:rows.filter(r=>r.transactionIndex<i),target:rows.filter(r=>r.transactionIndex===i),after:rows.filter(r=>r.transactionIndex>i)};
}
function count(p){return Object.fromEntries(Object.entries(p).map(([k,v])=>[k,v.length]));}
function projectFirst(logs,anchors,x){
 const v3=logs.filter(l=>l.emitter===V3).map(l=>({...l,decoded:swapTuple(l,false)}));
 // Conservative whole-manager scope: no other manager event or hook-emitted log is accepted
 // in this particular two-Swap historical projection, even if another key looks irrelevant.
 const v4=logs.filter(l=>l.emitter===MANAGER).map(l=>({...l,decoded:swapTuple(l,true)}));
 const hook=logs.filter(l=>l.emitter===HOOK);ok(hook.length===0,'unknown_hook_emitted_event');
 const v3p=partition(v3,B1.index),v4p=partition(v4,B1.index);
 ok(v3p.target.length===1&&v4p.target.length===1&&v4p.before.length>=1,'target_scoped_event_missing');
 const pre=v4p.before.at(-1),target=v4p.target[0],v3target=v3p.target[0];
 ok(x.transactionHash===B1.transactionHash&&x.blockHash===B1.hash&&target.logIndex===x.v4.eventLogIndex&&v3target.logIndex===x.v3.eventLogIndex&&
  target.decoded.amount0===String(-dec(x.v4.observedInput))&&target.decoded.amount1===x.v4.observedOutput&&
  target.decoded.sqrtPriceX96===x.v4.observedEndPrice&&target.decoded.liquidity===x.v4.observedLiquidity&&target.decoded.tick===x.v4.observedEndTick&&
  v3target.decoded.amount0===String(-dec(x.v3.observedOutput))&&v3target.decoded.amount1===x.v3.observedInput,'target_conditional_tuple_mismatch');
 const i=x.v4.conditionalExactInputStart;
 ok(i.conditionalOnly===true&&i.integerCount==='1'&&i.minimumSqrtPriceX96===i.maximumSqrtPriceX96&&
    pre.decoded.sqrtPriceX96===i.minimumSqrtPriceX96&&pre.decoded.liquidity===x.v4.observedLiquidity&&pre.decoded.tick===x.v4.conditionalStartTick&&pre.decoded.fee===x.v4.conditionalForwardStep.combinedFeePips,'conditional_start_tuple_mismatch');
 const [parent,event]=[anchors.parent,anchors.event];
 ok(parent.blockHash==='0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980','first_endpoint_anchor');
 ok(event.blockHash===B1.hash&&parent.scope==='exact_block_end_not_transaction_prestate'&&event.scope===parent.scope,'first_endpoint_anchor');
 ok(parent.v3.requestedInputRaw===x.v3.observedInput&&event.v3.requestedInputRaw===x.v3.observedInput&&parent.v4Observed.requestedInputRaw===x.v4.observedInput&&event.v4Observed.requestedInputRaw===x.v4.observedInput&&
   parent.v4Observed.emittedOutputRaw===x.v4.observedOutput&&event.v4Observed.emittedOutputRaw===x.v4.observedOutput,'first_endpoint_amount_scope');
 const delta=(got,want)=>String(dec(got)-dec(want));
 return {targetIndex:B1.index,targetTransactionHash:B1.transactionHash,blockHash:B1.hash,
  v3:{emitter:V3,scopedLogCounts:count(v3p),chronologicalLogs:v3,priorEmittedSwapTuple:v3p.before.at(-1)?.decoded??null,priorAbsenceMeaning:'No earlier emitted event at this exact V3 address in the verified receipt block; not proof of absence of storage changes.'},
  v4:{manager:MANAGER,poolId:KEY,hook:HOOK,hookEmittedLogCount:hook.length,scopedLogCounts:count(v4p),chronologicalLogs:v4,
   lastPriorEmittedTuple:{transactionIndex:pre.transactionIndex,logIndex:pre.logIndex,...pre.decoded},
   conditionalInverseStart:i,conditionalSource:{sourceType:x.sourceType,assumptions:x.assumptions,forwardStep:x.v4.conditionalForwardStep},conditionalTupleMatches:{sqrtPriceX96:true,liquidity:true,tick:true,combinedFee:true},
   nominalV4FixedInputParentMinusTarget:delta(parent.v4Observed.amountOut,x.v4.observedOutput),
   nominalV4FixedInputEndMinusTarget:delta(event.v4Observed.amountOut,x.v4.observedOutput),
   conditionalMatchInterpretation:'Last emitted prior Swap tuple agrees with the earlier one-step inverse conditional calculation. It is not independent storage or proof of actual mode, protocol fee or hook behavior.'}};
}
function altTriplets(logs,emitter){
 const scoped=logs.filter(l=>l.emitter===emitter),out=[];
 ok(scoped.length%3===0,'altbc_incomplete_or_unknown_triplet');
 for(let i=0;i<scoped.length;i+=3){
  const [f,s,c]=scoped.slice(i,i+3);
  ok(f.transactionIndex===s.transactionIndex&&s.transactionIndex===c.transactionIndex&&f.logIndex+1===s.logIndex&&s.logIndex+1===c.logIndex,'altbc_triplet_order');
  const fee=decode(f,TOPIC.fees,['uint256','uint256']);
  const swap=decode(s,TOPIC.altSwap,['address','uint256','uint256','uint256','address']);
  const curve=decode(c,TOPIC.curve,Array(8).fill('uint256')).map(String);
  const token=swap[0].toLowerCase();ok([WETH,USDC].includes(token)&&swap[1]>0n&&swap[2]>0n&&swap[3]>0n&&swap[3]<=swap[2],'altbc_swap_domain');
  out.push({transactionIndex:s.transactionIndex,transactionHash:s.transactionHash,swapLogIndex:s.logIndex,curveLogIndex:c.logIndex,
   tokenIn:token,amountIn:String(swap[1]),amountOut:String(swap[2]),minOut:String(swap[3]),recipient:swap[4].toLowerCase(),lpFee:String(fee[0]),protocolFee:String(fee[1]),packedCurveAndX:curve,
   rawLogs:[f,s,c]});
 }
 return out;
}
function getterTuple(projection,anchor,name){
 const t=projection[anchor+'_'+name+'_tbc'],x=projection[anchor+'_'+name+'_x'];
 ok(t?.conversionAttempted===false&&x?.conversionAttempted===false&&eq(t.fieldOrder,['b','c','C','xMin','xMax','V','Zn'])&&
    Array.isArray(t.packedFloatWords)&&t.packedFloatWords.length===7,'altbc_getter_scope');
 const tuple=[...t.packedFloatWords,x.packedFloatWord];tuple.forEach(dec);return tuple;
}
function projectAlt(parent,event,pr){
 return ALT.map((emitter,i)=>{
  const name='pool'+(i+1),p=altTriplets(parent,emitter),e=altTriplets(event,emitter),ep=partition(e,B2.index);
  ok(p.length>0&&ep.before.length>0&&ep.target.length===1,'altbc_target_or_prior_missing');
  const parentLast=p.at(-1),prior=ep.before.at(-1),target=ep.target[0],end=e.at(-1),pget=getterTuple(pr,'parent',name),eget=getterTuple(pr,'event',name);
  const counts=(a,b)=>a.filter((v,j)=>v===b[j]).length;
  const parentMatches=counts(parentLast.packedCurveAndX,pget),endMatches=counts(end.packedCurveAndX,eget);
  ok(parentMatches===8&&endMatches===8,'altbc_endpoint_emitted_value_mismatch');
  // Quote rows retain exactly observed WETH input and six-decimal Y output.
  const pq=pr['parent_'+name+'_simSwap'],eqt=pr['event_'+name+'_simSwap'];
  ok(pq&&eqt&&target.tokenIn===WETH,'altbc_endpoint_quote_missing');
  for(const q of [pq,eqt]){
   ok(q.tokenIn===WETH&&q.tokenOut===USDC&&q.amountInRaw===target.amountIn&&q.observedReceipt.amountIn===target.amountIn&&
    q.observedReceipt.amountOut===target.amountOut&&q.observedReceipt.lpFeeAmount===target.lpFee&&q.observedReceipt.protocolFeeAmount===target.protocolFee&&
    q.receiptOutputDeltaRaw===String(dec(q.amountOutRaw)-dec(target.amountOut)),'altbc_endpoint_quote_scope_mismatch');
  }
  return {pool:name,emitter,parentEmittedSwapCount:p.length,eventEmittedSwapCounts:count(ep),parentLastEmittedCheckpoint:parentLast,lastPriorEmittedCheckpoint:prior,targetEmittedCheckpoint:target,eventLastEmittedCheckpoint:end,
   parentGetterWordMatches:parentMatches,eventEndGetterWordMatches:endMatches,wordsComparedPerEndpoint:8,allWordsOpaquePackedFloat:true,
   parentChronologicalTriplets:p,eventChronologicalTriplets:e,
   endpointQuotes:{parent:pq,event:eqt},targetQuoteRecomputed:false};
 });
}
function project(input,actual){
 const [b1,b2]=input.blocks;
 ok(Array.isArray(input.blocks)&&input.blocks.length===2&&b2.head.parentHash===B1.hash,'block_chain_mismatch');
 const l1=indexLogs(b1,B1),l2=indexLogs(b2,B2);
 const first=projectFirst(l1,input.first,input.conditional);
 const alt=projectAlt(l1,l2,input.second);
 return {schemaVersion:1,sourceType:actual?'actual_root_verified_emitted_state_prefix_observations':'synthetic_fixture_prefix_projection',receiptContentsRootVerified:actual,
  provenance:actual?frozenReceiptPins():null,blockScopes:[{...B1,receiptRoot:b1.receiptRoot},{...B2,receiptRoot:b2.receiptRoot}],
  totalReceiptBlockRows:107,totalReceiptBlockLogs:251,firstCandidate:first,secondCandidate:{targetIndex:B2.index,targetTransactionHash:B2.transactionHash,blockHash:B2.hash,
   altbcPools:alt,endpointWordMatches:alt.reduce((s,p)=>s+p.parentGetterWordMatches+p.eventEndGetterWordMatches,0)},
  completeScopedEmittedHistoryOnly:actual,newRpcRequests:0,...FALSE_FLAGS,
  notice:'Only chronological emitted event content, conditional arithmetic and independent block-end getter parity. Receipt roots commit event bytes, not transaction body identities or intermediate storage. Provider-supplied transaction hashes are not independently transaction-trie verified. No unlogged state, hook storage, token balances, invocation mode, settlement or profit is established.'};
}
export function projectCandidatePrefixFixture(input){return project(input,false);}
export function buildCandidatePrefixObservations(){return project(readPinnedCandidatePrefixInputs(),true);}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(buildCandidatePrefixObservations(),null,2));
