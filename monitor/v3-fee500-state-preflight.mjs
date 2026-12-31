// Dedicated read-only historical feasibility. No arbitrary selectors, state overrides, multicall, or retries.
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {readFee500StateEvidence} from './v3-fee500-state-archive.mjs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,getAddress,keccak256} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
const base=new URL('../docs/evidence/',import.meta.url);
const digest=b=>createHash('sha256').update(b).digest('hex');
export const DECLARATION_SHA='f686b33d8bbdc42de4bb77c14014d3621c8bf39d22c543cdc9f67d285ebe7c4d';
const bytes=readFileSync(new URL('base-2026-12-31-v3-fee500-state-preflight-declaration.json',base));
if(digest(bytes)!==DECLARATION_SHA)throw Error('declaration_changed');
export const D=JSON.parse(bytes);
const upstreamGz=readFileSync(new URL('base-2026-12-31-v3-four-pool-quote-result.json.gz',base));if(digest(upstreamGz)!==D.sourceArchiveGzipSHA256||digest(gunzipSync(upstreamGz,{maxOutputLength:4*1024*1024}))!==D.sourceArchiveSha256)throw Error('archive_changed');
if(digest(readFileSync(new URL('base-2026-12-31-v3-four-pool-quote-declaration.json',base)))!==D.sourceQuoteDeclarationSHA256)throw Error('quote_declaration_changed');
if(D.preflightArchive&&digest(readFee500StateEvidence('base-2026-12-31-v3-fee500-state-preflight-result.json'))!==D.preflightSHA256)throw Error('preflight_changed');
const shared=new Interface(['function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])','function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function lmPool() view returns(address)']);
const slot=pancake=>new Interface([`function slot0() view returns(uint160,int24,uint16,uint16,uint16,${pancake?'uint32':'uint8'},bool)`]);
const addr=a=>getAddress(a), same=(a,b)=>addr(a)===addr(b);
const ensure=(ok,msg)=>{if(!ok)throw Error(msg);};
const json=v=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?String(x):x);
function dec(iface,fn,raw){
 ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'invalid_result');
 let out;try{out=iface.decodeFunctionResult(fn,raw);ensure(iface.encodeFunctionResult(fn,out).toLowerCase()===raw.toLowerCase(),'abi_noncanonical');}catch{throw Error('abi_invalid');}return out;
}
export function validateWord(word,spacing,bitmap,rows){
 ensure(spacing>0n&&spacing<=16384n&&bitmap>=0n&&bitmap<1n<<256n,'word_range');
 ensure(Array.isArray(rows)&&rows.length<=256,'word_length');
 let rebuilt=0n;const ticks=[];
 for(const [t,n,g] of rows){
  ensure(t>=-887272n&&t<=887272n&&t%spacing===0n&&g>0n&&g<1n<<128n&&n>=-(1n<<127n)&&n<1n<<127n&&(n<0n?-n:n)<=g,'tick_invalid');
  const compressed=t/spacing,bit=compressed-BigInt(word)*256n;
  ensure(bit>=0n&&bit<256n,'wrong_word');const mask=1n<<bit;
  ensure((rebuilt&mask)===0n,'duplicate_tick');rebuilt|=mask;ticks.push({tick:String(t),liquidityNet:String(n),liquidityGross:String(g)});
 }
 ensure(rebuilt===bitmap,'bitmap_incomplete');return {word,bitmap:'0x'+bitmap.toString(16).padStart(64,'0'),ticks};
}
function headEq(raw,h){const a=normalizeHead(raw);ensure(a.number===h.number&&a.hash===h.hash&&a.parentHash===h.parentHash&&a.timestampSeconds===h.timestampSeconds,'canonical_mismatch');return a;}
export async function acquire(rpc,{wait=sleep,onJournal=()=>{},now=Date.now}={}){
 const journal=[],snapshots=[],startedAt=new Date(now()).toISOString();let phase='chain',failure=null;
 const read=async(method,params)=>{
  ensure(journal.length<D.maxReads,'budget');if(journal.length)await wait(D.acquisitionSleepMs);
  const row={id:journal.length+1,method,params,startedAt:new Date(now()).toISOString()};journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id:row.id,method,params});return row.result;}
  catch(e){row.error=e?.safeCode||'transport_or_provider_error';throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 };
 try{
  ensure(await read('eth_chainId',[])==='0x2105','wrong_chain');
  for(const h of D.blocks){
   phase=h.number;const tag='0x'+BigInt(h.number).toString(16);const state={head:headEq(await read('eth_getBlockByNumber',[tag,false]),h),pools:[],codeHashes:{}};
   const call=async(to,fn,args=[],abi=shared)=>dec(abi,fn,await read('eth_call',[{to:addr(to),data:abi.encodeFunctionData(fn,args)},h.hash]));
   const val=async(to,fn,args=[]) => (await call(to,fn,args))[0];
   // First exact-hash contract read, no numeric fallback.
   for(const p of D.pools){ensure(same(await val(p.factory,'getPool',[D.token0,D.token1,D.fee]),p.pool),'registration_mismatch');}
   for(const p of D.pools){for(const a of [p.pool,p.lens]){
    const code=await read('eth_getCode',[addr(a),h.hash]);ensure(typeof code==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(code),'empty_or_invalid_code');state.codeHashes[addr(a)]=keccak256(code);if(same(a,p.pool))ensure(state.codeHashes[addr(a)]===p.expectedRuntimeKeccak256,'runtime_hash_mismatch');
   }}
   state.decimals=[String(await val(D.token0,'decimals')),String(await val(D.token1,'decimals'))];ensure(state.decimals[0]==='18'&&state.decimals[1]==='6','precision_mismatch');
   const premium=await val(D.aave,'FLASHLOAN_PREMIUM_TOTAL');ensure(premium>=0n&&premium<=1000n,'invalid_premium');state.aavePremiumBps=String(premium);
   for(const p of D.pools){
    const isPancake=p.venue==='pancakeswap-v3';
    ensure(same(await val(p.pool,'factory'),p.factory)&&same(await val(p.pool,'token0'),D.token0)&&same(await val(p.pool,'token1'),D.token1),'identity_mismatch');
    const fee=await val(p.pool,'fee');ensure(fee===BigInt(D.fee),'fee_mismatch');
    const spacing=await val(p.pool,'tickSpacing');ensure(spacing===BigInt(p.expectedTickSpacing),'spacing_invalid');
    const s=await call(p.pool,'slot0',[],slot(isPancake));ensure(s[0]>=4295128739n&&s[0]<1461446703485210103287273052203988822378723970342n&&s[1]>=-887272n&&s[1]<=887272n&&s[6]===true,'slot0_invalid');
    const L=await val(p.pool,'liquidity');
    const ps={venue:p.venue,pool:addr(p.pool),lens:addr(p.lens),fee:String(fee),tickSpacing:String(spacing),sqrtPriceX96:String(s[0]),tick:String(s[1]),liquidity:String(L),slot0:Array.from(s,x=>typeof x==='bigint'?String(x):x),words:[]};
    if(isPancake)ps.lmPool=addr(await val(p.pool,'lmPool'));
    for(const word of p.bitmapWords){const bitmap=await val(p.pool,'tickBitmap',[word]);const rows=await val(p.lens,'getPopulatedTicksInWord',[p.pool,word]);ps.words.push(validateWord(word,spacing,bitmap,rows));}
    state.pools.push(ps);
   }
   headEq(await read('eth_getBlockByNumber',[tag,false]),h);state.canonicalRecheckMatched=true;snapshots.push(state);
  }
 }catch(e){failure={phase,reason:/^[a-z_0-9]+$/.test(e.message)?e.message:'validation_error'};}
 return {provider:D.provider,declarationSHA256:DECLARATION_SHA,sourceArchiveSHA256:D.sourceArchiveSha256,startedAt,finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':'observed',failure,requests:journal.length,snapshots,journal,scope:'code presence/hash and getter ABI/bitmap completeness only; source bytecode equivalence, quote arithmetic parity, timing superiority and execution unverified',executable:false};
}
export async function replay(archive){
 ensure(archive.declarationSHA256===DECLARATION_SHA&&archive.provider===D.provider,'archive_scope');let index=0,clock=Date.parse(archive.startedAt);
 const result=await acquire(async req=>{const row=archive.journal[index++];ensure(row&&req.id===row.id&&req.method===row.method&&json(req.params)===json(row.params),'replay_scope');if(index>1)ensure(Date.parse(row.startedAt)-Date.parse(archive.journal[index-2].finishedAt)>=D.paceMs,'replay_pace');if(row.error)throw Object.assign(Error('archived_failure'),{safeCode:row.error});return row.result;},{wait:async()=>{},now:()=>clock});
 ensure(index===archive.journal.length&&json(result.snapshots)===json(archive.snapshots)&&json(result.failure)===json(archive.failure)&&result.status===archive.status,'replay_mismatch');return result;
}
// Defense in depth: even a mistaken direct caller of the transport cannot
// turn this fixed research collector into arbitrary RPC or arbitrary calls.
const allowedHashes=new Set(D.blocks.map(h=>h.hash));
const allowedTags=new Set(D.blocks.map(h=>'0x'+BigInt(h.number).toString(16)));
const allowedCode=new Set(D.pools.flatMap(p=>[addr(p.pool),addr(p.lens)]));
const callKey=(to,data)=>addr(to).toLowerCase()+'|'+data.toLowerCase();
const allowedCalls=new Set();
const allow=(to,fn,args=[],abi=shared)=>allowedCalls.add(callKey(to,abi.encodeFunctionData(fn,args)));
for(const p of D.pools){
 allow(p.factory,'getPool',[D.token0,D.token1,D.fee]);
 for(const fn of ['factory','token0','token1','fee','tickSpacing','liquidity'])allow(p.pool,fn);
 allow(p.pool,'slot0',[],slot(p.venue==='pancakeswap-v3'));
 if(p.venue==='pancakeswap-v3')allow(p.pool,'lmPool');
 for(const word of p.bitmapWords){allow(p.pool,'tickBitmap',[word]);allow(p.lens,'getPopulatedTicksInWord',[p.pool,word]);}
}
allow(D.token0,'decimals');allow(D.token1,'decimals');allow(D.aave,'FLASHLOAN_PREMIUM_TOTAL');
function allowedRequest(req){
 try{
  if(req?.jsonrpc!=='2.0'||!Number.isInteger(req.id)||req.id<1||req.id>D.maxReads||!Array.isArray(req.params))return false;
  const p=req.params;
  if(req.method==='eth_chainId')return p.length===0;
  if(req.method==='eth_getBlockByNumber')return p.length===2&&allowedTags.has(p[0])&&p[1]===false;
  if(req.method==='eth_getCode')return p.length===2&&allowedCode.has(addr(p[0]))&&allowedHashes.has(p[1]);
  if(req.method==='eth_call')return p.length===2&&p[0]&&Object.keys(p[0]).sort().join(',')==='data,to'&&allowedHashes.has(p[1])&&allowedCalls.has(callKey(p[0].to,p[0].data));
  return false;
 }catch{return false;}
}
export function transport(endpoint){
 const u=new URL(endpoint);ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');
 const key=u.pathname.slice(4);let count=0;return async req=>{
  const fail=code=>{throw Object.assign(Error(code),{safeCode:code});};
  if(!allowedRequest(req)||count>=D.maxReads)fail('fixed_read_scope_refused');count++;
  let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(D.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let length=0,parts=[];try{for await(const chunk of res.body){length+=chunk.length;if(length>D.maxResponseBytes)fail('response_too_large');parts.push(chunk);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(key)||raw.includes(u.href))fail('credential_echo_refused');let m;try{m=JSON.parse(raw);}catch{fail('malformed_json');}
  if(m?.jsonrpc!=='2.0'||m.id!==req.id)fail('rpc_envelope');if(m.error||!Object.hasOwn(m,'result'))fail('provider_rpc_error');return m.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
 ensure(process.argv.length===2,'fixed_no_args'); const rpc=transport(process.env.BASE_RPC_URL||'');
 const journalURL=new URL('base-2026-12-31-v3-fee500-state-preflight-journal.jsonl',base),resultURL=new URL('base-2026-12-31-v3-fee500-state-preflight-result.json',base);
 ensure(!existsSync(new URL('base-2026-12-31-v3-fee500-state-preflight-result.json.gz',base))&&!existsSync(new URL('base-2026-12-31-v3-fee500-state-preflight-journal.jsonl.gz',base))&&!existsSync(resultURL),'fixed_sample_already_retained');
 writeFileSync(journalURL,'',{flag:'wx'});const a=await acquire(rpc,{onJournal:r=>appendFileSync(journalURL,json(r)+'\n')});writeFileSync(resultURL,JSON.stringify(a,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({status:a.status,requests:a.requests,snapshots:a.snapshots.length,failure:a.failure}));if(a.failure)process.exitCode=1;
 }catch{console.error('Fixed historical observation unavailable');process.exitCode=1;}
}
