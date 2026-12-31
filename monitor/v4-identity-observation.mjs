// Fixed historical identity-only observation. No quote or transaction route admission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {V4_MANAGER,V4_STATE_VIEW,V4_KEYS,v4StateCalls,decodeV4IdentityState} from './v4-identity-state.mjs';

const evidence=new URL('../docs/evidence/',import.meta.url);
export const PREFIX='base-2026-12-31-v4-hookless-identity-';
export const LIMITS=Object.freeze({maxOriginReads:28,paceMs:530,minPaceMs:520,timeoutMs:12000,maxResponseBytes:1000000,maxElapsedMs:120000,maxArchiveBytes:8000000});
export const START='2026-12-31T07:53:00.000Z', END='2026-12-31T08:03:00.000Z';
const SHA_PRIOR='de2df875dea9565bd648c23743d71e2feb2ec2336d5377dba305cdc7ffb79476', RAW_PRIOR='9fbb8b5efb20a3d2a80e0017779fa0d0d0e0c2b74e6ff53a93250beb80c9aa13';
const PRIOR='base-2026-12-31-stable-cl-prospective-range-result.json.gz';
const ANCHOR=Object.freeze({number:'77557043',hash:'0x8801b211284942d2ee062b248a0f1716bf39afa4d5279b0d5f75a69829e13fc1',parentHash:'0x8cea2179ec35101ed4f20f4ad970fcffbdc692f5f6e1984d0c57c036b05a7eaf',timestamp:'0x6b3602d8'});
const TOKENS=Object.freeze([{symbol:'WETH',address:'0x4200000000000000000000000000000000000006',decimals:18},{symbol:'USDC',address:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',decimals:6},{symbol:'cbBTC',address:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',decimals:8}].map(Object.freeze));
const abi=new Interface(['function poolManager() view returns(address)','function decimals() view returns(uint8)']);
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(x,r)=>{if(!x)throw Error(r)};
const safeReason=e=>/^[a-z0-9_]{1,80}$/.test(e?.message||'')?e.message:'validation_failed';
const exactHex=(value,n)=>typeof value==='string'&&new RegExp('^0x[0-9a-f]{'+(n*2)+'}$').test(value);
function headerCheck(h){
 ensure(h&&h.hash===ANCHOR.hash&&h.parentHash===ANCHOR.parentHash&&h.number==='0x'+BigInt(ANCHOR.number).toString(16)&&h.timestamp===ANCHOR.timestamp,'header_identity_mismatch');
 ensure(reconstructHeaderHash(h)===h.hash,'header_reconstruction_mismatch');
}
function prior(){
 const z=readFileSync(new URL(PRIOR,evidence));ensure(sha(z)===SHA_PRIOR,'prior_gzip_changed');
 const raw=gunzipSync(z,{maxOutputLength:LIMITS.maxArchiveBytes});ensure(sha(raw)===RAW_PRIOR,'prior_raw_changed');
 const a=JSON.parse(raw);ensure(a.sourceType==='actual_historical_range_flow_only'&&a.status==='observed_historical_range_flow_only'&&a.failure===null,'prior_unavailable');
 const r=a.journal[1];ensure(r?.role==='anchor_latest'&&r.method==='eth_getBlockByNumber'&&eq(r.params,['latest',false]),'prior_header_absent');
 headerCheck(r.result);return r.result;
}
function steps(){
 const p=[],add=(role,method,params,extra={})=>p.push({id:p.length+1,role,method,params,...extra});
 const getHeader=role=>add(role,'eth_getBlockByNumber',['0x'+BigInt(ANCHOR.number).toString(16),false]);
 const code=(role,address)=>add(role,'eth_getCode',[address,ANCHOR.hash]);
 const call=(role,to,data,extra={})=>add(role,'eth_call',[{to,data},ANCHOR.hash],extra);
 add('chain','eth_chainId',[]);getHeader('pre_header');
 code('manager_code',V4_MANAGER);code('state_view_code',V4_STATE_VIEW);
 for(const t of TOKENS)code(t.symbol+'_code',t.address);
 call('manager_binding',V4_STATE_VIEW,abi.encodeFunctionData('poolManager'));
 for(const t of TOKENS)call(t.symbol+'_decimals',t.address,abi.encodeFunctionData('decimals'));
 for(const k of V4_KEYS){
  const c=v4StateCalls(k);
  ensure(c.length===4,'key_call_count');
  for(let i=0;i<4;i++)call(['slot0','liquidity','rawSlot0','rawLiquidity'][i],c[i].to,c[i].data,{poolId:k.poolId});
 }
 getHeader('post_header');ensure(p.length===LIMITS.maxOriginReads,'manifest_count');return p;
}
// Public verifier archive: match (not exact_match); historical provider bytes
// must independently match these reported fingerprints before any state read.
const RUNTIME=Object.freeze({
 manager_code:Object.freeze({bytes:24009,sha256:'b08ceda0478797f4a64fa9a089a97290411d71ce00131ccf599412210c191868',keccak256:'0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6'}),
 state_view_code:Object.freeze({bytes:3531,sha256:'bd50437a34de4e1e9536bc7c8495c514b4a3b457ae5f68b1195ce58951c14689',keccak256:'0xbbd5859677ef5491143133e8ed2b8faa0272f6fc2cbae94c53e79cc8c0538545'})
});
const codeRoles=new Set(['manager_code','state_view_code',...TOKENS.map(t=>t.symbol+'_code')]);
export function buildManifest(){
 prior();
 const hashFile=n=>sha(readFileSync(new URL(n,import.meta.url)));
 return {schemaVersion:1,profile:'v4_hookless_fixed_key_identity_only_v1',purpose:'Four deterministic fixed ERC20 keys, historical identity and direct storage/view parity only; no quote or pool eligibility.',
  source:{prior:PRIOR,priorGzipSHA256:SHA_PRIOR,priorRawSHA256:RAW_PRIOR,publicSourceReferenceSHA256:hashFile('../docs/V4_HOOKLESS_SOURCE_REFERENCE.md'),collectorSHA256:hashFile('./v4-identity-observation.mjs'),decoderSHA256:hashFile('./v4-identity-state.mjs'),runnerSHA256:hashFile('./v4-identity-observation-runner.mjs'),headerSHA256:hashFile('./header-log-bloom.mjs'),tickMathSHA256:hashFile('./v3-local-quote.mjs')},
  chainId:8453,anchor:ANCHOR,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:LIMITS,publicVerifierRuntime:RUNTIME,keys:V4_KEYS,tokens:TOKENS,requests:steps(),quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false};
}
function strictWord(fn,raw){
 ensure(exactHex(raw,32),'noncanonical_abi_word');let decoded;
 try{decoded=abi.decodeFunctionResult(fn,raw);ensure(abi.encodeFunctionResult(fn,decoded)===raw,'noncanonical_abi_word');}catch{throw Error('invalid_abi_word');}
 return decoded[0];
}
function initial(m){
 return {runtime:{},precisions:{},managerBinding:false,keys:m.keys.map(k=>({key:k,status:'not_attempted',raw:{},state:null})),canonicalRecheckMatched:false};
}
function apply(proj,s,raw){
 if(s.role==='chain'){ensure(raw==='0x2105','wrong_chain');return;}
 if(s.role==='pre_header'||s.role==='post_header'){headerCheck(raw);if(s.role==='post_header')proj.canonicalRecheckMatched=true;return;}
 if(codeRoles.has(s.role)){
  ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/.test(raw)&&raw.length<=131074,'code_unavailable_or_invalid');
  const observed={bytes:(raw.length-2)/2,sha256:sha(Buffer.from(raw.slice(2),'hex')),keccak256:keccak256(raw)};
  const expected=RUNTIME[s.role];proj.runtime[s.role]={...observed,runtimeMatchesPublicVerifierArchive:expected?eq(observed,expected):null,sourceBytecodeEquivalence:false};
  ensure(!expected||eq(observed,expected),'public_verifier_runtime_mismatch');return;
 }
 if(s.role==='manager_binding'){ensure(strictWord('poolManager',raw).toLowerCase()===V4_MANAGER.toLowerCase(),'manager_binding_mismatch');proj.managerBinding=true;return;}
 const t=TOKENS.find(x=>s.role===x.symbol+'_decimals');
 if(t){ensure(strictWord('decimals',raw)===BigInt(t.decimals),'token_precision_mismatch');proj.precisions[t.symbol]=t.decimals;return;}
 const k=proj.keys.find(x=>x.key.poolId===s.poolId);ensure(k,'unknown_pool_key');
 ensure(['slot0','liquidity','rawSlot0','rawLiquidity'].includes(s.role)&&!Object.hasOwn(k.raw,s.role),'unexpected_key_role');
 const len=s.role==='slot0'?128:32;ensure(exactHex(raw,len),'invalid_state_word');
 k.raw[s.role]=raw;k.status='partial_state_observation';
 if(s.role==='rawLiquidity'){k.state=decodeV4IdentityState(k.key,k.raw);k.status='parity_state_observation';}
}
function result(m,j,startedAt,finishedAt,final=true){
 const p=initial(m);let failure=null,last=null;
 ensure(Array.isArray(j)&&j.length<=m.requests.length,'journal_scope');
 for(let i=0;i<j.length;i++){
  const r=j[i],s=m.requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt);
  ensure(!failure&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ensure(Number.isFinite(st)&&Number.isFinite(en)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&(!last||st-last>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<=LIMITS.maxElapsedMs,'journal_timing');
  last=en;
  ensure(Object.hasOwn(r,'result')!==Object.hasOwn(r,'error'),'journal_result');
  if(Object.hasOwn(r,'error')){
   ensure(/^[a-z0-9_]{1,80}$/.test(r.error),'journal_error');failure={role:r.role,reason:r.error};
  }else{
   ensure(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
   try{apply(p,s,r.result);}catch(e){failure={role:r.role,reason:safeReason(e)};}
  }
 }
 if(final&&!failure&&j.length!==m.requests.length)failure={role:m.requests[j.length].role,reason:'fixed_acquisition_incomplete'};
 if(!p.canonicalRecheckMatched){for(const k of p.keys)if(k.status!=='not_attempted')k.status='withheld_no_final_header';}
 const status=p.canonicalRecheckMatched&&!failure&&j.length===m.requests.length?'historical_identity_observed':'partial_or_unavailable';
 return {schemaVersion:1,sourceType:'historical_v4_fixed_key_identity_only',manifestSHA256:sha(bytes(m)),anchor:m.anchor,startedAt,finishedAt,status,requests:j.length,failure,projection:p,journalSHA256:sha(journalBytes(j)),journal:j,sourceBytecodeEquivalence:false,initializationEventVerified:false,quoteAttempted:false,candidateEligible:false,currentVerified:false,executable:false};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ensure(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),journal=[];
 ensure(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(const s of m.requests){
  if(journal.length)await wait(LIMITS.paceMs);
  const started=now();
  if(started-Date.parse(startedAt)>LIMITS.maxElapsedMs||journal.length&&started-Date.parse(journal.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  const r={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:new Date(started).toISOString()};
  try{r.result=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});}
  catch(e){r.error=/^[a-z0-9_]{1,80}$/.test(e?.safeCode||'')?e.safeCode:'transport_failed';}
  r.finishedAt=new Date(now()).toISOString();journal.push(r);onJournal(r);
  if(result(m,journal,startedAt,r.finishedAt,false).failure)break;
 }
 return result(m,journal,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),separateJournal=a.journal){
 ensure(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,separateJournal)&&a.journalSHA256===sha(journalBytes(separateJournal)),'archive_identity');
 ensure(Date.parse(a.startedAt)>=Date.parse(START)&&Date.parse(a.startedAt)<Date.parse(END)&&Date.parse(a.finishedAt)>=Date.parse(a.startedAt),'archive_timing');
 const b=result(m,separateJournal,a.startedAt,a.finishedAt);ensure(eq(a,b),'archive_replay_mismatch');return b;
}
