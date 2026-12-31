// Read-only temporal spot-only acquisition. Independent raw parity is scoped
// to the middle historical hash; the other anchors have aggregate receipts,
// not independent direct quote/state parity. Never live/eligible/executable.
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,getAddress,keccak256} from 'ethers';
import {verifyHistoricalParity,MULTICALL} from './v3-state-aggregate.mjs';
import {readVerifiedEvidence as readDirect,D as directDeclaration,RESULT_SHA as DIRECT_SHA} from './v3-12pool-direct.mjs';
import {readVerifiedEvidence as readCrossFamily} from './cross-family-quote.mjs';
import {readArchive as readTemporalStream} from './cross-family-temporal-stream.mjs';
import {readWethEvidence} from './v3-weth-archive-bytes.mjs';
import {readDualStateEvidence} from './v3-dual-state-archive.mjs';
import {readFee500StateEvidence} from './v3-fee500-state-archive.mjs';
import {readMultipoolStateEvidence} from './v3-multipool-state-archive.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-v3-temporal-spot-aggregate-';
const sha=b=>createHash('sha256').update(b).digest('hex'),digest=x=>sha(Buffer.from(JSON.stringify(x))),source=n=>sha(readFileSync(new URL(n,import.meta.url))),ensure=(ok,r)=>{if(!ok)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>String(x).toLowerCase(),addr=getAddress;
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
const aave='0xa238dd80c259a72e81d7e4664a9801593f98d1c5',streamSHA='709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637',crossSHA='e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719';
const ordinaryGas=500000,outerGas='0xe4e1c0',maxReads=64,pace=525,minimumPace=520;
export const ABI=new Interface(['function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)']);
const slotAbi=p=>new Interface([`function slot0() view returns(uint160,int24,uint16,uint16,uint16,${p.venue==='pancakeswap-v3'?'uint32':'uint8'},bool)`]);
export const AGGREGATE_ABI=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
const prior=await readDirect(),proof=await verifyHistoricalParity();
ensure(prior.status==='observed'&&prior.canonicalRecheckMatched&&prior.rows.length===304&&prior.executable===false&&proof.status==='exact_state_getter_parity'&&proof.matchedSubcalls===84&&proof.totalSubcalls===84&&proof.executable===false,'prior_scope_invalid');
const wethRaw=readWethEvidence('base-2026-12-31-v3-weth-state-result.json'),weth=JSON.parse(wethRaw);
const stream=await readTemporalStream(new URL('base-2026-12-31-cross-family-temporal-stream-result.json.gz',dir),streamSHA);
const cross=await readCrossFamily(new URL('base-2026-12-31-cross-family-quote-result.json.gz',dir),crossSHA);
ensure(stream.status==='observed'&&stream.selection.status==='selected_two_historical_anchors'&&cross.status==='observed'&&eq(core(cross.head),core(prior.head)),'anchor_scope_invalid');
const heads=[core(weth.snapshots[0].head),core(prior.head),core(stream.selection.anchors[0].head)];
ensure(eq(heads.map(h=>h.number),['77457375','77474371','77486951'])&&heads.every((h,i)=>i===0||BigInt(h.number)>BigInt(heads[i-1].number)),'anchor_order_invalid');
const pools=directDeclaration.pools.map(p=>{const meta=prior.poolMeta[p.poolId];ensure(meta&&meta.venue===p.venue&&meta.feePips===p.feePips&&meta.token0===p.token0&&meta.token1===p.token1&&/^0x[0-9a-f]{64}$/.test(meta.runtimeKeccak256)&&Number.isInteger(meta.tickSpacing),'pool_provenance_invalid');return {...p,tickSpacing:meta.tickSpacing,priorPoolRuntimeHash:meta.runtimeKeccak256};});
const tokens=directDeclaration.tokens;
ensure(pools.length===12&&new Set(pools.map(p=>p.poolId)).size===12&&tokens.length===3,'pool_count');
const factories=[...new Set(pools.map(p=>lower(p.factory)))];
const codeExpected=new Map([[lower(MULTICALL),proof.codeHash],...pools.map(p=>[p.poolId,p.priorPoolRuntimeHash])]);
for(const f of factories){const rows=Object.values(cross.poolMeta).flatMap(p=>Object.values(p.runtime)).filter(r=>r.address===f);ensure(rows.length>0&&new Set(rows.map(r=>r.observedKeccak256)).size===1,'factory_runtime_reference_missing');codeExpected.set(f,rows[0].observedKeccak256);}
ensure(codeExpected.size===15,'runtime_count');
const add=(target,fn,args=[],abi=ABI,poolId=null)=>({target:addr(target),fn,args,abi,poolId,callData:abi.encodeFunctionData(fn,args),gasLimit:ordinaryGas});
const registration=pools.map(p=>add(p.factory,'getPool',[p.token0,p.token1,p.feePips],ABI,p.poolId)),decimals=tokens.map(t=>add(t.address,'decimals')),premium=add(aave,'FLASHLOAN_PREMIUM_TOTAL');
const poolGetter=p=>['factory','token0','token1','fee','tickSpacing','slot0'].map(fn=>add(p.poolId,fn,[],fn==='slot0'?slotAbi(p):ABI,p.poolId));
const chunks=[[...registration,...decimals,premium],...Array.from({length:3},(_,i)=>pools.slice(i*4,i*4+4).flatMap(poolGetter))];
ensure(eq(chunks.map(c=>c.length),[16,24,24,24])&&chunks.flat().length===88,'subcall_scope');
const getterKey=(target,data)=>lower(target)+'|'+lower(data);
const middle=heads[1],rawSources=[
 {name:'v3-12pool-direct',digest:DIRECT_SHA,rows:prior.journal},
 ...[
 ['v3-dual-state',readDualStateEvidence('base-2026-12-31-v3-dual-state-state-result.json')],
 ['v3-fee500-state',readFee500StateEvidence('base-2026-12-31-v3-fee500-state-state-result.json')],
 ['v3-multipool-state',readMultipoolStateEvidence('base-2026-12-31-v3-multipool-state-state-result.json')]
 ].map(([name,b])=>({name,digest:sha(b),rows:JSON.parse(b).journal}))
];
const priorGetters=new Map();
for(const s of rawSources)for(const r of s.rows){
 if(r.method!=='eth_call'||r.params[1]!==middle.hash||typeof r.result!=='string')continue;
 const k=getterKey(r.params[0].to,r.params[0].data);if(!chunks.flat().some(c=>getterKey(c.target,c.callData)===k))continue;
 if(priorGetters.has(k))ensure(lower(priorGetters.get(k).raw)===lower(r.result),'prior_getter_conflict');
 else priorGetters.set(k,{raw:r.result,archive:s.name,archiveSHA256:s.digest,receiptJournalId:r.id});
}
ensure(priorGetters.size===88,'middle_direct_parity_denominator');
const expectedHeader=(raw,h)=>ensure(eq(core(normalizeHead(raw)),h)&&reconstructHeaderHash(raw)===h.hash,'canonical_header_mismatch');
const tag=h=>'0x'+BigInt(h.number).toString(16);
const codeRows=[...codeExpected.entries()].map(([address,hash])=>({address,hash}));
export function declaration(){return {schemaVersion:1,profileId:'weth-cbbtc-usdc-temporal-spot-only-v1',purpose:'Three deterministic pre-existing chronological head anchors; 12-pool aggregate spot observation only, exact middle raw getter reconciliation; not selected by economics',provider:'alchemy_base_mainnet_api_key',chainId:8453,heads,pools,tokens,sourceHeadArchives:{wethRawSHA256:sha(wethRaw),middleDirectRawSHA256:DIRECT_SHA,temporalStreamGzipSHA256:streamSHA},runtimeReferences:{multicallParity:proof,poolRuntimeSourceRawSHA256:DIRECT_SHA,factoryRuntimeSourceGzipSHA256:crossSHA,expected:codeRows},middleRawGetterSources:rawSources.map(({name,digest})=>({name,rawSHA256:digest})),middleExpectedDirectComparisons:88,aaveReferenceScope:'FLASHLOAN_PREMIUM_TOTAL getter only; lender runtime, reserve, availability, execution fee and actual gas unverified',aggregate:{address:MULTICALL,ordinaryGas,outerGas,chunkSizes:chunks.map(c=>c.length),subcalls:chunks.map(c=>c.map(({target,fn,poolId,callData,gasLimit})=>({target,fn,poolId,callData,gasLimit}))),subcallsPerHead:88,nominalChunkGasMaximum:12000000},bounds:{maxReads,readsPerHead:21,paceMs:pace,minimumObservedPaceMs:minimumPace,timeoutMs:10000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024},sourceSHA256:{trial:source('./v3-temporal-spot-aggregate.mjs'),aggregate:source('./v3-state-aggregate.mjs'),header:source('./header-log-bloom.mjs'),head:source('./canonical-head-sample.mjs'),math:source('./v3-local-quote.mjs')},sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};}
function specFor(h,ix){
 if(ix===0||ix===20)return {method:'eth_getBlockByNumber',params:[tag(h),false],role:ix===0?'pre_header':'post_header'};
 if(ix>=1&&ix<=15){const c=codeRows[ix-1];return {method:'eth_getCode',params:[addr(c.address),h.hash],role:'runtime',address:c.address,expected:c.hash};}
 const c=ix-16;ensure(c>=0&&c<4,'invalid_schedule');return {method:'eth_call',params:[{to:addr(MULTICALL),data:AGGREGATE_ABI.encodeFunctionData('multicall',[chunks[c].map(({target,gasLimit,callData})=>({target,gasLimit,callData}))]),gas:outerGas},h.hash],role:'aggregate',chunk:c};
}
export function requestPlan(){return [{method:'eth_chainId',params:[],role:'chain'},...heads.flatMap(h=>Array.from({length:21},(_,i)=>({...specFor(h,i),head:h})))];}
function decode(abi,fn,raw){ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'abi_invalid');try{const r=abi.decodeFunctionResult(fn,raw);ensure(lower(abi.encodeFunctionResult(fn,r))===lower(raw),'abi_noncanonical');return r}catch{throw Error('abi_invalid')}}
function decodeChunk(raw,head,chunk,row){
 const specs=chunks[chunk],[n,returned]=decode(AGGREGATE_ABI,'multicall',raw);ensure(n===BigInt(head.number)&&returned.length===specs.length,'aggregate_block_or_count');return returned.map((r,i)=>{
  const s=specs[i];ensure(r.success===true&&r.gasUsed>0n&&r.gasUsed<=BigInt(s.gasLimit+100000)&&typeof r.returnData==='string','aggregate_subcall_failed');
  const v=decode(s.abi,s.fn,r.returnData),prior=head.hash===middle.hash?priorGetters.get(getterKey(s.target,s.callData)):null;
  if(head.hash===middle.hash)ensure(prior&&lower(r.returnData)===lower(prior.raw),'middle_raw_getter_mismatch');
  return {target:lower(s.target),fn:s.fn,poolId:s.poolId,callData:s.callData,result:r.returnData,gasUsed:String(r.gasUsed),originJournalId:row.id,originReceiptSHA256:digest({method:row.method,params:row.params,result:row.result}),chunk,subcallIndex:i,decoded:[...v].map(x=>typeof x==='bigint'?String(x):x),independentDirectComparison:prior?{matched:true,archive:prior.archive,archiveSHA256:prior.archiveSHA256,receiptJournalId:prior.receiptJournalId}:null};
 });
}
function project(h,subcalls,runtimes,headerReceiptIds){
 ensure(subcalls.length===88&&runtimes.length===15,'projection_incomplete');const runtime=new Map(runtimes.map(r=>[r.address,r]));
 const byPool=id=>subcalls.filter(r=>r.poolId===id);const tokenPrecision={};
 for(const t of tokens){const r=subcalls.find(r=>r.fn==='decimals'&&r.target===lower(t.address));ensure(r&&Number(r.decoded[0])===t.decimals,'precision_mismatch');tokenPrecision[t.address]=r;}
 const premium=subcalls.find(r=>r.fn==='FLASHLOAN_PREMIUM_TOTAL');ensure(premium&&BigInt(premium.decoded[0])<=1000n,'premium_invalid');
 const entries=pools.map(p=>{
  const rows=byPool(p.poolId);ensure(rows.length===7,'pool_getter_count');
  const take=fn=>{const r=rows.find(x=>x.fn===fn);ensure(r,'pool_getter_missing');return r;};
  const registration=take('getPool'),factory=take('factory'),t0=take('token0'),t1=take('token1'),fee=take('fee'),spacing=take('tickSpacing'),slot=take('slot0');
  ensure(lower(registration.decoded[0])===p.poolId&&lower(factory.decoded[0])===lower(p.factory)&&lower(t0.decoded[0])===p.token0&&lower(t1.decoded[0])===p.token1&&Number(fee.decoded[0])===p.feePips&&Number(spacing.decoded[0])===p.tickSpacing,'pool_identity_mismatch');
  const price=BigInt(slot.decoded[0]),tick=Number(slot.decoded[1]),inverse=tickAtSqrtPrice(price);
  ensure(price>sqrtPriceAtTick(-887272)&&price<sqrtPriceAtTick(887272)&&Number.isInteger(tick)&&tick>=-887272&&tick<887272&&(inverse===tick||tick===inverse-1&&inverse%p.tickSpacing===0&&sqrtPriceAtTick(inverse)===price)&&slot.decoded[6]===true,'slot0_invalid');
  const code=runtime.get(p.poolId),factoryCode=runtime.get(lower(p.factory));ensure(code&&factoryCode,'runtime_missing');
  // A pair of digest bindings over exact raw aggregate receipt/subcall index,
  // exact-hash runtime receipt, and header recheck. Not independent requests.
  const metadataReceiptSHA256=digest({head:h,rows:rows.filter(r=>r.fn!=='slot0'),decimals:[tokenPrecision[p.token0],tokenPrecision[p.token1]],poolRuntime:code,factoryRuntime:factoryCode,headerReceiptIds});
  const stateReceiptSHA256=digest({head:h,slot0:slot,poolRuntime:code,headerReceiptIds});
  return {snapshot:{poolAddress:p.poolId,venue:p.venue,token0:p.token0,token1:p.token1,feePips:String(p.feePips),tickSpacing:p.tickSpacing,sqrtPriceX96:String(price),tick,block:h,observationIndex:Number(slot.decoded[2]),observationCardinality:Number(slot.decoded[3]),observationCardinalityNext:Number(slot.decoded[4]),protocolFeeField:slot.decoded[5],unlocked:true},observation:{poolId:p.poolId,registeredPool:p.poolId,factory:p.factory,venue:p.venue,token0:p.token0,token1:p.token1,feePips:p.feePips,precision:p.precision,tickSpacing:p.tickSpacing,factoryTickSpacing:null,metadataRuntimeHash:code.keccak256,stateRuntimeHash:code.keccak256,metadataReceiptSHA256,stateReceiptSHA256,block:h,sourceType:'actual_exact_hash_aggregate_spot',callerAttested:false,independentRawGetterComparison:h.hash===middle.hash,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false}};
 });
 return {entries,premiumReferenceBps:premium.decoded[0],premiumReferenceScope:'historical getter only',lenderRuntimeVerified:false,loanReserveVerified:false,loanAvailability:'unknown',actualExecutionGasUsdcUnits:null,middleDirectComparisonCount:subcalls.filter(r=>r.independentDirectComparison?.matched===true).length};
}
export async function acquire(rpc,{wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 const plan=requestPlan(),journal=[],blocks=[],start=now();let failure=null,active=null;
 const read=async spec=>{
  ensure(journal.length<maxReads,'read_budget');if(journal.length)await wait(pace);
  const id=journal.length+1,row={id,method:spec.method,params:spec.params,role:spec.role,headNumber:spec.head?.number??null,startedAt:new Date(now()).toISOString()};ensure(id===1||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=minimumPace,'observed_pace_violation');journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id,method:spec.method,params:spec.params});return row;}
  catch(e){row.error=e?.safeCode||'transport_or_provider_error';throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 };
 try{
  ensure((await read(plan[0])).result==='0x2105','wrong_chain');
  for(const h of heads){
   active={head:h,runtimes:[],subcalls:[],headerReceiptIds:[],status:'incomplete',canonicalRecheckMatched:false,entries:[]};
   for(let i=0;i<21;i++){const spec=specFor(h,i),row=await read({...spec,head:h});
    if(spec.role==='pre_header'||spec.role==='post_header'){expectedHeader(row.result,h);active.headerReceiptIds.push(row.id);if(spec.role==='post_header')active.canonicalRecheckMatched=true;}
    else if(spec.role==='runtime'){ensure(typeof row.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(row.result),'runtime_invalid');const hash=keccak256(row.result);ensure(hash===spec.expected,'runtime_hash_mismatch');active.runtimes.push({address:spec.address,keccak256:hash,receiptJournalId:row.id,receiptSHA256:digest({method:row.method,params:row.params,result:row.result})});}
    else active.subcalls.push(...decodeChunk(row.result,h,spec.chunk,row));
   }
   ensure(active.canonicalRecheckMatched,'canonical_missing');Object.assign(active,project(h,active.subcalls,active.runtimes,active.headerReceiptIds),{status:'observed_spot_only'});blocks.push(active);active=null;
  }
 }catch(e){failure={headNumber:active?.head.number??null,reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'validation_error'};if(active)blocks.push(active);}
 const completed=blocks.filter(b=>b.status==='observed_spot_only');
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_exact_hash_aggregate_spot',declarationSHA256:sha(Buffer.from(JSON.stringify(declaration(),null,2)+'\n')),startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':'observed',failure,requests:journal.length,blocks,coverage:{plannedHeads:3,completeHeads:completed.length,plannedPoolHeadRows:36,observedPoolHeadRows:completed.reduce((n,b)=>n+b.entries.length,0),plannedSubcalls:264,validatedSubcalls:blocks.reduce((n,b)=>n+b.subcalls.length,0),middleIndependentRawMatches:completed.reduce((n,b)=>n+b.middleDirectComparisonCount,0)},journal,sourceBytecodeEquivalence:false,providerCompletenessProven:false,currentVerified:false,candidateEligible:false,executable:false};
}
function transport(endpoint){const u=new URL(endpoint);ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');const key=u.pathname.slice(4),plan=requestPlan();let n=0,stopped=false;
 return async req=>{const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};const s=plan[n];if(stopped||!s||req?.jsonrpc!=='2.0'||req.id!==n+1||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');n++;
 let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(10000)})}catch{fail('transport_error')}
 if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status)}let size=0,parts=[];try{for await(const c of res.body){size+=c.length;if(size>600000)fail('response_too_large');parts.push(c)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
 let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}if(t.includes(key)||t.includes(u.href))fail('credential_echo_refused');
 let m;try{m=JSON.parse(t)}catch{fail('malformed_json')}if(m?.jsonrpc!=='2.0'||m.id!==req.id||m.error||!Object.hasOwn(m,'result'))fail('provider_rpc_error');return m.result;
 };
}
export async function replayEvidence(a,lines=a.journal){
 const D=declaration();ensure(a.schemaVersion===1&&['historical_exact_hash_aggregate_spot','synthetic_transport_fixture'].includes(a.sourceType)&&a.declarationSHA256===sha(Buffer.from(JSON.stringify(D,null,2)+'\n'))&&a.requests===a.journal.length&&a.requests<=maxReads&&eq(lines,a.journal),'archive_scope_mismatch');
 let i=0,last=null,invalid=false,now=Date.parse(a.startedAt);const b=await acquire(async req=>{const r=a.journal[i++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params),'journal_scope_mismatch');const s=Date.parse(r.startedAt),e=Date.parse(r.finishedAt);ensure(Number.isFinite(s)&&Number.isFinite(e)&&e>=s&&s>=Date.parse(a.startedAt)&&e<=Date.parse(a.finishedAt)&&(last===null||s-last>=minimumPace),'journal_time_mismatch');last=e;ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z_0-9]+$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=600000,'journal_result_missing');}catch{invalid=true;throw Error('replay_invalid')}if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;},{wait:async()=>{now+=pace},now:()=>now,fixture:a.sourceType==='synthetic_transport_fixture'});
 ensure(!invalid&&i===a.journal.length&&eq(a.journal.map(r=>[r.role,r.headNumber]),b.journal.map(r=>[r.role,r.headNumber]))&&['status','failure','requests','blocks','coverage','sourceBytecodeEquivalence','providerCompletenessProven','currentVerified','candidateEligible','executable','sourceType'].every(k=>eq(a[k],b[k])),'replay_mismatch');return b;
}
export async function readVerifiedEvidence(path,expectedSHA){const raw=readFileSync(path);ensure(raw.length<=16*1024*1024&&sha(raw)===expectedSHA,'archive_digest_mismatch');const b=String(path).endsWith('.gz')?gunzipSync(raw,{maxOutputLength:16*1024*1024}):raw;const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));await replayEvidence(a);return a;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const D=declaration();if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(D,null,2));
 else{ensure(process.argv.length===3&&/^[a-f0-9]{64}$/.test(process.argv[2]),'declaration_sha_required');const d=readFileSync(new URL(prefix+'declaration.json',dir));ensure(sha(d)===process.argv[2]&&d.toString()===JSON.stringify(D,null,2)+'\n','declaration_changed');const f=new URL(prefix+'result.json',dir),gz=new URL(prefix+'result.json.gz',dir),j=new URL(prefix+'journal.jsonl',dir);ensure([f,gz,j].every(x=>!existsSync(x)),'sample_already_retained');const rpc=transport(process.env.BASE_RPC_URL||'');writeFileSync(j,'',{flag:'wx'});const a=await acquire(rpc,{onJournal:r=>appendFileSync(j,JSON.stringify(r)+'\n')});
 const raw=Buffer.from(JSON.stringify(a,null,2)+'\n');ensure(raw.length<=D.bounds.maxArchiveBytes,'archive_limit');writeFileSync(raw.length>100000?gz:f,raw.length>100000?gzipSync(raw):raw,{flag:'wx'});await replayEvidence(a);console.log(JSON.stringify({status:a.status,failure:a.failure,requests:a.requests,coverage:a.coverage,heads:a.blocks.map(b=>({head:b.head.number,status:b.status,subcalls:b.subcalls.length,entries:b.entries.length,canonicalRecheckMatched:b.canonicalRecheckMatched,middleDirectComparisonCount:b.middleDirectComparisonCount,premiumReferenceBps:b.premiumReferenceBps}))}));if(a.failure)process.exitCode=1;}
 }catch{console.error('Bounded temporal spot-only observation unavailable');process.exitCode=1;}
}
