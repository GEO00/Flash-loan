// Bounded read-only origin runner. Never auto-run on import; explicit frozen
// declaration CLI authorization required. No quotes, wallet or writes to chain.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {keccak256} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readVerifiedEvidence as readB1} from './curve-ng-stage-b1-runner.mjs';
import {declaration as plan,declarationBytes as planBytes,B2_ABI} from './curve-ng-stage-b2-plan.mjs';
const SHA=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(a,r)=>{if(!a)throw Error(r)},copy=structuredClone;
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-stage-b2-';
const expectedPlan='1a306b69ea7fd1f050c5ebc06b8ad71f64c17033494b95d94c437545e0d4c343',expectedSource='ebe9df183e6dcb1a163438229e063bfc964a011f0c10a59af37ba68d2f2f5d4e';
ok(SHA(planBytes())===expectedPlan&&readFileSync(new URL(prefix+'declaration.json',dir)).equals(planBytes())&&SHA(readFileSync(new URL('./curve-ng-stage-b2-plan.mjs',import.meta.url)))===expectedSource,'plan_pin_mismatch');
const P=plan(),schedule=P.schedule,limits=Object.freeze({maxOriginReads:74,waitMs:525,minPaceMs:520,timeoutMs:12000,maxResponseBytes:600000,maxJournalBytes:64*1024*1024,maxArchiveBytes:64*1024*1024,retries:0});
export function declaration(){return {schemaVersion:1,profileId:'curve-ng-stage-b2-origin-once-v1',chainId:8453,head:P.head,planSHA256:expectedPlan,planSourceSHA256:expectedSource,runnerSourceSHA256:SHA(readFileSync(new URL(import.meta.url))),b1Pins:P.b1Pins,slots:copy(P.slots),limits:copy(limits),schedule:copy(schedule),reserveObservationOnly:true,networkAllowed:false,currentVerified:false,quoteAttempted:false,executable:false};}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const codes=new Set(['transport_error','http_error','body_read_error','response_too_large','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','provider_envelope_error','unknown_result']);
function safeReply(s,o){
 if(o&&Object.hasOwn(o,'error')){
  ok(codes.has(o.error)&&!Object.hasOwn(o,'result')&&!Object.hasOwn(o,'providerError'),'invalid_safe_error');
  return {error:o.error};
 }
 ok(o&&Object.hasOwn(o,'result'),'unknown_result');return {result:copy(o.result)};
}

