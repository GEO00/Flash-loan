// Offline fixed continuation. No transport, arbitrary target, quote or chain write.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Interface,getAddress,ZeroAddress} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {replayEvidence as replayA} from './curve-ng-registry-discovery.mjs';
import {readVerifiedEvidence as readB2} from './curve-ng-stage-b2-runner.mjs';
const dir=new URL('../docs/evidence/',import.meta.url);
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)},copy=structuredClone;
const pins=Object.freeze({
 'base-2026-12-31-curve-ng-registry-discovery-declaration.json':'647b958c76e3b9860ed39a0c3f88adc9490b6fcad78e541de626caf6ad524788',
 'base-2026-12-31-curve-ng-registry-discovery-result.json.gz':'585463739966a0e4aa3ca872f728174761bbad4cd6d4943a04bbf26ebd72eec8',
 'base-2026-12-31-curve-ng-registry-discovery-journal.jsonl.gz':'f3a0d37aaebc163f0ceeb9e0eb0596b0420be20d67bc7668883295217c50c4ba',
 'base-2026-12-31-curve-ng-stage-b2-result.json.gz':'a77a98f0d48e710433829d7630fece864bb120d50aaeb883962dc0c4ac77859a',
 'base-2026-12-31-curve-ng-stage-b2-journal.jsonl.gz':'007bea07eecf8f17822a6165be70537e1f3e5630e968b73f942ebcffaa7ed9d3'
});
const rawPins=Object.freeze({
 'base-2026-12-31-curve-ng-registry-discovery-result.json.gz':'fb32752b92267ab08b14e7fab7cfa20831c6f4bd0ab0ad22c389c4468b82987d',
 'base-2026-12-31-curve-ng-registry-discovery-journal.jsonl.gz':'30d74de03dfc1a172be0f76d2bf8886ba3302204a20adbd67225bc41f1bc304e',
 'base-2026-12-31-curve-ng-stage-b2-result.json.gz':'8365a41e814be989fdb2df1b31c3840f1b5aa4800f9bba32fbed4d3f45a4513a',
 'base-2026-12-31-curve-ng-stage-b2-journal.jsonl.gz':'a94f0d03e34d611b2014f2abc48432e1a560abac219047362882c1a610d46c17'
});
function read(name){let b=readFileSync(new URL(name,dir));ok(b.length<=8*1024*1024&&sha(b)===pins[name],'prior_digest');if(name.endsWith('.gz')){b=gunzipSync(b,{maxOutputLength:8*1024*1024});ok(sha(b)===rawPins[name],'prior_raw_digest');}return b;}
const A='base-2026-12-31-curve-ng-registry-discovery-',B='base-2026-12-31-curve-ng-stage-b2-';
const ad=JSON.parse(read(A+'declaration.json')),a=JSON.parse(read(A+'result.json.gz'));
await replayA(a,read(A+'journal.jsonl.gz').toString('utf8').trimEnd().split('\n').map(JSON.parse));
read(B+'result.json.gz');read(B+'journal.jsonl.gz');
const b=readB2(new URL(B+'result.json.gz',dir),pins[B+'result.json.gz'],new URL(B+'journal.jsonl.gz',dir),pins[B+'journal.jsonl.gz']);
ok(a.sourceType==='historical_exact_hash_registry_discovery'&&a.status==='observed_registry_only'&&a.canonicalRecheckMatched&&a.slots.length===8&&
 b.sourceType==='historical_exact_hash_reserve_configuration_observation'&&b.status==='observed_reserve_configuration_only'&&b.canonicalRecheckMatched&&b.rows.length===8&&eq(a.head,b.head)&&b.quoteAttempted===false,'prior_scope');
