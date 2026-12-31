// Fixed historical direct views only. No transaction, signer, state override,
// local execution estimate or live admission. Exact raw receipt replay.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,keccak256,getAddress,encodeBytes32String,ZeroAddress} from 'ethers';
import {scope,TOKENS} from './cross-family-scope.mjs';
import {volatileInputArithmetic} from './aero-volatile-arithmetic.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-cross-family-temporal-quote-',sha=b=>createHash('sha256').update(b).digest('hex'),ensure=(ok,r)=>{if(!ok)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds}),lower=x=>String(x).toLowerCase(),same=(a,b)=>lower(a)===lower(b),source=n=>sha(readFileSync(new URL(n,import.meta.url)));
import {readArchive as readStream} from './cross-family-temporal-stream.mjs';
import {readVerifiedEvidence as readPriorQuote} from './cross-family-quote.mjs';
const streamSHA='709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637',priorSHA='e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719';
const stream=await readStream(new URL('base-2026-12-31-cross-family-temporal-stream-result.json.gz',dir),streamSHA),prior=await readPriorQuote(new URL('base-2026-12-31-cross-family-quote-result.json.gz',dir),priorSHA);
ensure(stream.sourceType==='actual_dedicated_subscription'&&stream.status==='observed'&&stream.selection.status==='selected_two_historical_anchors'&&stream.selection.anchors.length===2&&prior.status==='observed'&&prior.coverage.quotedRows===20,'anchor_evidence_unavailable');
const heads=stream.selection.anchors.map(a=>a.head);
ensure(heads[0].number==='77486951'&&heads[1].number==='77486952'&&heads[1].parentHash===heads[0].hash,'sample_anchor_mismatch');
const S=scope(),pools=S.phaseOne.pools,paths=S.phaseOne.paths,principals=['10000000','1000000000'],gasReserve='50000',aave='0xa238dd80c259a72e81d7e4664a9801593f98d1c5';
const newAero=pools.find(p=>p.venue==='aero-new'),roles=Object.fromEntries(newAero.runtimeHistorical.map(r=>[r.role,r]));
const expectedCode={};
for(const p of pools){const m=prior.poolMeta[p.address];ensure(m.status==='identity_observed','prior_runtime_unavailable');for(const r of Object.values(m.runtime)){const k=lower(r.address);ensure(!expectedCode[k]||expectedCode[k]===r.observedKeccak256,'prior_runtime_conflict');expectedCode[k]=r.observedKeccak256;}}
export function declaration(){return {schemaVersion:1,purpose:'Fixed chronological first two nonempty stream anchors; compare all five-pool distinct direct-view paths at both $10 and $1000; no economics selection or replacement',provider:'alchemy_base_mainnet_api_key',chainId:8453,heads,anchorStreamSHA256:streamSHA,anchorStreamDeclarationSHA256:stream.declarationSHA256,priorQuoteSHA256:priorSHA,registrySourceSHA256:S.sourceSHA256,pools,paths,expectedCode,principalUsdcUnits:principals,gasReserveUsdcUnits:gasReserve,gasBasis:'illustrative fixed reserve only, not actual gas',newAeroContext:{callFrom:ZeroAddress,feeSenderArgument:newAero.view,feeBasis:'actual matching amount/pool/reserve/context getFee; no prior default substitution'},maxReadsPerHead:109,maxQuotesPerHead:50,maxReads:218,maxQuotes:100,paceMs:520,minimumObservedPaceMs:500,timeoutMs:10000,maxResponseBytes:600000,maxArchiveBytes:24*1024*1024,sourceSHA256:{trial:source('./cross-family-temporal-quote.mjs'),stream:source('./cross-family-temporal-stream.mjs'),priorQuote:source('./cross-family-quote.mjs'),scope:source('./cross-family-scope.mjs'),arithmetic:source('./aero-volatile-arithmetic.mjs'),head:source('./canonical-head-sample.mjs'),header:source('./header-log-bloom.mjs')},executable:false};}
export const ABI=new Interface([
 'function decimals() view returns(uint8)','function getPool(address,address,uint24) view returns(address)','function getPool(address,address,bool) view returns(address)','function getPool(address,address) view returns(address)','function getPair(address,address) view returns(address)',
 'function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function stable() view returns(bool)','function factory() view returns(address)',
 'function implementation() view returns(address)','function feeModule() view returns(address)','function mevTaxModule() view returns(address)','function isPaused() view returns(bool)','function targetToFactory(address) view returns(address)','function POOL_TYPE() view returns(bytes32)',
 'function metadata() view returns(uint256,uint256,uint256,uint256,address,address)','function getReserves() view returns(uint256,uint256,uint256)','function getFee(address,address,uint256,uint256,uint256,uint256) view returns(uint256,uint256,bool)',
 'function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)',
 'function getAmountsOut(uint256,(address from,address to,bool stable,address factory)[] routes) view returns(uint256[])','function getAmountsOut(uint256,address[]) view returns(uint256[])',
 'function quoteExactInputSingleV2(address,address,uint256) view returns(uint256)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)'
]);
function readsFor(head){const call=(to,fn,args=[],from)=>({method:'eth_call',params:[{to:getAddress(to),data:ABI.encodeFunctionData(fn,args),...(from?{from}: {})},head.hash],fn});
const code=to=>({method:'eth_getCode',params:[getAddress(to),head.hash]});
const header={method:'eth_getBlockByNumber',params:['0x'+BigInt(head.number).toString(16),false]};return {call,code,header};}
function decode(fn,raw){ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/.test(raw.toLowerCase()),'abi_invalid');try{let r=ABI.decodeFunctionResult(fn,raw);ensure(same(ABI.encodeFunctionResult(fn,r),raw),'abi_noncanonical');return r}catch{throw Error('abi_invalid')}}
function checkHead(raw,head){ensure(eq(core(normalizeHead(raw)),head)&&reconstructHeaderHash(raw)===head.hash,'canonical_mismatch')}
function fixedRegistration(p,call){return p.model==='concentrated_v3'?call(p.factory,'getPool(address,address,uint24)',[TOKENS.WETH,TOKENS.USDC,100]):p.venue==='aerodrome-classic'?call(p.factory,'getPool(address,address,bool)',[TOKENS.WETH,TOKENS.USDC,false]):p.venue==='uniswap-v2'?call(p.factory,'getPair',[TOKENS.WETH,TOKENS.USDC]):call(p.factory,'getPool(address,address)',[TOKENS.WETH,TOKENS.USDC])}
function buildQuote(p,forward,amount,call){const f=forward?TOKENS.USDC:TOKENS.WETH,t=forward?TOKENS.WETH:TOKENS.USDC;
 if(p.model==='concentrated_v3')return call(p.view,'quoteExactInputSingle',[[f,t,amount,100,0]]);
 if(p.venue==='aerodrome-classic')return call(p.view,'getAmountsOut(uint256,(address,address,bool,address)[])',[amount,[[f,t,false,p.factory]]]);
 if(p.venue==='uniswap-v2')return call(p.view,'getAmountsOut(uint256,address[])',[amount,[f,t]]);
 return call(p.view,'quoteExactInputSingleV2',[p.address,f,amount],ZeroAddress);
}
function quoteResult(p,spec,raw,amount){const r=decode(spec.fn,raw);let value,extra={};
 if(p.model==='concentrated_v3'){const [out,price,ticks,gas]=r;ensure(out>0n&&out<1n<<255n&&price>4295128740n&&price<1461446703485210103287273052203988822378723970341n&&gas>0n,'quote_out_of_bounds');value=out;extra={sqrtPriceX96After:String(price),initializedTicksCrossed:Number(ticks),quoterGasEstimateUnits:String(gas)}}
 else if(p.venue==='aero-new')value=r[0];
 else {ensure(r[0].length===2&&r[0][0]===BigInt(amount),'quote_input_mismatch');value=r[0][1]}
 ensure(value>0n,'quote_zero_output');return {amountOutUnits:String(value),...extra};
}
function blankRows(){return principals.flatMap(principal=>paths.map(p=>({...p,principalUnits:principal,status:'not_attempted',legs:[],returnedUnits:null,grossUsdcUnits:null,estimatedFeeOnlyUsdcUnits:null,estimatedAfterAssumedGasReserveUsdcUnits:null})));}
async function acquireOne(head,sharedRead,isStopped){
 const D=declaration(),{call,code,header}=readsFor(head),rows=blankRows(),poolMeta=Object.fromEntries(pools.map(p=>[p.address,{venue:p.venue,status:'not_attempted',runtime:{},sourceBytecodeEquivalence:false}])),first=new Map();let failure=null,premium=null,canonicalRecheckMatched=false,quoteCalls=0,newReserves=null,localReads=0;
 const read=async spec=>{ensure(localReads<D.maxReadsPerHead,'head_request_budget');localReads++;return sharedRead(spec,head);};
 const val=async spec=>decode(spec.fn,(await read(spec)).raw);
 const one=async spec=>(await val(spec))[0];
 const expect=async(spec,value)=>{const got=await one(spec);ensure(typeof value==='bigint'||typeof value==='boolean'?got===value:same(got,value),'identity_mismatch')};
 const runtime=async(p,role,address)=>{const r=await read(code(address));ensure(typeof r.raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.raw),'runtime_missing');const observed=keccak256(r.raw),expected=expectedCode[lower(address)]??null;poolMeta[p.address].runtime[role]={address:lower(address),observedKeccak256:observed,priorExpectedKeccak256:expected,priorFingerprintMatched:expected===null?null:observed===expected,receiptJournalId:r.id};ensure(expected===null||observed===expected,'runtime_hash_changed')};
 const independent=async(p,fn)=>{if(isStopped())throw Error('provider_stopped');try{await fn();poolMeta[p.address].status='identity_observed';}catch(e){poolMeta[p.address].status='unavailable';poolMeta[p.address].reason=/^[a-z_]+$/.test(e.message)?e.message:'validation_error';if(isStopped())throw e;}};
 const quote=async(p,forward,amount)=>{if(poolMeta[p.address].status!=='identity_observed')return {status:'unavailable',reason:'pool_identity_unavailable'};
  try{let context=null,fee=null;if(p.venue==='aero-new'){ensure(newReserves,'reserve_context_missing');const [r0,r1]=newReserves;const r=await read(call(p.factory,'getFee',[p.address,p.view,forward?0:amount,forward?amount:0,r0,r1],ZeroAddress)),f=decode('getFee',r.raw);ensure(f[0]<=2000n&&f[1]<=f[0]&&!f[2],'fee_context_unavailable');fee=f[0];context={feeBps:String(f[0]),mevFeeBps:String(f[1]),toxic:f[2],senderArgument:p.view,callFrom:ZeroAddress,storedReserves:newReserves.map(String),receiptJournalId:r.id};}
   const spec=buildQuote(p,forward,amount,call);quoteCalls++;ensure(quoteCalls<=D.maxQuotesPerHead,'quote_budget');const r=await read(spec),result=quoteResult(p,spec,r.raw,amount);
   let localArithmetic=null;
   if(p.venue==='aero-new'){const out=volatileInputArithmetic({reserve0:newReserves[0],reserve1:newReserves[1],tokenInIndex:forward?1:0,grossInput:BigInt(amount),feeBps:fee});localArithmetic={formulaOutputUnits:String(out.formulaOutputUnits),matchesDirectView:String(out.formulaOutputUnits)===result.amountOutUnits,sourceBytecodeEquivalence:false,admission:false};}
   return {status:'observed_direct_view',poolId:p.address,venue:p.venue,tokenIn:forward?TOKENS.USDC:TOKENS.WETH,tokenOut:forward?TOKENS.WETH:TOKENS.USDC,amountInUnits:amount,...result,receiptJournalId:r.id,context,localArithmetic,executionEligible:false};
  }catch(e){if(isStopped())throw e;return {status:'unavailable',poolId:p.address,reason:/^[a-z_]+$/.test(e.message)?e.message:'validation_error'};}
 };
 try{
  ensure((await read({method:'eth_chainId',params:[]})).raw==='0x2105','wrong_chain');checkHead((await read(header)).raw,head);
  await expect(call(TOKENS.WETH,'decimals'),18n);await expect(call(TOKENS.USDC,'decimals'),6n);
  for(const p of pools)await independent(p,async()=>{
   await expect(fixedRegistration(p,call),p.address);await runtime(p,'pool',p.address);await runtime(p,'factory',p.factory);await runtime(p,'view',p.view);
   if(p.venue==='aero-new'){
    for(const r of ['implementation','feeModule','registry'])await runtime(p,r,roles[r].address);
    await expect(call(p.factory,'implementation'),roles.implementation.address);await expect(call(p.factory,'feeModule'),roles.feeModule.address);await expect(call(p.factory,'mevTaxModule'),ZeroAddress);await expect(call(p.factory,'isPaused'),false);
    await expect(call(roles.registry.address,'targetToFactory',[p.address]),p.factory);await expect(call(p.address,'POOL_TYPE'),encodeBytes32String('V2_VOLATILE'));
    const [d0,d1,r0,r1,t0,t1]=await val(call(p.address,'metadata'));ensure(d0===10n**18n&&d1===10n**6n&&same(t0,TOKENS.WETH)&&same(t1,TOKENS.USDC)&&r0>0n&&r1>0n,'metadata_mismatch');
    const [a,b,t]=await val(call(p.address,'getReserves'));ensure(a===r0&&b===r1&&t>0n&&t<=BigInt(head.timestampSeconds),'reserve_mismatch');newReserves=[a,b];
   }else{
    await expect(call(p.address,'token0'),TOKENS.WETH);await expect(call(p.address,'token1'),TOKENS.USDC);
    if(p.model==='concentrated_v3')await expect(call(p.address,'fee'),100n);
    else if(p.venue==='aerodrome-classic')await expect(call(p.address,'stable'),false);
    else await expect(call(p.view,'factory'),p.factory);
   }
  });
  try{const fee=await one(call(aave,'FLASHLOAN_PREMIUM_TOTAL'));ensure(fee<=1000n,'invalid_premium');premium=String(fee);}catch(e){if(isStopped())throw e;}
  for(const principal of principals)for(const p of pools){const q=await quote(p,true,principal);first.set(principal+'|'+p.address,q);for(const r of rows.filter(r=>r.principalUnits===principal&&r.poolIds[0]===p.address)){r.status=q.status==='observed_direct_view'?'first_leg_observed':'first_leg_unavailable';r.legs=[q]}}
  for(const r of rows){const principal=r.principalUnits,f=first.get(principal+'|'+r.poolIds[0]);if(f?.status!=='observed_direct_view')continue;const p=pools.find(p=>p.address===r.poolIds[1]);const q=await quote(p,false,f.amountOutUnits);r.legs=[f,q];if(q.status!=='observed_direct_view'){r.status='second_leg_unavailable';continue}
   const gross=BigInt(q.amountOutUnits)-BigInt(principal), fee=premium===null?null:(BigInt(principal)*BigInt(premium)+9999n)/10000n;
   Object.assign(r,{status:'quoted_historical_only',returnedUnits:q.amountOutUnits,grossUsdcUnits:String(gross),estimatedFeeOnlyUsdcUnits:fee===null?null:String(gross-fee),estimatedAfterAssumedGasReserveUsdcUnits:fee===null?null:String(gross-fee-BigInt(gasReserve))});
  }
  checkHead((await read(header)).raw,head);canonicalRecheckMatched=true;
 }catch(e){failure=/^[a-z_0-9]+$/.test(e.message)?e.message:'validation_error';}
 if(!canonicalRecheckMatched)for(const r of rows)if(r.status==='quoted_historical_only'){r.status='withheld_no_canonical_recheck';r.estimatedFeeOnlyUsdcUnits=null;r.estimatedAfterAssumedGasReserveUsdcUnits=null}

 const quoted=rows.filter(r=>r.status==='quoted_historical_only').length;
 return {head,status:failure?'partial_or_unavailable':quoted===40?'observed':'observed_partial_coverage',failure,requests:localReads,quoteCalls,canonicalRecheckMatched,poolMeta,premiumReferenceBps:premium,loanAvailability:'unknown',gasReserveUsdcUnits:gasReserve,actualExecutionGasUsdcUnits:null,coverage:{plannedRows:40,quotedRows:quoted,unavailableRows:40-quoted},rows,currentVerified:false,executable:false};
}
export async function acquire(rpc,{wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 const D=declaration(),journal=[],start=now(),cohorts=[];let stopped=false;
 const sharedRead=async(spec,head)=>{
  ensure(!stopped&&journal.length<D.maxReads,'request_budget');if(journal.length)await wait(D.paceMs);
  const id=journal.length+1,row={id,headNumber:head.number,method:spec.method,params:spec.params,startedAt:new Date(now()).toISOString()};ensure(id===1||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=D.minimumObservedPaceMs,'observed_pace_violation');journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id,method:spec.method,params:spec.params});return {raw:row.result,id};}
  catch(e){row.error=e?.safeCode||'transport_or_provider_error';if(row.error!=='contract_revert')stopped=true;throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 };
 for(const head of heads){
  if(stopped||cohorts.some(c=>c.failure)){cohorts.push({head,status:'not_attempted',failure:'earlier_cohort_failed',requests:0,quoteCalls:0,canonicalRecheckMatched:false,poolMeta:{},premiumReferenceBps:null,loanAvailability:'unknown',gasReserveUsdcUnits:gasReserve,actualExecutionGasUsdcUnits:null,coverage:{plannedRows:40,quotedRows:0,unavailableRows:40},rows:blankRows(),currentVerified:false,executable:false});continue;}
  cohorts.push(await acquireOne(head,sharedRead,()=>stopped));
 }
 const quoted=cohorts.reduce((n,c)=>n+c.coverage.quotedRows,0),quoteCalls=cohorts.reduce((n,c)=>n+c.quoteCalls,0);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_direct_view_temporal_observation',declarationSHA256:sha(Buffer.from(JSON.stringify(D,null,2)+'\n')),heads,startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),status:cohorts.some(c=>c.failure)?'partial_or_unavailable':quoted===80?'observed':'observed_partial_coverage',requests:journal.length,quoteCalls,cohorts,coverage:{plannedRows:80,quotedRows:quoted,unavailableRows:80-quoted},journal,sourceBytecodeEquivalence:false,combinedArithmeticVerified:false,currentVerified:false,executable:false};
}
function transport(endpoint){const u=new URL(endpoint);ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');const key=u.pathname.slice(4);const D=declaration();let n=0,stopped=false;const allowedAddresses=new Set([...pools.flatMap(p=>[p.address,p.factory,p.view]),...Object.values(roles).map(r=>lower(r.address)),TOKENS.WETH,TOKENS.USDC,aave]);
 return async req=>{const fail=(reason,stop=true)=>{if(stop)stopped=true;throw Object.assign(Error(reason),{safeCode:reason})};
  if(stopped||n>=D.maxReads||req?.jsonrpc!=='2.0'||req.id!==n+1)fail('fixed_scope_refused');
  const p=req.params;if(req.method==='eth_chainId'){if(!eq(p,[]))fail('fixed_scope_refused');}
  else if(req.method==='eth_getBlockByNumber'){if(!heads.some(h=>eq(p,readsFor(h).header.params)))fail('fixed_scope_refused')}
  else if(req.method==='eth_getCode'){if(p.length!==2||!heads.some(h=>h.hash===p[1])||!allowedAddresses.has(lower(p[0])))fail('fixed_scope_refused')}
  else if(req.method==='eth_call'){if(p.length!==2||!heads.some(h=>h.hash===p[1])||!allowedAddresses.has(lower(p[0]?.to))||!/^0x[0-9a-f]+$/i.test(p[0]?.data)||Object.keys(p[0]).some(k=>!['to','data','from'].includes(k))||p[0].from&&p[0].from!==ZeroAddress)fail('fixed_scope_refused');try{const tx=ABI.parseTransaction({data:p[0].data});if(!tx||!same(ABI.encodeFunctionData(tx.fragment,tx.args),p[0].data))fail('fixed_scope_refused')}catch{fail('fixed_scope_refused')}}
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
 const d=declaration();ensure(a.schemaVersion===1&&['historical_direct_view_temporal_observation','synthetic_transport_fixture'].includes(a.sourceType)&&a.declarationSHA256===sha(Buffer.from(JSON.stringify(d,null,2)+'\n'))&&eq(a.heads,heads)&&a.executable===false&&a.requests===a.journal.length&&a.requests<=d.maxReads&&eq(lines,a.journal),'archive_scope_mismatch');
 let i=0,last=null,invalid=false,now=Date.parse(a.startedAt);
 const b=await acquire(async req=>{const r=a.journal[i++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params),'journal_scope_mismatch');const start=Date.parse(r.startedAt),end=Date.parse(r.finishedAt);ensure(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&start>=Date.parse(a.startedAt)&&end<=Date.parse(a.finishedAt)&&(last===null||start-last>=d.minimumObservedPaceMs),'journal_time_mismatch');last=end;ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z_0-9]+$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=d.maxResponseBytes,'journal_result_missing');}catch{invalid=true;throw Error('replay_invalid')}if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;},{wait:async()=>{now+=d.paceMs},now:()=>now,fixture:a.sourceType==='synthetic_transport_fixture'});
 ensure(!invalid&&i===a.journal.length&&eq(a.journal.map(r=>r.headNumber),b.journal.map(r=>r.headNumber))&&['status','requests','quoteCalls','cohorts','coverage','sourceBytecodeEquivalence','combinedArithmeticVerified','currentVerified','executable'].every(k=>eq(a[k],b[k]))&&a.sourceType===b.sourceType&&Number.isFinite(Date.parse(a.startedAt))&&Number.isFinite(Date.parse(a.finishedAt))&&Date.parse(a.finishedAt)>=Date.parse(a.startedAt),'replay_mismatch');return b;
}
export async function readVerifiedEvidence(path,expectedSHA256){const raw=readFileSync(path);ensure(raw.length<=declaration().maxArchiveBytes&&sha(raw)===expectedSHA256,'archive_digest_mismatch');const b=String(path).endsWith('.gz')?gunzipSync(raw,{maxOutputLength:declaration().maxArchiveBytes}):raw;const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));await replayEvidence(a,a.journal);return a}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const d=declaration();if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(d,null,2));
 else{ensure(process.argv.length===3&&/^[a-f0-9]{64}$/.test(process.argv[2]),'declaration_sha_required');const decl=readFileSync(new URL(prefix+'declaration.json',dir));ensure(sha(decl)===process.argv[2]&&decl.toString()===JSON.stringify(d,null,2)+'\n','declaration_changed');const result=new URL(prefix+'result.json',dir),gz=new URL(prefix+'result.json.gz',dir),progress=new URL(prefix+'journal.jsonl',dir);ensure([result,gz,progress].every(f=>!existsSync(f)),'sample_already_retained');const rpc=transport(process.env.BASE_RPC_URL||'');writeFileSync(progress,'',{flag:'wx'});const a=await acquire(rpc,{onJournal:r=>writeFileSync(progress,JSON.stringify(r)+'\n',{flag:'a'})});
  const bytes=Buffer.from(JSON.stringify(a,null,2)+'\n');ensure(bytes.length<=d.maxArchiveBytes,'archive_limit');writeFileSync(bytes.length>100000?gz:result,bytes.length>100000?gzipSync(bytes):bytes,{flag:'wx'});await replayEvidence(a,a.journal);console.log(JSON.stringify({status:a.status,requests:a.requests,quoteCalls:a.quoteCalls,coverage:a.coverage,cohorts:a.cohorts.map(c=>({head:c.head.number,status:c.status,failure:c.failure,requests:c.requests,coverage:c.coverage,premiumReferenceBps:c.premiumReferenceBps,canonicalRecheckMatched:c.canonicalRecheckMatched}))}));if(a.status==='partial_or_unavailable')process.exitCode=1;}
 }catch{console.error('Fixed cross-family quote observation unavailable');process.exitCode=1;}
}
