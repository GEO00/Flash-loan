// Offline token-only holding census. Registry lookup address is only a fixed
// ERC20 balanceOf argument, never a destination or pool identity.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Interface,getAddress} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readVerifiedEvidence as readContinuation} from './curve-ng-registry-continuation-runner.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-registry-continuation-';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)},copy=structuredClone;
const pins={result:'32d16f9b680da1ff8c3a275210ef2158371583d84f387c8a440ec2d53609f13b',resultRaw:'8baab75992ac4fb091cc0404ebfa8ddfec784f4a7b0281430d14395087746086',
 journal:'59f238af1eb37e9fd663f0214a22f1c8a02bcee65923dc41139ba420379b8dcd',journalRaw:'c10fa420c546b0817d0f3247162898d1ed70c95d8502a2043a192a0109c10eef',
 b2:'a77a98f0d48e710433829d7630fece864bb120d50aaeb883962dc0c4ac77859a',b2Raw:'8365a41e814be989fdb2df1b31c3840f1b5aa4800f9bba32fbed4d3f45a4513a'};
const a=readContinuation(new URL(prefix+'result.json.gz',dir),pins.result,new URL(prefix+'journal.jsonl.gz',dir),pins.journal,pins.resultRaw,pins.journalRaw);
ok(a.sourceType==='historical_exact_hash_registry_continuation'&&a.status==='observed_registry_continuation_only'&&a.requests===18&&a.projection.canonicalRecheckMatched&&a.projection.coverage.newUniqueNonzero===8&&a.quoteAttempted===false,'prior_continuation_scope');
const bz=readFileSync(new URL('base-2026-12-31-curve-ng-stage-b2-result.json.gz',dir));ok(sha(bz)===pins.b2,'b2_digest');
const br=gunzipSync(bz,{maxOutputLength:8*1024*1024});ok(sha(br)===pins.b2Raw,'b2_raw_digest');const b=JSON.parse(br);
ok(eq(b.head,a.head)&&b.status==='observed_reserve_configuration_only'&&b.canonicalRecheckMatched&&b.tokenRuntimeObservations.length===2,'b2_scope');
const head=a.head,slots=a.projection.newRows,tokens=b.tokenRuntimeObservations.map(x=>x.token),priorCode=new Map();
for(const t of b.tokenRuntimeObservations){
 const r=b.journal[t.receiptId-1];ok(r?.method==='eth_getCode'&&r.params[0].toLowerCase()===t.token.address&&r.params[1]===head.hash&&typeof r.result==='string','token_code_provenance');priorCode.set(t.token.address,r.result);
}
ok(tokens[0].symbol==='USDC'&&tokens[1].symbol==='USDbC'&&tokens.every(t=>t.decimals===6)&&new Set(tokens.map(t=>t.address)).size===2&&slots.length===8&&new Set(slots.map(s=>s.poolAddress)).size===8&&slots.every((s,i)=>s.index===i+4&&s.status==='new_nonzero_lookup_observed'),'fixed_scope');
const abi=new Interface(['function decimals() view returns(uint8)','function balanceOf(address) view returns(uint256)']);
const tag='0x'+BigInt(head.number).toString(16),header={method:'eth_getBlockByNumber',params:[tag,false]};
const view=(token,fn,args=[])=>({method:'eth_call',params:[{to:getAddress(token.address),data:abi.encodeFunctionData(fn,args)},head.hash],token:token.address,fn});
const schedule=[{method:'eth_chainId',params:[],role:'chain'},{...header,role:'pre_header'},
 ...tokens.flatMap(t=>[{method:'eth_getCode',params:[getAddress(t.address),head.hash],role:'token_runtime',token:t.address},{...view(t,'decimals'),role:'token_precision'}]),
 ...slots.flatMap(s=>tokens.map(t=>({...view(t,'balanceOf',[s.poolAddress]),role:'holding',index:s.index,lookupAddress:s.poolAddress}))),
 {...header,role:'post_header'}];
const limits={maxOriginReads:23,minimumObservedPaceMs:520,waitMs:525,timeoutMs:12000,maxResponseBytes:600000,maxJournalBytes:8*1024*1024,retries:0},minimum='10000000';
ok(schedule.length===limits.maxOriginReads,'read_budget');
export function declaration(){return copy({schemaVersion:1,profileId:'curve-ng-continuation-token-holdings-v1',sourceType:'offline_declaration',chainId:8453,head,pins,sourceSHA256:sha(readFileSync(new URL(import.meta.url))),
 tokens,slots,priorOriginalSlots:8,lookupSlots:8,minimumRawUnitsPerToken:minimum,schedule,limits,sourceBytecodeEquivalence:false,registryMembershipVerified:false,poolRuntimeVerified:false,
 reservesVerified:false,usableLiquidityInferred:false,quoteAttempted:false,currentVerified:false,networkAllowed:false,executable:false});}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const decode=(fn,x)=>{ok(typeof x==='string'&&/^0x[a-f0-9]{64}$/i.test(x),'invalid_abi');const v=abi.decodeFunctionResult(fn,x);ok(abi.encodeFunctionResult(fn,v).toLowerCase()===x.toLowerCase(),'noncanonical_abi');return String(v[0]);};