const head=a.head,roles=ad.contracts,pair='USDC/USDbC',tokens=ad.tokens.filter(t=>['USDC','USDbC'].includes(t.symbol));
ok(tokens.length===2&&tokens.every(t=>t.decimals===6),'precision');
const priorRows=a.slots.map((s,i)=>{
 const v=b.rows[i];ok(v&&v.pair===s.pair&&v.index===s.index&&v.poolAddress===s.poolAddress,'prior_row_mismatch');
 const accounting=v.accounting??[];
 if(s.pair===pair){
  ok(v.scheduled&&accounting.length===2&&accounting.every(x=>x.classification==='observed_equal'&&BigInt(x.observedTokenHolding)<10000000n),'dust_scope');
 }else ok(!v.scheduled&&v.status==='withheld_nonstandard_asset_type','excluded_scope');
 return {pair:s.pair,index:s.index,poolAddress:s.poolAddress,registryStatus:s.status,b1Status:v.b1Status,b2Status:v.status,
  observedHoldings:accounting.map(x=>({token:x.coin,units:x.observedTokenHolding})),resourceTriage:s.pair===pair?'below_minimum_nominal_size_holdings':'withheld_nonstandard_asset_type',quoteAttempted:false,executable:false};
});
const prior=new Map(priorRows.map(r=>[r.poolAddress,r]));
ok(prior.size===8,'duplicate_prior_address');
const abi=new Interface(['function find_pool_for_coins(address,address,uint256) view returns(address)','function views_implementation() view returns(address)','function math_implementation() view returns(address)']);
const tag='0x'+BigInt(head.number).toString(16),header={method:'eth_getBlockByNumber',params:[tag,false]};
const view=(fn,args=[])=>({method:'eth_call',params:[{to:getAddress(roles.factory),data:abi.encodeFunctionData(fn,args)},head.hash],fn});
const schedule=[
 {method:'eth_chainId',params:[],role:'chain'},{...header,role:'pre_header'},
 ...Object.entries(roles).map(([contractRole,address])=>({method:'eth_getCode',params:[getAddress(address),head.hash],role:'role_runtime',contractRole,address})),
 ...['views','math'].map(contractRole=>({...view(contractRole+'_implementation'),role:'pointer',contractRole,address:roles[contractRole]})),
 ...Array.from({length:8},(_,i)=>({...view('find_pool_for_coins',[tokens[0].address,tokens[1].address,i+4]),role:'lookup',index:i+4,pair})),
 {...header,role:'post_header'}
];
const limits=Object.freeze({maxOriginReads:18,minimumObservedPaceMs:520,waitMs:525,timeoutMs:12000,maxResponseBytes:600000,maxJournalBytes:8*1024*1024,retries:0});
ok(schedule.length===limits.maxOriginReads,'budget');
export function declaration(){return copy({schemaVersion:1,sourceType:'offline_declaration',profileId:'curve-ng-usdbc-indices4-11-v1',chainId:8453,head,pins,rawPins,
 sourceSHA256:sha(readFileSync(new URL(import.meta.url))),roles,tokens,priorRows,priorSlotCount:8,newSlotCount:8,pair,indexStart:4,indexEnd:11,schedule,limits,
 registryExhaustive:false,sourceBytecodeEquivalence:false,currentVerified:false,quoteAttempted:false,networkAllowed:false,executable:false});}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const roleCode=new Map(a.journal.filter(r=>r.method==='eth_getCode').map(r=>[r.params[0].toLowerCase(),r.result]));
