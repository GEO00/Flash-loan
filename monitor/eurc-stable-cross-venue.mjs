// Fixed historical direct views only. No transaction, signer, state override,
// local execution estimate or live admission. Exact raw receipt replay.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,keccak256,getAddress,encodeBytes32String,ZeroAddress} from 'ethers';
import {readVerifiedEvidence as readPriorQuote} from './cross-family-quote.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';
import {SLIPSTREAM_FACTORY,SLIPSTREAM_QUOTER} from './venues/slipstream.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-eurc-stable-cross-venue-',sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds}),lower=x=>String(x).toLowerCase(),same=(a,b)=>lower(a)===lower(b),source=n=>sha(readFileSync(new URL(n,import.meta.url)));
const dualSHA='8b41b35a0565fa413fdb64c4eee6e9f3079a5939e8c3f42253812994fac4b778',matrixSHA='41cbc57505310dbbf6a4d1ff5d11529d1c2fc7ac9251acf0d1039e1f8d577042',priorSHA='e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719';
const dualBytes=readFileSync(new URL('base-2026-12-31-v3-dual-subscription-result.json',dir)),matrixBytes=readFileSync(new URL('base-2026-12-30-matrix-result.json',dir));
ensure(sha(dualBytes)===dualSHA&&sha(matrixBytes)===matrixSHA,'source_evidence_changed');
const dual=JSON.parse(dualBytes),matrix=JSON.parse(matrixBytes),head=core(dual.projection.selected[1]),prior=await readPriorQuote(new URL('base-2026-12-31-cross-family-quote-result.json.gz',dir),priorSHA);
ensure(head.number==='77474371'&&head.hash==='0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723'&&eq(head,prior.head),'sample_anchor_mismatch');
const TOKENS=Object.freeze({USDC:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',EURC:'0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42'});
ensure(lower(INTERMEDIATES.EURC.address)===TOKENS.EURC&&INTERMEDIATES.EURC.decimals===6,'token_registry_changed');
const sample=matrix.samples.find(s=>s.requested.pair==='EURC');ensure(sample.report.chainId===8453&&sample.report.mode==='historical'&&sample.report.block.number==='77189766'&&sample.report.discovery.length===19&&sample.report.discovery.filter(p=>p.status==='registered').length===15,'registry_scope_mismatch');
const specs=[
 {id:'uniswap-v3-100',venue:'uniswap-v3',model:'v3',feePips:100,factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',view:'0x3d4e44eb1374240ce5f1b871ab261cd16335b76a'},
 {id:'uniswap-v3-500',venue:'uniswap-v3',model:'v3',feePips:500,factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',view:'0x3d4e44eb1374240ce5f1b871ab261cd16335b76a'},
 {id:'pancakeswap-v3-100',venue:'pancakeswap-v3',model:'v3',feePips:100,factory:'0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865',view:'0xb048bbc1ee6b733fffcfb9e9cef7375518e25997'},
 {id:'pancakeswap-v3-500',venue:'pancakeswap-v3',model:'v3',feePips:500,factory:'0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865',view:'0xb048bbc1ee6b733fffcfb9e9cef7375518e25997'},
 {id:'aerodrome-classic-true',venue:'aerodrome-classic',model:'legacy_stable',stable:true,feePips:null,factory:'0x420dd381b31aef6683db6b902084cb0ffece40da',view:'0xcf77a3ba9a5ca399b7c97c74d54e5b1beb874e43'},
 {id:'aerodrome-slipstream-v1-1',venue:'aerodrome-slipstream-v1',model:'slipstream',tickSpacing:1,feePips:null,factory:lower(SLIPSTREAM_FACTORY),view:lower(SLIPSTREAM_QUOTER)}
];
const pools=specs.map(s=>{const r=sample.report.discovery.find(p=>p.id===s.id&&p.venue===s.venue);ensure(r?.status==='registered'&&/^0x[0-9a-f]{40}$/.test(r.poolAddress),'prior_pool_missing');return {...s,address:r.poolAddress,token0:TOKENS.EURC,token1:TOKENS.USDC,priorRegistrationBlock:sample.report.block.number,feeContext:s.model==='v3'?'fixed factory tier and pool fee getter':'effective fee unknown; venue-specific direct view only'};});
ensure(new Set(pools.map(p=>p.address)).size===6,'duplicate_pool');
const paths=pools.flatMap(a=>pools.filter(b=>b.address!==a.address).map(b=>({poolIds:[a.address,b.address],models:[a.model,b.model],tokenOrder:[TOKENS.USDC,TOKENS.EURC,TOKENS.USDC],currentVerified:false,executable:false})));
const principals=['10000000','1000000000'],gasReserve='50000',aave='0xa238dd80c259a72e81d7e4664a9801593f98d1c5',tag='0x'+BigInt(head.number).toString(16);
const sharedPrior={};for(const m of Object.values(prior.poolMeta))for(const r of Object.values(m.runtime))sharedPrior[lower(r.address)]=r.observedKeccak256;
const expectedCode=Object.fromEntries(pools.flatMap(p=>[p.factory,p.view]).filter(k=>sharedPrior[k]).map(k=>[k,sharedPrior[k]]));
export function declaration(){return {schemaVersion:1,purpose:'Different asset EURC/native USDC; fixed six historically registered pools, all distinct ordered paths at $10/$1000; exact prior head chosen without EURC quote information',provider:'alchemy_base_mainnet_api_key',chainId:8453,head,anchorSHA256:dualSHA,matrixSHA256:matrixSHA,priorSharedRuntimeSHA256:priorSHA,priorMatrixCoverage:sample.coverage,priorMatrixBlock:sample.report.block,tokens:TOKENS,pools,paths,expectedCode,principalUsdcUnits:principals,gasReserveUsdcUnits:gasReserve,gasBasis:'illustrative fixed reserve only, not actual gas',maxReads:122,maxQuotes:72,paceMs:520,minimumObservedPaceMs:500,timeoutMs:10000,maxResponseBytes:600000,maxArchiveBytes:12*1024*1024,sourceSHA256:{trial:source('./eurc-stable-cross-venue.mjs'),registry:source('./market-matrix.mjs'),slipstream:source('./venues/slipstream.mjs'),legacyCore:source('./venues/core.mjs'),pancake:source('./venues/pancake.mjs'),priorQuote:source('./cross-family-quote.mjs'),head:source('./canonical-head-sample.mjs'),header:source('./header-log-bloom.mjs')},executable:false};}
export const ABI=new Interface([
 'function decimals() view returns(uint8)','function getPool(address,address,uint24) view returns(address)','function getPool(address,address,bool) view returns(address)','function getPool(address,address,int24) view returns(address)',
 'function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function stable() view returns(bool)','function factory() view returns(address)','function tickSpacing() view returns(int24)',
 'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)',
 'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,int24 tickSpacing,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)',
 'function getAmountsOut(uint256,(address from,address to,bool stable,address factory)[] routes) view returns(uint256[])','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)'
]);
const call=(to,fn,args=[],from)=>({method:'eth_call',params:[{to:getAddress(to),data:ABI.encodeFunctionData(fn,args),...(from?{from}: {})},head.hash],fn});
const code=to=>({method:'eth_getCode',params:[getAddress(to),head.hash]});
const header={method:'eth_getBlockByNumber',params:[tag,false]};
function decode(fn,raw){ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/.test(raw.toLowerCase()),'abi_invalid');try{let r=ABI.decodeFunctionResult(fn,raw);ensure(same(ABI.encodeFunctionResult(fn,r),raw),'abi_noncanonical');return r}catch{throw Error('abi_invalid')}}
function checkHead(raw){ensure(eq(core(normalizeHead(raw)),head)&&reconstructHeaderHash(raw)===head.hash,'canonical_mismatch')}
function fixedRegistration(p){return p.model==='v3'?call(p.factory,'getPool(address,address,uint24)',[TOKENS.EURC,TOKENS.USDC,p.feePips]):p.model==='legacy_stable'?call(p.factory,'getPool(address,address,bool)',[TOKENS.EURC,TOKENS.USDC,true]):call(p.factory,'getPool(address,address,int24)',[TOKENS.EURC,TOKENS.USDC,p.tickSpacing])}
function buildQuote(p,forward,amount){const f=forward?TOKENS.USDC:TOKENS.EURC,t=forward?TOKENS.EURC:TOKENS.USDC;
 if(p.model==='v3')return call(p.view,'quoteExactInputSingle((address,address,uint256,uint24,uint160))',[[f,t,amount,p.feePips,0]]);
 if(p.model==='slipstream')return call(p.view,'quoteExactInputSingle((address,address,uint256,int24,uint160))',[[f,t,amount,p.tickSpacing,0]]);
 return call(p.view,'getAmountsOut',[amount,[[f,t,true,p.factory]]]);
}
function quoteResult(p,spec,raw,amount){const r=decode(spec.fn,raw);let value,extra={};
 if(p.model==='v3'||p.model==='slipstream'){const [out,price,ticks,gas]=r;ensure(out>0n&&out<1n<<255n&&price>4295128740n&&price<1461446703485210103287273052203988822378723970341n&&gas>0n,'quote_out_of_bounds');value=out;extra={sqrtPriceX96After:String(price),initializedTicksCrossed:Number(ticks),quoterGasEstimateUnits:String(gas)}}
 else{ensure(r[0].length===2&&r[0][0]===BigInt(amount),'quote_input_mismatch');value=r[0][1]}
 ensure(value>0n,'quote_zero_output');return {amountOutUnits:String(value),...extra};
}
export async function acquire(rpc,{wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 const D=declaration(),journal=[],start=now(),rows=principals.flatMap(principal=>paths.map(p=>({...p,principalUnits:principal,status:'not_attempted',legs:[],returnedUnits:null,grossUsdcUnits:null,estimatedFeeOnlyUsdcUnits:null,estimatedAfterAssumedGasReserveUsdcUnits:null}))),poolMeta=Object.fromEntries(pools.map(p=>[p.address,{venue:p.venue,status:'not_attempted',runtime:{},sourceBytecodeEquivalence:false}])),first=new Map();let failure=null,premium=null,canonicalRecheckMatched=false,quoteCalls=0,stopped=false,sharedRuntime=new Map();
 const read=async spec=>{ensure(!stopped&&journal.length<D.maxReads,'request_budget');if(journal.length)await wait(D.paceMs);
  const id=journal.length+1,row={id,method:spec.method,params:spec.params,startedAt:new Date(now()).toISOString()};ensure(id===1||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=D.minimumObservedPaceMs,'observed_pace_violation');journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id,method:spec.method,params:spec.params});return {raw:row.result,id};}
  catch(e){row.error=e?.safeCode||'transport_or_provider_error';if(row.error!=='contract_revert')stopped=true;throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 };
 const val=async spec=>decode(spec.fn,(await read(spec)).raw);
 const one=async spec=>(await val(spec))[0];
 const expect=async(spec,value)=>{const got=await one(spec);ensure(typeof value==='bigint'||typeof value==='boolean'?got===value:same(got,value),'identity_mismatch')};
 const runtime=async(p,role,address)=>{
  const key=lower(address);
  if(sharedRuntime.has(key)){const m=sharedRuntime.get(key);if(m.meta)poolMeta[p.address].runtime[role]=m.meta;ensure(!m.reason,m.reason);return;}
  try{const r=await read(code(address));ensure(typeof r.raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.raw),'runtime_missing');const observed=keccak256(r.raw),expected=expectedCode[key]??null;const meta={address:key,observedKeccak256:observed,priorExpectedKeccak256:expected,priorFingerprintMatched:expected===null?null:observed===expected,receiptJournalId:r.id};poolMeta[p.address].runtime[role]=meta;const reason=expected!==null&&observed!==expected?'runtime_hash_changed':null;sharedRuntime.set(key,{meta,reason});ensure(!reason,reason);}
  catch(e){if(!sharedRuntime.has(key))sharedRuntime.set(key,{meta:null,reason:/^[a-z_]+$/.test(e.message)?e.message:'runtime_unavailable'});throw e;}
 };
 const independent=async(p,fn)=>{if(stopped)throw Error('provider_stopped');try{await fn();poolMeta[p.address].status='identity_observed';}catch(e){poolMeta[p.address].status='unavailable';poolMeta[p.address].reason=/^[a-z_]+$/.test(e.message)?e.message:'validation_error';if(stopped)throw e;}};
 const quote=async(p,forward,amount)=>{if(poolMeta[p.address].status!=='identity_observed')return {status:'unavailable',reason:'pool_identity_unavailable'};
  try{const spec=buildQuote(p,forward,amount);quoteCalls++;ensure(quoteCalls<=D.maxQuotes,'quote_budget');const r=await read(spec),result=quoteResult(p,spec,r.raw,amount);
   return {status:'observed_direct_view',poolId:p.address,venue:p.venue,tokenIn:forward?TOKENS.USDC:TOKENS.EURC,tokenOut:forward?TOKENS.EURC:TOKENS.USDC,amountInUnits:amount,...result,receiptJournalId:r.id,feeContext:p.feeContext,poolFeePipsReference:p.feePips,executionEligible:false};
  }catch(e){if(stopped)throw e;return {status:'unavailable',poolId:p.address,reason:/^[a-z_]+$/.test(e.message)?e.message:'validation_error'};}
 };
 try{
  ensure((await read({method:'eth_chainId',params:[]})).raw==='0x2105','wrong_chain');checkHead((await read(header)).raw);
  await expect(call(TOKENS.EURC,'decimals'),6n);await expect(call(TOKENS.USDC,'decimals'),6n);
  for(const p of pools)await independent(p,async()=>{
   await expect(fixedRegistration(p),p.address);await runtime(p,'pool',p.address);await runtime(p,'factory',p.factory);await runtime(p,'view',p.view);
   await expect(call(p.address,'token0'),TOKENS.EURC);await expect(call(p.address,'token1'),TOKENS.USDC);await expect(call(p.address,'factory'),p.factory);
   if(p.model==='v3')await expect(call(p.address,'fee'),BigInt(p.feePips));else if(p.model==='legacy_stable')await expect(call(p.address,'stable'),true);else await expect(call(p.address,'tickSpacing'),1n);
  });
  try{const fee=await one(call(aave,'FLASHLOAN_PREMIUM_TOTAL'));ensure(fee<=1000n,'invalid_premium');premium=String(fee);}catch(e){if(stopped)throw e;}
  for(const principal of principals)for(const p of pools){const q=await quote(p,true,principal);first.set(principal+'|'+p.address,q);for(const r of rows.filter(r=>r.principalUnits===principal&&r.poolIds[0]===p.address)){r.status=q.status==='observed_direct_view'?'first_leg_observed':'first_leg_unavailable';r.legs=[q]}}
  for(const r of rows){const principal=r.principalUnits,f=first.get(principal+'|'+r.poolIds[0]);if(f?.status!=='observed_direct_view')continue;const p=pools.find(p=>p.address===r.poolIds[1]);const q=await quote(p,false,f.amountOutUnits);r.legs=[f,q];if(q.status!=='observed_direct_view'){r.status='second_leg_unavailable';continue}
   const gross=BigInt(q.amountOutUnits)-BigInt(principal), fee=premium===null?null:(BigInt(principal)*BigInt(premium)+9999n)/10000n;
   Object.assign(r,{status:'quoted_historical_only',returnedUnits:q.amountOutUnits,grossUsdcUnits:String(gross),estimatedFeeOnlyUsdcUnits:fee===null?null:String(gross-fee),estimatedAfterAssumedGasReserveUsdcUnits:fee===null?null:String(gross-fee-BigInt(gasReserve))});
  }
  checkHead((await read(header)).raw);canonicalRecheckMatched=true;
 }catch(e){failure=/^[a-z_0-9]+$/.test(e.message)?e.message:'validation_error';}
 if(!canonicalRecheckMatched)for(const r of rows)if(r.status==='quoted_historical_only'){r.status='withheld_no_canonical_recheck';r.estimatedFeeOnlyUsdcUnits=null;r.estimatedAfterAssumedGasReserveUsdcUnits=null}
 const quoted=rows.filter(r=>r.status==='quoted_historical_only').length;
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_direct_view_observation',declarationSHA256:sha(Buffer.from(JSON.stringify(D,null,2)+'\n')),head,startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':quoted===60?'observed':'observed_partial_coverage',failure,requests:journal.length,quoteCalls,canonicalRecheckMatched,poolMeta,premiumReferenceBps:premium,loanAvailability:'unknown',gasReserveUsdcUnits:gasReserve,gasBasis:D.gasBasis,actualExecutionGasUsdcUnits:null,coverage:{plannedRows:60,quotedRows:quoted,unavailableRows:60-quoted},rows,journal,sourceBytecodeEquivalence:false,combinedArithmeticVerified:false,currentVerified:false,executable:false};
}
function transport(endpoint){const u=new URL(endpoint);ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');const key=u.pathname.slice(4);const D=declaration();let n=0,stopped=false;const allowedAddresses=new Set([...pools.flatMap(p=>[p.address,p.factory,p.view]),TOKENS.EURC,TOKENS.USDC,aave]);
 return async req=>{const fail=(reason,stop=true)=>{if(stop)stopped=true;throw Object.assign(Error(reason),{safeCode:reason})};
  if(stopped||n>=D.maxReads||req?.jsonrpc!=='2.0'||req.id!==n+1)fail('fixed_scope_refused');
  const p=req.params;if(req.method==='eth_chainId'){if(n!==0||!eq(p,[]))fail('fixed_scope_refused');}
  else if(req.method==='eth_getBlockByNumber'){if(!eq(p,header.params))fail('fixed_scope_refused')}
  else if(req.method==='eth_getCode'){if(p.length!==2||p[1]!==head.hash||!allowedAddresses.has(lower(p[0])))fail('fixed_scope_refused')}
  else if(req.method==='eth_call'){if(p.length!==2||p[1]!==head.hash||!allowedAddresses.has(lower(p[0]?.to))||!/^0x[0-9a-f]+$/i.test(p[0]?.data)||Object.keys(p[0]).some(k=>!['to','data','from'].includes(k))||p[0].from&&p[0].from!==ZeroAddress)fail('fixed_scope_refused');try{const tx=ABI.parseTransaction({data:p[0].data});if(!tx||!same(ABI.encodeFunctionData(tx.fragment,tx.args),p[0].data))fail('fixed_scope_refused')}catch{fail('fixed_scope_refused')}}
  else fail('fixed_scope_refused');n++;
  let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(D.timeoutMs)})}catch{fail('transport_error')}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status)}let parts=[],sz=0;try{for await(const c of res.body){sz+=c.length;if(sz>D.maxResponseBytes)fail('response_too_large');parts.push(c)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
  let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}if(t.includes(key)||t.includes(u.href))fail('credential_echo_refused');
  let m;try{m=JSON.parse(t)}catch{fail('malformed_json')}if(m?.jsonrpc!=='2.0'||m.id!==req.id)fail('rpc_envelope');
  if(m.error){if(m.error.code===3&&typeof m.error.message==='string'&&/^execution reverted\b/i.test(m.error.message))fail('contract_revert',false);fail('provider_rpc_error')}
  if(!Object.hasOwn(m,'result'))fail('rpc_result_missing');return m.result;
 };
}
export async function replayEvidence(a,lines){
 const d=declaration();ensure(a.schemaVersion===1&&['historical_direct_view_observation','synthetic_transport_fixture'].includes(a.sourceType)&&a.declarationSHA256===sha(Buffer.from(JSON.stringify(d,null,2)+'\n'))&&eq(a.head,head)&&a.executable===false&&a.requests===a.journal.length&&a.requests<=d.maxReads&&eq(lines,a.journal),'archive_scope_mismatch');
 let i=0,last=null,invalid=false,now=Date.parse(a.startedAt);
 const b=await acquire(async req=>{const r=a.journal[i++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params),'journal_scope_mismatch');const start=Date.parse(r.startedAt),end=Date.parse(r.finishedAt);ensure(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&start>=Date.parse(a.startedAt)&&end<=Date.parse(a.finishedAt)&&(last===null||start-last>=d.minimumObservedPaceMs),'journal_time_mismatch');last=end;ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z_0-9]+$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=d.maxResponseBytes,'journal_result_missing');}catch{invalid=true;throw Error('replay_invalid')}if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;},{wait:async()=>{now+=d.paceMs},now:()=>now,fixture:a.sourceType==='synthetic_transport_fixture'});
 ensure(!invalid&&i===a.journal.length&&['status','failure','requests','quoteCalls','canonicalRecheckMatched','poolMeta','premiumReferenceBps','coverage','rows','sourceBytecodeEquivalence','combinedArithmeticVerified','currentVerified','executable'].every(k=>eq(a[k],b[k]))&&a.loanAvailability==='unknown'&&a.gasReserveUsdcUnits===gasReserve&&a.gasBasis===d.gasBasis&&a.actualExecutionGasUsdcUnits===null&&a.sourceType===b.sourceType&&Number.isFinite(Date.parse(a.startedAt))&&Number.isFinite(Date.parse(a.finishedAt))&&Date.parse(a.finishedAt)>=Date.parse(a.startedAt),'replay_mismatch');return b;
}
export async function readVerifiedEvidence(path,expectedSHA256){const raw=readFileSync(path);ensure(raw.length<=declaration().maxArchiveBytes&&sha(raw)===expectedSHA256,'archive_digest_mismatch');const b=String(path).endsWith('.gz')?gunzipSync(raw,{maxOutputLength:declaration().maxArchiveBytes}):raw;const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));await replayEvidence(a,a.journal);return a}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const d=declaration();if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(d,null,2));
 else{ensure(process.argv.length===3&&/^[a-f0-9]{64}$/.test(process.argv[2]),'declaration_sha_required');const decl=readFileSync(new URL(prefix+'declaration.json',dir));ensure(sha(decl)===process.argv[2]&&decl.toString()===JSON.stringify(d,null,2)+'\n','declaration_changed');const result=new URL(prefix+'result.json',dir),gz=new URL(prefix+'result.json.gz',dir),progress=new URL(prefix+'journal.jsonl',dir);ensure([result,gz,progress].every(f=>!existsSync(f)),'sample_already_retained');const rpc=transport(process.env.BASE_RPC_URL||'');writeFileSync(progress,'',{flag:'wx'});const a=await acquire(rpc,{onJournal:r=>writeFileSync(progress,JSON.stringify(r)+'\n',{flag:'a'})});
  const bytes=Buffer.from(JSON.stringify(a,null,2)+'\n');ensure(bytes.length<=d.maxArchiveBytes,'archive_limit');writeFileSync(bytes.length>100000?gz:result,bytes.length>100000?gzipSync(bytes):bytes,{flag:'wx'});await replayEvidence(a,a.journal);console.log(JSON.stringify({status:a.status,failure:a.failure,requests:a.requests,quoteCalls:a.quoteCalls,coverage:a.coverage,premiumReferenceBps:a.premiumReferenceBps,canonicalRecheckMatched:a.canonicalRecheckMatched}));if(a.failure)process.exitCode=1;}
 }catch{console.error('Fixed cross-family quote observation unavailable');process.exitCode=1;}
}