const b1prefix='base-2026-12-31-curve-ng-stage-b1-';
const b1=readB1(new URL(b1prefix+'result.json.gz',dir),P.b1Pins.result,new URL(b1prefix+'journal.jsonl.gz',dir),P.b1Pins.journal);
const priorRuntime=new Map(b1.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),keccak256(r.result)]));
function decode(fn,raw){
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=1200002,'invalid_abi');
 const r=B2_ABI.decodeFunctionResult(fn,raw);
 ok(B2_ABI.encodeFunctionResult(fn,r).toLowerCase()===raw.toLowerCase(),'noncanonical_abi');
 const conv=x=>typeof x==='bigint'?x.toString():String(x).toLowerCase();
 return fn==='get_fees(address)'?Array.from(r,conv):Array.isArray(r[0])?Array.from(r[0],conv):conv(r[0]);
}
const isUInt=x=>typeof x==='string'&&/^\d+$/.test(x)&&BigInt(x)<2n**256n;
function finalize(row){
 const v=row.values,reasons=[];
 const p=v['get_balances()'],f=v.factoryBalances,admin=v.factoryAdminBalances,hold=v.tokenHoldings,rates=v['stored_rates()'],fees=v.factoryFees,rawFee=v['fee()'],rawAdmin=v['admin_fee()'],offpeg=v['offpeg_fee_multiplier()'],amp=v['A_precise()'];
 if(!same(p,f))reasons.push('factory_pool_balance_conflict');
 if(!same(fees,[rawFee,rawAdmin]))reasons.push('factory_pool_fee_conflict');
 if(!rates.every(x=>x===String(10n**30n)))reasons.push('standard_rate_multiplier_conflict');
 // These are source-derived bounds, not A suitability or a fee quote.
 if(BigInt(rawFee)>5000000000n||BigInt(rawAdmin)!==5000000000n||BigInt(offpeg)*BigInt(rawFee)>5000000000n*10000000000n)reasons.push('source_fee_configuration_conflict');
 const accounting=p.map((balance,index)=>{
  const accounted=BigInt(balance)+BigInt(admin[index]),observed=BigInt(hold[index]),difference=observed-accounted;
  if(accounted>=2n**256n)reasons.push('accounting_uint256_overflow');
  if(difference<0n)reasons.push('raw_holding_below_reported_accounted_balance');
  return {coin:row.tokenOrder[index],reportedPoolBalance:balance,reportedAdminBalance:admin[index],observedTokenHolding:hold[index],reportedAccountedSum:accounted.toString(),observedMinusReportedAccounted:difference.toString(),classification:difference<0n?'deficit_conflict':difference===0n?'observed_equal':'unallocated_difference',usableLiquidityInferred:null};
 });
 return {...row,status:reasons.length?'withheld_observation_conflict':'reserve_configuration_getters_observed_requires_source_review',reasonCodes:[...new Set(reasons)],accounting,zeroPoolBalanceObserved:p.includes('0'),amplificationAssessment:null,rateEligibility:null,sourceBytecodeEquivalent:false,reservesVerified:false,consumedInputVerified:false,candidateEligible:false,executable:false};
}
export function validateJournal(lines){
 ok(Array.isArray(lines)&&lines.length<=schedule.length,'invalid_journal_length');
 const rows=P.slots.map(s=>({...copy(s),status:s.scheduled?'not_attempted':'withheld_nonstandard_asset_type',values:{},receiptIds:[],reservesVerified:false,consumedInputVerified:false,candidateEligible:false,executable:false}));
 const tokenRuntimeObservations=[];let failure=null,pre=false,post=false;
 for(const [i,r] of lines.entries()){
  ok(!failure,'receipt_after_failure');const s=schedule[i],row=s.row===undefined?null:rows[s.row];
  ok(r&&r.id===i+1&&r.method===s.method&&same(r.params,s.params),'receipt_scope_mismatch');
  const start=Date.parse(r.startedAt),end=Date.parse(r.finishedAt);ok(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&(!i||start-Date.parse(lines[i-1].finishedAt)>=520),'receipt_time_or_pace');
  if(row){row.status='observing';row.receiptIds.push(r.id);}
  try{
   ok(!Object.hasOwn(r,'error')&&Object.hasOwn(r,'result'),'receipt_unavailable');
   if(s.role==='chain')ok(r.result==='0x2105','wrong_chain');
   else if(s.role.endsWith('_header')){ok(same(normalizeHead(r.result),P.head)&&reconstructHeaderHash(r.result)===P.head.hash,'header_mismatch');if(s.role==='pre_header')pre=true;else post=true;}
   else if(s.method==='eth_getCode'){
    ok(typeof r.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.result)&&r.result.length<=1200002,'invalid_runtime');const h=keccak256(r.result);
    if(s.role==='token_runtime_observation')tokenRuntimeObservations.push({token:s.token,observedRuntimeKeccak256:h,receiptId:r.id,sourceBytecodeEquivalent:false});
    else {ok(h===priorRuntime.get(s.address.toLowerCase())&&(s.role!=='pool_runtime_recheck'||h===s.expectedKeccak256),'runtime_fingerprint_changed');if(row)row.values.runtimeKeccak256=h;}
   }else{
    const v=decode(s.fn,r.result);
    if(s.role==='pointer')ok(v===s.address,'pointer_changed');
    else if(s.role==='token_precision')ok(v===String(s.token.decimals),'precision_changed');
    else if(s.role==='coin_count')ok(v==='2','coin_count_changed');
    else if(s.role==='ordered_coin')ok(v===s.address,'ordered_coin_changed');
    else if(s.role==='pool_observation'){
     if(s.fn==='get_balances()'||s.fn==='stored_rates()')ok(Array.isArray(v)&&v.length===2&&v.every(isUInt),'invalid_array_shape');
     else ok(isUInt(v),'invalid_uint');
     row.values[s.fn]=v;
    }else if(s.role==='factory_balance_crosscheck'||s.role==='factory_admin_balance_observation'||s.role==='factory_fee_crosscheck'){
     ok(Array.isArray(v)&&v.length===2&&v.every(isUInt),'invalid_array_shape');
     row.values[{factory_balance_crosscheck:'factoryBalances',factory_admin_balance_observation:'factoryAdminBalances',factory_fee_crosscheck:'factoryFees'}[s.role]]=v;
    }else if(s.role==='token_holding_observation'){
     ok(isUInt(v),'invalid_uint');(row.values.tokenHoldings??=[]).push(v);
    }else throw Error('unknown_schedule_role');
   }
  }catch(e){failure={id:r.id,reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'abi_or_validation_failed'};}
 }
 const complete=lines.length===74&&!failure&&pre&&post;
 return {rows:rows.map(r=>!r.scheduled||r.status==='not_attempted'?r:complete?finalize(r):{...r,status:'withheld_incomplete_canonical_cohort'}),failure,canonicalRecheckMatched:complete,tokenRuntimeObservations};
}
function render(lines,fixture,stopReason){
 const p=validateJournal(lines);
 const status=p.canonicalRecheckMatched?'observed_reserve_configuration_only':'partial_or_unavailable';
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_exact_hash_reserve_configuration_observation',declarationSHA256:SHA(declarationBytes()),head:P.head,status:fixture?'synthetic_'+status:status,reserveObservationOnly:true,requests:lines.length,stopReason,canonicalRecheckMatched:p.canonicalRecheckMatched,rows:p.rows,tokenRuntimeObservations:p.tokenRuntimeObservations,failure:p.failure,actualProviderCompletenessProven:false,sourceBytecodeEquivalent:false,reservesVerified:false,consumedInputVerified:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,networkAllowed:false,executable:false,journal:copy(lines)};
}
const wireAuthority=Symbol('cli_only');
export async function acquire(rpc,{fixture=true,authority=null,wait=sleep,now=Date.now,onJournal=()=>{}}={}){
 ok(typeof rpc==='function'&&typeof fixture==='boolean'&&(fixture||authority===wireAuthority),'explicit_fixture_or_cli_mode_required');
 const journal=[];let bytes=0,stopReason=null;
 for(const [i,s] of schedule.entries()){
  if(i)await wait(limits.waitMs);
  const start=now();if(!Number.isSafeInteger(start)||i&&start-Date.parse(journal.at(-1).finishedAt)<limits.minPaceMs){stopReason='pace_or_clock_refused_before_read';break;}
  // Reserve worst-case bounded serialized result before issuing a read.
  if(bytes+limits.maxResponseBytes+10000>limits.maxJournalBytes){stopReason='journal_cap_before_read';break;}
  const row={id:i+1,method:s.method,params:copy(s.params),startedAt:new Date(start).toISOString()};
  try{Object.assign(row,safeReply(s,await rpc({jsonrpc:'2.0',id:row.id,method:s.method,params:copy(s.params)})));}catch{row.error='transport_error';}
  const end=now();ok(Number.isSafeInteger(end)&&end>=start,'clock_invalid_after_read');
  row.finishedAt=new Date(end).toISOString();
  let sz=Buffer.byteLength(JSON.stringify(row)+'\n');if(sz>limits.maxResponseBytes+10000){delete row.result;delete row.providerError;row.error='response_too_large';sz=Buffer.byteLength(JSON.stringify(row)+'\n');}
  journal.push(row);bytes+=sz;onJournal(copy(row));const p=validateJournal(journal);
  if(p.failure){stopReason='mandatory_validation_or_provider_failure';break;}
 }
 return render(journal,fixture,stopReason);
}
// Transport injection only for fixture tests. The CLI constructs this exact
// endpoint transport once, never accepts arbitrary targets/methods.
export function transport(endpoint,{fetchFn=fetch}={}){
 const u=new URL(endpoint);ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'endpoint_not_approved');
 const key=u.pathname.split('/').at(-1);let cursor=0,stopped=false;
 return async req=>{
  const s=schedule[cursor];ok(!stopped&&s&&req.jsonrpc==='2.0'&&req.id===cursor+1&&req.method===s.method&&same(req.params,s.params),'request_scope_mismatch');cursor++;
  const fail=error=>{stopped=true;return {error};};
  let res;try{res=await fetchFn(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(limits.timeoutMs)});}catch{return fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});return fail('http_error');}
  const chunks=[];let n=0;
  try{for await(const part of res.body){n+=part.length;if(n>limits.maxResponseBytes)return fail('response_too_large');chunks.push(part);}}catch{return fail('body_read_error');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));}catch{return fail('invalid_utf8');}
  if(text.includes(key)||text.includes(u.href))return fail('credential_echo_refused');
  let obj;try{obj=JSON.parse(text);}catch{return fail('malformed_json');}
  if(obj?.jsonrpc!=='2.0'||obj.id!==req.id||Object.hasOwn(obj,'result')===Object.hasOwn(obj,'error'))return fail('provider_envelope_error');
  if(Object.hasOwn(obj,'error')){
   return fail('provider_rpc_error');
  }
  return {result:obj.result};
 };
}
export function replayEvidence(a,lines=a.journal){
 ok(a&&['synthetic_transport_fixture','historical_exact_hash_reserve_configuration_observation'].includes(a.sourceType)&&same(lines,a.journal)&&a.declarationSHA256===SHA(declarationBytes())&&lines.length<=limits.maxOriginReads,'archive_scope');
 let bytes=0;
 for(const [i,r] of lines.entries()){
  const s=schedule[i],canonical=Object.hasOwn(r,'error')?safeReply(s,{error:r.error,...(r.providerError?{providerError:r.providerError}:{})}):safeReply(s,{result:r.result});
  ok(same(r,{id:r.id,method:r.method,params:r.params,startedAt:r.startedAt,...canonical,finishedAt:r.finishedAt}),'journal_shape_or_error_provenance');
  bytes+=Buffer.byteLength(JSON.stringify(r)+'\n');ok(bytes<=limits.maxJournalBytes,'journal_cap');
 }
 const p=validateJournal(lines);const reason=p.failure?'mandatory_validation_or_provider_failure':lines.length===74?null:a.stopReason;
 ok(lines.length===74||p.failure||['pace_or_clock_refused_before_read','journal_cap_before_read'].includes(reason),'unexplained_partial');
 const rebuilt=render(lines,a.sourceType==='synthetic_transport_fixture',reason);
 ok(same(rebuilt,a),'archive_replay_mismatch');return rebuilt;
}
export function readVerifiedEvidence(resultPath,resultSHA,journalPath,journalSHA){
 const read=(p,d,max)=>{const b=readFileSync(p);ok(b.length<=max&&SHA(b)===d,'evidence_digest');return gunzipSync(b,{maxOutputLength:max});};
 const a=JSON.parse(read(resultPath,resultSHA,limits.maxArchiveBytes)),lines=read(journalPath,journalSHA,limits.maxJournalBytes).toString('utf8').trimEnd().split('\n').filter(Boolean).map(JSON.parse);
 return replayEvidence(a,lines);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--declaration')process.stdout.write(declarationBytes());
  else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'explicit_frozen_declaration_required');
   const d=readFileSync(new URL(prefix+'runner-declaration.json',dir));ok(SHA(d)===process.argv[3]&&d.equals(declarationBytes()),'declaration_changed');
   const raw=new URL(prefix+'origin-journal.jsonl',dir),f=new URL(prefix+'result.json.gz',dir),j=new URL(prefix+'journal.jsonl.gz',dir);
   ok(!existsSync(raw)&&!existsSync(f)&&!existsSync(j),'output_exists');
   const rpc=transport(process.env.BASE_RPC_URL),fd=openSync(raw,'wx',0o600);let a;
   try{a=await acquire(rpc,{fixture:false,authority:wireAuthority,onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   const lines=readFileSync(raw),b=Buffer.from(JSON.stringify(a,null,2)+'\n');ok(lines.length<=limits.maxJournalBytes&&b.length<=limits.maxArchiveBytes,'archive_cap');
   replayEvidence(a,lines.toString('utf8').trimEnd().split('\n').filter(Boolean).map(JSON.parse));
   writeFileSync(f,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(j,gzipSync(lines),{flag:'wx',mode:0o600});
   console.log(JSON.stringify({status:a.status,requests:a.requests,rows:a.rows.length,sha256:SHA(readFileSync(f)),journalSHA256:SHA(readFileSync(j)),executable:false}));if(a.status!=='observed_reserve_configuration_only')process.exitCode=1;
  }
 }catch{console.error('Bounded Curve reserve observation stopped');process.exitCode=1;}
}