const safeErrors=new Set(['transport_error','http_error','body_read_error','response_too_large','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','provider_envelope_error','unknown_result']);
export function validateJournal(lines){
 ok(Array.isArray(lines)&&lines.length<=schedule.length,'journal_budget');
 const rows=slots.map(s=>({index:s.index,lookupAddress:s.poolAddress,status:'not_attempted',holdings:tokens.map(t=>({token:t.address,symbol:t.symbol,units:null,status:'not_attempted',receiptJournalId:null})),
   resourceTriage:'withheld_no_canonical_recheck',registryMembershipVerified:false,reservesVerified:false,usableLiquidityInferred:false,quoteAttempted:false,executable:false}));
 let failure=null,chain=false,pre=false,post=false,journalBytes=0;
 for(const [i,r] of lines.entries()){
  const s=schedule[i];ok(!failure,'receipt_after_failure');
  ok(r&&r.id===i+1&&r.method===s.method&&eq(r.params,s.params)&&Object.keys(r).every(k=>['id','method','params','startedAt','finishedAt','result','error'].includes(k)),'receipt_scope');
  const start=Date.parse(r.startedAt),finish=Date.parse(r.finishedAt);ok(Number.isFinite(start)&&Number.isFinite(finish)&&finish>=start&&(!i||start-Date.parse(lines[i-1].finishedAt)>=520),'receipt_pace');
  journalBytes+=Buffer.byteLength(JSON.stringify(r)+'\n');ok(journalBytes<=limits.maxJournalBytes,'journal_size');
  const row=s.role==='holding'?rows[s.index-4]:null,holding=row?.holdings.find(t=>t.token===s.token);
  if(holding){row.status='incomplete';holding.status='unknown';holding.receiptJournalId=r.id;}
  if(Object.hasOwn(r,'error')){ok(safeErrors.has(r.error)&&!Object.hasOwn(r,'result'),'unsafe_error');failure=r.error;continue;}
  try{
   ok(Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=limits.maxResponseBytes,'response_invalid');
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');chain=true;}
   else if(s.role.endsWith('_header')){ok(eq(normalizeHead(r.result),head)&&reconstructHeaderHash(r.result)===head.hash,'header_mismatch');if(s.role==='pre_header')pre=true;else post=true;}
   else if(s.role==='token_runtime')ok(typeof r.result==='string'&&r.result===priorCode.get(s.token),'token_runtime_changed');
   else if(s.role==='token_precision')ok(decode(s.fn,r.result)==='6','precision_changed');
   else{holding.units=decode(s.fn,r.result);holding.status='raw_holding_observed';}
  }catch(e){failure=/^[a-z_]+$/.test(e?.message)?e.message:'validation_error';}
 }
 const complete=!failure&&lines.length===23&&chain&&pre&&post;
 for(const r of rows){
  if(complete){ok(r.holdings.every(h=>h.units!==null&&h.status==='raw_holding_observed'),'missing_holding');
   r.status='raw_holdings_observed';r.resourceTriage=r.holdings.every(h=>BigInt(h.units)>=BigInt(minimum))?'minimum_holdings_met_requires_identity_review':'below_minimum_nominal_holding_threshold';}
  else if(r.holdings.some(h=>h.units!==null)){r.status='withheld_no_canonical_recheck';for(const h of r.holdings)if(h.units!==null)h.status='withheld_no_canonical_recheck';}
 }
 const count=s=>rows.filter(r=>r.resourceTriage===s).length;
 return {schemaVersion:1,sourceType:'offline_journal_projection',declarationSHA256:sha(declarationBytes()),head,status:complete?'complete_holding_projection':'partial_or_unavailable',failure,
 requests:lines.length,canonicalRecheckMatched:complete,minimumRawUnitsPerToken:minimum,rows,coverage:{plannedAddresses:8,plannedHoldingReads:16,observedAddresses:rows.filter(r=>r.status==='raw_holdings_observed').length,
 minimumHoldingsMet:count('minimum_holdings_met_requires_identity_review'),belowMinimum:count('below_minimum_nominal_holding_threshold'),withheld:count('withheld_no_canonical_recheck')},
 registryMembershipVerified:false,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,reservesVerified:false,usableLiquidityInferred:false,quoteAttempted:false,currentVerified:false,networkAllowed:false,executable:false};
}
