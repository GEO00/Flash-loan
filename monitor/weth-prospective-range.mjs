// Prospective fixed-window read-only log research. No quote or transaction.
// One latest head defines a bounded historical range; all subsequent targets
// derive from validated receipts and the predeclared non-economic selection.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import {declaration as priorStreamDeclaration,decodeWatchedLog} from './v3-shock-stream.mjs';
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
  priorRange:'f4124055f5820f9e10d36e3c7f4f313c0fbf1e15ac5f904959505409f39204c7',
  priorSpot:'85f6d6f1fb95a473c2a2faf58a458dc370b891afa3b09c2fa67bee03790107ba'
});
const POOLS=['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0xd0b53d9277642d899df5c87a3966a349a798f224','0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38','0xb775272e537cc670c65dc852908ad47015244eaf'];
const B=Object.freeze({maxOriginReads:47,baseRangeReads:37,rangeBlocks:10,ranges:30,blocks:300,poolBlockCells:1200,paceMs:525,minimumObservedPaceMs:520,timeoutMs:12000,maxResponseBytes:400000,maxLogsPerRange:1024,maxLogsPerBlock:256,maxTotalLogs:8192,maxJournalBytes:24*1024*1024,maxArchiveBytes:48*1024*1024});
const START='2026-12-31T06:53:00.000Z',END='2026-12-31T07:00:00.000Z',PRIOR_LAST=77512494n;
const HEAD_MAX_AGE_MS=30000,HEAD_MAX_FUTURE_MS=5000,THRESHOLD=1000000000n;
let sealed;
function readPrior(name,hash){
 const b=readFileSync(new URL('base-2026-12-31-v3-'+name+'-result.json.gz',root));
 ok(b.length<=B.maxArchiveBytes&&sha(b)===hash,'prior_archive_digest');
 return JSON.parse(gunzipSync(b,{maxOutputLength:B.maxArchiveBytes}).toString('utf8'));
}
export function buildDeclaration(){
 if(!sealed){
  ok(source('./v3-shock-stream.mjs')===refs.stream&&source('./header-log-bloom.mjs')===refs.header&&source('./canonical-head-sample.mjs')===refs.head,'source_changed');
  const prior=readPrior('shock-range-parity',refs.priorRange),spot=readPrior('flow-stratified-spot',refs.priorSpot);
  ok(prior.status==='observed_returned_log_identity_parity'&&prior.coverage?.plannedBlocks===570&&prior.coverage.matchingLogs===551&&prior.blocks.at(-1).head.number===String(PRIOR_LAST)&&prior.executable===false,'prior_range_scope');
  const pools=priorStreamDeclaration().pools.slice(0,4);
  ok(equal(pools.map(p=>p.poolId),POOLS)&&pools.every(p=>[100,500].includes(p.feePips))&&spot.status==='observed_aggregate_spot_liquidity_only'&&spot.executable===false&&pools.every(p=>spot.blocks.some(b=>b.canonicalRecheckMatched&&b.observation.pools.some(q=>q.poolId===p.poolId&&BigInt(q.liquidity??q.activeLiquidity)>0n))),'prior_pool_scope');
  sealed={schemaVersion:1,profile:'prospective_weth_low_fee_range_0653_v1',purpose:'Fresh single-anchor historical flow sample, no economic selection or quote',chainId:8453,provider:'alchemy_base_mainnet_api_key',
   proposedEarlierWindow:{startUtc:'2026-12-31T06:45:00.000Z',endUtc:'2026-12-31T06:50:00.000Z',executed:false,reason:'No reviewed frozen collector; separate timed declaration prepared before any new data'},
   acquisitionStartUtc:START,acquisitionEndUtc:END,latestOnce:true,latestMaxAgeMs:HEAD_MAX_AGE_MS,latestMaxFutureMs:HEAD_MAX_FUTURE_MS,
   window:{firstOffset:309,lastOffset:10,priorExcludedThroughBlock:String(PRIOR_LAST),selectedParentMustAlsoBeNew:true},
   pools,addresses:POOLS,sourceSHA256:{collector:source('./weth-prospective-range.mjs'),...refs},
   selection:{thresholdNativeUsdcUnits:String(THRESHOLD),strata:['positive','negative'],rule:'largest absolute signed single Swap per sign, tie earliest block/log/address; select only after range endpoint and numeric anchor rechecks; one missing stratum retained, no replacement; deduplicate identical heads for exact reconciliation; no spot or return-based selection'},
   bounds:B,costProxy:{methodRates:{eth_chainId:0,eth_getBlockByNumber:20,eth_getLogs:60},maxBaseCu:1920,maxTotalCu:2200,measuredBill:false},
   networkAuthorized:false,currentVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false};
 }
 return structuredClone(sealed);
}
export function normalizedLog(raw){
 const d=decodeWatchedLog(raw);
 ok(POOLS.includes(d.address)&&!d.removed,'out_of_scope_or_removed_log');
 return {address:d.address,blockHash:d.blockHash,blockNumber:d.blockNumber,transactionHash:d.transactionHash,transactionIndex:d.transactionIndex,logIndex:d.logIndex,
  topics:raw.topics.map(x=>x.toLowerCase()),data:raw.data.toLowerCase(),kind:d.kind,signedNativeUsdcDeltaUnits:d.signedNativeUsdcDeltaUnits};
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
 const rows=logs.filter(l=>l.kind==='Swap'&&l.signedNativeUsdcDeltaUnits!==null&&BigInt(l.signedNativeUsdcDeltaUnits)!==0n);
 const select=sign=>{
  const candidates=rows.filter(l=>sign*BigInt(l.signedNativeUsdcDeltaUnits)>=THRESHOLD);
  candidates.sort((a,b)=>{
   const da=sign*BigInt(a.signedNativeUsdcDeltaUnits),db=sign*BigInt(b.signedNativeUsdcDeltaUnits);
   if(da!==db)return da>db?-1:1;
   for(const k of ['blockNumber','logIndex']){const x=BigInt(a[k]),y=BigInt(b[k]);if(x!==y)return x<y?-1:1;}
   return a.address.localeCompare(b.address);
  });
  return {sign:sign===1n?'positive':'negative',eligibleRows:candidates.length,selected:candidates[0]??null};
 };
 return [select(1n),select(-1n)];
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
   const lo=BigInt(h.number)-309n,hi=BigInt(h.number)-10n;
   ok(lo-1n>PRIOR_LAST&&hi-lo===299n,'overlapping_or_invalid_sample');anchor=h;first=lo;last=hi;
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
   selection:baseComplete?selection:null,anchors,plannedBlocks:B.blocks,plannedPoolBlockCells:B.poolBlockCells,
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
  currentVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false};
}
export async function acquire(rpc,{d,wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 const s=createScope(d),startedAt=new Date(now()).toISOString();startAllowed(startedAt,d);
 const journal=[];
 while(s.next()){
  const spec=s.next();ok(journal.length<B.maxOriginReads,'origin_cap');if(journal.length)await wait(B.paceMs);
  const r={id:spec.id,method:spec.method,params:spec.params,role:spec.role,startedAt:new Date(now()).toISOString()};
  if(!journal.length)startAllowed(r.startedAt,d);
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
