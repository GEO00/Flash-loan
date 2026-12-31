// Narrow historical USD oracle conversion reference; not route costs or profit.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
import {calibratePublishedV4Cycle} from './published-case-calibration.mjs';
import {weiToUsdcUnits} from './costs.mjs';
import {replay as replayState} from './v4-published-cycle-state.mjs';

export const PREFIX='base-2026-12-31-v4-published-cost-reference-';
export const START='2026-12-31T11:03:00.000Z',END='2026-12-31T11:18:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:17,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEADS=Object.freeze({
 parent:Object.freeze({number:'31132550',numberHex:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',parentHash:'0x31fbcb8b15712bbbe5eb6b7b2b7aa30366f84bf93780c50b1b030db2a4f5ce7c',timestamp:'0x684073ef'}),
 event:Object.freeze({number:'31132551',numberHex:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',parentHash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',timestamp:'0x684073f1'})
});
const C=Object.freeze({pool:'0xa238dd80c259a72e81d7e4664a9801593f98d1c5',provider:'0xe20fcbdbffc4dd138ce8b2e6fbb6cb49777ad64d',oracle:'0x2cc0fc26ed4563a5ce5e8bdcfe1a2878676ae156',weth:'0x4200000000000000000000000000000000000006',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'});
const ZERO='0x'+'0'.repeat(40),WEI='367961741176';
const ABI=new Interface(['function ADDRESSES_PROVIDER() view returns(address)','function getPriceOracle() view returns(address)','function BASE_CURRENCY() view returns(address)','function BASE_CURRENCY_UNIT() view returns(uint256)','function getAssetPrice(address) view returns(uint256)']);
const PIN=Object.freeze({prefix:'base-2026-12-31-v4-published-cycle-state-',manifest:'0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367',rg:'d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019',rr:'1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0',jg:'55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265',jr:'3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'});
const SOURCE=Object.freeze({url:'https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Base.sol',gitBlobSha1:'e8aee351d4ae391676c57a079ee5b5918c0db110',basis:'Official address-list source observed; historical getters must return these exact addresses, no target substitution.'});
const FALSE_FLAGS=Object.freeze({oracleSourceRuntimeVerified:false,feedFreshnessVerified:false,wethTokenBehaviorVerified:false,operatorFeeKnown:false,actualRouteGasVerified:false,actualAllInCostVerified:false,settlementVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
function headerCheck(raw,key){
 const h=HEADS[key];
 ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');
 let r;try{r=reconstructPublishedHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(r===h.hash,'header_reconstruction_mismatch');
}
function prior(){
 const f=n=>read('../docs/evidence/'+PIN.prefix+n),m=f('manifest.json'),rg=f('result.json.gz'),jg=f('journal.jsonl.gz');
 ok(sha(m)===PIN.manifest&&sha(rg)===PIN.rg&&sha(jg)===PIN.jg,'prior_archive_mismatch');
 const raw=gunzipSync(rg,{maxOutputLength:LIMITS.maxArchiveBytes}),jr=gunzipSync(jg,{maxOutputLength:LIMITS.maxJournalBytes});
 ok(sha(raw)===PIN.rr&&sha(jr)===PIN.jr,'prior_archive_mismatch');
 const a=JSON.parse(raw),j=jr.toString().trimEnd().split('\n').map(JSON.parse);ok(bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');
 const s=replayState(a,JSON.parse(m),j);
 ok(s.status==='observed_v4_published_cycle_raw_state_only'&&s.requests===43&&s.failure===null&&s.projection.canonicalRecheckMatched&&s.projection.fixture===false,'prior_state_unavailable');
 for(const key of ['parent','event'])for(const phase of ['pre','post']){
  const row=j.find(r=>r.role===key+'_'+phase);ok(row?.method==='eth_getBlockByNumber'&&eq(row.params,[HEADS[key].numberHex,false]),'prior_header_mismatch');headerCheck(row.result,key);
 }
 const c=calibratePublishedV4Cycle();
 ok(c.blockHash===HEADS.event.hash&&c.parentHash===HEADS.parent.hash&&c.observedOuterCostSubsetWei===WEI&&c.outerOperatorFeeWei===null&&c.actualAllInProfitVerified===false,'prior_calibration_mismatch');
 return {transactionHash:c.transactionHash,receiptBlockHash:c.blockHash,receiptExecutionGasProductWei:c.outerExecutionGasProductWei,receiptL1FeeWei:c.outerL1FeeWei,receiptOperatorFeeWei:null,receiptGasSubsetWei:WEI,interpretation:'Execution gas product plus L1 fee of original published receipt only; operator fee unknown, no payer association, all-in or new route cost.'};
}
function schedule(){
 const header=(head,phase)=>({role:head+'_'+phase,method:'eth_getBlockByNumber',params:[HEADS[head].numberHex,false]});
 const calls=head=>{
  const call=(role,to,fn,args=[])=>({role,headRole:head,method:'eth_call',params:[{to,data:ABI.encodeFunctionData(fn,args)},HEADS[head].hash]});
  return [call('address_provider',C.pool,'ADDRESSES_PROVIDER'),call('price_oracle',C.provider,'getPriceOracle'),call('base_currency',C.oracle,'BASE_CURRENCY'),call('currency_unit',C.oracle,'BASE_CURRENCY_UNIT'),call('weth_price',C.oracle,'getAssetPrice',[C.weth]),call('usdc_price',C.oracle,'getAssetPrice',[C.usdc])];
 };
 return [{role:'chain',method:'eth_chainId',params:[]},header('parent','pre'),header('event','pre'),...calls('parent'),...calls('event'),header('parent','post'),header('event','post')].map((r,i)=>({id:i+1,...r}));
}
export function buildManifest(){
 const cost=prior(),requests=schedule();ok(requests.length===17,'fixed_scope_changed');
 return {schemaVersion:1,profile:'v4_published_historical_oracle_reference_v1',purpose:'Convert original receipt gas subset using two historical same-currency oracle ratios. Not actual new route cost or price.',source:{stateArchive:structuredClone(PIN),aaveOfficialAddressReference:structuredClone(SOURCE),observerSHA256:sha(read('./v4-published-cost-reference.mjs')),runnerSHA256:sha(read('./v4-published-cost-reference-runner.mjs')),calibrationSHA256:sha(read('./published-case-calibration.mjs')),costsSHA256:sha(read('./costs.mjs')),historicalHeaderSHA256:sha(read('./base-published-arb-cases.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),heads:structuredClone(HEADS),addresses:structuredClone(C),receiptReference:cost,requests,policy:'No target substitution; strict positive same-unit USD prices; all oracle projections withheld absent both final headers. Historical gas subset only, operator unknown.',...FALSE_FLAGS};
}
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','abi_invalid','provider_binding_mismatch','oracle_binding_mismatch','currency_mismatch','unit_mismatch','price_not_positive','conversion_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function decode(fn,raw){ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'abi_invalid');try{const v=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return v[0]}catch{throw Error('abi_invalid')}}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=17,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),gates={chainMatched:false,parentPreMatched:false,eventPreMatched:false,parentPostMatched:false,eventPostMatched:false},p={parent:{headRole:'parent'},event:{headRole:'event'}};
 let failure=null,prev=null,rawOracleReads=0;
 for(let i=0;i<j.length;i++){
  const r=j[i],s=requests[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
  prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true;}
   else if(s.method==='eth_getBlockByNumber'){const [key,phase]=s.role.split('_');headerCheck(r.result,key);gates[key+(phase==='pre'?'PreMatched':'PostMatched')]=true;}
   else{
    rawOracleReads++;const row=p[s.headRole];
    switch(s.role){
     case 'address_provider':ok(lower(decode('ADDRESSES_PROVIDER',r.result))===C.provider,'provider_binding_mismatch');row.addressProvider=C.provider;break;
     case 'price_oracle':ok(lower(decode('getPriceOracle',r.result))===C.oracle,'oracle_binding_mismatch');row.oracle=C.oracle;break;
     case 'base_currency':ok(lower(decode('BASE_CURRENCY',r.result))===ZERO,'currency_mismatch');row.baseCurrency='USD';break;
     case 'currency_unit':ok(decode('BASE_CURRENCY_UNIT',r.result)===100000000n,'unit_mismatch');row.currencyUnit='100000000';break;
     case 'weth_price':case 'usdc_price':{const v=decode('getAssetPrice',r.result);ok(v>0n,'price_not_positive');row[s.role==='weth_price'?'wethPrice':'usdcPrice']=String(v);break;}
     default:throw Error('fixed_scope_refused');
    }
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'abi_invalid'};}
 }
 let full=!failure&&j.length===17&&rawOracleReads===12&&Object.values(gates).every(x=>x===true);
 if(full){try{for(const row of Object.values(p)){row.blockHash=HEADS[row.headRole].hash;row.originalReceiptGasSubsetWei=WEI;row.originalReceiptGasSubsetReferenceUsdcUnits=String(weiToUsdcUnits(BigInt(WEI),BigInt(row.wethPrice),BigInt(row.usdcPrice)));}}catch{failure={id:17,role:'event_post',reason:'conversion_invalid'};full=false;}}
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedHeads:2,plannedOracleReads:12,rawRetainedOracleReads:rawOracleReads,reconciledHeads:full?2:0,rows:full?Object.values(p):null,interpretation:'Original receipt execution plus L1 fee subset converted at each historical oracle ratio, ceil raw USDC units. No route gas, operator fee, feed freshness, executable exchange or all-in cost verified.'}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:'historical_v4_published_oracle_cost_reference',manifestSHA256:sha(bytes(m)),heads:structuredClone(HEADS),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_historical_oracle_cost_reference_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutBothHeaders:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{}}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<17;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
  catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString());
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt);ok(eq(a,b),'archive_replay_mismatch');return b;
}
