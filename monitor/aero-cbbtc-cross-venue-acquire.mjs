// Fixed historical conditional direct-view chains. No wallet or execution.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Interface,getAddress,keccak256} from 'ethers';
import {buildPlan,aeroQuoteSpecs,verifyAeroQuote} from './aero-cbbtc-cross-venue-plan.mjs';
import {decodeQuote} from './v3-temporal-direct-followup.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),addr=x=>getAddress(x).toLowerCase(),digest=x=>sha(Buffer.from(JSON.stringify(x,null,2)+'\n')),source=n=>sha(readFileSync(new URL(n,import.meta.url)));
const planSHA='767ec0414b570c49faed3f50217b4c7f8a7ab2e07f4ccfa38b9e22aabc68ea36',dir=new URL('../docs/evidence/',import.meta.url),maxReads=143,pace=525,minPace=520;
const V3=new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)','function getPool(address,address,uint24) view returns(address)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function decimals() view returns(uint8)']);
let proof;
export async function buildManifest(){if(!proof)proof=(async()=>{const raw=readFileSync(new URL('base-2026-12-31-aero-cbbtc-cross-venue-plan.json',dir));ensure(sha(raw)===planSHA,'plan_digest_mismatch');const p=await buildPlan();ensure(raw.toString()===JSON.stringify(p,null,2)+'\n'&&p.rows.length===16&&p.fixedPreQuoteRequests.length===66&&p.cap.maxOriginReads===143,'plan_scope_mismatch');return {schemaVersion:1,planSHA256:planSHA,sourceSHA256:{engine:source('./aero-cbbtc-cross-venue-acquire.mjs'),runner:source('./aero-cbbtc-cross-venue-runner.mjs'),plan:source('./aero-cbbtc-cross-venue-plan.mjs'),v3QuoteDecoder:source('./v3-temporal-direct-followup.mjs'),header:source('./header-log-bloom.mjs')},plan:p,provider:'alchemy_base_mainnet_api_key',maxOriginReads:maxReads,paceMs:pace,minimumObservedPaceMs:minPace,maxResponseBytes:600000,timeoutMs:12000,claimScope:'conditional non-atomic historical view chain only; actual consumed input, transfers, loan availability, execution cost and profit unverified',currentVerified:false,candidateEligible:false,executable:false};})();return structuredClone(await proof);}
export const manifestSHA256=digest;
const validAmount=x=>typeof x==='string'&&/^[1-9][0-9]{0,76}$/.test(x)&&BigInt(x)<1n<<255n;
export function quoteSpec(p,row,legIndex,input){
 ensure([0,1].includes(legIndex)&&validAmount(input)&&p.rows.some(r=>eq(r,row)),'row_scope_invalid');
 const pool=row.poolIds[legIndex],t=row.tokenOrder[legIndex],u=row.tokenOrder[legIndex+1];
 if(pool===p.aeroContext.poolId)return aeroQuoteSpecs(p,t,input);
 const v=p.v3.find(x=>x.poolId===pool);ensure(v&&t!==u,'pool_scope_invalid');
 return [{method:'eth_call',params:[{to:getAddress(v.quoter),data:V3.encodeFunctionData('quoteExactInputSingle',[[t,u,input,v.feePips,0]])},p.head.hash],role:'v3_quote',fn:'quoteExactInputSingle'}];
}
export function verifyFixed(p,s,raw){
 if(s.role==='chain'){ensure(raw==='0x2105','wrong_chain');return;}
 if(s.role==='pre_header'||s.role==='post_header'){ensure(raw.hash===p.head.hash&&raw.parentHash===p.head.parentHash&&BigInt(raw.number)===BigInt(p.head.number)&&BigInt(raw.timestamp)===BigInt(p.head.timestampSeconds)&&reconstructHeaderHash(raw)===raw.hash,'canonical_header_mismatch');return;}
 if(s.method==='eth_getCode'){ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&raw.length<=49154&&keccak256(raw)===s.expectedKeccak256&&(s.expectedRuntimeBytes===undefined||(raw.length-2)/2===s.expectedRuntimeBytes),'runtime_mismatch');return;}
 if(Object.hasOwn(s,'expectedRawResult')){ensure(typeof raw==='string'&&raw.toLowerCase()===s.expectedRawResult.toLowerCase(),'aero_same_hash_getter_mismatch');return;}
 let fn=s.fn;ensure(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'fixed_abi_invalid');
 let val;try{val=V3.decodeFunctionResult(fn,raw);ensure(V3.encodeFunctionResult(fn,val).toLowerCase()===raw.toLowerCase(),'fixed_abi_noncanonical');}catch{throw Error('fixed_abi_invalid');}
 if(s.role==='precision'){ensure(val[0]===BigInt(p.tokens.find(t=>t.address===addr(s.params[0].to)).decimals),'precision_mismatch');return;}
 if(s.expectedAddress!==undefined)ensure(addr(val[0])===s.expectedAddress,'v3_registration_mismatch');
 else if(['factory','token0','token1'].includes(fn))ensure(addr(val[0])===s.expected,'v3_identity_mismatch');
 else ensure(String(val[0])===s.expected,'v3_or_aave_reference_mismatch');
}
const validRevert=r=>r&&r.kind==='execution_reverted'&&[3,-32000].includes(r.code)&&(r.data===null||typeof r.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(r.data)&&r.data.length<=8194)&&Object.keys(r).sort().join(',')==='code,data,kind';
export function parseQuoteRevert(e){if(!e||![3,-32000].includes(e.code)||typeof e.message!=='string'||e.message.length>4096||!/^execution reverted(?:$|:|\s)/i.test(e.message))return null;return {kind:'execution_reverted',code:e.code,data:typeof e.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(e.data)&&e.data.length<=8194?e.data:null};}
const canRevert=s=>['v3_quote','base_quote','total_quote','metaquoter_quote'].includes(s.role);
export async function acquire(rpc,{manifest,approvedManifestSHA256,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const expected=await buildManifest();ensure(eq(manifest,expected)&&approvedManifestSHA256===digest(expected)&&typeof rpc==='function','manifest_not_approved_or_changed');
 const p=expected.plan,journal=[],start=now(),cache=new Map(),rows=p.rows.map((r,i)=>({...r,rowIndex:i,status:'not_attempted',legs:[],returnedUnits:null,grossConditionalUsdcUnits:null,afterReferenceFeeConditionalUsdcUnits:null,afterAssumedGasConditionalUsdcUnits:null,conditionalViewChain:true,actualConsumedInputVerified:false,loanAvailability:'unknown',currentVerified:false,candidateEligible:false,executable:false}));
 let failure=null,canonical=false,active=null,activeRow=null,uniqueV3=0,uniqueAero=0,cacheHits=0;
 const read=async(s,context=null)=>{ensure(journal.length<maxReads,'read_cap');if(journal.length)await wait(pace);const r={id:journal.length+1,method:s.method,params:s.params,role:s.role,context,startedAt:new Date(now()).toISOString()};ensure(!journal.length||Date.parse(r.startedAt)-Date.parse(journal.at(-1).finishedAt)>=minPace,'observed_pace_violation');journal.push(r);active=s;
 try{r.result=await rpc({jsonrpc:'2.0',id:r.id,method:r.method,params:r.params},s,context);}catch(e){if(canRevert(s)&&validRevert(e?.quoteRevert))r.rpcError=e.quoteRevert;else{r.error=typeof e?.safeCode==='string'&&/^[a-z0-9_]{1,80}$/.test(e.safeCode)?e.safeCode:'transport_or_provider_error';throw Error(r.error);}}finally{r.finishedAt=new Date(now()).toISOString();onJournal(r);}return r;};
 try{
 for(const s of p.fixedPreQuoteRequests)verifyFixed(p,s,(await read(s)).result);
 for(const row of rows){activeRow=row;row.status='attempting';let input=row.principalUnits,priorReceiptIds=[];
  for(let li=0;li<2;li++){const pr=p.rows[row.rowIndex],poolId=row.poolIds[li],tokenIn=row.tokenOrder[li],tokenOut=row.tokenOrder[li+1],key=[p.head.hash,poolId,tokenIn,input].join('|');let result=cache.get(key);
   if(result)cacheHits++;
   else{const specs=quoteSpec(p,pr,li,input),isAero=poolId===p.aeroContext.poolId;ensure(journal.length+specs.length<maxReads,'read_cap_requires_post_header');if(isAero)uniqueAero++;else uniqueV3++;ensure(uniqueV3<=16&&uniqueAero<=10,'quote_context_cap');
    const receipts=[];for(let si=0;si<specs.length;si++){const s=specs[si],r=await read(s,{rowIndex:row.rowIndex,legIndex:li,inputUnits:input,priorReceiptIds:[...priorReceiptIds],contextIndex:si});receipts.push(r);if(r.rpcError)break;}
    const reverted=receipts.some(r=>r.rpcError);const ids=receipts.map(r=>r.id);
    if(reverted)result={status:'unavailable',reason:'explicit_quote_revert',receiptIds:ids};
    else if(isAero){const q=verifyAeroQuote(p,tokenIn,input,receipts.map(r=>r.result));result={...q,status:'conditional_quote',amountOutUnits:q.outputUnits,receiptIds:ids};}
    else{const q=decodeQuote(receipts[0].result);result=q.status==='quoted'?{...q,status:'conditional_quote',actualConsumedInputVerified:false,receiptIds:ids}:{...q,receiptIds:ids};}
    cache.set(key,result);
   }
   row.legs.push({poolId,tokenIn,tokenOut,inputUnits:input,actualConsumedInputVerified:false,...result});
   if(result.status!=='conditional_quote'){row.status='quote_unavailable';row.reason=result.reason;row.blockedLaterLegs=1-li;break;}
   input=result.amountOutUnits;priorReceiptIds=result.receiptIds;
  }
  if(row.status==='attempting'){const n=BigInt(row.principalUnits),ret=BigInt(input),gross=ret-n,fee=(n*5n+9999n)/10000n;Object.assign(row,{status:'conditional_historical_view_chain',returnedUnits:String(ret),grossConditionalUsdcUnits:String(gross),estimatedReferenceFeeUsdcUnits:String(fee),afterReferenceFeeConditionalUsdcUnits:String(gross-fee),afterAssumedGasConditionalUsdcUnits:String(gross-fee-50000n)});}
  activeRow=null;
 }
 verifyFixed(p,p.postQuoteRequest,(await read(p.postQuoteRequest)).result);canonical=true;
 }catch(e){failure={role:active?.role??null,rowIndex:activeRow?.rowIndex??null,reason:/^[a-z0-9_]{1,80}$/.test(e.message)?e.message:'validation_error'};if(activeRow?.status==='attempting')activeRow.status='incomplete_after_stop';}
 if(!canonical){for(const row of rows){if(['conditional_historical_view_chain','quote_unavailable'].includes(row.status)){row.rawStatus=row.status;row.status='withheld_canonical_unverified';row.rawConditionalReturnedUnits=row.returnedUnits;row.rawConditionalGrossUsdcUnits=row.grossConditionalUsdcUnits;row.returnedUnits=null;row.grossConditionalUsdcUnits=null;row.afterReferenceFeeConditionalUsdcUnits=null;row.afterAssumedGasConditionalUsdcUnits=null;}}}
 const complete=rows.filter(r=>r.status==='conditional_historical_view_chain'),coverage={plannedRows:16,conditionalQuotedRows:complete.length,quoteUnavailableRows:rows.filter(r=>r.status==='quote_unavailable').length,canonicalWithheldRows:rows.filter(r=>r.status==='withheld_canonical_unverified').length,incompleteRows:rows.filter(r=>r.status==='incomplete_after_stop').length,notAttemptedRows:rows.filter(r=>r.status==='not_attempted').length,uniqueV3,uniqueAero,cacheHits,grossConditionalPositiveRows:complete.filter(r=>BigInt(r.grossConditionalUsdcUnits)>0n).length,afterReferenceFeeConditionalPositiveRows:complete.filter(r=>BigInt(r.afterReferenceFeeConditionalUsdcUnits)>0n).length,afterAssumedGasConditionalPositiveRows:complete.filter(r=>BigInt(r.afterAssumedGasConditionalUsdcUnits)>0n).length};
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_conditional_non_atomic_view_chain',manifestSHA256:approvedManifestSHA256,head:p.head,status:canonical&&!failure?'observed_conditional_view_chains':'partial_or_unavailable',startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),canonicalRecheckMatched:canonical,failure,requests:journal.length,coverage,rows,journal,actualConsumedInputVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,currentVerified:false,candidateEligible:false,executable:false};
}
export async function replayEvidence(a,m,lines=a.journal){
 ensure(a.manifestSHA256===digest(m)&&a.requests===lines.length&&eq(lines,a.journal)&&a.requests<=maxReads&&a.executable===false&&a.currentVerified===false&&a.candidateEligible===false,'archive_scope_mismatch');
 let i=0,clock=Date.parse(a.startedAt),last=null,invalid=false;const b=await acquire(async(req,s,ctx)=>{const r=lines[i++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params)&&r.role===s.role&&eq(r.context,ctx),'journal_scope_mismatch');const st=Date.parse(r.startedAt),end=Date.parse(r.finishedAt);ensure(Number.isFinite(st)&&Number.isFinite(end)&&end>=st&&st>=Date.parse(a.startedAt)&&end<=Date.parse(a.finishedAt)&&(last===null||st-last>=minPace),'journal_time_mismatch');last=end;ensure(['result','error','rpcError'].filter(k=>Object.hasOwn(r,k)).length===1,'journal_result_invalid');if(r.rpcError)ensure(canRevert(s)&&validRevert(r.rpcError),'journal_revert_invalid');if(r.error)ensure(/^[a-z0-9_]{1,80}$/.test(r.error),'journal_error_invalid');}catch{invalid=true;throw Error('replay_invalid');}if(r.error)throw Object.assign(Error(r.error),{safeCode:r.error});if(r.rpcError)throw Object.assign(Error('explicit_quote_revert'),{quoteRevert:r.rpcError});return r.result;},{manifest:m,approvedManifestSHA256:a.manifestSHA256,wait:async()=>{clock+=pace},now:()=>clock,fixture:a.sourceType==='synthetic_transport_fixture'});
 ensure(!invalid&&i===lines.length&&['status','sourceType','head','canonicalRecheckMatched','failure','requests','coverage','rows','actualConsumedInputVerified','loanAvailability','actualExecutionGasUsdcUnits','currentVerified','candidateEligible','executable'].every(k=>eq(a[k],b[k])),'archive_replay_mismatch');return b;
}
