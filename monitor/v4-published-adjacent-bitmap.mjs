// Fixed 7-read historical V4 adjacent bitmap extension; no tick query, simulation, or network transport here.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {replay as replayInitial,decodeBitmap} from './v4-published-bitmap.mjs';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';

export const PREFIX='base-2026-12-31-v4-published-adjacent-bitmap-';
export const START='2026-12-31T11:32:00.000Z',END='2026-12-31T11:45:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:7,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEADS=Object.freeze({
 parent:Object.freeze({numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',parentHash:'0x31fbcb8b15712bbbe5eb6b7b2b7aa30366f84bf93780c50b1b030db2a4f5ce7c',timestamp:'0x684073ef'}),
 event:Object.freeze({numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',parentHash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',timestamp:'0x684073f1'})
});
const VIEW='0xa3c0c9b65bad0b08107aa264b0f3db444b867a71';
const ABI=new Interface(['function getTickBitmap(bytes32,int16) view returns(uint256)','function getTickLiquidity(bytes32,int24) view returns(uint128,int128)']);
export const WORDS=Object.freeze([Object.freeze({poolId:'0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0',word:-194,tickSpacing:4,zeroForOne:true})]);
const PIN=Object.freeze({prefix:'base-2026-12-31-v4-published-bitmap-',manifest:'740d66a9b3243c298bc25ca6b40098fa10383d8a3a1a43c84de0e3fd9f604132',rg:'082c2a9be2520580ed408cf0c7af8df3e37813add02c25e1701884d34ab7e2dd',rr:'ad14dead88e7a909513b093859c8d3a7e29b834c501218f79003605e4a8a367c',jg:'be436914bb61bb2f40a2f802130fa7feac6bb202345c2500f0e46e274e7545bb',jr:'6aa7b2d3c4f613e7f81f9fa9ac477013f3b7946110540ccf3d0a594c9f0302ee'});
const SOURCE=Object.freeze({sourceViewArchiveURL:'https://sourcify.dev/server/v2/contract/8453/0xa3c0c9b65bad0b08107aa264b0f3db444b867a71?fields=all',sourceViewArchiveSHA256:'188b9917730ab7ac6c82428b15a86cffef291ae16073c6f0cd0bb7327265df4e'});
const FALSE_FLAGS=Object.freeze({tickLiquidityRead:false,completeTickCoverage:false,headerConsensusIndependentlyVerified:false,localQuoteParityVerified:false,actualConsumedInputVerified:false,settlementVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
function headerCheck(raw,key){
 const h=HEADS[key];ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');
 let r;try{r=reconstructPublishedHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(r===h.hash,'header_reconstruction_mismatch');
}
function prior(){
 const f=n=>read('../docs/evidence/'+PIN.prefix+n),m=f('manifest.json'),rg=f('result.json.gz'),jg=f('journal.jsonl.gz');
 ok(sha(m)===PIN.manifest&&sha(rg)===PIN.rg&&sha(jg)===PIN.jg,'prior_archive_mismatch');
 const raw=gunzipSync(rg,{maxOutputLength:LIMITS.maxArchiveBytes}),jr=gunzipSync(jg,{maxOutputLength:LIMITS.maxJournalBytes});ok(sha(raw)===PIN.rr&&sha(jr)===PIN.jr,'prior_archive_mismatch');
 const a=JSON.parse(raw),j=jr.toString().trimEnd().split('\n').map(JSON.parse);ok(bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');
 const s=replayInitial(a,JSON.parse(m),j),lock=JSON.parse(f('acquisition.lock'));
 ok(lock.manifestSHA256===PIN.manifest&&s.sourceType==='historical_v4_published_bitmap'&&s.status==='observed_historical_initial_bitmap_only'&&s.requests===11&&s.failure===null&&s.projection.canonicalRecheckMatched&&s.projection.fixture===false&&s.projection.rows.length===6&&Date.parse(s.startedAt)>=Date.parse(lock.startedAt),'prior_bitmap_unavailable');
 for(const role of ['parent','event']){
  for(const phase of ['pre','post']){const r=j.find(x=>x.role===role+'_'+phase);ok(r?.method==='eth_getBlockByNumber'&&eq(r.params,[HEADS[role].numberHex,false]),'prior_header_mismatch');headerCheck(r.result,role)}
  const w=s.projection.rows.find(x=>x.headRole===role&&x.poolId===WORDS[0].poolId);
  ok(w?.word===-193&&w.tickSpacing===4&&w.zeroForOne===true&&w.popcount===0&&w.bitmap==='0'&&w.blockHash===HEADS[role].hash,'prior_word_mismatch');
 }
 return {bitmapManifestSHA256:PIN.manifest,bitmapRequests:11,emptyInitialEthUsdtWordAtBothHeads:true,adjacentWordOnly:true};
}
function schedule(){
 const header=(head,phase)=>({role:head+'_'+phase,method:'eth_getBlockByNumber',params:[HEADS[head].numberHex,false]});
 const calls=headRole=>WORDS.map(w=>({role:'tick_bitmap',headRole,...w,method:'eth_call',params:[{to:VIEW,data:ABI.encodeFunctionData('getTickBitmap',[w.poolId,w.word])},HEADS[headRole].hash]}));
 return [{role:'chain',method:'eth_chainId',params:[]},header('parent','pre'),header('event','pre'),...calls('parent'),...calls('event'),header('parent','post'),header('event','post')].map((r,i)=>({id:i+1,...r}));
}
export function buildManifest(){
 const proof=prior(),requests=schedule();ok(requests.length===7,'fixed_scope_changed');
 return {schemaVersion:1,profile:'v4_published_adjacent_directional_bitmap_v1',source:{bitmapArchive:structuredClone(PIN),priorProof:proof,stateViewSourceArchiveURL:SOURCE.sourceViewArchiveURL,stateViewSourceArchiveSHA256:SOURCE.sourceViewArchiveSHA256,observerSHA256:sha(read('./v4-published-adjacent-bitmap.mjs')),runnerSHA256:sha(read('./v4-published-adjacent-bitmap-runner.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),heads:structuredClone(HEADS),stateView:VIEW,words:structuredClone(WORDS),requests,policy:'Exactly two adjacent ETH/USDT bitmap words, both word −194; no liquidity-net reads or dynamic calls. Both final headers required. Set bits are observed bitmap entries, not complete tick state or tradable liquidity.',...FALSE_FLAGS};
}
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','abi_invalid','invalid_bitmap_word','tick_coordinate_out_of_range','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=7,'journal_scope');ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),gates={chainMatched:false,parentPreMatched:false,eventPreMatched:false,parentPostMatched:false,eventPostMatched:false};
 const rows=[];let failure=null,prev=null,rawBitmapReads=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;}
   else if(s.method==='eth_getBlockByNumber'){const [key,phase]=s.role.split('_');headerCheck(r.result,key);gates[key+(phase==='pre'?'PreMatched':'PostMatched')]=true;}
   else{rawBitmapReads++;rows.push({headRole:s.headRole,blockHash:HEADS[s.headRole].hash,poolId:s.poolId,word:s.word,tickSpacing:s.tickSpacing,zeroForOne:s.zeroForOne,receiptId:s.id,...decodeBitmap(r.result,s.word,s.tickSpacing)})}
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'abi_invalid'}}
 }
 let full=!failure&&j.length===7&&rawBitmapReads===2&&rows.length===2&&Object.values(gates).every(Boolean);
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedBitmapReads:2,rawRetainedBitmapReads:rawBitmapReads,reconciledRows:full?2:0,rows:full?rows:null,interpretation:'Adjacent ETH/USDT bitmap word −194 only; zero bitmap is observed zero bits, not proof of no liquidity elsewhere. No initialized tick liquidity or full traversal coverage verified.'}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean'&&journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_v4_published_adjacent_bitmap',manifestSHA256:sha(bytes(m)),heads:structuredClone(HEADS),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_adjacent_bitmap_only',requests:j.length,failure:r.failure,gates:r.gates,projection:{...r.projection,fixture},projectionWithheldWithoutBothHeaders:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<7;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString())}catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 ok(['historical_v4_published_adjacent_bitmap','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b;
}
