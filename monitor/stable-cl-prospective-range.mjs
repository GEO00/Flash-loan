// Prospective fixed-window read-only log research. No quote or transaction.
// One latest head defines a bounded historical range; all subsequent targets
// derive from validated receipts and the predeclared non-economic selection.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import {declaration as priorStreamDeclaration} from './v3-shock-stream.mjs';
import {Interface,keccak256} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash,assessHeaderLogScope} from './header-log-bloom.mjs';

const root=new URL('../docs/evidence/',import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
export const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
export const journalBytes=rows=>Buffer.from(rows.map(r=>JSON.stringify(r)+'\n').join(''));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ok=(x,r)=>{if(!x)throw Error(r)};
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
const qty=n=>'0x'+BigInt(n).toString(16);
const safeReason=e=>/^[a-z0-9_]{1,80}$/.test(e?.message)?e.message:'validation_error';
const time=t=>{const k=Date.parse(t);ok(typeof t==='string'&&Number.isSafeInteger(k)&&new Date(k).toISOString()===t,'invalid_time');return k};
const source=n=>sha(readFileSync(new URL(n,import.meta.url)));
const refs=Object.freeze({
 stream:'52b41e1302b5b320c35549f548d94b9a10be0ab23d72f1051f531d18066736d0',
 header:'35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5',
 head:'8eb779abae7025753cbba429df8d89dbf91920afc8e119801652a38e96352ff0',
 priorRange:'24a8055a646f219c00fbfe72f756dc7dc4258cd91f22a8ba30b8acfe025d4b82',
 stageB:'230f189e248f6b090df42e7732bcdfb43d673e382217bcea5ee464bd2faf191f',
 stageC:'4e732e3b5632091471428c004d95fe5cc73c43c66eb4937a44efc12718a152e8',
 eventABI:'dd04f4c094a8d114169808d15191071f9a55ca3742713d3ee95e930904e0d770',
 eurcControl:'2ad7c8ec67369f12217b780bd347da3e69ebe5b4797ebc4a2363c6257f305840',
 usdbcControl:'a5a453f0334d740a5101bb308910785126293850b731e4f0969ec4238b45a73d',
 usdbcRuntime:'aa1dd0972aa24e12c8b95d21c37e977f68f16b0c76cffefd283cb6955fea06b2'
});
const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',EURC='0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',USDBC='0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca';
const NEW=['0x6eaec4f69c92bd16a4b018ceb6fe7a446a113598','0xf2ada40abcaa2f5054cef81f9e5be4e13f48344d'];
const POOLS=[...NEW,'0x6a1c74e023fe2619516f89408e9d8c541e4e3eef','0x7279c08a36333e12c3fc81747963264c100d66fb','0x1ca42c7219f0cb1b67927e26502320cb98f725bd','0xbcc009c3ae38374944b73bb00334f50aa7bfd29a','0x06959273e9a65433de71f5a452d529544e07ddd0','0x29ed55b18af0add137952cb3e29fb77b32fce426'];
const B=Object.freeze({maxOriginReads:117,baseRangeReads:107,rangeBlocks:10,ranges:100,blocks:1000,poolBlockCells:8000,paceMs:525,minimumObservedPaceMs:520,timeoutMs:12000,maxAcquisitionStartElapsedMs:180000,maxResponseBytes:400000,maxLogsPerRange:1024,maxLogsPerBlock:256,maxTotalLogs:8192,maxJournalBytes:24*1024*1024,maxArchiveBytes:48*1024*1024});
const START='2026-12-31T07:23:00.000Z',END='2026-12-31T07:30:00.000Z',PRIOR_LAST=77548052n;
const HEAD_MAX_AGE_MS=30000,HEAD_MAX_FUTURE_MS=5000;
const swap='event Swap(address indexed sender,address indexed recipient,int256 amount0,int256 amount1,uint160 sqrtPriceX96,uint128 liquidity,int24 tick';
const std=new Interface([swap+')']),pancake=new Interface([swap+',uint128 protocolFeesToken0,uint128 protocolFeesToken1)']);
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x)&&!/^0x0{64}$/i.test(x),quantity=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(x);
const lower=x=>typeof x==='string'?x.toLowerCase():null,abs=n=>n<0n?-n:n;
let sealed;
function readPrior(name,digest){
 const b=readFileSync(new URL('base-2026-12-31-'+name,root));
 ok(b.length<=B.maxArchiveBytes&&sha(b)===digest,'prior_archive_digest');
 return JSON.parse((name.endsWith('.gz')?gunzipSync(b,{maxOutputLength:B.maxArchiveBytes}):b).toString('utf8'));
}
export function buildDeclaration(){
 if(!sealed){
  ok(source('./v3-shock-stream.mjs')===refs.stream&&source('./header-log-bloom.mjs')===refs.header&&source('./canonical-head-sample.mjs')===refs.head,'source_changed');
  const prior=readPrior('weth-prospective-range-result.json.gz',refs.priorRange),stageB=readPrior('aero-new-cl-qualification-result.json.gz',refs.stageB),stageC=readPrior('aero-cl-spacing1-holdings-result.json.gz',refs.stageC),abi=readPrior('aero-cl-mev-tape-public-reference.json',refs.eventABI),eurc=readPrior('eurc-stable-cross-venue-result.json.gz',refs.eurcControl),usdbc=readPrior('v3-state-aggregate-result.json.gz',refs.usdbcControl),usdbcRuntime=readPrior('curve-legacy-4pool-compare-result.json.gz',refs.usdbcRuntime);
  ok(prior.status==='observed_historical_range_flow_only'&&prior.projection.rangeEndpointsMatched&&prior.projection.anchor.number===String(PRIOR_LAST)&&prior.projection.window.lastBlock==='77548042'&&prior.executable===false,'prior_range_scope');
  ok(stageB.status==='observed_identity_only'&&stageB.canonicalRecheckMatched&&stageC.status==='observed_identity_and_literal_holdings'&&stageC.canonicalRecheckMatched&&stageB.executable===false&&stageC.executable===false,'new_pool_reference_scope');
  const e=abi.event;
  ok(e?.verifierStoredRuntimeMatchesHistoricalBytes&&e.implementation===stageB.runtimes.implementation.address&&e.implementationRuntimeKeccak256===stageB.runtimes.implementation.keccak256&&e.signature==='Swap(address,address,int256,int256,uint160,uint128,int24)'&&e.topic0===std.getEvent('Swap').topicHash&&e.indexedTopics===2&&e.dataWords===5&&e.noPriceFeeOrInputInference===true,'event_abi_reference');
  const newer=NEW.map((poolId,i)=>{
   const p=stageB.pools.find(x=>x.poolAddress===poolId),meta=p?.data,token0=i===0?EURC:USDC,token1=i===0?USDC:USDBC;
   ok(p?.status==='observed_identity_only'&&meta?.pairLookupMatched&&meta.factoryMembership&&meta.token0===token0&&meta.token1===token1&&meta.tickSpacing===1&&meta.runtime.bytes===45&&meta.runtime.keccak256==='0x55e3735acd886d76160bfd959db31dd476e73e46e8a0d70ac36e4c53ef5a2a45'&&stageC.registrySlots.some(x=>x.poolAddress===poolId&&x.scope==='selected_positive_in_range_spacing1')&&[token0,token1].every(t=>stageC.holdings.some(h=>h.poolAddress===poolId&&h.tokenAddress===t&&h.decimals===6)),'new_pool_identity_scope');
   return {poolId,venue:'aero-new-cl',role:'new_cl_sample',token0,token1,decimals0:6,decimals1:6,factory:meta.factory,tickSpacing:1,priorRuntimeKeccak256:meta.runtime.keccak256,priorImplementationKeccak256:e.implementationRuntimeKeccak256,priorIdentityBlock:stageB.head.number,eventTopic:e.topic0};
  });
  const controls=priorStreamDeclaration().pools.slice(8).map(p=>{
   const isEurc=[p.token0,p.token1].includes(EURC),meta=eurc.poolMeta[p.poolId], snapshots=usdbc.blocks.flatMap(b=>b.normalized.snapshots),code=usdbcRuntime.journal.find(r=>r.method==='eth_getCode'&&lower(r.params[0])===p.poolId);
   ok(isEurc?eurc.canonicalRecheckMatched&&meta?.status==='identity_observed'&&meta.venue===p.venue&&meta.runtime.pool.observedKeccak256:usdbc.status==='observed'&&usdbc.blocks.every(b=>b.rawByteMatched===28&&b.subcallCount===28)&&snapshots.some(x=>lower(x.poolAddress)===p.poolId&&lower(x.token0)===p.token0&&lower(x.token1)===p.token1&&x.venue===p.venue)&&usdbcRuntime.canonicalRecheckMatched&&usdbcRuntime.head.hash===stageB.head.hash&&code?.params[1]===stageB.head.hash&&/^0x[0-9a-f]+$/i.test(code.result)&&code.result.length>2,'control_identity_scope');
   return {...p,role:'ordinary_context_only',decimals0:6,decimals1:6,priorRuntimeKeccak256:isEurc?meta.runtime.pool.observedKeccak256:keccak256(code.result),priorIdentityBlock:isEurc?eurc.head.number:usdbcRuntime.head.number,eventTopic:(p.venue==='pancakeswap-v3'?pancake:std).getEvent('Swap').topicHash};
  });
  const pools=[...newer,...controls];
  ok(equal(pools.map(p=>p.poolId),POOLS)&&pools.every(p=>[p.token0,p.token1].includes(USDC)),'pool_scope');
  sealed={schemaVersion:1,profile:'prospective_stable_cl_controls_range_0723_v1',purpose:'Fresh single-anchor historical stable token signed event sample, no economic selection or quote',chainId:8453,provider:'alchemy_base_mainnet_api_key',
   acquisitionStartUtc:START,acquisitionEndUtc:END,latestOnce:true,latestMaxAgeMs:HEAD_MAX_AGE_MS,latestMaxFutureMs:HEAD_MAX_FUTURE_MS,
   window:{firstOffset:1009,lastOffset:10,priorExcludedThroughBlock:String(PRIOR_LAST),selectedParentMustAlsoBeNew:true},
   pools,addresses:POOLS,sourceSHA256:{collector:source('./stable-cl-prospective-range.mjs'),...refs},
   selection:{thresholdNativeUsdcUnits:'1',strata:NEW,rule:'largest absolute nonzero signed single native-USDC Swap per new CL pool; tie earliest block/transaction/log; separate per-sign counts and maxima; reconcile only the two new CL selections, deduplicate identical heads; controls are unranked context; no peg, price, fee, depth or return selection'},
   bounds:B,costProxy:{methodRates:{eth_chainId:0,eth_getBlockByNumber:20,eth_getLogs:60},maxBaseCu:6120,maxTotalCu:6400,measuredBill:false},
   networkAuthorized:false,currentRuntimeIdentityVerified:false,currentVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false};
 }
 return structuredClone(sealed);
}
export function normalizedLog(raw){
 const p=buildDeclaration().pools.find(x=>x.poolId===lower(raw?.address));
 ok(p&&hash(raw.blockHash)&&hash(raw.transactionHash)&&quantity(raw.blockNumber)&&quantity(raw.logIndex)&&quantity(raw.transactionIndex)&&raw.removed===false&&Array.isArray(raw.topics)&&raw.topics.length>0&&raw.topics.length<=4&&raw.topics.every(t=>typeof t==='string'&&/^0x[0-9a-f]{64}$/i.test(t))&&typeof raw.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(raw.data)&&raw.data.length<=8194,'out_of_scope_or_removed_log');
 const d={address:p.poolId,blockHash:lower(raw.blockHash),blockNumber:BigInt(raw.blockNumber).toString(),transactionHash:lower(raw.transactionHash),transactionIndex:BigInt(raw.transactionIndex).toString(),logIndex:BigInt(raw.logIndex).toString(),topics:raw.topics.map(lower),data:lower(raw.data),kind:'other_pool_event',signedNativeUsdcDeltaUnits:null,signedCounterpartDeltaUnits:null,amount0Raw:null,amount1Raw:null};
 if(d.topics[0]!==p.eventTopic)return d;
 const i=p.venue==='pancakeswap-v3'?pancake:std;
 const event=i.parseLog({topics:raw.topics,data:raw.data}),back=i.encodeEventLog(event.fragment,event.args);
 ok(lower(back.data)===d.data&&equal(back.topics.map(lower),d.topics),'swap_encoding_invalid');
 const [a0,a1]=[event.args.amount0,event.args.amount1];
 const signEligible=a0>0n&&a1<=0n||a1>0n&&a0<=0n;
 return {...d,kind:signEligible?'Swap':'Swap_unclassified',amount0Raw:String(a0),amount1Raw:String(a1),signedNativeUsdcDeltaUnits:signEligible?String(p.token0===USDC?a0:a1):null,signedCounterpartDeltaUnits:signEligible?String(p.token0===USDC?a1:a0):null};
}
function validatedHeader(raw,num=null){
 const h=core(normalizeHead(raw));ok(reconstructHeaderHash(raw)===h.hash&&(num===null||h.number===String(num)),'header_hash_or_number_mismatch');return h;
}
export function normalizedRange(raw,from,to,hash=null){
 ok(Array.isArray(raw)&&raw.length<=B.maxLogsPerRange,'range_log_cap');
 let prevN=-1n,prevI=-1n,prevT=-1n;const groups=new Map(),txMap=new Map(),reverseTx=new Map();
 for(const l of raw){
  const n=normalizedLog(l),bn=BigInt(n.blockNumber),ix=BigInt(n.logIndex),tx=BigInt(n.transactionIndex);
  ok(bn>=BigInt(from)&&bn<=BigInt(to)&&(hash===null||n.blockHash===hash),'range_log_out_of_bounds');
  ok(bn>=prevN&&(bn!==prevN||ix>prevI&&tx>=prevT),'range_log_order');
  if(bn!==prevN){prevI=-1n;prevT=-1n;}
  prevN=bn;prevI=ix;prevT=tx;
  const grp=groups.get(n.blockNumber)??{hash:n.blockHash,logs:[]};
  ok(grp.hash===n.blockHash&&grp.logs.length<B.maxLogsPerBlock,'conflicting_block_hash_or_cap');
  const tk=n.blockNumber+'|'+n.transactionIndex,hk=n.blockNumber+'|'+n.transactionHash;
  ok((!txMap.has(tk)||txMap.get(tk)===n.transactionHash)&&(!reverseTx.has(hk)||reverseTx.get(hk)===n.transactionIndex),'transaction_identity_conflict');
  txMap.set(tk,n.transactionHash);reverseTx.set(hk,n.transactionIndex);
  grp.logs.push(n);groups.set(n.blockNumber,grp);
 }
 return groups;
}
export function selectStrata(logs){
 const order=(a,b)=>{
  const da=abs(BigInt(a.signedNativeUsdcDeltaUnits)),db=abs(BigInt(b.signedNativeUsdcDeltaUnits));
  if(da!==db)return da>db?-1:1;
  for(const k of ['blockNumber','transactionIndex','logIndex']){const x=BigInt(a[k]),y=BigInt(b[k]);if(x!==y)return x<y?-1:1;}
  return a.address.localeCompare(b.address);
 };
 return NEW.map(address=>{
  const rows=logs.filter(l=>l.address===address&&l.kind==='Swap'&&l.signedNativeUsdcDeltaUnits!==null),positive=rows.filter(l=>BigInt(l.signedNativeUsdcDeltaUnits)>0n).sort(order),negative=rows.filter(l=>BigInt(l.signedNativeUsdcDeltaUnits)<0n).sort(order),eligible=[...positive,...negative].sort(order);
  return {address,returnedSwapRows:rows.length+logs.filter(l=>l.address===address&&l.kind==='Swap_unclassified').length,unclassifiedSwapRows:logs.filter(l=>l.address===address&&l.kind==='Swap_unclassified').length,positiveRows:positive.length,negativeRows:negative.length,zeroRows:rows.length-eligible.length,maxPositive:positive[0]??null,maxNegative:negative[0]??null,selected:eligible[0]??null};
 });
}
// Shared deterministic specification state machine. It derives the next
// request only from own validated receipts; not an arbitrary RPC API.
export function createScope(d){
 ok(equal(d,buildDeclaration()),'declaration_scope');
 const schedule=[{method:'eth_chainId',params:[],role:'chain'},{method:'eth_getBlockByNumber',params:['latest',false],role:'anchor_latest'}];
 let cursor=0,anchor=null,first=null,last=null,firstBefore=null,lastBefore=null,baseComplete=false,totalLogs=0,selection=null;
 const observations=new Map(),hashNumbers=new Map(),activeSelected=new Map();
 const addHeader=(n,role,selectedNumber=null)=>schedule.push({method:'eth_getBlockByNumber',params:[qty(n),false],role,number:String(n),selectedNumber});
 function next(){const s=schedule[cursor];return s?{...s,id:cursor+1}:null;}
 function accept(s,value,finishedAt){
  ok(equal(next(),s),'fixed_scope_refused');time(finishedAt);
  if(s.role==='chain')ok(value==='0x2105','wrong_chain');
  else if(s.role==='anchor_latest'){
   const h=validatedHeader(value);const age=time(finishedAt)-h.timestampSeconds*1000;
   ok(age<=HEAD_MAX_AGE_MS&&age>=-HEAD_MAX_FUTURE_MS,'initial_head_stale_or_future');
   const lo=BigInt(h.number)-1009n,hi=BigInt(h.number)-10n;
   ok(lo-1n>PRIOR_LAST&&hi-lo===999n,'overlapping_or_invalid_sample');anchor=h;first=lo;last=hi;
   addHeader(first,'first_pre');addHeader(last,'last_pre');
   for(let i=0;i<B.ranges;i++){const from=first+10n*BigInt(i),to=from+9n;schedule.push({method:'eth_getLogs',params:[{fromBlock:qty(from),toBlock:qty(to),address:[...POOLS]}],role:'range',from:String(from),to:String(to),rangeIndex:i});}
   addHeader(last,'last_post');addHeader(first,'first_post');addHeader(anchor.number,'anchor_post');
   ok(schedule.length===B.baseRangeReads,'base_schedule_cap');
  }else if(s.role==='range'){
   const g=normalizedRange(value,s.from,s.to);totalLogs+=value.length;ok(totalLogs<=B.maxTotalLogs,'total_log_cap');
   for(let n=BigInt(s.from);n<=BigInt(s.to);n++){
    const key=String(n);ok(!observations.has(key),'duplicated_range_cell');
    const row=g.get(key)??{hash:null,logs:[]};if(row.hash){ok(!hashNumbers.has(row.hash)||hashNumbers.get(row.hash)===key,'conflicting_hash_number');hashNumbers.set(row.hash,key);}
    observations.set(key,row);
   }
  }else if(s.role==='first_pre'||s.role==='last_pre'){
   const h=validatedHeader(value,s.number);
   if(s.role==='first_pre')firstBefore=h;else lastBefore=h;
  }else if(s.role==='last_post'||s.role==='first_post'){
   const h=validatedHeader(value,s.number),pre=s.role==='last_post'?lastBefore:firstBefore;
   ok(equal(h,pre),'canonical_range_endpoint_changed');
   const g=observations.get(h.number);ok(g&&(!g.hash||g.hash===h.hash),'endpoint_log_hash_mismatch');
   ok(assessHeaderLogScope({header:value,expectedHead:h,addresses:POOLS}).status!=='unavailable','endpoint_bloom_unavailable');
   if(g.logs.length)ok(assessHeaderLogScope({header:value,expectedHead:h,addresses:POOLS,observedLogs:g.logs.map(n=>({address:n.address,removed:false,blockHash:n.blockHash,blockNumber:qty(n.blockNumber)}))}).status!=='unavailable','endpoint_log_bloom_mismatch');
  }else if(s.role==='anchor_post'){
   const h=validatedHeader(value,s.number);ok(equal(h,anchor)&&firstBefore&&lastBefore&&observations.size===B.blocks&&firstBefore.timestampSeconds<=lastBefore.timestampSeconds&&lastBefore.timestampSeconds<=anchor.timestampSeconds,'anchor_or_range_incomplete');
   baseComplete=true;selection=selectStrata([...observations.values()].flatMap(g=>g.logs));
   for(const row of selection)if(row.selected&&!activeSelected.has(row.selected.blockNumber)){
    const n=row.selected.blockNumber;activeSelected.set(n,{selectedBlock:n,expectedHash:row.selected.blockHash,event:null,parent:null,logsMatched:false,complete:false});
    addHeader(n,'event_pre',n);addHeader(BigInt(n)-1n,'parent_pre',n);
    schedule.push({method:'eth_getLogs',params:[{blockHash:row.selected.blockHash,address:[...POOLS]}],role:'event_exact_logs',selectedNumber:n});
    addHeader(n,'event_post',n);addHeader(BigInt(n)-1n,'parent_post',n);
   }
   ok(schedule.length<=B.maxOriginReads,'exact_schedule_cap');
  }else {
   const x=activeSelected.get(s.selectedNumber);ok(x,'selected_scope_missing');
   if(s.role==='event_pre'){const h=validatedHeader(value,s.number);ok(h.hash===x.expectedHash,'selected_event_hash_changed');x.event=h;x.eventRaw=value;}
   else if(s.role==='parent_pre'){const h=validatedHeader(value,s.number);ok(x.event&&x.event.parentHash===h.hash&&h.timestampSeconds<=x.event.timestampSeconds,'selected_parent_link');x.parent=h;}
   else if(s.role==='event_exact_logs'){
    const g=normalizedRange(value,x.selectedBlock,x.selectedBlock,x.expectedHash);
    const l=g.get(x.selectedBlock)?.logs??[];
    ok(equal(l,observations.get(x.selectedBlock)?.logs)&&assessHeaderLogScope({header:x.eventRaw,expectedHead:x.event,addresses:POOLS,observedLogs:value}).status!=='unavailable','selected_exact_log_mismatch');
    x.logsMatched=true;
   }else if(s.role==='event_post')ok(equal(validatedHeader(value,s.number),x.event),'selected_event_changed');
   else if(s.role==='parent_post'){ok(equal(validatedHeader(value,s.number),x.parent)&&x.logsMatched,'selected_parent_changed_or_logs_unmatched');x.complete=true;}
   else ok(false,'unknown_role');
  }
  cursor++;
 }
 function projection(){
  const blocks=first===null?[]:Array.from({length:B.blocks},(_,i)=>{
   const n=String(first+BigInt(i)),g=observations.get(n);
   return {blockNumber:n,returnedBlockHash:g?.hash??null,status:g?(baseComplete?'range_returned_observation':'withheld_endpoint_recheck_missing'):'range_not_attempted_or_unavailable',
    cells:POOLS.map(address=>({address,returnedLogCount:g&&baseComplete?g.logs.filter(l=>l.address===address).length:null,
    rawReturnedLogCount:g?g.logs.filter(l=>l.address===address).length:null,
    status:g&&baseComplete?'returned_log_count_not_state_proof':'withheld'}))};
  });
  const anchors=[...activeSelected.values()].map(x=>({selectedBlock:x.selectedBlock,expectedHash:x.expectedHash,event:x.complete?x.event:null,parent:x.complete?x.parent:null,exactLogIdentityMatched:x.complete&&x.logsMatched,status:x.complete?'historical_exact_selected_anchor':'withheld_unreconciled'}));
  return {anchor,window:first===null?null:{firstBlock:String(first),lastBlock:String(last)},rangeEndpointsMatched:baseComplete,blocks,
   returnedLogs:baseComplete?[...observations.values()].flatMap(g=>g.logs):null,
   selection:baseComplete?selection:null,
   perPool:baseComplete?POOLS.map(address=>{const rows=[...observations.values()].flatMap(g=>g.logs).filter(l=>l.address===address),swaps=rows.filter(l=>l.kind==='Swap');return {address,returnedLogs:rows.length,returnedSwaps:swaps.length+rows.filter(l=>l.kind==='Swap_unclassified').length,unclassifiedSwaps:rows.filter(l=>l.kind==='Swap_unclassified').length,positiveNativeUsdc:swaps.filter(x=>BigInt(x.signedNativeUsdcDeltaUnits)>0n).length,negativeNativeUsdc:swaps.filter(x=>BigInt(x.signedNativeUsdcDeltaUnits)<0n).length,zeroNativeUsdc:swaps.filter(x=>BigInt(x.signedNativeUsdcDeltaUnits)===0n).length};}):null,anchors,plannedBlocks:B.blocks,plannedPoolBlockCells:B.poolBlockCells,
   completedRangeBlocks:baseComplete?observations.size:0,rawRetainedRangeBlocks:observations.size,returnedLogCount:baseComplete?totalLogs:null,
   exactAnchorsPlanned:anchors.length,exactAnchorsReconciled:anchors.filter(x=>x.status==='historical_exact_selected_anchor').length};
 }
 return {next,accept,projection};
}
function startAllowed(t,d){const n=time(t);ok(n>=time(d.acquisitionStartUtc)&&n<time(d.acquisitionEndUtc),'prospective_start_window_closed');}
export function projectJournal(d,lines,{startedAt,finishedAt,sourceType}){
 const s=createScope(d);startAllowed(startedAt,d);ok(['actual_historical_range_flow_only','synthetic_transport_fixture'].includes(sourceType),'source_type');
 let last=null,failure=null;
 for(const [i,r] of lines.entries()){
  const expected=s.next();ok(expected&&r.id===i+1&&equal({id:r.id,method:r.method,params:r.params,role:r.role},{id:expected.id,method:expected.method,params:expected.params,role:expected.role}),'journal_scope');
  const st=time(r.startedAt),en=time(r.finishedAt);
  ok(st-time(startedAt)<=B.maxAcquisitionStartElapsedMs,'journal_wall_budget');
  ok(st>=time(startedAt)&&en>=st&&en<=time(finishedAt)&&(last===null||st-last>=B.minimumObservedPaceMs)&&['result','error'].filter(k=>Object.hasOwn(r,k)).length===1,'journal_time_or_shape');
  if(i===0)startAllowed(r.startedAt,d);last=en;
  try{if(Object.hasOwn(r,'error')){ok(/^[a-z0-9_]{1,80}$/.test(r.error),'bad_error');throw Error(r.error);}s.accept(expected,r.result,r.finishedAt);}
  catch(e){failure={id:r.id,role:r.role,reason:safeReason(e)};ok(i===lines.length-1,'journal_after_failure');break;}
 }
 ok(lines.length<=B.maxOriginReads&&journalBytes(lines).length<=B.maxJournalBytes,'archive_cap');
 if(!failure&&s.next())failure={id:s.next().id,role:s.next().role,reason:'incomplete_scope'};
 const p=s.projection();
 return {schemaVersion:1,sourceType,declarationSHA256:sha(bytes(d)),status:failure?'partial_or_unavailable':'observed_historical_range_flow_only',failure,startedAt,finishedAt,
  requests:lines.length,journalSHA256:sha(journalBytes(lines)),journal:lines,projection:p,
  currentRuntimeIdentityVerified:false,currentVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false};
}
export async function acquire(rpc,{d,wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 const s=createScope(d),startedAt=new Date(now()).toISOString();startAllowed(startedAt,d);
 const journal=[];
 while(s.next()){
  const spec=s.next();ok(journal.length<B.maxOriginReads,'origin_cap');if(journal.length)await wait(B.paceMs);
  const r={id:spec.id,method:spec.method,params:spec.params,role:spec.role,startedAt:new Date(now()).toISOString()};
  if(!journal.length)startAllowed(r.startedAt,d);
  if(time(r.startedAt)-time(startedAt)>B.maxAcquisitionStartElapsedMs)break;
  if(journal.length&&time(r.startedAt)-time(journal.at(-1).finishedAt)<B.minimumObservedPaceMs)break;
  journal.push(r);
  try{r.result=await rpc({jsonrpc:'2.0',id:r.id,method:r.method,params:r.params});}
  catch(e){r.error=/^[a-z0-9_]{1,80}$/.test(e?.safeCode)?e.safeCode:'transport_or_provider_error';}
  finally{r.finishedAt=new Date(now()).toISOString();onJournal(r);}
  if(r.error)break;
  try{ok(journalBytes(journal).length<=B.maxJournalBytes,'journal_cap');s.accept(spec,r.result,r.finishedAt);}catch{break;}
 }
 return projectJournal(d,journal,{startedAt,finishedAt:new Date(now()).toISOString(),sourceType:fixture?'synthetic_transport_fixture':'actual_historical_range_flow_only'});
}
export function replayEvidence(a,d,lines=a.journal){
 ok(equal(a.journal,lines)&&a.requests===lines.length&&a.journalSHA256===sha(journalBytes(lines))&&a.declarationSHA256===sha(bytes(d)),'archive_scope');
 const replay=projectJournal(d,lines,{startedAt:a.startedAt,finishedAt:a.finishedAt,sourceType:a.sourceType});
 ok(equal(replay,a),'archive_replay_mismatch');return a;
}
