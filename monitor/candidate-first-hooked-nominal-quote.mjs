// Fixed historical nominal quote research for ONE observed nonzero-hook PoolKey.
// Never a real transfer, executable route, full V3-input, prestate, or profit claim.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {AbiCoder,keccak256,getCreate2Address} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readVerifiedEvidence as replayIdentityArchive} from './candidate-first-historical-identity-runner.mjs';

export const PREFIX='base-2027-01-01-first-candidate-hooked-nominal-quote-';
export const START='2027-01-01T00:45:00.000Z',END='2027-01-01T01:10:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:41,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:240000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024,maxQuoteGas:30000000});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const canonicalEq=(a,b)=>eq(canonical(a),canonical(b));
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const ABI=AbiCoder.defaultAbiCoder();
const EVIDENCE='../docs/evidence/',OLD='base-2026-12-31-first-candidate-historical-identity-';
const PINS={
 proposal:['../docs/evidence/'+PREFIX+'proposal.json','56201d965f13dd9479adeb0da2cf35abfd0fb920605b4b7ba6b82d951a709f93'],
 plan:['../docs/BASE_FIRST_CANDIDATE_HOOKED_NOMINAL_QUOTE_PLAN.md','83a303a0fdee8fcebd5bb76d14acd4bdb907988f8d89a76e68000fa5d8ae84ea'],
 eventManifest:[EVIDENCE+OLD+'manifest.json','5131a8f859cd1ba3ed4de086ee6436b0a3b9bf5394b9eb038785fdcc51d50463'],
 eventResult:[EVIDENCE+OLD+'result.json.gz','3446ce96e34b88c22ef0b7ff0ed566494b33b361c894e4d49f26ca7ac75691eb'],
 eventJournal:[EVIDENCE+OLD+'journal.jsonl.gz','71ec0775d16f3c0dc9e5a7d9d19e6338b22cf75191e52091cafbb5883e3d501c'],
 eventObserver:['./candidate-first-historical-identity.mjs','1ef413845c4d533096314e3b1555c88a6996b1785cfe4a4a655c440de2be9c5a'],
 eventRunner:['./candidate-first-historical-identity-runner.mjs','807547a9c3f2c41ed55f350003102b2202534b9562cea160c1d0db783bcccf42'],
 v4Source:['../docs/V4_QUOTER_SOURCE_REFERENCE.md','cea8cbc03285b8505109617ce689cfcf42e48bba42444bf51336fc68317f25c5'],
 v4PriorNote:['../docs/V4_QUOTER_IDENTITY_ACTUAL.md','db3a7cbe958a0b3f89cec87cd3e79e5cc6bf4ba5cc4e08cd4965e73bb913cc0d'],
 packageLock:['../package-lock.json','6723b7a4f9eda074a46799b2cbb34e26083a1edb0113215c6edbee6ff4de111d']
};
const EVENT_RAW='75adda0cde4363a37e0668fe7f3b237a8032d500c30934916adfdad6782deb20',EVENT_JRAW='3703f0d4bdeaea6cc9e2dedb4fc1fc2f402e1a5abdb40f1178bb831d4d0589bc';
const P=JSON.parse(read(PINS.proposal[0]));ok(sha(read(PINS.proposal[0]))===PINS.proposal[1],'proposal_digest');
const A=P.anchors,OBSERVED=BigInt(P.fixedObservedLegs.v4.amountIn),CAP=100000000000000000000n,REQUESTED=BigInt(P.fixedObservedLegs.v3.amountIn);
const signed128=(1n<<127n)-1n,signed256=(1n<<255n)-1n;
const KEY=[P.poolKey.currency0,P.poolKey.currency1,P.poolKey.fee,P.poolKey.tickSpacing,P.poolKey.hooks];
const encodeV4=amount=>'0xaa9d21cb'+ABI.encode(['tuple(tuple(address,address,uint24,int24,address),bool,uint128,bytes)'],[[KEY,true,amount,'0x']]).slice(2);
const encodeV3=()=> '0xc6a5026a'+ABI.encode(['tuple(address,address,uint256,uint24,uint160)'],[[P.fixedObservedLegs.v3.tokenIn,P.v3Pool.token0,REQUESTED,P.v3Pool.fee,0]]).slice(2);
ok(P.chainId===8453&&P.timeWindow.startUtc===START&&P.timeWindow.endUtc===END&&P.budget.maxReads===41&&P.budget.paceMs===1200&&P.budget.timeoutMs===12000&&P.budget.deadlineMs===240000&&P.budget.responseCapBytes===600000,'proposal_scope');
ok(REQUESTED===1499117n&&OBSERVED===19709117344370735360n&&CAP<signed128&&OBSERVED<CAP&&P.poolKey.hooks!=='0x'+'00'.repeat(20)&&P.poolKey.currency0===P.v3Pool.token0&&P.poolKey.currency1===P.v3Pool.token1&&P.fixedObservedLegs.v3.tokenIn===P.v3Pool.token1&&P.fixedObservedLegs.v4.tokenIn===P.v3Pool.token0,'proposal_scope');
ok(encodeV3()===P.quoteCalls.v3.data&&encodeV4(OBSERVED)===P.quoteCalls.v4Observed.data&&keccak256(ABI.encode(['tuple(address,address,uint24,int24,address)'],[KEY]))===P.poolKey.poolId,'proposal_encoding');
ok(lower(getCreate2Address(P.v3Pool.factory,keccak256(ABI.encode(['address','address','uint24'],[P.v3Pool.token0,P.v3Pool.token1,P.v3Pool.fee])),P.sourcePins.v3Quoter.poolInitCodeHash))===P.v3Pool.pool,'proposal_pool_address');