const decode=(fn,r)=>{ok(typeof r==='string'&&/^0x[a-f0-9]{64}$/i.test(r),'invalid_abi');const v=abi.decodeFunctionResult(fn,r);ok(abi.encodeFunctionResult(fn,v).toLowerCase()===r.toLowerCase(),'noncanonical_abi');return v[0].toLowerCase();};
const safeError=new Set(['transport_error','http_error','body_read_error','response_too_large','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','provider_envelope_error','unknown_result']);
// A pure result projection is never an actual acquisition declaration.
export function validateJournal(lines){
 ok(Array.isArray(lines)&&lines.length<=schedule.length,'journal_budget');
 const rows=Array.from({length:8},(_,i)=>({pair,index:i+4,status:'not_attempted',poolAddress:null,duplicateScope:null,receiptJournalId:null}));
 const seen=new Map();let chainVerified=false,preHeaderMatched=false,postHeaderMatched=false,failure=null,bytes=0;
 for(const [i,r] of lines.entries()){
  const s=schedule[i];ok(!failure,'receipt_after_failure');
  ok(r&&r.id===i+1&&r.method===s.method&&eq(r.params,s.params)&&Object.keys(r).every(k=>['id','method','params','startedAt','finishedAt','result','error'].includes(k)),'receipt_scope');
  const start=Date.parse(r.startedAt),finish=Date.parse(r.finishedAt);ok(Number.isFinite(start)&&Number.isFinite(finish)&&finish>=start&&(!i||start-Date.parse(lines[i-1].finishedAt)>=520),'receipt_pace');
  bytes+=Buffer.byteLength(JSON.stringify(r)+'\n');ok(bytes<=limits.maxJournalBytes,'journal_size');
  const row=s.role==='lookup'?rows[s.index-4]:null;if(row){row.status='unknown';row.receiptJournalId=r.id;}
  if(Object.hasOwn(r,'error')){ok(safeError.has(r.error)&&!Object.hasOwn(r,'result'),'unsafe_error');failure=r.error;continue;}
  try{
   ok(Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=limits.maxResponseBytes,'response_invalid');
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');chainVerified=true;}
   else if(s.role.endsWith('_header')){ok(eq(normalizeHead(r.result),head)&&reconstructHeaderHash(r.result)===head.hash,'header_mismatch');if(s.role==='pre_header')preHeaderMatched=true;else postHeaderMatched=true;}
   else if(s.role==='role_runtime')ok(typeof r.result==='string'&&r.result===roleCode.get(s.address),'runtime_changed');
   else if(s.role==='pointer')ok(decode(s.fn,r.result)===s.address,'pointer_changed');
   else{
    const address=decode(s.fn,r.result);
    if(address===ZeroAddress){row.status='zero_lookup_observed';row.poolAddress=null;continue;}
    row.poolAddress=address;const old=prior.get(address),existing=seen.get(address);
    if(old){row.status='duplicate_prior_lookup_observed';row.duplicateScope={pair:old.pair,index:old.index};}
    else if(existing){row.status='duplicate_continuation_lookup_observed';row.duplicateScope={pair,index:existing.index};}
    else {row.status='new_nonzero_lookup_observed';seen.set(address,row);}
   }
  }catch(e){failure=/^[a-z_]+$/.test(e?.message)?e.message:'validation_error';}
 }
 const complete=!failure&&lines.length===18&&chainVerified&&preHeaderMatched&&postHeaderMatched;
 if(!complete)for(const r of rows)if(['new_nonzero_lookup_observed','duplicate_prior_lookup_observed','duplicate_continuation_lookup_observed','zero_lookup_observed'].includes(r.status))r.status='withheld_no_canonical_recheck';
 const count=status=>rows.filter(r=>r.status===status).length;
 return {schemaVersion:1,sourceType:'offline_journal_projection',declarationSHA256:sha(declarationBytes()),head,status:complete?'complete_lookup_projection':'partial_or_unavailable',failure,
  requests:lines.length,canonicalRecheckMatched:complete,priorRows:copy(priorRows),newRows:rows,
  coverage:{priorSlots:priorRows.length,newSlots:rows.length,newUniqueNonzero:count('new_nonzero_lookup_observed'),duplicatePrior:count('duplicate_prior_lookup_observed'),
   duplicateContinuation:count('duplicate_continuation_lookup_observed'),zero:count('zero_lookup_observed'),unknown:count('unknown'),notAttempted:count('not_attempted'),withheld:count('withheld_no_canonical_recheck')},
  registryExhaustive:false,registryMembershipVerified:false,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,networkAllowed:false,executable:false};
}
