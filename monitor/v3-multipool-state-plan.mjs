// Fixed topology direct historical state acquisition contract. Offline planning
// only; a future reviewer must bind the quote archive and authorize a transport.
// Reuses the frozen validated-word decoder; no new arithmetic, generic RPC or execution.
import {createHash} from 'node:crypto';
import {Interface,getAddress,keccak256} from 'ethers';
import {buildV3MarketScope} from './v3-market-scope.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {validateWord} from './v3-local-state.mjs';
const scope=buildV3MarketScope('weth-cbbtc-usdc-common-low-fees-v2');
const head=Object.freeze({number:'77474371',hash:'0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723',parentHash:'0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c',timestampSeconds:1798685249});
const assets=scope.assets,cb=assets.find(t=>t.symbol==='cbBTC').address;
const pools=scope.pools.filter(p=>p.token0===cb||p.token1===cb);
const loan='0xA238Dd80C259a72e81d7e4664a9801593F98d1c5';
const clone=x=>structuredClone(x),same=(a,b)=>getAddress(a)===getAddress(b),ensure=(b,r)=>{if(!b)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=b=>createHash('sha256').update(b).digest('hex');
const bounded=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const digest=x=>sha(Buffer.from(stable(x)));
ensure(scope.pools.length===12&&pools.length===8,'unexpected_topology');
const abi=new Interface(['function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function feeAmountTickSpacing(uint24) view returns(int24)','function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function lmPool() view returns(address)']);
const slots={'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])};
const bindings=[...new Map(pools.map(p=>[p.venue,{venue:p.venue,factory:p.factory,lens:p.lens}])).values()];
const cap=Object.freeze({preflightReads:89,maximumStateReads:137,paceMs:520,minimumObservedPaceMs:500,maxResponseBytes:600000,timeoutMs:12000,retries:0});
export const MULTIPOOL_PLAN_BOUNDS=cap;
export const MULTIPOOL_TOPOLOGY_SHA256=digest({head,assets,pools,bindings,cap});
const coreHeader=h=>{const n=normalizeHead(h);return {number:n.number,hash:n.hash,parentHash:n.parentHash,timestampSeconds:n.timestampSeconds};};
const cleanCode=e=>{ensure(typeof e==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(e),'invalid_runtime_code');return keccak256(e);};
const decode=(i,fn,raw)=>{ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'invalid_result');const v=i.decodeFunctionResult(fn,raw);ensure(i.encodeFunctionResult(fn,v).toLowerCase()===raw.toLowerCase(),'noncanonical_abi_result');return v;};
function makeSpecs(words){
 const rows=[];const add=(method,params,role,scopeId,fn=null,expected=null)=>rows.push({id:rows.length+1,method,params,role,scopeId,fn,expected});
 const call=(to,fn,args,role,id,expected=null,interfaceABI=abi)=>add('eth_call',[{to:getAddress(to),data:interfaceABI.encodeFunctionData(fn,args)},head.hash],role,id,fn,expected);
 const header=()=>add('eth_getBlockByNumber',['0x'+BigInt(head.number).toString(16),false],'header','global');
 add('eth_chainId',[],'chain','global');header();
 for(const t of assets)call(t.address,'decimals',[],'precision',t.address,t.decimals);
 call(loan,'FLASHLOAN_PREMIUM_TOTAL',[],'premium','global');
 for(const v of bindings){
  add('eth_getCode',[getAddress(v.lens),head.hash],'lens_runtime',v.venue);
  for(const fee of [100,500])call(v.factory,'feeAmountTickSpacing',[fee],'factory_spacing',v.venue+':'+fee);
 }
 for(const p of pools){
  const id=p.poolId;
  call(p.factory,'getPool',[p.token0,p.token1,p.feePips],'registration',id,id);
  add('eth_getCode',[getAddress(id),head.hash],'pool_runtime',id);
  for(const [fn,expected] of [['factory',p.factory],['token0',p.token0],['token1',p.token1],['fee',p.feePips],['tickSpacing',null]])call(id,fn,[],'pool_identity',id,expected);
  call(id,'slot0',[],'slot',id,null,slots[p.venue]);call(id,'liquidity',[],'liquidity',id);
  if(p.venue==='pancakeswap-v3')call(id,'lmPool',[],'lm_pool',id);
  for(const w of words[id]??[]){call(id,'tickBitmap',[w],'bitmap',id+':'+w);call(p.lens,'getPopulatedTicksInWord',[id,w],'lens_word',id+':'+w);}
 }
 header();return rows;
}
export function buildMultipoolPreflightPlan(){
 const schedule=makeSpecs({});ensure(schedule.length===cap.preflightReads,'budget_mismatch');
 return clone({schemaVersion:2,stage:'preflight',topologySHA256:MULTIPOOL_TOPOLOGY_SHA256,scopeId:scope.scopeId,sourceRegistrySHA256:scope.sourceRegistrySHA256,head,assets,pools,bindings,words:{},bounds:cap,schedule,quoteSourceSHA256:null,networkAuthorized:false,currentVerified:false,executable:false});
}
function stageData(plan,journal){
 ensure(plan&&plan.topologySHA256===MULTIPOOL_TOPOLOGY_SHA256&&eq(plan.schedule,makeSpecs(plan.words)),'schedule_scope_mismatch');
 ensure(Array.isArray(journal)&&journal.length<=plan.schedule.length,'journal_scope_mismatch');
 let previous=null,minGapMs=null;const map=new Map(),paceViolations=[];
 for(let j=0;j<journal.length;j++){
  const r=journal[j],s=plan.schedule[j];ensure(r.id===s.id&&r.method===s.method&&eq(r.params,s.params),'receipt_scope_mismatch');
  const start=Date.parse(r.startedAt),end=Date.parse(r.finishedAt);ensure(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&start>=head.timestampSeconds*1000&&(previous===null||start>=previous),'receipt_clock_mismatch');
  if(previous!==null){const gap=start-previous;minGapMs=minGapMs===null?gap:Math.min(minGapMs,gap);if(gap<cap.minimumObservedPaceMs)paceViolations.push({id:r.id,gapMs:gap,requiredMs:cap.minimumObservedPaceMs});}previous=end;
  ensure(r.error?(!Object.hasOwn(r,'result')&&j===journal.length-1):Object.hasOwn(r,'result'),'receipt_result_mismatch');
  if(!r.error)map.set(s.role+'|'+s.scopeId+'|'+s.fn,r.result);
 }
 const complete=journal.length===plan.schedule.length&&!journal.at(-1)?.error;
 // No partial lane becomes verified; final canonical header required for any usable snapshot.
 if(complete){ensure(journal[0].result==='0x2105','chain_mismatch');ensure(eq(coreHeader(journal[1].result),head)&&eq(coreHeader(journal.at(-1).result),head),'canonical_header_mismatch');}
 const take=(role,id,fn=null)=>{const k=role+'|'+id+'|'+fn;ensure(map.has(k),'missing_receipt');return map.get(k)};
 const call=(role,id,fn,i=abi)=>decode(i,fn,take(role,id,fn));
 const observed=[];let premium=null;
 try{const p=call('premium','global','FLASHLOAN_PREMIUM_TOTAL')[0];ensure(p<=1000n,'premium_invalid');premium=String(p);}catch{}
 for(const p of pools){
  const id=p.poolId;try{
   ensure(complete,'incomplete_cohort');
   for(const t of assets.filter(t=>[p.token0,p.token1].includes(t.address)))ensure(Number(call('precision',t.address,'decimals')[0])===t.decimals,'precision_mismatch');
   ensure(same(call('registration',id,'getPool')[0],id),'registration_mismatch');
   for(const [fn,v] of [['factory',p.factory],['token0',p.token0],['token1',p.token1]])ensure(same(call('pool_identity',id,fn)[0],v),'identity_mismatch');
   ensure(Number(call('pool_identity',id,'fee')[0])===p.feePips,'fee_mismatch');
   const spacing=Number(call('pool_identity',id,'tickSpacing')[0]),factorySpacing=Number(call('factory_spacing',p.venue+':'+p.feePips,'feeAmountTickSpacing')[0]);ensure(bounded(spacing,1,16383)&&spacing===factorySpacing,'factory_spacing_mismatch');
   const poolRuntimeKeccak256=cleanCode(take('pool_runtime',id)),lensRuntimeKeccak256=cleanCode(take('lens_runtime',p.venue));
   const so=call('slot',id,'slot0',slots[p.venue]);const tick=Number(so[1]);ensure(so[0]>4295128739n&&so[0]<1461446703485210103287273052203988822378723970342n&&bounded(tick,-887272,887271)&&so[6]===true,'slot_invalid');
   const L=call('liquidity',id,'liquidity')[0];ensure(L>0n,'zero_active_liquidity');
   const lmPool=p.venue==='pancakeswap-v3'?getAddress(call('lm_pool',id,'lmPool')[0]):null;
   const activeWord=Math.floor(tick/spacing/256),bitmapWords=[];
   if(plan.stage==='state'){
    ensure(eq(plan.words[id],[activeWord-1,activeWord,activeWord+1]),'active_word_not_covered');
    for(const w of plan.words[id]){const bitmap=call('bitmap',id+':'+w,'tickBitmap')[0],rows=call('lens_word',id+':'+w,'getPopulatedTicksInWord')[0];const v=validateWord(w,BigInt(spacing),bitmap,rows);bitmapWords.push({...v,ticks:v.ticks.map(t=>({...t,tick:Number(t.tick)}))});}
   }
   observed.push({poolId:id,status:plan.stage==='state'?'state_observed':'identity_preflight_observed',factoryFeeSpacing:factorySpacing,activeWord,poolRuntimeKeccak256,lensRuntimeKeccak256,snapshot:{poolAddress:id,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:spacing,sqrtPriceX96:String(so[0]),tick,liquidity:String(L),bitmapWords,lmPool,block:head},executable:false});
  }catch(e){observed.push({poolId:id,status:'unavailable',reason:/^[a-z_]+$/.test(e.message)?e.message:'invalid_pool_receipt',snapshot:null,executable:false});}
 }
 return {schemaVersion:2,stage:plan.stage,topologySHA256:MULTIPOOL_TOPOLOGY_SHA256,journalSHA256:digest(journal),complete,requests:journal.length,minGapMs,paceViolations,strictPacingPassed:complete&&paceViolations.length===0,observed,premiumBps:premium,providerCompletenessProven:false,currentVerified:false,executable:false};
}
export function inspectMultipoolPreflight(journal){return stageData(buildMultipoolPreflightPlan(),journal);}
export function buildMultipoolStatePlan(preflightJournal){
 const p=inspectMultipoolPreflight(preflightJournal);ensure(p.complete&&p.strictPacingPassed,'preflight_contract_failed');
 const words={};for(const row of p.observed)if(row.status==='identity_preflight_observed'){const w=row.activeWord;ensure(bounded(w-1,-32768,32767)&&bounded(w+1,-32768,32767),'word_scope_overflow');words[row.poolId]=[w-1,w,w+1];}
 const schedule=makeSpecs(words);ensure(schedule.length<=cap.maximumStateReads,'budget_mismatch');
 return clone({...buildMultipoolPreflightPlan(),stage:'state',words,schedule,preflightJournalSHA256:p.journalSHA256,preflightUnavailable:p.observed.filter(r=>r.status==='unavailable').map(r=>({poolId:r.poolId,reason:r.reason}))});
}
export function inspectMultipoolState(preflightJournal,stateJournal){
 const pre=inspectMultipoolPreflight(preflightJournal),plan=buildMultipoolStatePlan(preflightJournal),state=stageData(plan,stateJournal);
 for(const row of state.observed){if(row.status!=='state_observed')continue;const prior=pre.observed.find(r=>r.poolId===row.poolId);if(prior?.status!=='identity_preflight_observed'||row.poolRuntimeKeccak256!==prior.poolRuntimeKeccak256||row.lensRuntimeKeccak256!==prior.lensRuntimeKeccak256||!eq({...row.snapshot,bitmapWords:[]},prior.snapshot)){row.status='unavailable';row.reason='independent_preflight_state_mismatch';row.snapshot=null;}}
 return {...state,preflightJournalSHA256:pre.journalSHA256,strictPacingPassed:pre.strictPacingPassed&&state.strictPacingPassed,providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false};
}
