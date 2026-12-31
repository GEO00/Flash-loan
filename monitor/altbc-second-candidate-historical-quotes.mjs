// Immutable historical ALTBC endpoints, nominal public view only; no route or transaction execution.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,AbiCoder,keccak256} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {verifyPriorCandidate as verifyParent} from './candidate-first-cycle-fee-reference.mjs';
import {verifyPriorCandidate as verifyEvent} from './candidate-second-cycle-fee-reference.mjs';
export const PREFIX='base-2026-12-31-second-candidate-altbc-historical-quotes-';
export const START='2027-01-01T00:10:00.000Z',END='2027-01-01T00:40:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:57,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:240000,maxResponseBytes:600000,maxArchiveBytes:64*1024*1024,maxJournalBytes:48*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const STATIC_PATH='../docs/evidence/base-2026-12-31-second-candidate-static-source-review.json';
const STATIC_SHA='3290c68d5633d3d6c174d12c3873265803fa3dd5c02780feccccaf37c033dc10';
const PRIOR_PINS={'candidate-first-cycle-fee-reference.mjs':'10502664dcb4438947e7bf23333db9c556723621d0ac1d84e28d2a3520efc0d8','candidate-second-cycle-fee-reference.mjs':'b35e0c81e4af512227dda6a833fae0d79c397cbe88a9ea153f5363f487511ebd'};
const HEADS={
 parent:{numberHex:'0x49d77c4',hash:'0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1',parentHash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',timestamp:'0x6b359e8e',transactionCount:49,transactionIndex:47,transactionHash:'0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891',transactionListSHA256:'84ef645ff4cf36179c46ba72a18218737c2bcbcb0c4878ee4927a77c942d429d'},
 event:{numberHex:'0x49d77c5',hash:'0xf2144506b01304fac79e4f82ac10c24dc3d124e41c2e18bff9cbbabacfc621dc',parentHash:'0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1',timestamp:'0x6b359e8f',transactionCount:58,transactionIndex:39,transactionHash:'0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86',transactionListSHA256:'3c6f897b8da9acee1417996030bff4de03a1049b6112cf57aefcaf16eed114a0'}
};
const ADDR={pool1:'0x8f905f09c0c1982b7149f35e1d23bd649a65a177',pool2:'0x423a5755a53055d414dee96a286df06215fadcf7',ln:'0xa0e135f0ea5ca04b51926cce4d43ed82d2514260',lp:'0x245d352067e2a06fcdc8f8b63a0c330b2a713c70',weth:'0x4200000000000000000000000000000000000006',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'};
const OBS={pool1:{amountIn:'54170423775901593',amountOut:'86458727',lpFeeAmount:'0',protocolFeeAmount:'0'},pool2:{amountIn:'233271273367671523',amountOut:'372316014',lpFeeAmount:'0',protocolFeeAmount:'0'}};
const LN_HYPOTHESIS={bytes:12398,sha256:'1fea7c9d652145072cdcf8e47887f38a4c97e32b3ad2a6c8b3590affb0917495',keccak256:'0x80d4eb6d6b3107a4bcc9d39c1a787073716511ec915bfcf69300e136fab44bb9',basis:'Independent candidate from verified exact solc 0.8.24 and pool compilation settings, self-address relocation only; separate library deployment settings unproven. Comparison is a hypothesis, not a library audit.'};
const ABI=new Interface(['function xToken() view returns(address)','function yToken() view returns(address)','function lpToken() view returns(address)','function paused() view returns(bool)','function getFeeInfo() view returns(uint16,uint16,address,address,uint256)','function getPoolConstants() pure returns(uint256,uint256,uint256,uint16,uint16)','function tbc() view returns(uint256,uint256,uint256,uint256,uint256,uint256,uint256)','function x() view returns(uint256)','function decimals() view returns(uint8)','function simSwap(address,uint256) view returns(uint256,uint256,uint256)']);
const STATIC_BYTES=read(STATIC_PATH);ok(sha(STATIC_BYTES)===STATIC_SHA,'static_review_digest');
const S=JSON.parse(STATIC_BYTES), P=S.futureHistoricalScope;
const GETTERS=['xToken','yToken','lpToken','paused','getFeeInfo','getPoolConstants','tbc','x'];
ok(S.chainId===8453&&P.maxReads===57&&P.chainReads===1&&P.headerReads===4&&P.codeReadsPerAnchor===6&&P.tokenDecimalsPerAnchor===2&&P.quoteReadsPerAnchor===2&&eq(P.poolGettersPerPoolPerAnchor,GETTERS.map(s=>s+'()'))&&Object.keys(HEADS).every(k=>P.anchors[k].hash===HEADS[k].hash&&BigInt(P.anchors[k].number)===BigInt(HEADS[k].numberHex)),'static_scope');
ok(S.pools.length===2&&S.observedReceipt.tx===HEADS.event.transactionHash&&S.observedReceipt.blockHash===HEADS.event.hash,'static_scope');
const CODE_PINS={};
for(const [i,pool] of ['pool1','pool2'].entries()){
 const p=S.pools[i],o=S.observedReceipt.observations[i];ok(p.address===ADDR[pool]&&o.pool===p.address&&p.runtimeReconstructedExactly===true&&p.allSourcesMatch===true&&p.runtimeBytes===23866&&p.staticProxyResolution?.isProxy===false&&Object.values(p.library).length===1&&Object.values(p.library)[0]===ADDR.ln&&o.tokenIn===ADDR.weth&&o.amountIn===OBS[pool].amountIn&&o.amountOut===OBS[pool].amountOut,'static_pool_scope');
 for(const fn of [...GETTERS,'simSwap']){
  const f=p.abi.find(a=>a.type==='function'&&a.name===fn),a=ABI.getFunction(fn);
  ok(f&&eq(f.inputs.map(t=>t.type),a.inputs.map(t=>t.type))&&eq(f.outputs.map(t=>t.type),a.outputs.map(t=>t.type))&&f.stateMutability===a.stateMutability,'static_abi_mismatch');
 }
 ok(['6406','6408','6410'].every((k,j)=>p.immutables[k]===('0x'+'0'.repeat(24)+[ADDR.weth,ADDR.usdc,ADDR.lp][j].slice(2)))&&BigInt(p.immutables['6417'])===12n,'static_immutable_mismatch');
 const feeWords=AbiCoder.defaultAbiCoder().decode(['uint256','uint256'],o.feesLog.data);
 ok(o.feesLog.address===p.address&&o.feesLog.transactionHash===HEADS.event.transactionHash&&o.feesLog.blockHash===HEADS.event.hash&&eq(o.feesLog.topics,[S.eventSignatures.fees])&&String(feeWords[0])===OBS[pool].lpFeeAmount&&String(feeWords[1])===OBS[pool].protocolFeeAmount,'static_fee_event_mismatch');
 CODE_PINS[pool]={bytes:p.runtimeBytes,keccak256:p.runtimeKeccak};
}
ok(ABI.getFunction('simSwap').selector==='0x296fbd20','static_selector_mismatch');
const FALSE_FLAGS={transactionPrestateVerified:false,transactionBodyRootVerified:false,tokenTransferBehaviorVerified:false,lpBehaviorVerified:false,linkedLnIndependentlyAudited:false,permissionlessExecutionVerified:false,allInProfitVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false};
function headerCheck(raw,k){
 const h=HEADS[k];ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');let hash;try{hash=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(hash===h.hash,'header_reconstruction_mismatch');
 ok(Array.isArray(raw.transactions)&&raw.transactions.length===h.transactionCount&&raw.transactions[h.transactionIndex]===h.transactionHash&&sha(Buffer.from(JSON.stringify(raw.transactions)))===h.transactionListSHA256,'header_transaction_list_mismatch');
}
let priorCache=null;
export function verifyPriorQuoteScope(now=Date.now()){
 ok(sha(read(STATIC_PATH))===STATIC_SHA&&Object.entries(PRIOR_PINS).every(([n,h])=>sha(read('./'+n))===h),'prior_source_changed');
 // Archive, prior receipt and header identities independently replayed, once per process.
 if(!priorCache){const p=verifyParent(now),e=verifyEvent(now);ok(p.transactionHash===HEADS.parent.transactionHash&&p.receiptBlockHash===HEADS.parent.hash&&e.transactionHash===HEADS.event.transactionHash&&e.receiptBlockHash===HEADS.event.hash&&e.emittedResidualUsdcUnits==='17446','prior_candidate_mismatch');priorCache={parent:p,event:e};}
 return {staticReviewSHA256:STATIC_SHA,priorSourcePins:structuredClone(PRIOR_PINS),receiptReferences:structuredClone(priorCache)};
}
function schedule(){
 const header=(head,phase)=>({role:head+'_'+phase,head,method:'eth_getBlockByNumber',params:[HEADS[head].numberHex,false]});
 const calls=head=>{
  const block=HEADS[head].hash,code=target=>({role:head+'_'+target+'_code',head,target,method:'eth_getCode',params:[ADDR[target],block]});
  const call=(target,fn,args=[])=>({role:head+'_'+target+'_'+fn,head,target,fn,method:'eth_call',params:[{to:ADDR[target],data:ABI.encodeFunctionData(fn,args)},block]});
  return [...Object.keys(ADDR).map(code),...['pool1','pool2'].flatMap(p=>GETTERS.map(fn=>call(p,fn))),...['weth','usdc'].map(p=>call(p,'decimals')),...['pool1','pool2'].map(p=>call(p,'simSwap',[ADDR.weth,OBS[p].amountIn]))];
 };
 return [{role:'chain',method:'eth_chainId',params:[]},header('parent','pre'),header('event','pre'),...calls('parent'),...calls('event'),header('parent','post'),header('event','post')].map((r,i)=>({id:i+1,...r}));
}
export function buildManifest(){
 const prior=verifyPriorQuoteScope(Date.parse(START)),requests=schedule(),dep=read('../package-lock.json');
 ok(requests.length===57&&sha(dep)==='6723b7a4f9eda074a46799b2cbb34e26083a1edb0113215c6edbee6ff4de111d','fixed_scope_changed');
 return {schemaVersion:1,profile:'second_candidate_altbc_nominal_historical_quotes_v1',purpose:'Exact observed WETH-input public simSwap view at two fixed historical endpoints, not transaction prestate, settlement or all-in profit.',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),heads:structuredClone(HEADS),addresses:structuredClone(ADDR),receiptAmounts:structuredClone(OBS),prior,sourcePins:{observer:sha(read('./altbc-second-candidate-historical-quotes.mjs')),runner:sha(read('./altbc-second-candidate-historical-quotes-runner.mjs')),header:sha(read('./header-log-bloom.mjs')),packageLock:sha(dep)},poolRuntimePins:structuredClone(CODE_PINS),lnHypothesis:structuredClone(LN_HYPOTHESIS),requests,policy:'All 57 fixed origins; no substitute, retry, latest or alternate route. Pool exact static runtime length/Keccak and canonical config required. Linked Ln, LP and token observed code must not change between anchors. Ln candidate fingerprint comparison is not independent audit; unknown/mismatch withholds receipt-output matching qualification. Quote fees are Y units, output net of both fees. Pool expiry is not a getter; swap expiry is caller-supplied and not observed. Transaction list hashes are pinned archive summaries, not body-root proof. No execution or profit claims.',...FALSE_FLAGS};
}
const reasons=new Set(['wrong_chain','linked_runtime_changed','paused_withheld','fee_bounds_mismatch','quote_fee_mismatch','quote_zero_output','constants_mismatch','header_identity_mismatch','header_reconstruction_mismatch','header_transaction_list_mismatch','invalid_code','runtime_length_mismatch','runtime_keccak_mismatch','abi_invalid','getter_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function decode(fn,raw){
 const n=ABI.getFunction(fn).outputs.length;
 ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{64})+$/i.test(raw)&&raw.length===2+64*n,'abi_invalid');
 try{const v=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return Array.from(v,x=>typeof x==='bigint'?String(x):typeof x==='string'?lower(x):x);}
 catch{throw Error('abi_invalid')}
}
function validate(s,raw,rows){
 if(s.role==='chain'){ok(raw==='0x2105','wrong_chain');return{chainId:8453};}
 if(s.method==='eth_getBlockByNumber'){headerCheck(raw,s.head);return{hash:HEADS[s.head].hash,transactionListMatched:true};}
 if(s.method==='eth_getCode'){
  ok(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'invalid_code');
  const b=Buffer.from(raw.slice(2),'hex'),length=b.length,k=keccak256(raw),h=sha(b),pin=CODE_PINS[s.target];
  if(pin){ok(length===pin.bytes,'runtime_length_mismatch');ok(k===pin.keccak256,'runtime_keccak_mismatch');}
  const out={bytes:length,keccak256:k,sha256:h,...(pin?{matchedReviewedStaticReconstruction:true}:{identityOrBehaviorNotProven:true})};
  if(s.head==='event'){
   const p=rows['parent_'+s.target+'_code'];
   ok(p&&p.bytes===length&&p.keccak256===k&&p.sha256===h,'linked_runtime_changed');
  }
  if(s.target==='ln')out.exactCompiledHypothesisMatched=length===LN_HYPOTHESIS.bytes&&k===LN_HYPOTHESIS.keccak256&&h===LN_HYPOTHESIS.sha256;
  return out;
 }
 ok(s.method==='eth_call','fixed_scope_refused');
 const v=decode(s.fn,raw),expected={xToken:ADDR.weth,yToken:ADDR.usdc,lpToken:ADDR.lp};
 if(Object.hasOwn(expected,s.fn)){ok(v[0]===expected[s.fn],'getter_mismatch');return{address:v[0]};}
 if(s.fn==='paused'){ok(v[0]===false,'paused_withheld');return{paused:v[0]};}
 if(s.fn==='getPoolConstants'){
  ok(eq(v,['18','1000000000000000000','10000','20','4980']),'constants_mismatch');
  return{poolNativeDecimals:v[0],fullNativeToken:v[1],feeDenominator:v[2],maxProtocolFee:v[3],maxLpFee:v[4]};
 }
 if(s.fn==='getFeeInfo'){
  ok(BigInt(v[0])<=4980n&&BigInt(v[1])<=20n,'fee_bounds_mismatch');
  return{lpFeeBps:v[0],protocolFeeBps:v[1],collector:v[2],proposedCollector:v[3],collectedProtocolFeeYUnits:v[4]};
 }
 if(s.fn==='tbc')return{packedFloatWords:v,fieldOrder:['b','c','C','xMin','xMax','V','Zn'],conversionAttempted:false};
 if(s.fn==='x')return{packedFloatWord:v[0],conversionAttempted:false};
 if(s.fn==='decimals'){ok(v[0]===(s.target==='weth'?'18':'6'),'getter_mismatch');return{decimals:Number(v[0]),tokenBehaviorVerified:false};}
 if(s.fn==='simSwap'){
  const [amountOut,lpFeeAmount,protocolFeeAmount]=v,fee=rows[s.head+'_'+s.target+'_getFeeInfo'];
  ok(fee&&BigInt(amountOut)>0n,'quote_zero_output');
  const preFees=BigInt(amountOut)+BigInt(lpFeeAmount)+BigInt(protocolFeeAmount),expectedFee=f=>BigInt(f)===0n?0n:preFees*BigInt(f)/10000n+1n;
  ok(BigInt(lpFeeAmount)===expectedFee(fee.lpFeeBps)&&BigInt(protocolFeeAmount)===expectedFee(fee.protocolFeeBps),'quote_fee_mismatch');
  const ln=rows[s.head+'_ln_code'];
  return{tokenIn:ADDR.weth,tokenOut:ADDR.usdc,amountInRaw:OBS[s.target].amountIn,amountOutRaw:amountOut,lpFeeAmountYRaw:lpFeeAmount,protocolFeeAmountYRaw:protocolFeeAmount,outputNetOfFees:true,feeToken:ADDR.usdc,grossBeforeFeesYRaw:String(preFees),observedReceipt:structuredClone(OBS[s.target]),receiptOutputDeltaRaw:String(BigInt(amountOut)-BigInt(OBS[s.target].amountOut)),exactReceiptComparisonQualified:ln.exactCompiledHypothesisMatched,exactReceiptOutputAndFeeMatch:ln.exactCompiledHypothesisMatched?amountOut===OBS[s.target].amountOut&&lpFeeAmount===OBS[s.target].lpFeeAmount&&protocolFeeAmount===OBS[s.target].protocolFeeAmount:null,comparisonScope:'Nominal endpoint only; not exact transaction prestate or proof of execution.'};
 }
 throw Error('fixed_scope_refused');
}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=57,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),rows={},gates={chainMatched:false,parentPreMatched:false,parentPostMatched:false,eventPreMatched:false,eventPostMatched:false,matchedPoolRuntimeCodes:0,observedDependencyCodes:0,validatedPoolGetters:0,verifiedDecimalGetters:0,nominalQuoteResponses:0};
 let failure=null,prev=null;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   rows[s.role]=validate(s,r.result,rows);
   if(s.role==='chain')gates.chainMatched=true;
   else if(s.method==='eth_getBlockByNumber')gates[s.head+(s.role.endsWith('_pre')?'PreMatched':'PostMatched')]=true;
   else if(s.method==='eth_getCode'&&CODE_PINS[s.target])gates.matchedPoolRuntimeCodes++;
   else if(s.method==='eth_getCode')gates.observedDependencyCodes++;
   else if(s.fn==='decimals')gates.verifiedDecimalGetters++;
   else if(s.fn==='simSwap')gates.nominalQuoteResponses++;
   else if(s.method==='eth_call')gates.validatedPoolGetters++;
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'abi_invalid'};}
 }
 const full=!failure&&j.length===57&&gates.chainMatched&&gates.parentPreMatched&&gates.parentPostMatched&&gates.eventPreMatched&&gates.eventPostMatched&&gates.matchedPoolRuntimeCodes===4&&gates.observedDependencyCodes===8&&gates.verifiedDecimalGetters===4&&gates.nominalQuoteResponses===4&&gates.validatedPoolGetters===32;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedOrigins:57,rawRetainedOrigins:j.length,projectionRows:full?rows:null,lnExactCompiledHypothesisMatchedBoth:full?rows.parent_ln_code.exactCompiledHypothesisMatched&&rows.event_ln_code.exactCompiledHypothesisMatched:null,independentlyVerifiedLibrarySourceRuntime:false,interpretation:'Block-end nominal public view results only, exact observed inputs; no transaction prestate, executable route or all-in profit. Unknown library/LP/proxy behavior retained even if candidate hash matches. Receipt match qualification is withheld when compiled Ln hypothesis differs; quote values still raw nominal outputs.'}};
}
export function nextRequest(j,startedAt,finishedAt){verifyPriorQuoteScope(Date.parse(START));return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_historical_altbc_nominal_quotes':'historical_altbc_endblock_nominal_quotes',manifestSHA256:sha(bytes(m)),heads:structuredClone(HEADS),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_nominal_quote_reference':'observed_historical_nominal_quote_reference_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutFinalHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<57;i++){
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
