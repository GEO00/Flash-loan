// Published historical cycle: two end-of-block raw V4 state observations.
// No hooked historical leg is queried. Alternative is not historical execution.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {AbiCoder,Interface,keccak256,toBeHex} from 'ethers';
import {reconstructPublishedHeaderHash,replay as replayCases} from './base-published-arb-cases.mjs';
import {V4_MANAGER,V4_STATE_VIEW,V4_STATE_ABI} from './v4-identity-state.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
export const PREFIX='base-2026-12-31-v4-published-cycle-state-';
export const START='2026-12-31T10:52:00.000Z',END='2026-12-31T11:10:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:43,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const hex=(x,n)=>typeof x==='string'&&new RegExp('^0x[0-9a-f]{'+2*n+'}$','i').test(x);
const hash=x=>hex(x,32)&&!/^0x0{64}$/i.test(x);
const q=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(x);
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...k].sort());
const read=n=>readFileSync(new URL(n,import.meta.url));
const C=AbiCoder.defaultAbiCoder(),ABI=new Interface(['function decimals() view returns(uint8)']);
const ZERO='0x'+'0'.repeat(40),USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',USDT='0xfde4c96c8593536e31f229ea8f37b2ada2699bb2',HOOK='0xf8c3f4243c4d8c02831a718a7978fd869f094300';
const TX='0x009f0869c035769e1eee4ff1651e1949ec6f2054cae7866c916a417a0d407d17';
const KEY_TYPES=['address','address','uint24','int24','address'];
const key=(name,a,b,fee,tickSpacing,hooks,poolId,history)=>{ok(keccak256(C.encode(KEY_TYPES,[a,b,fee,tickSpacing,hooks]))===poolId,'pool_id_mismatch');return Object.freeze({name,currency0:a,currency1:b,fee,tickSpacing,hooks,poolId,history})};
export const KEYS=Object.freeze([
 key('native ETH/USDT 200/4',ZERO,USDT,200,4,ZERO,'0xf400d527c07b3c8d4fcb50069af1fe705b5ce826555004c73ba2376c8c250ff0','historical_calldata_tuple'),
 key('USDC/USDT 20/1',USDC,USDT,20,1,ZERO,'0xd3020570106c58635ff7f549659c4c310409c9a5d698cb826842bc8a39e3ce81','historical_calldata_tuple'),
 key('native ETH/USDC 500/10 hookless alternative',ZERO,USDC,500,10,ZERO,'0x96d4b53a38337a5733179751781178a2613306063c511b78cd02684739288c0a','predeclared_distinct_hookless_alternative')
]);
const EXCLUDED=key('historical native ETH/USDC hooked',ZERO,USDC,500,10,HOOK,'0xd840e12d89a5303b554a76c5915b86cf3d504b41bccd0b8c49190c942ea90a16','historical_hooked_leg_excluded');
const HEADS=Object.freeze({event:Object.freeze({numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',parentHash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',timestampSeconds:'1749054449'}),parent:Object.freeze({numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde'})});
const RUNTIME=Object.freeze({manager_code:Object.freeze({bytes:24009,sha256:'b08ceda0478797f4a64fa9a089a97290411d71ce00131ccf599412210c191868',keccak256:'0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6'}),state_view_code:Object.freeze({bytes:3531,sha256:'bd50437a34de4e1e9536bc7c8495c514b4a3b457ae5f68b1195ce58951c14689',keccak256:'0xbbd5859677ef5491143133e8ed2b8faa0272f6fc2cbae94c53e79cc8c0538545'})});
const PIN={prefix:'base-2026-12-31-published-arb-cases-',manifest:'2256111b4605a7bc4f2de2345f8dae805439b80b62d8e8c67fb74c387d9065c5',rg:'92ec626112d4e0bf31ff47bfc0c9d3b07393a8a23b8a6add88c321c76a32ee0c',rr:'e180f3b080dce8fd8bf0260346472eea5431a0a6eb72752b6c8e5bef8ab6e5eb',jg:'70f41a696d5898720cc6daf7c3a2f1f91cab80d7296f5fee482c2a74126daa94',jr:'21610df22ce8dee4ec5d30d916ce399b54d2dc5e8ad561037d04dfc594daef14'};
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,headerConsensusIndependentlyVerified:false,initializationEventVerified:false,intermediateTransactionStateVerified:false,actualHistoricalRouteRecreated:false,hookedLegQueried:false,tokenBehaviorVerified:false,settledInputVerified:false,usableDepthVerified:false,quoteAttempted:false,profitDetermined:false,executable:false,candidateEligible:false,currentVerified:false});
function prior(){
 const f=n=>read('../docs/evidence/'+PIN.prefix+n),m=f('manifest.json'),z=f('result.json.gz'),jz=f('journal.jsonl.gz');
 ok(sha(m)===PIN.manifest&&sha(z)===PIN.rg&&sha(jz)===PIN.jg,'prior_archive_mismatch');
 const a=gunzipSync(z,{maxOutputLength:LIMITS.maxArchiveBytes}),j=gunzipSync(jz,{maxOutputLength:LIMITS.maxArchiveBytes});
 ok(sha(a)===PIN.rr&&sha(j)===PIN.jr,'prior_archive_mismatch');
 const jr=j.toString().trimEnd().split('\n').map(JSON.parse),r=replayCases(JSON.parse(a),JSON.parse(m),jr);
 ok(r.status==='observed_published_case_receipts_only'&&r.requests===45&&r.failure===null&&r.projection.allHeadersReconciled&&!r.projection.fixture,'prior_unavailable');
 const c=r.projection.caseRows.find(x=>x.publishedCase.caseId==='aft2026-09'),b=r.projection.blocks.find(x=>x.blockHash===HEADS.event.hash);
 ok(c?.receipt.transactionHash===TX&&c.receipt.status==='1'&&c.receipt.blockHash===HEADS.event.hash&&c.receipt.blockNumber===HEADS.event.numberHex&&b?.parentHash===HEADS.parent.hash&&b.timestampSeconds===HEADS.event.timestampSeconds,'prior_case_mismatch');
 const tx=jr.find(x=>x.role==='tx'&&x.result.hash===TX),input=lower(tx.result.input);
 ok(/^0x4d26cdc3[0-9a-f]{1152}$/.test(input),'prior_calldata_mismatch');
 const decoded=C.decode(['tuple(address,address,uint24,int24,address)[]','uint256'],'0x'+input.slice(10));
 ok(lower(C.encode(['tuple(address,address,uint24,int24,address)[]','uint256'],decoded))==='0x'+input.slice(10)&&decoded[0].length===3,'prior_calldata_mismatch');
 const actual=[KEYS[0],KEYS[1],EXCLUDED];for(let i=0;i<3;i++){const k=actual[i],row=decoded[0][i];ok(lower(row[0])===k.currency0&&lower(row[1])===k.currency1&&row[2]===BigInt(k.fee)&&row[3]===BigInt(k.tickSpacing)&&lower(row[4])===k.hooks,'prior_key_mismatch')}
 const logs=c.receipt.logs.filter(l=>l.address===V4_MANAGER&&l.classification.kind==='swap_v4_signature_layout');
 ok(logs.length===3&&eq(logs.map(x=>x.classification.indexedPoolId),actual.map(x=>x.poolId)),'prior_swap_mismatch');
 return {transactionHash:TX,sourceCaseId:c.publishedCase.caseId,calldataSelector:input.slice(0,10),rawInputSHA256:sha(Buffer.from(input.slice(2),'hex')),rawReceiptSwapLogIndexes:logs.map(l=>l.logIndex),historicalKeys:actual};
}
const stateCalls=k=>{
 ok(KEYS.some(x=>eq(x,k))&&k.hooks===ZERO,'key_out_of_scope');
 const b=keccak256(C.encode(['bytes32','uint256'],[k.poolId,6]));
 return [['slot0',V4_STATE_VIEW,'getSlot0',k.poolId],['liquidity',V4_STATE_VIEW,'getLiquidity',k.poolId],['rawSlot0',V4_MANAGER,'extsload',b],['rawLiquidity',V4_MANAGER,'extsload',toBeHex(BigInt.asUintN(256,BigInt(b)+3n),32)]];
};
function steps(){
 const a=[],add=(role,method,params,extra={})=>a.push({id:a.length+1,role,method,params,...extra});
 const h=(role,which)=>add(role,'eth_getBlockByNumber',[HEADS[which].numberHex,false]);
 add('chain','eth_chainId',[]);h('event_pre','event');h('parent_pre','parent');
 for(const headRole of ['parent','event']){
  const at=HEADS[headRole].hash,code=(role,to)=>add(role,'eth_getCode',[to,at],{headRole}),call=(role,to,data,extra={})=>add(role,'eth_call',[{to,data},at],{headRole,...extra});
  code('manager_code',V4_MANAGER);code('state_view_code',V4_STATE_VIEW);code('usdc_code',USDC);code('usdt_code',USDT);
  call('manager_binding',V4_STATE_VIEW,V4_STATE_ABI.encodeFunctionData('poolManager'));
  call('usdc_decimals',USDC,ABI.encodeFunctionData('decimals'));call('usdt_decimals',USDT,ABI.encodeFunctionData('decimals'));
  for(const k of KEYS)for(const [role,to,fn,arg] of stateCalls(k))call(role,to,V4_STATE_ABI.encodeFunctionData(fn,[arg]),{poolId:k.poolId});
 }
 h('event_post','event');h('parent_post','parent');ok(a.length===43,'manifest_count');return a;
}
export function buildManifest(){
 const witness=prior();const source=read('../docs/V4_HOOKLESS_SOURCE_REFERENCE.md');ok(sha(source)==='a281228f7fca43a2eb264baceaf7eba9756be2a77216904de4a3f4f89606f518','source_reference_changed');
 return {schemaVersion:1,profile:'v4_published_cycle_state_v1',source:{priorArchive:{...PIN},managerSourceSHA256:sha(source),observerSHA256:sha(read('./v4-published-cycle-state.mjs')),runnerSHA256:sha(read('./v4-published-cycle-runner.mjs')),stateDecoderSHA256:sha(read('./v4-identity-state.mjs')),tickMathSHA256:sha(read('./v3-local-quote.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:{...LIMITS},heads:structuredClone(HEADS),manager:V4_MANAGER,stateView:V4_STATE_VIEW,tokens:{nativeETH:{address:ZERO,precisionBasis:'protocol_native_unit_18_not_erc20'},USDC:{address:USDC,expectedDecimals:6},USDT:{address:USDT,expectedDecimals:6}},keys:structuredClone(KEYS),excludedHistoricalHookedKey:structuredClone(EXCLUDED),witness,knownRuntime:structuredClone(RUNTIME),requests:steps(),policy:'Two distinct canonical end-of-block states, prior calldata keys independently hashed. Hooked historical leg excluded; third key distinct prospective hookless alternative. No hook calls, quote or actual execution inference.',...FALSE_FLAGS};
}
function strict(abi,fn,raw,words){ok(hex(raw,words*32),'abi_invalid');try{const x=abi.decodeFunctionResult(fn,raw);ok(lower(abi.encodeFunctionResult(fn,x))===lower(raw),'abi_invalid');return x}catch{throw Error('abi_invalid')}}
export function decodeState(k,r){
 ok(KEYS.some(x=>eq(x,k))&&Object.keys(r).length===4,'key_out_of_scope');
 const [sqrt,tick,protocolFee,lpFee]=strict(V4_STATE_ABI,'getSlot0',r.slot0,4),[liq]=strict(V4_STATE_ABI,'getLiquidity',r.liquidity,1),[slot]=strict(V4_STATE_ABI,'extsload',r.rawSlot0,1),[rawLiq]=strict(V4_STATE_ABI,'extsload',r.rawLiquidity,1);
 const x=BigInt(slot),l=BigInt(rawLiq),mask=n=>(1n<<BigInt(n))-1n;
 ok(x>>232n===0n&&l>>128n===0n&&sqrt===(x&mask(160))&&tick===BigInt.asIntN(24,x>>160n)&&protocolFee===((x>>184n)&mask(24))&&lpFee===((x>>208n)&mask(24))&&liq===l,'storage_view_mismatch');
 const f0=protocolFee&4095n,f1=protocolFee>>12n;ok(f0<=1000n&&f1<=1000n,'protocol_fee_invalid');
 if(sqrt===0n)ok(x===0n&&liq===0n,'inconsistent_zero_state');
 else{ok(lpFee===BigInt(k.fee)&&tick>=-887272n&&tick<887272n,'static_fee_or_tick_mismatch');const d=tickAtSqrtPrice(sqrt);ok(BigInt(d)===tick||(BigInt(d)===tick+1n&&d%k.tickSpacing===0&&sqrtPriceAtTick(d)===sqrt),'tick_price_mismatch')}
 return {poolId:k.poolId,status:sqrt===0n?'zero_state_observed':liq===0n?'nonzero_state_zero_active_liquidity':'nonzero_state_positive_active_liquidity',sqrtPriceX96:String(sqrt),tick:Number(tick),protocolFeePacked:Number(protocolFee),feeZeroForOnePips:Number(f0),feeOneForZeroPips:Number(f1),lpFeePips:Number(lpFee),liquidity:String(liq),storageViewParity:true,rawSlot0:lower(slot),rawLiquidity:lower(rawLiq),independentlyVerifiedInitialized:false,quoteQualification:'requires_separate_quote_context_and_native_token_review'};
}
const reasons=new Set(['wrong_chain','header_mismatch','header_reconstruction_mismatch','parent_link_mismatch','runtime_invalid','runtime_mismatch','manager_binding_mismatch','token_precision_mismatch','abi_invalid','storage_view_mismatch','protocol_fee_invalid','inconsistent_zero_state','static_fee_or_tick_mismatch','tick_price_mismatch','key_out_of_scope','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const x=JSON.stringify(r.result);ok(typeof x==='string','provider_rpc_error');ok(Buffer.byteLength(x)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
function headerCheck(h,which){const e=HEADS[which];ok(h&&h.number===e.numberHex&&lower(h.hash)===e.hash&&hash(h.parentHash)&&q(h.timestamp)&&(!e.parentHash||lower(h.parentHash)===e.parentHash)&&(!e.timestampSeconds||String(BigInt(h.timestamp))===e.timestampSeconds),'header_mismatch');ok(reconstructPublishedHeaderHash(h)===e.hash,'header_reconstruction_mismatch');return {numberHex:h.number,hash:lower(h.hash),parentHash:lower(h.parentHash),timestampSeconds:String(BigInt(h.timestamp)),headerHashReconstructed:true}}
function initial(){return {head:null,runtime:{},tokenPrecisions:{},managerBinding:false,keys:KEYS.map(key=>({key,raw:{},state:null})),postMatched:false}}
function apply(s,x,h){
 if(s.role.endsWith('_code')){
  ok(typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x)&&x.length<=131074,'runtime_invalid');
  const b=Buffer.from(x.slice(2),'hex'),fp={bytes:b.length,sha256:sha(b),keccak256:keccak256(x)};
  const expected=RUNTIME[s.role];ok(!expected||eq(fp,expected),'runtime_mismatch');h.runtime[s.role]={...fp,knownRuntimeMatched:expected?true:null};return;
 }
 if(s.role==='manager_binding'){ok(lower(strict(V4_STATE_ABI,'poolManager',x,1)[0])===V4_MANAGER,'manager_binding_mismatch');h.managerBinding=true;return}
 if(s.role.endsWith('_decimals')){ok(strict(ABI,'decimals',x,1)[0]===6n,'token_precision_mismatch');h.tokenPrecisions[s.role]=6;return}
 const k=h.keys.find(k=>k.key.poolId===s.poolId);ok(k&&h.managerBinding&&Object.keys(h.runtime).length===4&&Object.keys(h.tokenPrecisions).length===2,'fixed_scope_refused');
 ok(hex(x,s.role==='slot0'?128:32),'abi_invalid');k.raw[s.role]=lower(x);if(s.role==='rawLiquidity')k.state=decodeState(k.key,k.raw);
}
function project(j,startedAt,finishedAt,final){
 const requests=steps(),heads={parent:initial(),event:initial()};
 ok(Array.isArray(j)&&j.length<=43,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 let failure=null,prev=null;const gates={chainMatched:false,eventPreMatched:false,parentPreMatched:false,parentLinked:false,parentStateReadsMatched:0,eventStateReadsMatched:0,eventPostMatched:false,parentPostMatched:false,bothHeadersReconciled:false};
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&s&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');prev=en;
  if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role.endsWith('_pre')||s.role.endsWith('_post')){
    const which=s.role.startsWith('event')?'event':'parent',h=headerCheck(r.result,which);
    if(s.role.endsWith('_pre')){heads[which].head=h;gates[which+'PreMatched']=true;
     if(which==='parent'){ok(heads.event.head.parentHash===h.hash&&BigInt(h.numberHex)+1n===BigInt(heads.event.head.numberHex)&&BigInt(h.timestampSeconds)<=BigInt(heads.event.head.timestampSeconds),'parent_link_mismatch');gates.parentLinked=true}
    }else{ok(eq(h,heads[which].head),'header_mismatch');heads[which].postMatched=true;gates[which+'PostMatched']=true}
   }else{ok(gates.parentLinked,'fixed_scope_refused');apply(s,r.result,heads[s.headRole]);gates[s.headRole+'StateReadsMatched']++}
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'abi_invalid'}}
 }
 const complete=!failure&&j.length===43&&gates.parentStateReadsMatched===19&&gates.eventStateReadsMatched===19&&gates.parentPostMatched&&gates.eventPostMatched;gates.bothHeadersReconciled=complete;
 let next=!complete&&!failure?requests[j.length]:null;
 if(next&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes){failure={id:next.id,role:next.role,reason:'journal_archive_budget'};next=null}
 if(final&&next&&!failure){failure={id:next.id,role:next.role,reason:'fixed_acquisition_incomplete'};next=null}
 const projection=complete?{canonicalRecheckMatched:true,headViews:heads,positiveActiveLiquidityAtBothHeads:KEYS.every((k,i)=>['parent','event'].every(h=>heads[h].keys[i].state.status==='nonzero_state_positive_active_liquidity')),plannedStateReads:38,reconciledStateReads:38,interpretation:'Raw end-of-block state only. No hooked historical leg query or executable route; zero state is not proof of nonexistence.'}:null;
 return {failure,gates,next,projection};
}
export function projectJournal(j,startedAt,finishedAt,final=true){return project(j,startedAt,finishedAt,final)}
export function nextRequest(j,startedAt,finishedAt){return project(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture=false){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=project(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_v4_published_cycle_state_only',manifestSHA256:sha(bytes(m)),heads:m.heads,startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_v4_published_cycle_raw_state_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection?{...r.projection,fixture}:null,projectionWithheldWithoutBothHeaders:!r.gates.bothHeadersReconciled,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<43;i++){const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const x=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,x,st,new Date(en).toISOString())}catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');ok(['historical_v4_published_cycle_state_only','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b}
