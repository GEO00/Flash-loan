// Narrow historical USD oracle conversion reference; not route costs or profit.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readSevenTransferObservations} from './base-seven-candidate-transfer-observations.mjs';
import {weiToUsdcUnits} from './costs.mjs';


export const PREFIX='base-2026-12-31-candidate-second-cycle-fee-reference-';
export const START='2026-12-31T23:37:00.000Z',END='2026-12-31T23:41:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:9,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,maxJournalBytes:6*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url));
const HEADS=Object.freeze({
 event:Object.freeze({number:String(BigInt('0x49d77c5')),numberHex:'0x49d77c5',hash:'0xf2144506b01304fac79e4f82ac10c24dc3d124e41c2e18bff9cbbabacfc621dc',parentHash:'0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1',timestamp:'0x6b359e8f'})
});
const C=Object.freeze({pool:'0xa238dd80c259a72e81d7e4664a9801593f98d1c5',provider:'0xe20fcbdbffc4dd138ce8b2e6fbb6cb49777ad64d',oracle:'0x2cc0fc26ed4563a5ce5e8bdcfe1a2878676ae156',weth:'0x4200000000000000000000000000000000000006',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'});
const ZERO='0x'+'0'.repeat(40),WEI='6092679106681',RESIDUAL='17446',TX='0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86';
const ABI=new Interface(['function ADDRESSES_PROVIDER() view returns(address)','function getPriceOracle() view returns(address)','function BASE_CURRENCY() view returns(address)','function BASE_CURRENCY_UNIT() view returns(uint256)','function getAssetPrice(address) view returns(uint256)']);
const PIN=Object.freeze({prefix:'base-2026-12-31-fixed-receipt-census-',manifest:'9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5',rg:'dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d',rr:'9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487',jg:'d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23',jr:'38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232'});
const SOURCE=Object.freeze({url:'https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Base.sol',gitBlobSha1:'e8aee351d4ae391676c57a079ee5b5918c0db110',basis:'Official address-list source observed; historical getters must return these exact addresses, no target substitution.'});
const FALSE_FLAGS=Object.freeze({oracleSourceRuntimeVerified:false,feedFreshnessVerified:false,wethTokenBehaviorVerified:false,operatorFeeKnown:false,actualRouteGasVerified:false,costPayerAssociationVerified:false,privateSubmissionCostKnown:false,transactionPrestateVerified:false,historicalPoolIdentityVerified:false,unknownCustomEmitterSemanticsVerified:false,permissionlessExecutionVerified:false,tokenIdentityVerified:false,tokenDecimalsVerified:false,ownershipVerified:false,transactionBodyRootVerified:false,actualAllInCostVerified:false,settlementVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
function headerCheck(raw,key){
 const h=HEADS[key];
 ok(raw&&raw.number===h.numberHex&&raw.hash===h.hash&&raw.parentHash===h.parentHash&&raw.timestamp===h.timestamp,'header_identity_mismatch');
 let r;try{r=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(r===h.hash,'header_reconstruction_mismatch');
 ok(Array.isArray(raw.transactions)&&raw.transactions.length===58&&raw.transactions[39]===TX&&sha(Buffer.from(JSON.stringify(raw.transactions)))==='3c6f897b8da9acee1417996030bff4de03a1049b6112cf57aefcaf16eed114a0','header_transaction_list_mismatch');
}
// The second exact financing/forwarded residual observation was fixed by prior broad-layout/transfer analysis before either oracle comparison.
// No oracle price or net arithmetic selected the candidate; the raw financing and intermediary closed
// transfer layout is only an emitted pattern, not verified profit.
let cachedReceiptReference=null;
export function verifyPriorCandidate(now=Date.now()){
 const f=n=>read('../docs/evidence/'+PIN.prefix+n),m=f('manifest.json'),rg=f('result.json.gz'),jg=f('journal.jsonl.gz');
 ok(sha(m)===PIN.manifest&&sha(rg)===PIN.rg&&sha(jg)===PIN.jg,'prior_archive_mismatch');
 const raw=gunzipSync(rg,{maxOutputLength:LIMITS.maxArchiveBytes}),jr=gunzipSync(jg,{maxOutputLength:LIMITS.maxJournalBytes});
 ok(sha(raw)===PIN.rr&&sha(jr)===PIN.jr,'prior_archive_mismatch');
 const a=JSON.parse(raw),j=jr.toString().trimEnd().split('\n').map(JSON.parse);ok(bytes(a).equals(raw)&&journalBytes(j).equals(jr)&&eq(a.journal,j),'prior_archive_noncanonical');
 const lock=JSON.parse(f('acquisition.lock'));ok(lock.manifestSHA256===PIN.manifest&&Date.parse(lock.startedAt)<=Date.parse(a.startedAt)&&Date.parse(a.finishedAt)+LIMITS.minPaceMs<=now,'prior_lock_or_pace');
 for(const phase of ['pre','post']){
  const rows=j.filter(r=>r.role===phase+'_header'&&r.method==='eth_getBlockByNumber'&&eq(r.params,[HEADS.event.numberHex,false]));ok(rows.length===1,'prior_header_mismatch');headerCheck(rows[0].result,'event');
 }
 ok(sha(read('./base-seven-candidate-transfer-observations.mjs'))==='69ce519909d40eb5b3688d364d693ae805a2018f96bc66ed86837b9bfe46c4b6','candidate_source_changed');
 if(!cachedReceiptReference){
  const c=readSevenTransferObservations(),r=c.rows[1];
  ok(c.selectedCandidates===7&&c.verifiedCandidates===7&&c.economicDenominator===null&&r.transactionHash===TX&&r.blockNumber===HEADS.event.number&&r.blockHash===HEADS.event.hash&&r.transactionIndex==='39'&&r.feeReference.sumWei===WEI&&r.feeReference.operatorFeeWei===null&&r.allInProfitVerified===false,'prior_candidate_mismatch');
  const U=C.usdc,W=C.weth,A='0x82e1b1b4a368620253a390404b1de4fe225e6086',F='0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb',L='0x72ab388e2e2f6facef59e3c3fa2c4e29011c2d38',M='0x4a7af46bc8abc00048c6c7920a1488daf568366c',X='0x8f905f09c0c1982b7149f35e1d23bd649a65a177',Y='0x423a5755a53055d414dee96a286df06215fadcf7',R='0x95b63e2a90697daa2dc2f720d938f5be103d46b4';
  const expected=[[63,U,F,A,'700000000000'],[64,W,L,A,'114155927815168872'],[65,U,A,L,'182190850'],[67,W,M,A,'173285769328404244'],[68,U,A,M,'276566445'],[70,W,A,X,'54170423775901593'],[74,U,X,A,'86458727'],[75,W,A,Y,'233271273367671523'],[79,U,Y,A,'372316014'],[80,U,A,R,RESIDUAL],[81,U,A,F,'700000000000']];
  ok(r.providerOuterTo===A&&eq(r.transfers.map(t=>[t.index,t.token,t.from,t.to,t.rawAmount]),expected)&&r.actorRows.length===2&&r.actorRows.every(t=>t.rawNetEmittedUnits==='0'),'prior_transfer_layout_mismatch');
  ok(86458727n+372316014n-182190850n-276566445n===BigInt(RESIDUAL)&&114155927815168872n+173285769328404244n===54170423775901593n+233271273367671523n,'prior_transfer_arithmetic');
  cachedReceiptReference={transactionHash:r.transactionHash,receiptBlockHash:r.blockHash,receiptExecutionGasProductWei:r.feeReference.executionGasProductWei,receiptL1FeeWei:r.feeReference.l1FeeWei,receiptOperatorFeeWei:null,receiptGasSubsetWei:WEI,emittedResidualUsdcUnits:RESIDUAL,fundingTransferUsdcUnits:'700000000000',repaymentTransferUsdcUnits:'700000000000',forwardedResidualRecipient:R,unknownCustomEmitters:[X,Y],selectionBasis:'Second fixed broad-layout candidate, exact raw financing plus forwarded residual arithmetic known before oracle reads, not prior comparison outcome.',interpretation:'Receipt execution plus L1 fee subset and emitted forwarded address-layout residual only. Two returning emitters use unclassified custom event layouts; historical token/venue identity, token decimals, operator/private fee, payer attribution, ownership, permissionless execution, balances, settlement and profit unverified.'};

 }
 return structuredClone(cachedReceiptReference);
}
function schedule(){
 const header=(head,phase)=>({role:head+'_'+phase,method:'eth_getBlockByNumber',params:[HEADS[head].numberHex,false]});
 const calls=head=>{
  const call=(role,to,fn,args=[])=>({role,headRole:head,method:'eth_call',params:[{to,data:ABI.encodeFunctionData(fn,args)},HEADS[head].hash]});
  return [call('address_provider',C.pool,'ADDRESSES_PROVIDER'),call('price_oracle',C.provider,'getPriceOracle'),call('base_currency',C.oracle,'BASE_CURRENCY'),call('currency_unit',C.oracle,'BASE_CURRENCY_UNIT'),call('weth_price',C.oracle,'getAssetPrice',[C.weth]),call('usdc_price',C.oracle,'getAssetPrice',[C.usdc])];
 };
 return [{role:'chain',method:'eth_chainId',params:[]},header('event','pre'),...calls('event'),header('event','post')].map((r,i)=>({id:i+1,...r}));
}
export function buildManifest(){
 const cost=verifyPriorCandidate(Date.parse(START)),requests=schedule();ok(requests.length===9,'fixed_scope_changed');
 return {schemaVersion:1,profile:'second_layout_candidate_historical_oracle_reference_v1',purpose:'Convert frozen second broad-layout candidate receipt gas subset using the same exact historical block-end oracle ratio and compare against emitted residual. Not transaction-prestate or realized profit.',source:{receiptArchive:structuredClone(PIN),aaveOfficialAddressReference:structuredClone(SOURCE),observerSHA256:sha(read('./candidate-second-cycle-fee-reference.mjs')),runnerSHA256:sha(read('./candidate-second-cycle-fee-reference-runner.mjs')),candidateTransferSHA256:sha(read('./base-seven-candidate-transfer-observations.mjs')),costsSHA256:sha(read('./costs.mjs')),historicalHeaderSHA256:sha(read('./header-log-bloom.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:structuredClone(LIMITS),heads:structuredClone(HEADS),addresses:structuredClone(C),conversionAssumedTokenDecimals:{weth:18,usdc:6},receiptReference:cost,requests,policy:'No target substitution; strict positive same-unit USD prices; all oracle projections withheld absent final header. Historical gas subset only, operator and private submission unknown; token decimals, historical venue/token identity and two returning custom-emitter semantics unverified.',...FALSE_FLAGS};
}
const reasons=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','header_transaction_list_mismatch','abi_invalid','provider_binding_mismatch','oracle_binding_mismatch','currency_mismatch','unit_mismatch','price_not_positive','conversion_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result};
}
function decode(fn,raw){ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw),'abi_invalid');try{const v=ABI.decodeFunctionResult(fn,raw);ok(lower(ABI.encodeFunctionResult(fn,v))===lower(raw),'abi_invalid');return v[0]}catch{throw Error('abi_invalid')}}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=9,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const requests=schedule(),gates={chainMatched:false,eventPreMatched:false,eventPostMatched:false},p={event:{headRole:'event'}};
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
 let full=!failure&&j.length===9&&rawOracleReads===6&&Object.values(gates).every(x=>x===true);
 if(full){try{for(const row of Object.values(p)){row.blockHash=HEADS[row.headRole].hash;row.conversionAssumedTokenDecimals={weth:18,usdc:6};row.originalReceiptGasSubsetWei=WEI;row.originalReceiptGasSubsetReferenceUsdcUnits=String(weiToUsdcUnits(BigInt(WEI),BigInt(row.wethPrice),BigInt(row.usdcPrice)));row.emittedResidualUsdcUnits=RESIDUAL;row.emittedResidualMinusFeeSubsetReferenceUsdcUnits=String(BigInt(RESIDUAL)-BigInt(row.originalReceiptGasSubsetReferenceUsdcUnits));}}catch{failure={id:9,role:'event_post',reason:'conversion_invalid'};full=false;}}
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:requests[j.length]?.role||'event_post',reason:'fixed_acquisition_incomplete'};
 return {gates,failure,next:!full&&!failure?requests[j.length]:null,projection:{canonicalRecheckMatched:full,plannedHeads:1,plannedOracleReads:6,rawRetainedOracleReads:rawOracleReads,reconciledHeads:full?1:0,rows:full?Object.values(p):null,interpretation:'Original receipt execution plus L1 fee subset converted at block end, ceil raw USDC units, and subtracted from observed transfer-layout residual. Arithmetic comparison only, conditional on 18/6 token decimal assumptions; block-end not prestate. Operator/private submission cost, feed freshness, ownership, token behavior, all-in profit, token decimals, historical venue identities and two returning custom-emitter semantics unverified.'}};
}
export function nextRequest(j,startedAt,finishedAt){return reduce(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean','archive_fixture_flag_required');
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_second_layout_candidate_fee_subset_oracle_reference':'historical_second_layout_candidate_fee_subset_oracle_reference',manifestSHA256:sha(bytes(m)),heads:structuredClone(HEADS),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_oracle_cost_reference':'observed_historical_oracle_cost_reference_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection,projectionWithheldWithoutFinalHeader:!r.projection.canonicalRecheckMatched,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<9;i++){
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
