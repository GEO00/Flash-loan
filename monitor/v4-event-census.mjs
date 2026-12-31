// Frozen same-provider historical V4 event census; no quotes, retries, or execution.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {V4_MANAGER} from './v4-identity-state.mjs';
import {V4_EVENT_TOPICS,V4_EVENT_POOL_IDS,normalizeV4Range,summarizeV4Events} from './v4-event-decoder.mjs';
import {RUNTIME,PRIOR} from './v4-quoter-identity.mjs';
import {buildManifest as priorBuild,replay as priorReplay} from './v4-identity-observation.mjs';
import {buildManifest as quoteBuild,replay as quoteReplay} from './v4-quote-study-observation.mjs';

export const PREFIX='base-2026-12-31-v4-event-census-';
export const START='2026-12-31T08:57:00.000Z',END='2026-12-31T09:05:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:109,paceMs:530,minPaceMs:520,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:400000,maxArchiveBytes:48*1024*1024,maxJournalBytes:24*1024*1024,maxEventsPerRange:1024,maxEventsPerBlock:256,maxEventsTotal:8192});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(x,r)=>{if(!x)throw Error(r)};
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const hex=n=>'0x'+BigInt(n).toString(16);
const first=77556034,last=77557033,anchor=77557043;
const pinned={
 anchor:{number:hex(anchor),hash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',parentHash:'0x8cea2179ec35101ed4f20f4ad970fcffbdc692f5f6e1984d0c57c036b05a7eaf',timestamp:'0x6b3602d8'},
 first:{number:hex(first),hash:'0x48e6e9d271f62701ab62bb7e5768d93ebff27caf8434dc8768c8c3af9902ef66',parentHash:'0x103396ba9f98709b26b5d972614c4c7c8d6f83c47c7d6f8d28ff915d8709af2c',timestamp:'0x6b36020e'},
 last:{number:hex(last),hash:'0x473dda42980c98a908c96e799ff3a182ba4d08f74bb0fc786b75aa695418b55e',parentHash:'0x4da16deb30c4afb31594723840f0be3f40a14cb742895f2ecaaa30b3ca7b37a5',timestamp:'0x6b3602d6'}
};
const ZERO={currentRuntimeIdentityVerified:false,currentVerified:false,providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionBoundaryStateVerified:false,exactQuoteAttempted:false,candidateEligible:false,executable:false};
const stable={prefix:'base-2026-12-31-stable-cl-prospective-range-',declarationSHA256:'2bded7185bb82c9e960fc359db897f06060b6eca29dc625257a37f5ef818ded5',manifestSHA256:'54f347c9d7bd332c7b79fe1b650532b6dc6b9f6aced3b115a10de5c7cd2971a1',resultGzipSHA256:'de2df875dea9565bd648c23743d71e2feb2ec2336d5377dba305cdc7ffb79476',resultRawSHA256:'9fbb8b5efb20a3d2a80e0017779fa0d0d0e0c2b74e6ff53a93250beb80c9aa13',journalGzipSHA256:'c9fb6904d8ee6b7bb188243d0c82496ae725dafa88c76211fd0e311e1f905398',journalRawSHA256:'aa47f97dcce10303c49537d0b2ba01193efcc3110ecb8b03694fb1a227ca1078'};
const quote={prefix:'base-2026-12-31-v4-fixed-quote-study-',manifestSHA256:'5b36e4735c57ebe415949203228502e000089f715c53fe140b52960dfb0826b2',resultGzipSHA256:'714576533eafeca839be4e83c4ae60e95fb3d122572ff6ee98ba276d86ab3592',resultRawSHA256:'1031ed1329c5e3bad83cade16cfbfe9ba7964332e77d60727f95e361ac777885',journalGzipSHA256:'64e4d0003795eb8c26b0752e77a191bd0a2b864a8c737d127f2765bd96443096',journalRawSHA256:'d74413cd0c72e247fccf9f490d3bd24d691913b0948b30365fd39712a48ca665'};
const planSHA='4a6a4884d82022e8a2be06d0cc4c7dcae764774327f5f6f0be1fac139f7e3a25',scopeSHA='4f2f1a1a9126627f38b87345260194b7958ed48a8ced2b20d2e7532b955a2e4a',sourceSHA='a281228f7fca43a2eb264baceaf7eba9756be2a77216904de4a3f4f89606f518';
const read=n=>readFileSync(new URL(n,import.meta.url));
function headerCheck(h,b){
 ok(h&&Object.entries(pinned[b]).every(([k,v])=>h[k]===v),'header_identity_mismatch');
 let reconstructed;try{reconstructed=reconstructHeaderHash(h)}catch{throw Error('header_reconstruction_mismatch')}
 ok(reconstructed===h.hash,'header_reconstruction_mismatch');
}
function archive(pin,manifest='manifest.json'){
 const data=n=>read('../docs/evidence/'+pin.prefix+n);
 const m=data(manifest);ok(sha(m)===pin.manifestSHA256,'prior_manifest_mismatch');
 const unzip=(f,g,r)=>{const z=data(f);ok(z.length<=LIMITS.maxArchiveBytes&&sha(z)===g,'prior_gzip_mismatch');const b=gunzipSync(z,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(b)===r,'prior_raw_mismatch');return b};
 const raw=unzip('result.json.gz',pin.resultGzipSHA256,pin.resultRawSHA256),jr=unzip('journal.jsonl.gz',pin.journalGzipSHA256,pin.journalRawSHA256);
 const a=JSON.parse(raw),j=jr.toString().trimEnd().split('\n').map(JSON.parse);
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');
 return {m:JSON.parse(m),a,j};
}
let cachedGates=false;
function verifyGates(){
 // Verify actual immutable archives once per process; each manifest still binds current code and source bytes.
 if(cachedGates){
  for(const [pin,m] of [[stable,'runner-manifest.json'],[PRIOR,'manifest.json'],[quote,'manifest.json']]){
   for(const [file,digest] of [[m,pin.manifestSHA256],['result.json.gz',pin.resultGzipSHA256],['journal.jsonl.gz',pin.journalGzipSHA256]])ok(sha(read('../docs/evidence/'+pin.prefix+file))===digest,'prior_archive_changed');
  }
  ok(sha(read('../docs/evidence/'+stable.prefix+'declaration.json'))===stable.declarationSHA256,'prior_archive_changed');return;
 }
 const s=archive(stable,'runner-manifest.json');
 ok(sha(read('../docs/evidence/'+stable.prefix+'declaration.json'))===stable.declarationSHA256&&s.a.status==='observed_historical_range_flow_only'&&s.a.failure===null&&s.a.requests===107,'stable_prior_unavailable');
 for(const [role,b] of [['anchor_latest','anchor'],['first_pre','first'],['last_pre','last'],['last_post','last'],['first_post','first'],['anchor_post','anchor']]) headerCheck(s.j.find(r=>r.role===role)?.result,b);
 const p=archive(PRIOR),pr=priorReplay(p.a,p.m,p.j);
 ok(eq(p.m,priorBuild())&&pr.status==='historical_identity_observed'&&pr.failure===null&&pr.projection.canonicalRecheckMatched&&pr.anchor.hash===pinned.anchor.hash,'prior_key_state_unavailable');
 for(const id of V4_EVENT_POOL_IDS){const k=pr.projection.keys.find(k=>k.key.poolId===id);ok(k?.status==='parity_state_observation'&&k.state?.status==='initialized-state-observation'&&BigInt(k.state.liquidity)>=0n&&k.state.storageViewParity,'prior_key_state_unavailable')}
 const q=archive(quote),qr=quoteReplay(q.a,q.m,q.j);
 ok(eq(q.m,quoteBuild())&&qr.status==='historical_nominal_quotes_observed'&&qr.failure===null&&qr.completedRows===16&&qr.anchor.hash===pinned.anchor.hash,'prior_quote_study_unavailable');
 cachedGates=true;
}
const header=(which,phase)=>({role:which+'_'+phase,method:'eth_getBlockByNumber',params:[pinned[which].number,false]});
const code=which=>({role:'manager_code_'+which,method:'eth_getCode',params:[V4_MANAGER,pinned[which].hash]});
const specs=()=>[
 {role:'chain',method:'eth_chainId',params:[]},header('anchor','pre'),header('first','pre'),header('last','pre'),code('first'),code('last'),
 ...Array.from({length:100},(_,i)=>({role:'range',method:'eth_getLogs',params:[{address:V4_MANAGER,fromBlock:hex(first+10*i),toBlock:hex(first+10*i+9),topics:[V4_EVENT_TOPICS,V4_EVENT_POOL_IDS]}]})),
 header('last','post'),header('first','post'),header('anchor','post')
].map((s,i)=>({id:i+1,...s}));
export function buildManifest(){
 verifyGates();const hash=n=>sha(read(n));
 ok(hash('../docs/V4_HISTORICAL_EVENT_CENSUS_PLAN.md')===planSHA&&hash('../docs/V4_EVENT_CENSUS_SCOPE.md')===scopeSHA&&hash('../docs/V4_HOOKLESS_SOURCE_REFERENCE.md')===sourceSHA,'source_reference_changed');
 return {schemaVersion:1,profile:'v4_fixed_historical_event_census_v1',purpose:'Same-provider historical returned event observation, no quote or execution',source:{stableWindow:structuredClone(stable),priorState:structuredClone(PRIOR),priorQuoteStudy:structuredClone(quote),planSHA256:planSHA,scopeSHA256:scopeSHA,sourceReferenceSHA256:sourceSHA,observerSHA256:hash('./v4-event-census.mjs'),runnerSHA256:hash('./v4-event-census-runner.mjs'),decoderSHA256:hash('./v4-event-decoder.mjs'),headerSHA256:hash('./header-log-bloom.mjs')},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:LIMITS,manager:V4_MANAGER,poolIds:[...V4_EVENT_POOL_IDS],topics:[...V4_EVENT_TOPICS],anchor:structuredClone(pinned.anchor),firstBlock:first,lastBlock:last,endpoints:structuredClone(pinned),managerRuntime:RUNTIME.manager_code,requests:specs(),policy:'Fixed 109 read base-only sequence. Strict stop on unknown/invalid; no followup. Public event counts withheld without final reconstructed endpoints; returned logs are not consensus or completeness proof.',...ZERO};
}
const safeReasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','public_verifier_runtime_mismatch','invalid_event_range','event_identity_conflict','event_bloom_mismatch','raw_event_cap','journal_archive_budget','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete']);
const safeCode=x=>safeReasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x||'');
export function classifyRpcEnvelope(v,s){
 ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');
 return {kind:'result',result:v.result};
}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function positiveBloom(h,value){
 const d=keccak256(value).slice(2),b=BigInt(h.logsBloom);
 for(let i=0;i<12;i+=4){const bit=BigInt(parseInt(d.slice(i,i+4),16)&2047);if(!(b&(1n<<bit)))return false}return true;
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=109,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const schedule=specs(),headers={},gates={chainMatched:false,anchorPreMatched:false,firstPreMatched:false,lastPreMatched:false,firstRuntimeMatched:false,lastRuntimeMatched:false,lastPostMatched:false,firstPostMatched:false,anchorPostMatched:false,rangeEndpointsMatched:false};
 const rows=[],blockHashes=new Map(),hashBlocks=new Map(),txIDs=new Map(),txIndexes=new Map(),initializations=new Set();let failure=null,prev=null,rangeBlocks=0,rawBlocks=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=schedule[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role.startsWith('manager_code_')){
    const v=r.result,e=RUNTIME.manager_code;ok(typeof v==='string'&&v.length===2+2*e.bytes&&/^0x[0-9a-f]+$/.test(v)&&sha(Buffer.from(v.slice(2),'hex'))===e.sha256&&keccak256(v)===e.keccak256,'public_verifier_runtime_mismatch');
    gates[s.role.endsWith('first')?'firstRuntimeMatched':'lastRuntimeMatched']=true;
   }else if(s.role==='range'){
    rawBlocks+=10;const q=s.params[0];let decoded;
    try{decoded=normalizeV4Range(r.result,Number(BigInt(q.fromBlock)),Number(BigInt(q.toBlock)))}catch{throw Error('invalid_event_range')}
    ok(Array.isArray(decoded)&&decoded.length<=LIMITS.maxEventsPerRange&&rows.length+decoded.length<=LIMITS.maxEventsTotal,'raw_event_cap');
    for(const e of decoded){
     const bn=e.blockNumber,bh=e.blockHash,tx=e.transactionHash,ix=e.transactionIndex,key=bn+':'+ix;
     ok((!blockHashes.has(bn)||blockHashes.get(bn)===bh)&&(!hashBlocks.has(bh)||hashBlocks.get(bh)===bn)&&(!txIDs.has(tx)||txIDs.get(tx)===key)&&(!txIndexes.has(key)||txIndexes.get(key)===tx),'event_identity_conflict');
     blockHashes.set(bn,bh);hashBlocks.set(bh,bn);txIDs.set(tx,key);txIndexes.set(key,tx);
     if(e.event==='Initialize'){ok(!initializations.has(e.poolId),'event_identity_conflict');initializations.add(e.poolId)}
     const h=bn===String(first)?headers.first:bn===String(last)?headers.last:null;
     if(h)ok(e.blockHash===h.hash&&positiveBloom(h,e.address)&&e.topics.every(t=>positiveBloom(h,t)),'event_bloom_mismatch');
    }
    rows.push(...decoded);rangeBlocks+=10;
   }else{
    const [which,phase]=s.role.split('_');headerCheck(r.result,which);
    if(phase==='pre')headers[which]=r.result;
    gates[which+(phase==='pre'?'Pre':'Post')+'Matched']=true;
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'invalid_event_range'}}
 }
 const complete=!failure&&j.length===109&&gates.anchorPostMatched&&gates.firstPostMatched&&gates.lastPostMatched&&rangeBlocks===1000;
 let summary=null;if(complete){try{summary=summarizeV4Events(rows)}catch{failure={id:109,role:'anchor_post',reason:'invalid_event_range'}}}
 gates.rangeEndpointsMatched=complete&&!failure;
 if(!complete&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:schedule[j.length]?.role||'anchor_post',reason:'journal_archive_budget'};
 if(final&&!complete&&!failure)failure={id:j.length+1,role:schedule[j.length]?.role||'anchor_post',reason:'fixed_acquisition_incomplete'};
 return {failure,gates,next:!failure&&!complete?schedule[j.length]:null,projection:{rangeEndpointsMatched:gates.rangeEndpointsMatched,plannedBlocks:1000,plannedPoolBlockCells:4000,completedRangeBlocks:gates.rangeEndpointsMatched?rangeBlocks:0,rawRetainedRangeBlocks:rawBlocks,returnedLogCount:gates.rangeEndpointsMatched?summary.totalEvents:null,perPool:gates.rangeEndpointsMatched?summary.pools:null}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');
 const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_v4_fixed_event_census',manifestSHA256:sha(bytes(m)),anchor:structuredClone(pinned.anchor),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_v4_event_census',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutPostHeader:!r.gates.rangeEndpointsMatched,journalSHA256:sha(journalBytes(j)),journal:j,...ZERO};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<109;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;
  if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{
   const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)});const en=now();
   ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');
   entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());
  }catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safeCode(e.safeCode)?e.safeCode:safeCode(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 const b=result(m,j,a.startedAt,a.finishedAt);ok(eq(a,b),'archive_replay_mismatch');return b;
}
