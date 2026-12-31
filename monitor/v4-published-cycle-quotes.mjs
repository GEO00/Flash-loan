// Fixed nominal exact-input single-leg study. No transaction, value, settlement,
// arbitrary calldata, hooked leg, signed transaction or risk/route admission.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256} from 'ethers';
import {V4_QUOTER,V4_QUOTER_ABI} from './v4-quote-study.mjs';
import {RUNTIME,MANAGER} from './v4-quoter-identity.mjs';
import {KEYS,replay as replayState} from './v4-published-cycle-state.mjs';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
export const PREFIX='base-2026-12-31-v4-published-cycle-quotes-';
export const START='2026-12-31T10:58:00.000Z',END='2026-12-31T11:12:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:45,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const hex=(x,n)=>typeof x==='string'&&new RegExp('^0x[0-9a-f]{'+2*n+'}$','i').test(x);
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...k].sort());
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEADS=Object.freeze({event:Object.freeze({numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',parentHash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',timestampSeconds:'1749054449'}),parent:Object.freeze({numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',parentHash:'0x31fbcb8b15712bbbe5eb6b7b2b7aa30366f84bf93780c50b1b030db2a4f5ce7c',timestampSeconds:'1749054447'})});
const PIN={prefix:'base-2026-12-31-v4-published-cycle-state-',manifest:'0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367',rg:'d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019',rr:'1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0',jg:'55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265',jr:'3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'};
const ORDER=Object.freeze([KEYS[2].poolId,KEYS[0].poolId,KEYS[1].poolId]);
const SIZES=Object.freeze(['25000','50000','122875','250000','500000','1000000']);
export const ROWS=Object.freeze(['parent','event'].flatMap(headRole=>SIZES.map(principalUnits=>Object.freeze({rowId:headRole+':'+principalUnits,headRole,principalUnits,order:ORDER}))));
const CAPS=[1000000000000000000n,1000000000n,1000000000n];
const FALSE_FLAGS=Object.freeze({sourceBytecodeEquivalence:false,headerConsensusIndependentlyVerified:false,actualHistoricalRouteRecreated:false,hookedLegQueried:false,actualNativeSettlementVerified:false,tokenBehaviorVerified:false,settledInputVerified:false,loanAvailabilityVerified:false,allInCostVerified:false,actualProfitDetermined:false,candidateEligible:false,currentVerified:false,executable:false});
const ASSUMPTIONS=Object.freeze({loanFeeBps:5,gasReserveUsdcUnits:'50000',basis:'Illustrative historical sensitivity 5bps (rounded up) + $0.05 reserve, not a measured fee or execution cost.'});
function prior(){
 const f=n=>read('../docs/evidence/'+PIN.prefix+n),m=f('manifest.json'),z=f('result.json.gz'),jz=f('journal.jsonl.gz');ok(sha(m)===PIN.manifest&&sha(z)===PIN.rg&&sha(jz)===PIN.jg,'prior_archive_mismatch');
 const a=gunzipSync(z,{maxOutputLength:LIMITS.maxArchiveBytes}),j=gunzipSync(jz,{maxOutputLength:LIMITS.maxArchiveBytes});ok(sha(a)===PIN.rr&&sha(j)===PIN.jr,'prior_archive_mismatch');
 const r=replayState(JSON.parse(a),JSON.parse(m),j.toString().trimEnd().split('\n').map(JSON.parse));
 ok(r.status==='observed_v4_published_cycle_raw_state_only'&&r.requests===43&&r.failure===null&&r.projection.canonicalRecheckMatched&&!r.projection.fixture&&r.projection.positiveActiveLiquidityAtBothHeads,'prior_state_unavailable');
 for(const role of ['parent','event']){
  const h=r.projection.headViews[role];ok(Object.entries(HEADS[role]).every(([k,v])=>h.head[k]===v)&&h.managerBinding&&h.postMatched&&h.runtime.manager_code.knownRuntimeMatched&&h.runtime.state_view_code.knownRuntimeMatched&&h.tokenPrecisions.usdc_decimals===6&&h.tokenPrecisions.usdt_decimals===6,'prior_state_mismatch');
  ok(h.keys.length===3&&h.keys.every((k,i)=>eq(k.key,KEYS[i])&&k.state.storageViewParity&&BigInt(k.state.liquidity)>0n),'prior_key_mismatch');
 }
 return {priorStateManifestSHA256:PIN.manifest,positiveActiveLiquidityAtBothHeads:true,distinctAlternative:true};
}
const pre=()=>[
 {role:'chain',method:'eth_chainId',params:[]},
 ...['event','parent'].map(headRole=>({role:headRole+'_pre',method:'eth_getBlockByNumber',params:[HEADS[headRole].numberHex,false],headRole})),
 ...['parent','event'].flatMap(headRole=>[{role:'quoter_code',method:'eth_getCode',params:[V4_QUOTER,HEADS[headRole].hash],headRole},{role:'manager_binding',method:'eth_call',params:[{to:V4_QUOTER,data:'0xdc4c90d3',gas:'0x4c4b40'},HEADS[headRole].hash],headRole}])
];
const post=()=>['event','parent'].map(headRole=>({role:headRole+'_post',method:'eth_getBlockByNumber',params:[HEADS[headRole].numberHex,false],headRole}));
const amount=(x,cap)=>{ok(typeof x==='string'&&/^[1-9][0-9]{0,38}$/.test(x)&&BigInt(x)<=cap,'quote_amount_invalid');return BigInt(x)};
export function quoteSpec(rowId,legIndex,priorOutputUnits=null){
 const row=ROWS.find(x=>x.rowId===rowId);ok(row&&[0,1,2].includes(legIndex),'quote_scope_invalid');
 const k=KEYS.find(x=>x.poolId===row.order[legIndex]);ok(k&&k.hooks==='0x'+'0'.repeat(40),'quote_scope_invalid');
 ok(legIndex!==0||priorOutputUnits===null,'quote_scope_invalid');
 const inUnits=amount(legIndex===0?row.principalUnits:priorOutputUnits,legIndex===0?1000000n:CAPS[legIndex-1]);
 const data=V4_QUOTER_ABI.encodeFunctionData('quoteExactInputSingle',[[[k.currency0,k.currency1,k.fee,k.tickSpacing,k.hooks],legIndex===1,inUnits,'0x']]);
 return {role:'quote',method:'eth_call',params:[{to:V4_QUOTER,data,gas:'0x4c4b40'},HEADS[row.headRole].hash],rowId,legIndex,poolId:k.poolId,headRole:row.headRole,amountInUnits:String(inUnits)};
}
export function decodeQuote(raw,legIndex){
 ok([0,1,2].includes(legIndex)&&hex(raw,64),'invalid_nominal_quote');
 const v=V4_QUOTER_ABI.decodeFunctionResult('quoteExactInputSingle',raw);
 ok(lower(V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',v))===lower(raw)&&v[0]>0n&&v[0]<=CAPS[legIndex]&&v[1]>0n&&v[1]<=5000000n,'invalid_nominal_quote');
 return {outputUnits:String(v[0]),simulatedGasUnits:String(v[1])};
}
export function buildManifest(){
 const proof=prior(),src=read('../docs/V4_QUOTER_SOURCE_REFERENCE.md');ok(sha(src)==='cea8cbc03285b8505109617ce689cfcf42e48bba42444bf51336fc68317f25c5','source_reference_changed');
 const native=read('../docs/V4_NATIVE_QUOTER_SCOPE_REFERENCE.md');ok(sha(native)==='dbce0db99aa0be20f00291053ac6e24e686692d310b5a345e4a8b086d5bf867c','native_source_reference_changed');
 return {schemaVersion:1,profile:'v4_published_cycle_nominal_quote_study_v1',source:{priorStateArchive:{...PIN},priorProof:proof,quoterSourceSHA256:sha(src),nativeScopeSourceSHA256:sha(native),observerSHA256:sha(read('./v4-published-cycle-quotes.mjs')),runnerSHA256:sha(read('./v4-published-cycle-quotes-runner.mjs')),quoteABISHA256:sha(read('./v4-quote-study.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:{...LIMITS},heads:structuredClone(HEADS),manager:MANAGER,quoter:V4_QUOTER,knownQuoterRuntime:structuredClone(RUNTIME.quoter_code),keys:structuredClone(KEYS),rows:structuredClone(ROWS),preGates:pre(),postGates:post(),maxChainedOutputUnits:CAPS.map(String),quoteGasLimitUnits:'5000000',assumptions:{...ASSUMPTIONS},reverseDirection:'screened_not_quoted',policy:'Fixed nominal exact-input separate reverted simulations at each end-of-block anchor. Native sentinel scope separately reviewed before acquisition; no call value, no settlement. Distinct hookless third leg; no original hooked route. Any result that is not positive canonical bounded output or exact pool-specific outer liquidity error stops. All public rows withheld absent both terminal headers.',...FALSE_FLAGS};
}
const WORD=n=>BigInt(n).toString(16).padStart(64,'0');
export const expectedOuterLiquidityRevert=poolId=>'0x6190b2b0'+WORD(32)+WORD(36)+'7a5ed734'+poolId.slice(2)+'0'.repeat(56);
const exactRevert=(s,e)=>s.role==='quote'&&shape(e,['code','data'])&&e.code===3&&e.data===expectedOuterLiquidityRevert(s.poolId);
const reasons=new Set(['wrong_chain','header_mismatch','header_reconstruction_mismatch','quoter_runtime_mismatch','manager_binding_mismatch','invalid_nominal_quote','quote_scope_invalid','quote_amount_invalid','invalid_liquidity_error','provider_direct_inner_error_unverified','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){
 ok(v?.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');
 if(shape(v,['jsonrpc','id','result']))return {kind:'result',result:v.result};
 if(shape(v,['jsonrpc','id','error'])&&shape(v.error,['code','message','data'])&&typeof v.error.message==='string'&&/^execution reverted(?::[ -~]{0,1000})?$/.test(v.error.message)){
  const e={code:v.error.code,data:v.error.data};if(exactRevert(s,e))return {kind:'not_enough_liquidity',error:e};if(s.role==='quote'&&e.code===3&&e.data==='0x7a5ed734'+s.poolId.slice(2))throw Error('provider_direct_inner_error_unverified');
 }throw Error('provider_rpc_error');
}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 const a={id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt};
 if(shape(r,['kind','result'])&&r.kind==='result'){const x=JSON.stringify(r.result);ok(typeof x==='string','provider_rpc_error');ok(Buffer.byteLength(x)<=LIMITS.maxResponseBytes,'response_too_large');return {...a,result:r.result}}
 if(shape(r,['kind','error'])&&r.kind==='not_enough_liquidity'&&exactRevert(s,r.error))return {...a,notEnoughLiquidity:r.error};
 throw Error('provider_rpc_error');
}
function headerCheck(h,headRole){const e=HEADS[headRole];ok(h&&h.number===e.numberHex&&lower(h.hash)===e.hash&&lower(h.parentHash)===e.parentHash&&typeof h.timestamp==='string'&&String(BigInt(h.timestamp))===e.timestampSeconds,'header_mismatch');ok(reconstructPublishedHeaderHash(h)===e.hash,'header_reconstruction_mismatch')}
function specAt(i,rows,postCount){
 if(i<7)return {id:i+1,...pre()[i]};
 const r=rows.find(x=>x.status==='not_observed'||x.status==='partial');
 if(r){const k=r.legs.length;return {id:i+1,...quoteSpec(r.rowId,k,k===0?null:r.legs[k-1].outputUnits)}}
 if(postCount<2)return {id:i+1,...post()[postCount]};
 return null;
}
function rowCosts(p,o){const principal=BigInt(p),returned=BigInt(o),gross=returned-principal,fee=(principal*5n+9999n)/10000n;return {closingOutputUnits:o,grossDeltaUnits:String(gross),illustrativeLoanFeeUnits:String(fee),illustrativeAfterLoanDeltaUnits:String(gross-fee),illustrativeAfterCostsDeltaUnits:String(gross-fee-50000n),illustrativeZeroLoanFeeAfterReserveDeltaUnits:String(gross-50000n)}}
function project(j,startedAt,finishedAt,final){
 const rows=ROWS.map(r=>({...r,legs:[],status:'not_observed',costProjection:null}));
 const gates={chainMatched:false,eventPreMatched:false,parentPreMatched:false,quoterRuntimeMatched:{parent:false,event:false},managerBindingMatched:{parent:false,event:false},eventPostMatched:false,parentPostMatched:false,bothHeadersReconciled:false};
 ok(Array.isArray(j)&&j.length<=45,'journal_scope');ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 let failure=null,prev=null,postCount=0,quoteAttempts=0,explicitNotEnoughLiquidityCount=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=specAt(i,rows,postCount),st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error','notEnoughLiquidity'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&s&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');prev=en;
  if(s.role==='quote')quoteAttempts++;
  if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  if(fields[0]==='notEnoughLiquidity'){
   ok(exactRevert(s,r.notEnoughLiquidity),'invalid_liquidity_error');
   const row=rows.find(x=>x.rowId===s.rowId);row.legs.push({legIndex:s.legIndex,poolId:s.poolId,amountInUnits:s.amountInUnits,status:'explicit_pool_liquidity_revert',outputUnits:null,simulatedGasUnits:null,receiptId:s.id});row.status='explicit_pool_liquidity_revert';explicitNotEnoughLiquidityCount++;continue;
  }
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   const x=r.result;
   if(s.role==='chain'){ok(x==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role.endsWith('_pre')||s.role.endsWith('_post')){headerCheck(x,s.headRole);gates[s.headRole+(s.role.endsWith('_pre')?'PreMatched':'PostMatched')]=true;if(s.role.endsWith('_post'))postCount++}
   else if(s.role==='quoter_code'){
    const e=RUNTIME.quoter_code;ok(hex(x,e.bytes)&&sha(Buffer.from(x.slice(2),'hex'))===e.sha256&&keccak256(x)===e.keccak256,'quoter_runtime_mismatch');gates.quoterRuntimeMatched[s.headRole]=true;
   }else if(s.role==='manager_binding'){ok(lower(x)==='0x'+'0'.repeat(24)+MANAGER.slice(2),'manager_binding_mismatch');gates.managerBindingMatched[s.headRole]=true}
   else{
    ok(gates.eventPreMatched&&gates.parentPreMatched&&Object.values(gates.quoterRuntimeMatched).every(Boolean)&&Object.values(gates.managerBindingMatched).every(Boolean),'fixed_scope_refused');
    const row=rows.find(x=>x.rowId===s.rowId),v=decodeQuote(x,s.legIndex);
    row.legs.push({legIndex:s.legIndex,poolId:s.poolId,amountInUnits:s.amountInUnits,status:'historical_nominal_simulated_output',...v,receiptId:s.id,settledInputVerified:false});
    row.status=row.legs.length===3?'historical_three_leg_nominal_outputs':'partial';
    if(row.legs.length===3)row.costProjection=rowCosts(row.principalUnits,v.outputUnits);
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'invalid_nominal_quote'}}
 }
 const complete=!failure&&postCount===2&&gates.eventPostMatched&&gates.parentPostMatched&&rows.every(x=>['historical_three_leg_nominal_outputs','explicit_pool_liquidity_revert'].includes(x.status));gates.bothHeadersReconciled=complete;
 let next=!failure&&!complete?specAt(j.length,rows,postCount):null;
 if(next&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes){failure={id:next.id,role:next.role,reason:'journal_archive_budget'};next=null}
 if(final&&next&&!failure){failure={id:next.id,role:next.role,reason:'fixed_acquisition_incomplete'};next=null}
 const projection=complete?{canonicalRecheckMatched:true,rows,completedRows:rows.filter(x=>x.status==='historical_three_leg_nominal_outputs').length,positiveGrossRows:rows.filter(x=>x.costProjection&&BigInt(x.costProjection.grossDeltaUnits)>0n).length,positiveIllustrativeAfterCostRows:rows.filter(x=>x.costProjection&&BigInt(x.costProjection.illustrativeAfterCostsDeltaUnits)>0n).length,reverseDirection:'screened_not_quoted',interpretation:'Separate nominal exact-input outputs at the same historical end-of-block state. No actual route execution, native or token settlement, all-in cost or realized profit.'}:null;
 return {failure,gates,next,projection,quoteAttempts,explicitNotEnoughLiquidityCount};
}
export function projectJournal(j,startedAt,finishedAt,final=true){return project(j,startedAt,finishedAt,final)}
export function nextRequest(j,startedAt,finishedAt){return project(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture=false){ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=project(j,startedAt,finishedAt,true);return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_v4_published_cycle_nominal_quotes',manifestSHA256:sha(bytes(m)),heads:m.heads,startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_v4_published_cycle_nominal_quotes',requests:j.length,quoteAttempts:r.quoteAttempts,explicitNotEnoughLiquidityCount:r.explicitNotEnoughLiquidityCount,completedRows:r.projection?.completedRows??null,failure:r.failure,gates:r.gates,projection:r.projection?{...r.projection,fixture}:null,projectionWithheldWithoutBothHeaders:!r.gates.bothHeadersReconciled,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS}}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<45;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const x=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,x,st,new Date(en).toISOString())}catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');ok(['historical_v4_published_cycle_nominal_quotes','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b}