const FALSE_FLAGS=Object.freeze({transactionPrestateVerified:false,transactionBodyRootVerified:false,permissionlessSettlementVerified:false,tokenTransferBehaviorVerified:false,allInProfitVerified:false,profitDetermined:false,v3FullInputVerified:false,currentVerified:false,executable:false,executionAdmitted:false,hooklessEligible:false});
const POLICY='Two immutable block endpoints, not transaction pre/post state. Prior exact event-end identity is replayed; parent code, proxy slot, configuration and hook getters are newly checked. USDC historical code bytes are compared, not behavior. V3 nominal output does not prove complete requested input consumed. V4 full specified simulated signed-delta guard is source-conditional, not real settlement. Nonzero hook only, fixed exact key. No retries, fallback, source substitution, profit, live status, execution, inclusion, or safe-slippage claim. Quote errors retain raw bounded responses without interpreting revert as success. Final both headers required for projection.';
let cachedPrior=null;
// Replay previous actual, not fixture, and pin both canonical raw/gzip archives.
export function verifyPriorNominal(){
 for(const [path,digest] of Object.values(PINS))ok(sha(read(path))===digest,'prior_source_changed');
 if(!cachedPrior){
  const prior=replayIdentityArchive(new URL(PINS.eventResult[0],import.meta.url),PINS.eventResult[1],EVENT_RAW,new URL(PINS.eventJournal[0],import.meta.url),PINS.eventJournal[1],EVENT_JRAW);
  ok(prior.fixture===false&&prior.requests===25&&prior.failure===null&&prior.projection.canonicalRecheckMatched===true&&prior.head.hash===A.event.hash&&prior.journal[1].result.hash===A.event.hash,'prior_identity_missing');
  cachedPrior=prior;
 }
 return structuredClone(cachedPrior);
}
const STATIC_SCHEDULE=JSON.parse(read(PINS.eventManifest[0])).requests;
function header(anchor,phase){return {role:anchor+'_'+phase,anchor,method:'eth_getBlockByNumber',params:[A[anchor].numberHex,false]};}
const qCall=(anchor,venue,kind,call)=>({role:anchor+'_'+kind,anchor,venue,method:'eth_call',params:[structuredClone(call),A[anchor].hash]});
function templates(){
 const plan=[{role:'chain',method:'eth_chainId',params:[]},header('parent','pre'),header('event','pre'),
 ...STATIC_SCHEDULE.slice(2,-1).map(s=>({role:'parent_'+s.role,anchor:'parent',identityId:s.id,method:s.method,params:[...s.params.slice(0,-1),A.parent.hash]}))];
 for(const anchor of ['parent','event']){
  for(const [i,venue] of ['v3','v4'].entries()){
   const w=P.quoterBindings[i];plan.push({role:anchor+'_'+venue+'_code',anchor,venue,method:'eth_getCode',params:[w.to,A[anchor].hash]});
   plan.push({role:anchor+'_'+venue+'_binding',anchor,venue,method:'eth_call',params:[{to:w.to,data:w.selector},A[anchor].hash]});
  }
 }
 for(const anchor of ['parent','event']){
  plan.push(qCall(anchor,'v3','v3_nominal',P.quoteCalls.v3),qCall(anchor,'v4','v4_observed',P.quoteCalls.v4Observed),{role:anchor+'_v4_chained',anchor,venue:'v4',method:'eth_call',conditional:'exact same-anchor canonical V3 nominal output 0 < output <= 100 AXIS, not identical fixed V4 observed input; otherwise omitted'});
 }
 plan.push(header('parent','post'),header('event','post'));
 ok(plan.length===41,'fixed_scope_refused');return plan;
}
const TEMPLATE=templates();
export function buildManifest(){
 const prior=verifyPriorNominal();
 return {schemaVersion:1,profile:'first_candidate_nonzero_hook_nominal_endpoint_study_v1',purpose:POLICY,provider:'alchemy_base_mainnet_api_key',chainId:8453,startUtc:START,endUtc:END,limits:structuredClone(LIMITS),anchors:structuredClone(A),priorIdentity:{status:prior.status,eventHash:prior.head.hash,resultRawSHA256:EVENT_RAW,journalRawSHA256:EVENT_JRAW,requests:prior.requests},sourcePins:{...Object.fromEntries(Object.entries(PINS).map(([k,[,v]])=>[k,v])),observer:sha(read('./candidate-first-hooked-nominal-quote.mjs')),runner:sha(read('./candidate-first-hooked-nominal-quote-runner.mjs')),header:sha(read('./header-log-bloom.mjs'))},requests:structuredClone(TEMPLATE),fixedObservedLegs:structuredClone(P.fixedObservedLegs),poolKey:structuredClone(P.poolKey),chainCapRaw:String(CAP),conditionalV4FullSpecifiedDelta:true,...FALSE_FLAGS};
}
function priorInternal(){if(!cachedPrior)verifyPriorNominal();return cachedPrior;}
function headerCheck(r,s,rows){
 const a=A[s.anchor],old=priorInternal();
 ok(r&&r.number===a.numberHex&&r.hash===a.hash&&reconstructHeaderHash(r)===a.hash,'header_identity_mismatch');
 ok(Array.isArray(r.transactions)&&r.transactions.length<=10000&&r.transactions.every(v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v))&&new Set(r.transactions).size===r.transactions.length,'header_transaction_list_mismatch');
 if(s.anchor==='event')ok(canonicalEq(r,old.journal[1].result),'event_header_changed');
 if(s.role==='parent_post'||s.role==='event_post')ok(canonicalEq(r,rows[s.anchor+'_pre']),'header_recheck_changed');
 if(s.anchor==='parent')ok(BigInt(r.timestamp)<=BigInt(A.event.timestamp),'parent_timestamp_mismatch');
}
function codeCheck(s,raw){
 const v=P.sourcePins[s.venue+'Quoter'];
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'invalid_code');
 const b=Buffer.from(raw.slice(2),'hex');ok(b.length===v.runtimeBytes&&keccak256(raw)===v.runtimeKeccak&&sha(b)===v.runtimeSHA256,'quoter_runtime_mismatch');
}
function decode(types,raw){
 ok(typeof raw==='string'&&new RegExp('^0x[0-9a-f]{'+(64*types.length)+'}$','i').test(raw),'abi_invalid');
 try {const v=ABI.decode(types,raw);ok(lower(ABI.encode(types,v))===lower(raw),'abi_invalid');return [...v]}catch{throw Error('abi_invalid')}
}
// Pure quote validation, invoked only with an immutable route's response. No network.
export function decodeNominal(venue,raw){
 if(venue==='v3'){
  const [amountOut,sqrtPriceX96After,initializedTicksCrossed,gasEstimate]=decode(['uint256','uint160','uint32','uint256'],raw);
  ok(amountOut>0n&&amountOut<=signed256&&sqrtPriceX96After>0n&&gasEstimate>0n&&gasEstimate<=BigInt(LIMITS.maxQuoteGas),'quote_value_invalid');
  return {amountOut:String(amountOut),sqrtPriceX96After:String(sqrtPriceX96After),initializedTicksCrossed:String(initializedTicksCrossed),gasEstimate:String(gasEstimate),v3FullInputVerified:false};
 }
 ok(venue==='v4','fixed_scope_refused');
 const [amountOut,gasEstimate]=decode(['uint256','uint256'],raw);
 ok(amountOut>0n&&amountOut<=signed128&&gasEstimate>0n&&gasEstimate<=BigInt(LIMITS.maxQuoteGas),'quote_value_invalid');
 return {amountOut:String(amountOut),gasEstimate:String(gasEstimate),fullSpecifiedSimulatedDeltaConditional:true};
}
export function chainDisposition(anchor,nominal){
 ok(anchor==='parent'||anchor==='event','fixed_scope_refused');
 if(nominal?.status!=='nominal_output_observed'||typeof nominal.amountOut!=='string'||!/^([1-9][0-9]{0,76})$/.test(nominal.amountOut))return {status:'unavailable_no_canonical_v3'};
 const v=BigInt(nominal.amountOut);if(v>CAP)return {status:'unavailable_v3_exceeds_cap'};
 if(v===OBSERVED)return {status:'reuse_fixed_v4'};
 // Independently construct exact tuple encoding for one fixed PoolKey. Do not
 // replace arbitrary calldata fields or derive a target from any provider data.
 const data=encodeV4(v);
 return {status:'separate_fixed_key_quote',request:qCall(anchor,'v4','v4_chained',{to:P.quoteCalls.v4Observed.to,data})};
}
function verifyIdentityParent(s,raw,rows){
 const old=priorInternal().journal[s.identityId-1],role=old.role;
 ok(s.method===old.method&&eq(s.params.slice(0,-1),old.params.slice(0,-1)),'fixed_scope_refused');
 if(role==='hook_start'){
  const [v]=decode(['uint256'],raw);ok(v>0n&&v<=BigInt(rows.parent_pre.timestamp),'hook_start_withheld');
  return {historicalStart:String(v)};
 }
 // The canonical prior event evidence independently validated all runtime,
 // proxy, and getter values. Exact equality to those bytes proves the same
 // matches for the parent; in particular no arbitrary USDC/proxy substitution.
 ok(typeof raw==='string'&&lower(raw)===lower(old.result),'parent_identity_mismatch');
 return role==='usdc_code'?{matchesPriorRuntimeBytes:true,behaviorVerified:false}:{matchesPriorVerifiedBytes:true};
}
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_transaction_list_mismatch','event_header_changed','header_recheck_changed','parent_timestamp_mismatch','invalid_code','quoter_runtime_mismatch','abi_invalid','binding_mismatch','parent_identity_mismatch','hook_start_withheld','quote_value_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
const isQuote=s=>s.role.endsWith('_nominal')||s.role.endsWith('_observed')||s.role.endsWith('_chained');
function rpcErrorShape(e){return e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).every(k=>['code','message','data'].includes(k))&&Number.isSafeInteger(e.code)&&typeof e.message==='string';}
export function classifyRpcEnvelope(v,s){
 ok(v?.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');
 if(shape(v,['jsonrpc','id','result']))return {kind:'result',result:v.result};
 if(shape(v,['jsonrpc','id','error'])&&rpcErrorShape(v.error)&&isQuote(s))return {kind:'rpcError',rpcError:v.error};
 throw Error('provider_rpc_error');
}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 const k=r?.kind;ok((k==='result'||k==='rpcError'&&isQuote(s)&&rpcErrorShape(r.rpcError))&&shape(r,['kind',k]),'provider_rpc_error');
 const t=JSON.stringify(r[k]);ok(typeof t==='string'&&Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');
 return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,[k]:r[k]};
}
function advance(cursor,rows){
 for(;cursor<TEMPLATE.length;cursor++){
  const s=TEMPLATE[cursor];if(!s.conditional)return {cursor,s};
  const d=chainDisposition(s.anchor,rows[s.anchor+'_v3_nominal']);
  if(d.status==='separate_fixed_key_quote')return {cursor,s:d.request};
  if(d.status==='reuse_fixed_v4'){
   const x=rows[s.anchor+'_v4_observed'];
   rows[s.role]=x?.status==='nominal_output_observed'?{...x,provenance:'reused_same_anchor_fixed_v4'}:{status:'unavailable_fixed_v4',provenance:'reused_same_anchor_fixed_v4'};
  }else rows[s.role]={status:d.status};
 }
 return {cursor,s:null};
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=41,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const rows={},gates={chainMatched:false,parentPreMatched:false,eventPreMatched:false,parentIdentityReads:0,quoterCodeMatches:0,quoterBindingMatches:0,parentPostMatched:false,eventPostMatched:false};
 let failure=null,prev=null,cursor=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],a=advance(cursor,rows),s=a.s;cursor=a.cursor+1;
  ok(!failure&&s,'journal_scope');const st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','rpcError','error'].filter(k=>Object.hasOwn(r,k));
  ok(fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===i+1&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;
  if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:r.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r[fields[0]]))<=LIMITS.maxResponseBytes,'journal_response_cap');
  if(fields[0]==='rpcError'){ok(isQuote(s)&&rpcErrorShape(r.rpcError),'journal_scope');rows[s.role]={status:'unavailable_rpc_error'};continue;}
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;}
   else if(s.method==='eth_getBlockByNumber'){headerCheck(r.result,s,rows);rows[s.role]=r.result;gates[s.anchor+(s.role.endsWith('_pre')?'PreMatched':'PostMatched')]=true;}
   else if(s.identityId){rows[s.role]=verifyIdentityParent(s,r.result,rows);gates.parentIdentityReads++;}
   else if(s.role.endsWith('_code')){codeCheck(s,r.result);gates.quoterCodeMatches++;}
   else if(s.role.endsWith('_binding')){const [v]=decode(['address'],r.result);ok(lower(v)===P.quoterBindings[s.venue==='v3'?0:1].expected,'binding_mismatch');gates.quoterBindingMatches++;}
   else if(isQuote(s)){
    try {rows[s.role]={status:'nominal_output_observed',...decodeNominal(s.venue,r.result)}}
    catch(e){rows[s.role]={status:'unavailable_invalid_quote',reason:safe(e.message)?e.message:'abi_invalid'}}
   }else throw Error('fixed_scope_refused');
  }catch(e){failure={id:r.id,role:s.role,reason:safe(e.message)?e.message:'header_identity_mismatch'};}
 }
 const a=failure?{s:null}:advance(cursor,rows),full=!failure&&!a.s&&gates.chainMatched&&gates.parentPreMatched&&gates.eventPreMatched&&gates.parentIdentityReads===22&&gates.quoterCodeMatches===4&&gates.quoterBindingMatches===4&&gates.parentPostMatched&&gates.eventPostMatched;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:a.s?.role||'event_post',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:a.s?.role||'event_post',reason:'fixed_acquisition_incomplete'};
 const projection={canonicalRecheckMatched:full,maximumOrigins:41,rawRetainedOrigins:j.length,nominalQuoteOrigins:j.filter(r=>isQuote(r)).length,canonicalNominalQuoteRows:full?Object.entries(rows).filter(([role,x])=>isQuote({role})&&x.status==='nominal_output_observed').length:0,canonicalDirectNominalQuoteOrigins:full?j.filter(r=>isQuote(r)&&rows[r.role]?.status==='nominal_output_observed').length:0,anchors:null,interpretation:POLICY};
 if(full){
  projection.anchors=Object.fromEntries(['parent','event'].map(anchor=>{
   const v3=rows[anchor+'_v3_nominal'],v4=rows[anchor+'_v4_observed'],chained=rows[anchor+'_v4_chained'],observed=(x)=>x?.status==='nominal_output_observed';
   return [anchor,{blockHash:A[anchor].hash,scope:'exact_block_end_not_transaction_prestate',v3:{...v3,requestedInputRaw:String(REQUESTED),emittedOutputRaw:P.fixedObservedLegs.v3.emittedAmountOut,nominalOutputMinusEmittedRaw:observed(v3)?String(BigInt(v3.amountOut)-OBSERVED):null},v4Observed:{...v4,requestedInputRaw:String(OBSERVED),emittedOutputRaw:P.fixedObservedLegs.v4.emittedAmountOut,nominalOutputMinusEmittedRaw:observed(v4)?String(BigInt(v4.amountOut)-BigInt(P.fixedObservedLegs.v4.emittedAmountOut)):null},v4Chained:{...chained,requestedInputRaw:observed(v3)&&BigInt(v3.amountOut)<=CAP?v3.amountOut:null,nominalOutputMinusRequestedV3InputRaw:observed(chained)?String(BigInt(chained.amountOut)-REQUESTED):null},hookStartObservedUnixSeconds:anchor==='parent'?rows.parent_hook_start?.historicalStart:priorInternal().projection.projectionRows.hook_start.decoded,v3FullInputVerified:false,permissionlessSettlementVerified:false,allInProfitVerified:false}];
  }));
 }
 return {gates,failure,next:!full&&!failure&&a.s?{id:j.length+1,...a.s}:null,projection};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_hooked_nominal_endpoint':'historical_hooked_nominal_endpoint_study',manifestSHA256:sha(bytes(m)),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_nominal_reference':r.projection.canonicalNominalQuoteRows>0?'observed_historical_nominal_reference_only':'historical_nominal_quotes_unavailable',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutFinalHeaders:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<41;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
  catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.fixture);ok(eq(a,b),'archive_replay_mismatch');return b;
}
