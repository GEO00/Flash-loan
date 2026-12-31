// Offline, immutable Stage B1 declaration and receipt validator. No transport.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface,getAddress,keccak256,ZeroAddress} from 'ethers';
import {replayEvidence as replayA} from './curve-ng-registry-discovery.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,r)=>{if(!v)throw Error(r)},lo=x=>String(x).toLowerCase(),copy=structuredClone;
const sourceDir=new URL('../docs/evidence/',import.meta.url);
const pins=Object.freeze({result:'585463739966a0e4aa3ca872f728174761bbad4cd6d4943a04bbf26ebd72eec8',journal:'f3a0d37aaebc163f0ceeb9e0eb0596b0420be20d67bc7668883295217c50c4ba',declaration:'647b958c76e3b9860ed39a0c3f88adc9490b6fcad78e541de626caf6ad524788'});
const prefix='base-2026-12-31-curve-ng-registry-discovery-';
function pin(f,d,gzip=false){const b=readFileSync(new URL(prefix+f,sourceDir));ok(sha(b)===d,'source_pin_mismatch');return gzip?gunzipSync(b,{maxOutputLength:8*1024*1024}):b;}
const A=JSON.parse(pin('result.json.gz',pins.result,true)), AD=JSON.parse(pin('declaration.json',pins.declaration));
const AJ=pin('journal.jsonl.gz',pins.journal,true).toString('utf8').trimEnd().split('\n').map(JSON.parse);
await replayA(A,AJ);ok(A.status==='observed_registry_only'&&A.canonicalRecheckMatched&&A.counts.uniqueNonzeroAddresses===8&&A.counts.nonzeroSlots===8&&A.declarationSHA256===pins.declaration&&A.sourceType==='historical_exact_hash_registry_discovery','prior_scope_invalid');
const head=A.head,roles=AD.contracts,tokens=AD.tokens,slots=A.slots,tag='0x'+BigInt(head.number).toString(16);
const known=new Map(tokens.map(t=>[t.address,t.decimals]));
export const B1_ABI=new Interface([
 'function views_implementation() view returns(address)','function math_implementation() view returns(address)','function decimals() view returns(uint8)',
 'function find_pool_for_coins(address,address,uint256) view returns(address)',
 'function get_base_pool(address) view returns(address)','function get_n_coins(address) view returns(uint256)','function get_coins(address) view returns(address[])','function get_decimals(address) view returns(uint256[])','function get_implementation_address(address) view returns(address)','function is_meta(address) view returns(bool)','function get_pool_asset_types(address) view returns(uint8[])','function get_coin_indices(address,address,address) view returns(int128,int128,bool)'
]);
const headers={method:'eth_getBlockByNumber',params:[tag,false]},view=(to,fn,args=[])=>({method:'eth_call',params:[{to:getAddress(to),data:B1_ABI.encodeFunctionData(fn,args)},head.hash],fn});
const runtime=(address,extra)=>({method:'eth_getCode',params:[getAddress(address),head.hash],address,...extra});
const metadata=['get_base_pool','get_n_coins','get_coins','get_decimals','get_implementation_address','is_meta','get_pool_asset_types'];
const schedule=[
 {method:'eth_chainId',params:[],role:'chain'},{...headers,role:'pre_header'},
 ...Object.entries(roles).map(([contractRole,address])=>runtime(address,{role:'role_runtime',contractRole})),
 ...['views','math'].map(contractRole=>({...view(roles.factory,contractRole+'_implementation'),role:'factory_pointer',contractRole,address:roles[contractRole]})),
 ...tokens.map(token=>({...view(token.address,'decimals'),role:'precision',token})),
 ...slots.flatMap((slot,row)=>[runtime(slot.poolAddress,{role:'pool_runtime',row}),
  {...view(roles.factory,'find_pool_for_coins',[slot.token0,slot.token1,slot.index]),role:'lookup_recheck',row},
  ...metadata.map(fn=>({...view(roles.factory,fn,[slot.poolAddress]),role:'metadata',row})),
  ...[[slot.token0,slot.token1],[slot.token1,slot.token0]].map((ts,direction)=>({...view(roles.factory,'get_coin_indices',[slot.poolAddress,...ts]),role:'indices',direction,row}))
 ]),{...headers,role:'post_header'}
];
ok(schedule.length===101,'read_budget_mismatch');
export function declaration(){return copy({schemaVersion:1,profileId:'curve-ng-stage-b1-registry-identity-v1',mode:'offline_manifest_no_transport',chainId:8453,head,sourceSHA256:pins,slots,contracts:roles,tokens,bounds:{maxOriginReads:101,minPaceMs:520,plannedWaitMs:525,maxResponseBytes:600000,timeoutMs:12000,retries:0},schedule,sourceBytecodeEquivalence:false,quoteAttempted:false,networkAllowed:false,currentVerified:false,executable:false});}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const scalar=x=>typeof x==='bigint'?x.toString():typeof x==='string'?lo(x):x;
function decode(fn,raw){ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=1200002,'invalid_abi');const r=B1_ABI.decodeFunctionResult(fn,raw);ok(lo(B1_ABI.encodeFunctionResult(fn,r))===lo(raw),'noncanonical_abi');return fn==='get_coin_indices'?Array.from(r,scalar):Array.isArray(r[0])?Array.from(r[0],scalar):scalar(r[0]);}
const uint=(x,max)=>typeof x==='string'&&/^\d+$/.test(x)&&BigInt(x)<=BigInt(max);
const addr=x=>/^0x[0-9a-f]{40}$/.test(x)&&x!==lo(ZeroAddress),arr=x=>Array.isArray(x)&&x.length<=8;
function qualify(row){
 const v=row.values,why=[],n=uint(v.get_n_coins,8)?Number(v.get_n_coins):0;
 if(n<2)why.push('coin_count_invalid');
 const coins=v.get_coins,dec=v.get_decimals,assets=v.get_pool_asset_types,meta=v.is_meta;
 if(!arr(coins)||coins.length!==n||!coins.every(addr)||new Set(coins).size!==n)why.push('coin_identity_invalid');
 if(typeof meta!=='boolean'||typeof v.get_base_pool!=='string'||((v.get_base_pool!==lo(ZeroAddress))!==meta))why.push('meta_base_conflict');
 if(meta===true)why.push('metapool_withheld');
 if(v.get_implementation_address!==roles.plainImplementation)why.push('unreviewed_plain_blueprint');
 if(!v.runtimeKeccak256)why.push('pool_runtime_unavailable');
 if(!arr(dec)||dec.length!==n||!dec.every(d=>uint(d,18)))why.push('precision_shape_or_range');
 if(!arr(assets)||assets.length!==n||!assets.every(d=>d==='0'))why.push('asset_types_unknown_or_nonstandard');
 if(arr(coins)&&arr(dec)){
  if(!coins.every((a,i)=>known.has(a)&&String(known.get(a))===dec[i]))why.push('unreviewed_coin_or_precision_mismatch');
  const i=coins.indexOf(row.token0),j=coins.indexOf(row.token1),f=v.indices0,b=v.indices1;
  // Factory source returns true for plain route too. Check explicit ordered
  // token addresses and reverse indices; don't infer underlying from bool.
  if(i<0||j<0||i===j||!same(f?.slice(0,2),[String(i),String(j)])||!same(b?.slice(0,2),[String(j),String(i)])||typeof f?.[2]!=='boolean'||typeof b?.[2]!=='boolean'||f[2]!==b[2])why.push('ordered_indices_not_reconciled');
 }
 if(v.lookup!==row.poolAddress)why.push('registry_lookup_mismatch');
 return {...row,status:why.length?'withheld_identity_or_asset_scope':'plain_identity_observed_requires_reserve_and_source_review',reasonCodes:why,reservesVerified:false,consumedInputVerified:false,sourceBytecodeEquivalent:false,candidateEligible:false,executable:false};
}
// Only accepts a sequential complete/terminated journal. "execution_reverted"
// is an explicit EVM revert classification, never a generic provider error.
// Only factory asset_types and indices on already identified metapools may
// be recorded unavailable without stopping. No retry/fallback or substitute.
export function validateSyntheticJournal(lines){
 ok(Array.isArray(lines)&&lines.length<=schedule.length,'invalid_journal_length');
 const rows=slots.map(s=>({...s,status:'not_attempted',values:{},receiptIds:[],unavailableFields:[],reservesVerified:false,consumedInputVerified:false,sourceBytecodeEquivalent:false,candidateEligible:false,executable:false}));
 let failure=null,complete=false,pre=false,post=false;
 for(let k=0;k<lines.length;k++){
  ok(!failure,'receipt_after_failure');const s=schedule[k],r=lines[k],row=s.row===undefined?null:rows[s.row];
  ok(r&&r.id===k+1&&r.method===s.method&&same(r.params,s.params),'receipt_scope_mismatch');
  const started=Date.parse(r.startedAt),finished=Date.parse(r.finishedAt);
  ok(Number.isFinite(started)&&Number.isFinite(finished)&&finished>=started&&(!k||started-Date.parse(lines[k-1].finishedAt)>=520),'receipt_time_or_pace');
  if(row){row.status='observing';row.receiptIds.push(r.id);}
  try{
   if(r.error!==undefined){
    ok(!Object.hasOwn(r,'result'),'ambiguous_error_result');
    if(r.error==='execution_reverted'&&row?.values.is_meta===true&&(s.fn==='get_pool_asset_types'||s.role==='indices')){row.unavailableFields.push(s.fn+(s.direction??''));continue;}
    throw Error('receipt_unavailable');
   }
   ok(Object.hasOwn(r,'result'),'receipt_unavailable');
   if(s.role==='chain')ok(r.result==='0x2105','wrong_chain');
   else if(s.role.endsWith('_header')){ok(same(normalizeHead(r.result),head)&&reconstructHeaderHash(r.result)===head.hash,'header_mismatch');if(s.role==='pre_header')pre=true;else post=true;}
   else if(s.role.endsWith('_runtime')){
    ok(typeof r.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.result)&&r.result.length<=1200002,'invalid_runtime');const h=keccak256(r.result);
    if(row)row.values.runtimeKeccak256=h;else ok(h===A.runtimes.find(x=>x.role===s.contractRole).observedRuntimeKeccak256,'role_runtime_changed');
   }else{
    const v=decode(s.fn,r.result);
    if(s.role==='precision')ok(v===String(s.token.decimals),'precision_changed');
    else if(s.role==='factory_pointer')ok(v===s.address,'pointer_changed');
    else if(s.role==='lookup_recheck'){ok(v===row.poolAddress,'lookup_changed');row.values.lookup=v;}
    else if(s.role==='metadata')row.values[s.fn]=v;
    else if(s.role==='indices')row.values['indices'+s.direction]=v;
   }
  }catch(e){failure={id:r.id,reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'abi_or_validation_failed'};}
 }
 complete=lines.length===101&&!failure&&pre&&post;
 return {status:complete?'synthetic_identity_review_complete':'synthetic_partial_or_unavailable',rows:rows.map(r=>r.status==='not_attempted'?r:complete?qualify(r):{...r,status:'withheld_incomplete_canonical_cohort',candidateEligible:false,executable:false}),failure,attemptedReads:lines.length,canonicalRecheckMatched:complete,sourceType:'synthetic_receipt_fixture_only',networkAllowed:false,currentVerified:false,quoteAttempted:false,executable:false};
}
