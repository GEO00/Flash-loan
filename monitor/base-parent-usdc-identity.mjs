// Fixed historical USDC implementation candidate. No arbitrary address, RPC transport, or settlement admission.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256,id} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
export const PREFIX='base-2027-01-01-parent-usdc-identity-';
export const START='2027-01-01T01:40:00.000Z',END='2027-01-01T02:10:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:6,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:120000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=structuredClone;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>eq(canonical(a),canonical(b));
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url)),E='../docs/evidence/';
const PROXY='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',IMPL='0x2ce6311ddae708829bc0784c967b7d77d19fd779';
const SLOT_IMPL='0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3',SLOT_ADMIN='0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b';
ok(id('org.zeppelinos.proxy.implementation')===SLOT_IMPL&&id('org.zeppelinos.proxy.admin')===SLOT_ADMIN,'legacy_slots');
const H={number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',stateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b'};
const ANCHOR={blockHash:H.hash,requireCanonical:true};
const EVENT='0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1';
const WITNESSES={nominal:{name:'base-2027-01-01-first-candidate-hooked-nominal-quote-result.json.gz',gzip:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',raw:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3'},parent:{name:'base-2027-01-01-first-v3-prefix-state-result.json.gz',gzip:'5d9850e83d3f5ed683ceab80b781a86f47181d094b04aec0c3c86520b7a92d02',raw:'c25a4891f4097a0aad7421b166a1e422f177206950e1604b4fdd50ec758a4690'},event:{name:'base-2026-12-31-first-candidate-historical-identity-result.json.gz',gzip:'3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb',raw:'75adda0cde4363a37e0668fe7f3b237a8032d500c30934916adfdad6782deb20'}};
const SOURCE_PATH=E+PREFIX+'public-source-pins.json';
const SOURCE_SHA='6b7d18899c49c2e15e83eb265c670761459b8da4ae469072ec5d37fe1eae16ee';
const PROXY_PIN={bytes:1852,sha256:'98d785fcb1bf847f287adc2310759fd94cc13e754b974bc72131382e8266f607',keccak:'0xa6705a10bb756b5dea144591118be77d7af0c3eee3bf2dfe2583dcb0364fefab'};
const IMPL_PIN={bytes:23464,sha256:'dcb3b7ca28662970d0a7cdad420e529fb837d7bf8a246b1a680c20e153db79e8',keccak:'0x11b75a237997ab8328f65b2d5a55c10f0346d0a175741ed42ddf4f2c66b9e873'};
const codePin=x=>{ok(typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x),'invalid_code');const b=Buffer.from(x.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak:keccak256(x)};};
let prior;
export function verifyPrior(){
 const s=read(SOURCE_PATH);ok(sha(s)===SOURCE_SHA,'public_source_pin_changed');
 const source=JSON.parse(s);ok(same(source.implementation.runtime,IMPL_PIN)&&same(source.proxy.runtime,PROXY_PIN),'public_source_pin_scope');
 const arches={};for(const [k,w] of Object.entries(WITNESSES)){
  const g=read(E+w.name);ok(sha(g)===w.gzip,'prior_archive_changed');
  if(!prior){const raw=gunzipSync(g,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(raw)===w.raw,'prior_archive_changed');arches[k]=JSON.parse(raw);}
 }
 if(!prior){
 const p=arches.parent,e=arches.event,n=arches.nominal;
 ok(!n.fixture&&!n.failure&&n.requests===40&&n.projection.canonicalRecheckMatched===true&&!p.fixture&&!e.fixture&&!p.failure&&!e.failure&&p.requests===19&&e.requests===25&&p.projection.actualHistoricalEndpointGetterEvidence===true&&e.projection.canonicalRecheckMatched===true,'prior_scope');
 const h=p.journal.find(r=>r.role==='parent_pre')?.result,post=p.journal.find(r=>r.role==='parent_post')?.result;
 ok(h?.number===H.number&&h.hash===H.hash&&h.stateRoot===H.stateRoot&&reconstructHeaderHash(h)===H.hash&&same(h,post),'prior_header');
 const event=e.journal.find(r=>r.role==='pre_header')?.result;
 ok(event?.hash===EVENT&&event.parentHash===H.hash&&reconstructHeaderHash(event)===EVENT,'prior_event_header');
 const row=e.journal.find(r=>r.role==='usdc_code');
 ok(row?.id===10&&row.method==='eth_getCode'&&eq(row.params,[PROXY,EVENT])&&same(codePin(row.result),PROXY_PIN),'prior_proxy_code');
 const parentCode=n.journal.find(r=>r.role==='parent_usdc_code'),parentDecimals=n.journal.find(r=>r.role==='parent_usdc_decimals');
 ok(same(n.journal.find(r=>r.role==='parent_pre')?.result,h)&&same(n.journal.find(r=>r.role==='parent_post')?.result,h)&&parentCode?.id===11&&parentCode.method==='eth_getCode'&&eq(parentCode.params,[PROXY,H.hash])&&parentCode.result===row.result&&same(codePin(parentCode.result),PROXY_PIN)&&parentDecimals?.id===25&&parentDecimals.method==='eth_call'&&eq(parentDecimals.params,[{to:PROXY,data:'0x313ce567'},H.hash])&&parentDecimals.result==='0x'+'0'.repeat(63)+'6','prior_parent_proxy_code');
 const code=Buffer.from(parentCode.result.slice(2),'hex');
 ok(code.subarray(0x4fb,0x4fb+34).toString('hex')==='7f'+SLOT_IMPL.slice(2)+'54'&&code.subarray(0x544,0x544+34).toString('hex')==='7f'+SLOT_ADMIN.slice(2)+'54','proxy_legacy_slot_witness');
 prior={header:h,source};
 }
 return clone(prior);
}
const reqs=[
 {id:1,role:'chain',method:'eth_chainId',params:[]},
 {id:2,role:'pre_header',method:'eth_getBlockByNumber',params:[H.number,false]},
 {id:3,role:'implementation_slot',method:'eth_getStorageAt',params:[PROXY,SLOT_IMPL,ANCHOR]},
 {id:4,role:'admin_slot',method:'eth_getStorageAt',params:[PROXY,SLOT_ADMIN,ANCHOR]},
 {id:5,role:'bound_implementation_code',method:'eth_getCode',params:[IMPL,ANCHOR]},
 {id:6,role:'post_header',method:'eth_getBlockByNumber',params:[H.number,false]}
];
const FALSE_FLAGS=Object.freeze({parentProxyRuntimeVerifiedFromPriorArchive:true,transactionPrestateVerified:false,usdcHistoricalProxyBehaviorVerified:false,tokenTransferBehaviorVerified:false,tokenBalancesVerified:false,storageProofVerified:false,executionAdmitted:false,allInProfitVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
export function buildManifest(){
 const p=verifyPrior();
 return {schemaVersion:1,profile:'first_candidate_parent_usdc_implementation_v1',purpose:'Fixed parent block implementation/admin slot reads and conditional exact implementation code identity, with independently checked parent and event-end proxy runtime witness from prior archives. No settlement proof.',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:clone(LIMITS),parent:clone(H),priorParentHeaderSHA256:sha(bytes(canonical(p.header))),priorArchives:clone(WITNESSES),sourcePins:Object.fromEntries(['./base-parent-usdc-identity.mjs','./base-parent-usdc-identity-runner.mjs','./header-log-bloom.mjs','../package-lock.json',SOURCE_PATH].map(f=>[f,sha(read(f))])),proxy:PROXY,implementation:IMPL,legacySlots:{implementation:SLOT_IMPL,admin:SLOT_ADMIN},parentAndEventProxyRuntime:clone(PROXY_PIN),candidateImplementationRuntime:clone(IMPL_PIN),requests:clone(reqs),policy:'No retries, substitutions or dynamically discovered address. Exact candidate slot required before any implementation code origin. All projection withheld without exact final reconstructed parent header. Raw mismatched slot retained. Parent proxy code already witnessed and not requested again.',...FALSE_FLAGS};
}
const errors=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','implementation_slot_mismatch','admin_slot_invalid','invalid_code','runtime_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(errors.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt,finishedAt,result:r.result};
}
function validate(s,raw){
 if(s.role==='chain'){ok(raw==='0x2105','wrong_chain');return {chainId:8453};}
 if(s.method==='eth_getBlockByNumber'){ok(raw?.number===H.number&&raw.hash===H.hash&&raw.stateRoot===H.stateRoot&&same(raw,prior.header),'header_identity_mismatch');let hash;try{hash=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(hash===H.hash,'header_reconstruction_mismatch');return {hash};}
 if(s.role==='implementation_slot'){ok(typeof raw==='string'&&raw.toLowerCase()==='0x'+'0'.repeat(24)+IMPL.slice(2),'implementation_slot_mismatch');return {implementation:IMPL,word:raw.toLowerCase()};}
 if(s.role==='admin_slot'){ok(typeof raw==='string'&&/^0x0{24}[0-9a-f]{40}$/i.test(raw)&&BigInt(raw)!==0n,'admin_slot_invalid');return {admin:'0x'+raw.slice(-40).toLowerCase(),word:raw.toLowerCase()};}
 if(s.role==='bound_implementation_code'){const got=codePin(raw);ok(same(got,IMPL_PIN),'runtime_mismatch');return got;}
 throw Error('fixed_scope_refused');
}
export function validateIdentityResult(id,raw){verifyPrior();const s=reqs[id-1];ok(s?.id===id,'fixed_scope_refused');return validate(s,raw);}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=6,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const rows={};let failure=null,prev=null;
 for(let i=0;i<j.length;i++){
 const r=j[i],s=reqs[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
 ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
 ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
 prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
 ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
 try{rows[s.role]=validate(s,r.result);}catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'invalid_code'};}
 }
 const full=!failure&&j.length===6&&Object.keys(rows).length===6;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:reqs[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:reqs[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 return {failure,next:!full&&!failure?clone(reqs[j.length]):null,projection:{canonicalRecheckMatched:full,plannedOrigins:6,rawRetainedOrigins:j.length,projectionRows:full?rows:null,interpretation:'Observed parent legacy slot values and candidate implementation runtime only; parent and event proxy code witness is from prior exact archive. No storage proof, actual transfer, settlement or profitability.'}};
}
export function nextRequest(j,startedAt,finishedAt){if(!prior)verifyPrior();return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_parent_usdc_identity':'historical_parent_usdc_identity_reference',manifestSHA256:sha(bytes(m)),parent:clone(H),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_identity_reference':'observed_historical_identity_reference_only',requests:j.length,failure:r.failure,projection:r.projection,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<6;i++){
 const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
 const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
 let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:clone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
 catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
 j.push(entry);onJournal(clone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.fixture);ok(eq(a,b),'archive_replay_mismatch');return b;
}
