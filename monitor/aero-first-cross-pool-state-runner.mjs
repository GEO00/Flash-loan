// Strictly offline transport contract. No actual fetch/HTTP process, environment
// read, provider credential, execution scope or owner approval path exists here.
import {createHash} from 'node:crypto';
import {mkdtempSync,openSync,writeFileSync,fsyncSync,closeSync,fstatSync,lstatSync,unlinkSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export const AERO_FIRST_CROSS_POOL_ACTUAL_TRANSPORT_ENABLED=false;
export const AERO_FIRST_CROSS_POOL_TRANSPORT_LIMITS=Object.freeze({maxOriginReads:63,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxJournalBytes:6*1024*1024,maxArchiveBytes:12*1024*1024});
const L=AERO_FIRST_CROSS_POOL_TRANSPORT_LIMITS;
const FIXTURE_ENDPOINT='https://aero-transport.invalid/v2/notRealFixtureKey_crossPoolState';
const FIXTURE_KEY='notRealFixtureKey_crossPoolState';
const FIXTURE_WINDOW=Object.freeze({start:'2099-01-01T00:00:00.000Z',end:'2099-01-01T00:03:00.000Z'});
const MARKET_LOCK='base-2026-12-31-market-read-exclusive.lock';
const PERMANENT_ATTEMPT='base-2027-01-01-aero-first-cross-pool-state.permanent-attempt.lock';
const P='0x223512034299c6acc43b3e60cc29e7f06c56d8464bfa3d20a0cd507ce8fffa7b';
const E='0x76e7022a9b50050eea1384b01bdf4528797a29fee93ad3701bf86fa1613a9f44';
const ADDRS=new Set(['0x8e6a9fcd1d638cc760ffba397605fe3355de76d2','0x0526cf035c1156b5c598b0d3c2445e38af2e8bde','0xf634058dc94e6bf8e828e27621320c423bc8b18e','0x9cb220581b91b0c83223012fe69688b92ad07a76','0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8','0x422df9aa896e883c9cdcbad309c0785b7364a1cf','0x3f5bf3edac59d650d8fdf9657a71f2f904a3a4ee','0x833589fcd6edb6e08f4c7c32d4f71b54bda02913']);
const selectors=new Set(['0x313ce567','0x5c60da1b','0x531aa03e','0x5b16ebb7','0xc45a0155','0x648da859','0x392f37e9','0x0902f1ac','0xcefa7799','0x28af8d0b','0x0dfe1681','0xd21220a7','0xd0c93a7c','0xbc61849d','0xa30e8371','0xd8f75299','0x3850c7bd','0x1a686502']);
const bytes=x=>Buffer.byteLength(typeof x==='string'?x:JSON.stringify(x));
const sha=x=>createHash('sha256').update(x).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(x,r)=>{if(!x)throw Error(r)};
const detach=x=>JSON.parse(JSON.stringify(x));
const own=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
const canonicalDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const canonicalJSON=(x,cap,reason)=>{need(typeof x==='string'&&bytes(x)<=cap,reason);let v;try{v=JSON.parse(x)}catch{throw Error(reason)}need(JSON.stringify(v)===x,reason);return v};
const deepFrozen=x=>x===null||typeof x!=='object'||(Object.isFrozen(x)&&Object.values(x).every(deepFrozen));
const permanentNames=Object.freeze({sharedMarketLock:MARKET_LOCK,permanentAttemptMarker:PERMANENT_ATTEMPT});
const CLOSED=Object.freeze({actualTransportEnabled:false,actualOriginProven:false,actualOriginRequests:0,networkAuthorized:false,ownerApprovalPresent:false,executionAdmitted:false,actualScopeWindow:null});

// Called before loading any manifest/source/evidence, context, or capability.
export function refuseAeroFirstCrossPoolActualRun(){throw Error('actual_scope_hard_disabled')}

function validTag(tag,hash){return own(tag,['blockHash','requireCanonical'])&&tag.blockHash===hash&&tag.requireCanonical===true}
function validateFrozenManifest(m){
 need(deepFrozen(m)&&m.networkAuthorized===false&&m.ownerApproved===false&&m.actualOriginProven===false&&m.executable===false&&eq(m.window,{startUtc:null,endUtc:null,kind:'placeholder_not_authority'})&&eq(m.limits,{maximumOriginAttempts:63,delayMs:545,minimumPostCompletionSpacingMs:535,timeoutMs:12000,maximumElapsedMs:180000,maxResponseBytes:600000,maxJournalBytes:6*1024*1024,maxResultBytes:12*1024*1024})&&Array.isArray(m.requests)&&m.requests.length===63,'fixed_manifest_unavailable');
 const counts={eth_chainId:0,eth_getBlockByNumber:0,eth_getCode:0,eth_call:0};
 for(const [i,r] of m.requests.entries()){
  need(own(r,['id','anchor','role','method','params','expected'])&&r.id===i+1&&Object.hasOwn(counts,r.method)&&Array.isArray(r.params),'fixed_manifest_unavailable');counts[r.method]++;
  if(i===0){need(r.method==='eth_chainId'&&eq(r.params,[]),'fixed_manifest_unavailable');continue}
  if([1,2,61,62].includes(i)){
   const hex=i===1||i===61?'0x49f6a2a':'0x49f6a2b';need(r.method==='eth_getBlockByNumber'&&eq(r.params,[hex,false]),'fixed_manifest_unavailable');continue;
  }
  const hash=i>=32?E:P,ordinal=(i-3)%29;
  need(r.params.length===2&&validTag(r.params[1],hash),'fixed_manifest_unavailable');
  if(ordinal<8)need(r.method==='eth_getCode'&&typeof r.params[0]==='string'&&ADDRS.has(r.params[0].toLowerCase()),'fixed_manifest_unavailable');
  else{const c=r.params[0];need(r.method==='eth_call'&&own(c,['to','data'])&&typeof c.to==='string'&&ADDRS.has(c.to.toLowerCase())&&typeof c.data==='string'&&/^0x[0-9a-f]{8}(?:[0-9a-f]{64})*$/.test(c.data)&&selectors.has(c.data.slice(0,10)),'fixed_manifest_unavailable')}
 }
 need(eq(counts,{eth_chainId:1,eth_getBlockByNumber:4,eth_getCode:16,eth_call:42}),'fixed_manifest_unavailable');return m;
}
async function graph(){const g=await import('./aero-first-cross-pool-state-plan.mjs');const m=validateFrozenManifest(g.buildAeroFirstCrossPoolStateManifest());return {m,digest:g.digestAeroFirstCrossPoolStateManifest(m),replay:g.replayAeroFirstCrossPoolStateJournal};}
export async function buildAeroFirstCrossPoolStateTransportDraft(){
 const {m,digest}=await graph();return Object.freeze({...CLOSED,sourceType:'offline_transport_design_only',manifestDigest:digest,requestCount:m.requests.length,limits:L,...permanentNames,requires:Object.freeze(['fresh_exact_owner_approval','fresh_absolute_utc_window','independent_manifest_and_source_review','reviewed_private_same_context_provider_route','actual_once_only_runner_and_durable_journal_review'])});
}

// The sandbox path is created internally, never a caller-provided filesystem
// path. It uses its own temporary fixture lock/attempt files, never the real
// shared market lock nor the repository's permanent attempt path.
function fixtureStore(){
 const directory=mkdtempSync(join(tmpdir(),'aero-cross-state-fixture-'));
 const shared=join(directory,'fixture-market-read-exclusive.lock'),attempt=join(directory,'fixture-permanent-attempt.lock'),journalPath=join(directory,'fixture-journal.jsonl');
 let consumed=false,destroyed=false,release=null,fd=null,rows=0;
 function closeJournal(){if(fd!==null){closeSync(fd);fd=null}}
 function begin(){
  need(!destroyed&&!consumed&&release===null,'fixture_attempt_consumed');
  const lock=openSync(shared,'wx',0o600),ownStat=fstatSync(lock);
  release=()=>{try{const stat=lstatSync(shared);need(!stat.isSymbolicLink()&&stat.dev===ownStat.dev&&stat.ino===ownStat.ino,'fixture_lock_identity_mismatch');unlinkSync(shared)}finally{closeSync(lock);release=null}};
  try{
   writeFileSync(lock,JSON.stringify({fixtureOnly:true})+'\n');fsyncSync(lock);
   const marker=openSync(attempt,'wx',0o600);consumed=true;
   try{writeFileSync(marker,JSON.stringify({fixtureOnly:true,consumed:true})+'\n');fsyncSync(marker)}finally{closeSync(marker)}
   fd=openSync(journalPath,'wx',0o600);
  }catch(e){closeJournal();release();throw e}
 }
 function append(row){need(fd!==null&&consumed,'fixture_journal_not_open');writeFileSync(fd,JSON.stringify(row)+'\n');fsyncSync(fd);rows++}
 function finish(){closeJournal();if(release)release()}
 function evidence(journal){
  const text=journal.map(r=>JSON.stringify(r)+'\n').join('');need(rows===journal.length&&readFileSync(journalPath,'utf8')===text,'fixture_journal_mismatch');
  return {fixtureAttemptConsumed:consumed,fixtureJournalRows:rows,fixtureLockReleased:release===null,fixtureJournalSHA256:sha(text)};
 }
 function dispose(){need(release===null&&fd===null,'fixture_lock_active');if(!destroyed){destroyed=true;rmSync(directory,{recursive:true,force:true})}}
 return {begin,append,finish,evidence,dispose};
}

function wireRequest(r){return {jsonrpc:'2.0',id:r.id,method:r.method,params:detach(r.params)}}
const journalBytes=j=>Buffer.byteLength(j.map(r=>JSON.stringify(r)+'\n').join(''));
function hasCapabilityEcho(text){return text.includes(FIXTURE_KEY)||text.includes(FIXTURE_ENDPOINT)||text.includes('base-mainnet.g.alchemy.com')||/https?:\/\//i.test(text)}
function parseWire(row,r){
 if(row.redirected!==false)return {error:'transport_error'};
 if(row.status!==200)return {error:'transport_error'};
 if(typeof row.body!=='string'||bytes(row.body)>L.maxResponseBytes)return {error:'response_too_large'};
 if(hasCapabilityEcho(row.body))return {error:'credential_echo_refused'};
 let response;try{response=JSON.parse(row.body)}catch{return {error:'malformed_json'}}
 const serialized=JSON.stringify(response);if(hasCapabilityEcho(serialized))return {error:'credential_echo_refused'};
 // Fixture wire is canonical JSON data only. This rejects duplicate keys
 // (JSON.parse otherwise keeps the last), alternate serialization and dirty
 // envelopes; it is not a production provider parser.
 if(serialized!==row.body)return {error:'malformed_json'};
 if(!own(response,['id','jsonrpc','result'])||response.id!==r.id||response.jsonrpc!=='2.0')return {error:'provider_rpc_error'};
 if(bytes(response.result)>L.maxResponseBytes)return {error:'response_too_large'};
 return {result:detach(response.result)};
}

// Explicit injectable fixture *data* only, not a function or fetcher. The
// injected control and script must be canonical JSON strings, never getters,
// real credentials, ambient environment or arbitrary destinations.
export async function createAeroFirstCrossPoolStateTransportFixture(controlJson){
 const control=canonicalJSON(controlJson,4096,'fixture_control_required');
 need(own(control,['fixtureOnly','endpoint','manifestDigest'])&&control.fixtureOnly===true&&control.endpoint===FIXTURE_ENDPOINT&&typeof control.manifestDigest==='string','fixture_control_required');
 const {m,replay,digest}=await graph();need(control.manifestDigest===digest,'fixture_manifest_mismatch');
 const store=fixtureStore();let used=false,disposed=false;
 async function run(scriptJson){
  need(!used&&!disposed,'fixture_attempt_consumed');
  const rows=canonicalJSON(scriptJson,L.maxArchiveBytes,'fixture_script_required');need(Array.isArray(rows)&&rows.length<=63,'fixture_script_required');
  used=true;store.begin();const journal=[];let stopReason=null,last=null,first=null,projection=null;
  try{
   for(let i=0;i<rows.length;i++){
    const x=rows[i],r=m.requests[i];
    if(!own(x,['request','startedAt','finishedAt','status','redirected','body'])||!own(x.request,['jsonrpc','id','method','params'])||!eq(x.request,wireRequest(r))){stopReason='fixed_scope_refused';break}
    if(!canonicalDate(x.startedAt)||!canonicalDate(x.finishedAt)){stopReason='transport_time_budget';break}
    const t=Date.parse(x.startedAt),f=Date.parse(x.finishedAt),start=Date.parse(FIXTURE_WINDOW.start),end=Date.parse(FIXTURE_WINDOW.end);
    if(first===null)first=t;
    if(t<start||t>=end||f<t||f>=end||t-first>=L.maxElapsedMs||f-first>L.maxElapsedMs||f-t>L.timeoutMs||(last!==null&&t-last<L.minPaceMs)){stopReason='transport_time_budget';break}
    const result=parseWire(x,r),base={id:r.id,anchor:r.anchor,role:r.role,method:r.method,params:detach(r.params),startedAt:x.startedAt,finishedAt:x.finishedAt};
    let row={...base,...result};
    if(journalBytes([...journal,row])+4096>L.maxJournalBytes)row={...base,error:'fixed_scope_refused'};
    if(Object.hasOwn(row,'error'))stopReason=row.error;
    else {
     try{projection=replay(m,detach([...journal,row]));}catch{projection=null;}
     if(replayRefused(projection,journal.length+1)){row={...base,error:'fixed_scope_refused'};stopReason='semantic_replay_refused';}
    }
    journal.push(row);store.append(row);last=f;
    if(stopReason!==null)break
   }
   if(stopReason===null)stopReason=journal.length===63?'fixture_transcript_exhausted':'fixture_transcript_incomplete';
   // No projection leaves the fixture boundary; require the complete retained
   // (possibly terminal partial) journal to remain replayable.
   const final=replay(m,detach(journal));
   need(final.actualOriginProven===false&&final.suppliedRows===journal.length&&final.trailingRowsAfterTerminalFailure===0,'fixture_journal_replay_mismatch');
  }finally{store.finish()}
  // The replay projection is deliberately not returned: caller-supplied
  // transcript data cannot become actual evidence or leak arbitrary strings.
  return {...CLOSED,fixtureOnly:true,sourceType:'offline_transport_fixture_only',fixtureAttemptedRows:journal.length,fixtureStopReason:stopReason,...store.evidence(journal),frozenRequestCount:63,fixtureProjectionPublished:false};
 }
 return Object.freeze({run,dispose(){need(!disposed,'fixture_disposed');disposed=true;store.dispose()}});
}

function replayRefused(projection,count){
 // Independent graph review owns semantic replay. Fail closed if its result
 // lacks a next-row contract; never let synthetic data widen the scope.
 if(projection===null||typeof projection!=='object'||projection.actualOriginProven!==false||projection.validatedRows!==count||count>63)return true;
 if(count===63)return projection.failure!==null||projection.canonicalRecheckMatched!==true;
 return projection.status!=='partial_or_unavailable'||projection.failure?.reason!=='fixed_acquisition_incomplete'||projection.canonicalRecheckMatched!==false;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 // A --run is refused before graph/source reads, any clock or path operations,
 // and regardless of supplied arguments. No default transport is reachable.
 if(process.argv[2]==='--run'){try{refuseAeroFirstCrossPoolActualRun()}catch{console.error('Actual historical Aero cross-pool transport hard-disabled');process.exitCode=1;}}
 else if(process.argv.length===3&&process.argv[2]==='--plan')try{console.log(JSON.stringify(await buildAeroFirstCrossPoolStateTransportDraft()))}catch{console.error('Offline transport contract unavailable');process.exitCode=1;}
 else{console.error('Offline transport contract only');process.exitCode=1;}
}
