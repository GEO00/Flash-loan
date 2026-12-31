// Fixed archived WETH/USD Coin pair, actual comparison only. No execution or dynamic RPC.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,sep} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {performance} from 'node:perf_hooks';
import {Interface,getAddress,keccak256} from 'ethers';
import {loadPinnedTwelveInputs} from './v3-reviewed-pinned-parity-v3.mjs';
import {readMultipoolStateEvidence} from './v3-multipool-state-archive.mjs';
import {prepareReviewedV4} from './v3-reviewed-quote-v4.mjs';
import {validateWord} from './v3-dual-state-state.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';

const ensure=(b,r)=>{if(!b)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const lower=a=>a.toLowerCase(),addr=getAddress,validBytes=x=>typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x);
const root=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-weth-two-pool-aggregate-';
const frozen={
 'v3-reviewed-pinned-parity-v3.mjs':'674409d2459f8d8c825080b4484f8c6236c398984747a4e50195c6ba2f86c12d',
 'v3-reviewed-quote-v4.mjs':'fe814acae636e55ea43abb9394de05f9e9db2831c8d533c774990bf06715b2de',
 'v3-dual-state-state.mjs':'3a56f19ccb3a004166a7c617979dc6e1565ec763ad7cbad613aabeb9f87afc55',
 'header-log-bloom.mjs':'35c8e4bb10775a267132f4d2c00620cc4484a41f3657ee2ade8c1fef5044a0d5',
 'v3-multipool-state-archive.mjs':'47fb661450a1369023ffbe95f48d025c0b173f9c58280325982e8ff12cca1651',
 'v3-local-quote.mjs':'8c4136f8d4f3071f138c0e4dfb2d0af82b1b9b7ec5c4c28593e00b6bc6e7c15b',
 'v3-reviewed-profile-v3.mjs':'97fb059d40f3e623938e531b597081c6b715162bd80318240fca9997d309af2c',
 'v3-12pool-direct.mjs':'b5540fd9b4f57b860016ac2d1ebe81e90da607c6d31b155280617df9106f8f8d',
 'v3-dual-state-archive.mjs':'03fecaa849a6f060c4be434945e621be4feed5e0c62135c7cef34ffb3a4d500c',
 'v3-fee500-state-archive.mjs':'3f3caae08aebf1ea7dfdb7feba3e0547c9d3c68e283f937ee575e5670217f637',
 'v3-dual-state-replay.mjs':'f4826607d6e9adb6d1741cab7d308259d465698b990b0a8138f2d076681c2ad3',
 'v3-fee500-state-replay.mjs':'ea7255e3e285189fcaf62e32ce4a0592f440af0429dba2e279e2b8b3f81ddf9f',
 'v3-multipool-state-replay.mjs':'50f48784f484160e410ee7184930ee1ae210e8a9668b80cdcc79ad6463ac3cb5'
};
for(const [f,h] of Object.entries(frozen))ensure(sha(readFileSync(new URL(f,import.meta.url)))===h,'source_changed');
const h={number:'77474371',hash:'0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723',parentHash:'0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c',timestampSeconds:1798685249};
const pools=['0xb4cb800910b228ed3d0834cf79d697127bbb00e5','0xd0b53d9277642d899df5c87a3966a349a798f224'];
const factory='0x33128a8fc17869897dce68ed026d694621f6fdfd',lens='0x0cdee061c75d43c82520ed998c23ac2991c9ac6d',multicall='0x091e99cb1c49331a94dd62755d168e941abd0693';
const weth='0x4200000000000000000000000000000000000006',usdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const fee=[100,500],spacing=[1,10],ticks=[-202252,-202251];
const START='2026-12-31T23:00:00.000Z',END='2026-12-31T23:30:00.000Z';
const sharedLock=new URL('base-2026-12-31-market-read-exclusive.lock',root);
const withinWindow=t=>Number.isSafeInteger(t)&&t>=Date.parse(START)&&t<Date.parse(END);
function acquireOwnedLock(path,contents){
 const fd=openSync(path,'wx',0o600),owned=fstatSync(fd);let released=false;
 const release=()=>{if(released)return;released=true;try{const current=lstatSync(path);if(!current.isSymbolicLink()&&current.dev===owned.dev&&current.ino===owned.ino)unlinkSync(path);}catch(e){if(e?.code!=='ENOENT')throw e;}finally{closeSync(fd);}};
 try{writeFileSync(fd,JSON.stringify(contents)+'\n');fsyncSync(fd);}catch(e){release();throw e;}return release;
}
export function fixtureExclusiveLock(path){
 ensure(typeof path==='string'&&resolve(path).startsWith(resolve(tmpdir())+sep)&&resolve(path).endsWith(sep+'fixture-market-read-exclusive.lock'),'fixture_lock_path_required');return acquireOwnedLock(path,{fixture:true});
}
const bounds={maxReads:10,paceMs:1200,minimumObservedPaceMs:1190,timeoutMs:12000,maxResponseBytes:1024*1024,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024,maxElapsedMs:180000,ordinaryGas:500000,tickLensGas:2000000,outerGas:'0x112a880'};
const abi=new Interface(['function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function feeAmountTickSpacing(uint24) view returns(int24)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)','function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])']);
const agg=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const sub=(target,fn,args=[])=>({target:addr(target),fn,args,gasLimit:fn==='getPopulatedTicksInWord'?bounds.tickLensGas:bounds.ordinaryGas,callData:abi.encodeFunctionData(fn,args)});
const first=[...pools.map((_,i)=>sub(factory,'getPool',[weth,usdc,fee[i]])),...pools.flatMap(p=>['factory','token0','token1','fee','tickSpacing','slot0','liquidity'].map(fn=>sub(p,fn))),sub(weth,'decimals'),sub(usdc,'decimals'),...fee.map(f=>sub(factory,'feeAmountTickSpacing',[f]))];
const words=(tick,s)=>{ensure(Number.isSafeInteger(tick)&&tick>=-887272&&tick<887272&&Number.isInteger(s)&&s>0&&s<=16383,'word_input');const w=Math.floor(Math.floor(tick/s)/256);return [w-1,w,w+1];};
const second=(ts,ss)=>pools.flatMap((p,i)=>words(ts[i],ss[i]).flatMap(w=>[sub(p,'tickBitmap',[w]),sub(lens,'getPopulatedTicksInWord',[p,w])]));
const secondFixed=second(ticks,spacing);
const specs=[first,secondFixed];
ensure(eq(specs.map(s=>s.length),[20,12]),'subcall_denominator');
const key=(to,data)=>lower(to)+'|'+lower(data);
const selectIds=new Set(specs.flat().map(s=>key(s.target,s.callData)));
ensure(selectIds.size===32,'duplicate_subcall');
const src=await loadPinnedTwelveInputs();
ensure(eq(src.direct.head,h)&&src.direct.rows.length===304&&src.withheld.length===0,'direct_scope');
const rawStateSources=[
 ['direct',src.direct.journal],
 ['dual100',JSON.parse(src.raw100).journal],
 ['fee500',JSON.parse(src.raw500).journal],
 ['multipool',JSON.parse(readMultipoolStateEvidence('base-2026-12-31-v3-multipool-state-state-result.json')).journal]
];
const temporalGz=readFileSync(new URL('base-2026-12-31-v3-temporal-spot-aggregate-journal.jsonl.gz',root));
const temporalSHA='ac3979c91affca7ac8d1c2b7f3d31f6e2e504d9e977148ea704197b4a0bd399c';
ensure(sha(temporalGz)===temporalSHA,'temporal_source_changed');
const temporalRows=gunzipSync(temporalGz,{maxOutputLength:16*1024*1024}).toString('utf8').trim().split('\n').map(JSON.parse);
const runtimeAddresses=[...pools,factory,lens,multicall];
const wantedCodes=new Set(runtimeAddresses),codeMap=new Map(),callMap=new Map();
const codeSources=[...rawStateSources,['temporal',temporalRows]];
for(const [archive,rows] of codeSources)for(const r of rows){
 if(r.params?.[1]!==h.hash||r.error)continue;
 if(r.method==='eth_getCode'&&typeof r.params[0]==='string'&&wantedCodes.has(lower(r.params[0]))){
  const a=lower(r.params[0]);ensure(validBytes(r.result),'archive_code_invalid');
  if(codeMap.has(a))ensure(codeMap.get(a).raw===r.result,'archive_code_conflict');
  else codeMap.set(a,{raw:r.result,hash:keccak256(r.result),archive,id:r.id});
 }
 if(archive!=='temporal'&&r.method==='eth_call'&&r.params[0]?.to&&r.params[0]?.data){
  const k=key(r.params[0].to,r.params[0].data);if(!selectIds.has(k))continue;
  ensure(validBytes(r.result),'archive_call_invalid');
  if(callMap.has(k))ensure(callMap.get(k).raw===r.result,'archive_call_conflict');
  else callMap.set(k,{raw:r.result,archive,id:r.id});
 }
}
ensure(codeMap.size===5&&callMap.size===32,'archive_raw_coverage');
ensure(codeMap.get(multicall).hash==='0xaa2f42ac8eed7b6fce9828f68d29f3734387c3508e9a71fa83068cdff475cee8','multicall_runtime_anchor');
const directRows=src.direct.rows.filter(r=>r.poolIds.length===2&&r.poolIds.every(p=>pools.includes(p)));
ensure(directRows.length===4&&directRows.every(r=>r.status==='quoted_historical_only'&&r.executable===false),'direct_row_coverage');
const archivedEntries=pools.map(p=>src.entries.find(e=>lower(e.snapshot.poolAddress)===p));
ensure(archivedEntries.every((e,i)=>e?.snapshot.tick===ticks[i]&&e.snapshot.tickSpacing===spacing[i]&&e.observation.metadataRuntimeHash===codeMap.get(pools[i]).hash),'archived_snapshot_anchor');

const tag='0x'+BigInt(h.number).toString(16);
const aggregateParams=c=>[{to:addr(multicall),data:agg.encodeFunctionData('multicall',[c.map(({target,gasLimit,callData})=>({target,gasLimit,callData}))]),gas:bounds.outerGas},h.hash];
const plan=[
 {method:'eth_chainId',params:[],role:'chain'},
 {method:'eth_getBlockByNumber',params:[tag,false],role:'pre_header'},
 ...runtimeAddresses.map(a=>({method:'eth_getCode',params:[addr(a),h.hash],role:'runtime',address:a})),
 {method:'eth_call',params:aggregateParams(first),role:'phase_a'},
 {method:'eth_call',params:aggregateParams(secondFixed),role:'phase_b'},
 {method:'eth_getBlockByNumber',params:[tag,false],role:'post_header'}
];
export const requestPlan=()=>structuredClone(plan);
function decode(iface,fn,raw){ensure(validBytes(raw),'abi_invalid');try{const d=iface.decodeFunctionResult(fn,raw);ensure(lower(iface.encodeFunctionResult(fn,d))===lower(raw),'abi_noncanonical');return d}catch{throw Error('abi_invalid')}}
function normHeader(raw){ensure(raw.hash===h.hash&&raw.parentHash===h.parentHash&&BigInt(raw.number)===BigInt(h.number)&&BigInt(raw.timestamp)===BigInt(h.timestampSeconds)&&reconstructHeaderHash(raw)===h.hash,'canonical_header_mismatch');}
function parseAggregate(c,raw){
 const [n,res]=decode(agg,'multicall',raw);ensure(n===BigInt(h.number)&&res.length===c.length,'aggregate_block_or_count');
 return res.map((r,i)=>{
  const s=c[i],prior=callMap.get(key(s.target,s.callData));ensure(r.success===true&&r.gasUsed>0n&&r.gasUsed<=BigInt(s.gasLimit+100000),'aggregate_subcall_failed');
  ensure(prior&&r.returnData===prior.raw,'raw_child_byte_mismatch');
  return {...s,result:r.returnData,value:decode(abi,s.fn,r.returnData),gasUsed:String(r.gasUsed),prior: {archive:prior.archive,id:prior.id}};
 });
}
function getValue(rows,target,fn,args=[]){const k=key(target,abi.encodeFunctionData(fn,args));const row=rows.find(r=>key(r.target,r.callData)===k);ensure(row,'missing_getter');return row.value;}
const val=(rows,to,fn,args=[])=>getValue(rows,to,fn,args)[0];
function projectA(rows){
 ensure(rows.length===20,'first_count');ensure(val(rows,weth,'decimals')===18n&&val(rows,usdc,'decimals')===6n,'precision_mismatch');
 return pools.map((p,i)=>{
  ensure(lower(val(rows,factory,'getPool',[weth,usdc,fee[i]]))===p&&lower(val(rows,p,'factory'))===factory&&lower(val(rows,p,'token0'))===weth&&lower(val(rows,p,'token1'))===usdc&&val(rows,p,'fee')===BigInt(fee[i])&&val(rows,p,'tickSpacing')===BigInt(spacing[i])&&val(rows,factory,'feeAmountTickSpacing',[fee[i]])===BigInt(spacing[i]),'identity_mismatch');
  const slot=getValue(rows,p,'slot0'),price=slot[0],tick=Number(slot[1]),liquidity=val(rows,p,'liquidity');
  ensure(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&tick===ticks[i]&&slot[6]===true&&liquidity>0n,'slot_or_liquidity_invalid');
  const inv=tickAtSqrtPrice(price);ensure(inv===tick||inv===tick+1&&inv%spacing[i]===0&&sqrtPriceAtTick(inv)===price,'slot_tick_mismatch');
  return {poolAddress:p,venue:'uniswap-v3',token0:weth,token1:usdc,feePips:String(fee[i]),tickSpacing:spacing[i],sqrtPriceX96:String(price),tick,liquidity:String(liquidity),lmPool:null,block:h};
 });
}
function appendWords(a,rows){
 ensure(rows.length===12,'second_count');
 return a.map(s=>({...s,bitmapWords:words(s.tick,s.tickSpacing).map(w=>{
  const result=validateWord(w,BigInt(s.tickSpacing),val(rows,s.poolAddress,'tickBitmap',[w]),val(rows,lens,'getPopulatedTicksInWord',[s.poolAddress,w]));
  return {...result,ticks:result.ticks.map(t=>({...t,tick:Number(t.tick)}))};
 })}));
}
function computeRows(snapshots){
 const quotePool=new Map(snapshots.map((snapshot,i)=>{
  // Each projected raw byte has already been bound to the independent, same-hash state and quote archives.
  const old=archivedEntries[i],a=old.snapshot;
  for(const f of ['poolAddress','token0','token1'])ensure(lower(a[f])===lower(snapshot[f]),'snapshot_anchor_mismatch');
  for(const f of ['venue','feePips','tickSpacing','sqrtPriceX96','tick','liquidity','lmPool','block','bitmapWords'])ensure(eq(a[f],snapshot[f]),'snapshot_anchor_mismatch');
  return [snapshot.poolAddress,prepareReviewedV4({snapshot,observation:{...old.observation,factoryTickSpacing:snapshot.tickSpacing}})];
 }));
 return directRows.map(r=>{
  let input=r.principalUnits;const legs=r.legs.map(l=>{
   ensure(l.amountInUnits===input,'route_chain_mismatch');const q=quotePool.get(l.poolId).quote({tokenIn:l.tokenIn,amountInUnits:input});
   ensure(q.status==='quoted'&&q.executable===false&&q.consumedInputUnits===input&&q.amountOutUnits===l.amountOutUnits&&q.finalSqrtPriceX96===l.sqrtPriceX96After&&q.initializedTicksCrossed===l.initializedTicksCrossed,'route_leg_mismatch');
   input=q.amountOutUnits;return {poolId:l.poolId,amountInUnits:l.amountInUnits,amountOutUnits:input,finalSqrtPriceX96:q.finalSqrtPriceX96,initializedTicksCrossed:q.initializedTicksCrossed};
  });
  ensure(input===r.returnedUnits&&String(BigInt(input)-BigInt(r.principalUnits))===r.grossUsdcUnits,'route_amount_mismatch');
  return {poolIds:r.poolIds,principalUnits:r.principalUnits,returnedUnits:input,grossUsdcUnits:r.grossUsdcUnits,estimatedNetUsdcUnits:null,legs,status:'exact_historical_quote_parity_only',candidateEligible:false,executable:false};
 });
}
export function declaration(){return structuredClone({schemaVersion:1,purpose:'Fixed historical standard Uniswap V3 WETH/native-USDC pair 100/500 exact raw getter byte comparison; no live activity or profit claim',provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,head:h,pools,token0:weth,token1:usdc,fees:fee,spacing,words: ticks.map((t,i)=>words(t,spacing[i])),runtimeReferences:runtimeAddresses.map(address=>({address,hash:codeMap.get(address).hash,archive:codeMap.get(address).archive,journalId:codeMap.get(address).id})),priorGetterReferences:specs.flat().map(s=>({target:s.target,fn:s.fn,callData:s.callData,archive:callMap.get(key(s.target,s.callData)).archive,journalId:callMap.get(key(s.target,s.callData)).id,rawHexTextSHA256:sha(callMap.get(key(s.target,s.callData)).raw)})),sourceSHA256:{...frozen,self:sha(readFileSync(new URL(import.meta.url))),directRaw:archivedEntries[0].observation.metadataReceiptSHA256,dual100Raw:sha(src.raw100),fee500Raw:sha(src.raw500),multipoolRaw:sha(readMultipoolStateEvidence('base-2026-12-31-v3-multipool-state-state-result.json')),temporalGzip:temporalSHA},bounds,phaseCounts:[20,12],requests:plan,rows:4,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false});}
const dsha=()=>sha(JSON.stringify(declaration(),null,2)+'\n');
async function collect(read,{wait=sleep,now=Date.now,mono=()=>performance.now(),onJournal=()=>{},actual=false}={}){
 const journal=[],start=now(),t0=mono();let failure=null,snapshots=[],routeRows=[],a=[],b=[],validatedRuntime=0,canonicalRecheckMatched=false;
 try{
  for(const s of plan){
   if(journal.length)await wait(bounds.paceMs);ensure(mono()-t0<bounds.maxElapsedMs,'elapsed_budget');
   const id=journal.length+1,row={id,method:s.method,params:s.params,role:s.role,startedAt:new Date(now()).toISOString()};ensure(!journal.length||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=bounds.minimumObservedPaceMs,'observed_pace_violation');
   journal.push(row);const t=mono();
   try{row.result=await read({jsonrpc:'2.0',id,method:s.method,params:s.params});ensure(Buffer.byteLength(JSON.stringify(row.result))<=bounds.maxResponseBytes,'response_too_large');}
   catch(e){delete row.result;row.error=e?.safeCode&&/^[a-z0-9_]+$/.test(e.safeCode)?e.safeCode:'transport_or_provider_error';throw Error(row.error);}
   finally{row.finishedAt=new Date(now()).toISOString();row.durationMs=mono()-t;onJournal(row);}
   ensure(mono()-t0<bounds.maxElapsedMs,'elapsed_budget');
   if(s.role==='chain')ensure(row.result==='0x2105','wrong_chain');
   else if(s.role==='pre_header'||s.role==='post_header'){normHeader(row.result);if(s.role==='post_header')canonicalRecheckMatched=true;}
   else if(s.role==='runtime'){ensure(validBytes(row.result)&&row.result===codeMap.get(s.address).raw,'runtime_byte_mismatch');validatedRuntime++;}
   else if(s.role==='phase_a'){a=parseAggregate(first,row.result);const proj=projectA(a);ensure(eq(second(proj.map(x=>x.tick),proj.map(x=>x.tickSpacing)),secondFixed),'derived_phase_b_plan_mismatch');}
   else if(s.role==='phase_b'){b=parseAggregate(secondFixed,row.result);snapshots=appendWords(projectA(a),b);}
  }
  ensure(canonicalRecheckMatched&&validatedRuntime===5&&a.length===20&&b.length===12,'incomplete_observation');
  routeRows=computeRows(snapshots);
 }catch(e){failure={reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'validation_error'};}
 return {schemaVersion:1,sourceType:actual?'actual_historical_exact_hash_aggregate':'synthetic_transport_fixture',declarationSHA256:dsha(),startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':'observed',failure,requests:journal.length,journal,coverage:{plannedOrigins:10,validatedRuntime,plannedChildren:32,rawChildrenMatched:a.length+b.length,exactRows:routeRows.length,exactLegs:routeRows.reduce((n,r)=>n+r.legs.length,0)},canonicalRecheckMatched,snapshots:failure?[]:snapshots,routeRows:failure?[]:routeRows,sourceBytecodeEquivalence:false,providerCompletenessProven:false,currentVerified:false,executionGas:null,loanAvailability:'unknown',candidateEligible:false,executable:false};
}
export const collectFixture=(read,options)=>collect(read,{...options,actual:false});
// Archive replay remains purely offline. Matching raw receipts does not prove provider provenance.
export async function replayEvidence(a,lines=a.journal){
 ensure(a.schemaVersion===1&&['actual_historical_exact_hash_aggregate','synthetic_transport_fixture'].includes(a.sourceType)&&a.declarationSHA256===dsha()&&a.requests===a.journal.length&&a.requests<=10&&eq(lines,a.journal),'archive_scope');
 let i=0,last=null,invalid=false,clock=Date.parse(a.startedAt);
 const replayed=await collect(async req=>{
  const r=a.journal[i++];try{
   ensure(r?.id===req.id&&r.method===req.method&&eq(r.params,req.params)&&r.role===plan[i-1].role,'journal_scope');
   const s=Date.parse(r.startedAt),e=Date.parse(r.finishedAt);ensure(Number.isFinite(s)&&Number.isFinite(e)&&s>=Date.parse(a.startedAt)&&e<=Date.parse(a.finishedAt)&&s<=e&&(last===null||s-last>=bounds.minimumObservedPaceMs)&&Number.isFinite(r.durationMs)&&r.durationMs>=0,'journal_timing');last=e;
   ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z0-9_]+$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=bounds.maxResponseBytes,'journal_result');
  }catch{invalid=true;throw Error('journal_validation');}
  if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;
 },{wait:async()=>{clock+=bounds.paceMs},now:()=>clock,actual:a.sourceType==='actual_historical_exact_hash_aggregate'});
 ensure(!invalid&&i===a.journal.length&&['status','failure','coverage','canonicalRecheckMatched','snapshots','routeRows','sourceBytecodeEquivalence','providerCompletenessProven','currentVerified','executionGas','loanAvailability','candidateEligible','executable'].every(k=>eq(a[k],replayed[k])),'replay_mismatch');
 return a.coverage;
}
function transport(endpoint,{fetcher=fetch,now=Date.now}={}){
 ensure(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_required');
 const u=new URL(endpoint);ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');
 const secret=u.pathname.slice(4);let i=0,stopped=false,busy=false,first=null,last=null;
 const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};
 return async req=>{
  const s=plan[i];if(stopped||busy||!s||req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==i+1||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  const t=now();if(!withinWindow(t))fail('start_window_closed');if(first===null)first=t;
  if(t<first||t-first>=bounds.maxElapsedMs||last!==null&&t-last<bounds.minimumObservedPaceMs)fail('transport_time_budget');
  busy=true;const id=i+1;i++;const remaining=Math.min(bounds.timeoutMs,bounds.maxElapsedMs-(t-first),Date.parse(END)-t);ensure(remaining>=1,'elapsed_budget');
  let res;try{res=await fetcher(u.href,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method:s.method,params:s.params}),redirect:'error',signal:AbortSignal.timeout(remaining)})}catch{fail('transport_error')}
  if(!res?.ok){try{await res?.body?.cancel()}catch{}const st=res?.status;fail(Number.isInteger(st)&&st>=100&&st<=599?'http_'+st:'transport_error');}
  let n=0,parts=[];try{for await(const c of res.body){if(!(c instanceof Uint8Array))fail('response_read_error');n+=c.length;if(n>bounds.maxResponseBytes)fail('response_too_large');parts.push(c)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
  let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}
  if(raw.includes(secret)||raw.includes(u.href))fail('credential_echo_refused');
  let m;try{m=JSON.parse(raw)}catch{fail('malformed_json')}
  const parsed=JSON.stringify(m);if(parsed.includes(secret)||parsed.includes(u.href))fail('credential_echo_refused');
  if(m?.jsonrpc!=='2.0'||m.id!==id||Object.hasOwn(m,'error')||!Object.hasOwn(m,'result'))fail('provider_rpc_error');
  const end=now();if(!withinWindow(end)||end<t||end-t>remaining||end-first>bounds.maxElapsedMs||stopped)fail('transport_time_budget');
  last=end;busy=false;return m.result;
 };
}
export function fixtureTransport(endpoint,options){ensure(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'fixture_fetcher_required');return transport(endpoint,options);}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(declaration(),null,2));
  else{
   ensure(process.argv.length===4&&process.argv[2]==='--run'&&process.argv[3]===dsha(),'fixed_declaration_sha_required');
   const d=readFileSync(new URL(prefix+'declaration.json',root));ensure(sha(d)===dsha(),'declaration_not_frozen');
   ensure(withinWindow(Date.now()),'start_window_closed');
   const j=new URL(prefix+'journal.jsonl',root),f=new URL(prefix+'result.json',root),attempt=new URL(prefix+'acquisition.lock',root);
   ensure([j,f,attempt,new URL(prefix+'journal.jsonl.gz',root),new URL(prefix+'result.json.gz',root)].every(x=>!existsSync(x)),'fixed_sample_already_retained');
   const lockRecord={profile:'weth-usdc-two-pool-aggregate',declarationSHA256:dsha(),startedAt:new Date().toISOString(),pid:process.pid};
   const release=acquireOwnedLock(sharedLock,lockRecord);
   try{
    ensure(withinWindow(Date.now()),'start_window_closed');const rpc=transport(process.env.BASE_RPC_URL||'');
    const af=openSync(attempt,'wx',0o600);try{writeFileSync(af,JSON.stringify(lockRecord)+'\n');fsyncSync(af);}finally{closeSync(af);}
    const jf=openSync(j,'wx',0o600);let total=0,result;
    try{result=await collect(rpc,{actual:true,onJournal:r=>{const line=JSON.stringify(r)+'\n';total+=Buffer.byteLength(line);ensure(total<=bounds.maxJournalBytes,'archive_limit');writeFileSync(jf,line);fsyncSync(jf);}});}finally{closeSync(jf);}
    const raw=JSON.stringify(result,null,2)+'\n';ensure(Buffer.byteLength(raw)<=bounds.maxArchiveBytes,'archive_limit');writeFileSync(f,raw,{flag:'wx',mode:0o600});
    await replayEvidence(result,readFileSync(j,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));console.log(JSON.stringify({status:result.status,failure:result.failure,requests:result.requests,coverage:result.coverage,routeRows:result.routeRows}));if(result.failure)process.exitCode=1;
   }finally{release();}
  }
 }catch{console.error('Fixed historical WETH two-pool aggregate unavailable');process.exitCode=1;}
}
