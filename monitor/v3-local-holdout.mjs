import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {quoteLocalV3,tickAtSqrtPrice} from './v3-local-quote.mjs';
const dir=new URL('../docs/evidence/',import.meta.url);
const base='base-2026-12-31-v3-local-holdout-';
const hash=b=>createHash('sha256').update(b).digest('hex');
const assert=(ok,code)=>{if(!ok)throw Error(code)};
export const DECLARATION_SHA='f6ec2d476a0cf7e62f743a518565a153ae2c81219a96fec4daed9cafef479baa';
const declaration=fs.readFileSync(new URL(base+'declaration.json',dir));
assert(hash(declaration)===DECLARATION_SHA,'declaration_changed');
export const D=JSON.parse(declaration);
const src=fs.readFileSync(new URL('base-2026-12-31-v3-local-state-normalized.json',dir));
assert(hash(src)===D.stateSHA256,'state_changed');
assert(hash(fs.readFileSync(new URL('v3-local-quote.mjs',import.meta.url)))===D.modelSHA256,'model_changed');
const snapshots=JSON.parse(src).snapshots.filter(s=>s.block.hash===D.head.hash);
assert(snapshots.length===2,'state_invalid');
const tag='0x'+BigInt(D.head.number).toString(16);
const word=x=>BigInt(x).toString(16).padStart(64,'0');
const addr=x=>x.slice(2).toLowerCase().padStart(64,'0');
export function requestFor(venue,direction,amount){
 const tokens=direction?[D.token1,D.token0]:[D.token0,D.token1];
 assert(/^[1-9][0-9]*$/.test(amount)&&BigInt(amount)<1n<<255n,'amount_invalid');
 return [{to:D.venues[venue].quoter,data:'0xc6a5026a'+addr(tokens[0])+addr(tokens[1])+word(amount)+word(D.feePips)+word(0)},D.head.hash];
}
export function decode(raw){
 assert(typeof raw==='string'&&/^0x[0-9a-f]{256}$/i.test(raw),'abi_invalid');
 const [amount,price,count,gas]=[0,1,2,3].map(i=>BigInt('0x'+raw.slice(2+64*i,66+64*i)));
 assert(amount>0n&&price>4295128740n&&price<1461446703485210103287273052203988822378723970341n&&count<1n<<32n,'abi_bounds');
 return {amount:String(amount),sqrtPriceX96:String(price),initializedTicksCrossed:Number(count),quoterGasEstimateUnits:String(gas)};
}
function verifyHead(h){
 assert(h?.number===tag&&h.hash===D.head.hash&&h.parentHash===D.head.parentHash&&Number(BigInt(h.timestamp))===D.head.timestampSeconds,'head_mismatch');
}
export async function run(rpc,{wait=sleep,now=Date.now,onRow=()=>{}}={}){
 const journal=[],rows=D.rows.map(r=>({...r,status:'not_attempted',legs:[]}));let failure=null;
 const read=async(method,params)=>{
  assert(journal.length<D.maxReads,'read_cap');if(journal.length)await wait(D.paceMs);
  const row={id:journal.length+1,method,params,startedAt:new Date(now()).toISOString()};journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id:row.id,method,params});return row.result;}catch(e){row.error=e.safeCode||'transport_or_provider_error';throw Error(row.error);}finally{row.finishedAt=new Date(now()).toISOString();onRow(row);}
 };
 try{
  assert(await read('eth_chainId',[])===D.chainId,'chain_mismatch');verifyHead(await read('eth_getBlockByNumber',[tag,false]));
  for(const row of rows){
   row.status='incomplete';let input=row.amount;
   for(let i=0;i<2;i++){
    const venue=row.order[i],s=snapshots.find(s=>s.venue===D.venues[venue].venue);
    const tokenIn=i?D.token1:D.token0;
    const leg={venue:s.venue,input,tokenIn,poolAddress:s.poolAddress};row.legs.push(leg);
    leg.actual=decode(await read('eth_call',requestFor(venue,i,input)));
    leg.local=quoteLocalV3({snapshot:s,tokenIn,amountInUnits:input});
    // Quoter does not directly return tick. A boundary final price can have
    // slot0 tick one below inverse TickMath: compare the actual exposed fields.
    leg.inversePriceTick=tickAtSqrtPrice(BigInt(leg.actual.sqrtPriceX96));
    leg.status=leg.local.status!=='quoted'?'model_abstains':leg.local.amountOutUnits===leg.actual.amount&&leg.local.finalSqrtPriceX96===leg.actual.sqrtPriceX96&&leg.local.initializedTicksCrossed===leg.actual.initializedTicksCrossed&&leg.local.consumedInputUnits===input?'exact':'mismatch';
    input=leg.actual.amount;
   }
   row.returnedUnits=input;row.grossUsdcUnits=String(BigInt(input)-BigInt(row.amount));
   row.status=row.legs.some(l=>l.status==='mismatch')?'mismatch':row.legs.some(l=>l.status==='model_abstains')?'model_abstains':'exact';
  }
  verifyHead(await read('eth_getBlockByNumber',[tag,false]));
 }catch(e){failure=/^[a-z_0-9]+$/.test(e.message)?e.message:'validation_failed';}
 return {declarationSHA256:DECLARATION_SHA,status:failure?'partial_or_unavailable':'observed',failure,requests:journal.length,rows,journal,executable:false,scope:D.scope};
}
export async function replay(archive){
 let k=0;
 const a=await run(async req=>{
  const j=archive.journal[k++];assert(j&&req.id===j.id&&req.method===j.method&&JSON.stringify(req.params)===JSON.stringify(j.params),'journal_mismatch');
  if(k>1)assert(Date.parse(j.startedAt)-Date.parse(archive.journal[k-2].finishedAt)>=D.paceMs,'pace_mismatch');
  if(j.error)throw Object.assign(Error('archived_failure'),{safeCode:j.error});return j.result;
 },{wait:async()=>{}});
 assert(k===archive.journal.length&&archive.declarationSHA256===DECLARATION_SHA&&a.status===archive.status&&a.failure===archive.failure&&JSON.stringify(a.rows)===JSON.stringify(archive.rows),'archive_replay_mismatch');return a;
}
function transport(endpoint){
 const u=new URL(endpoint);assert(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');
 const key=u.pathname.slice(4);let count=0;
 return async req=>{
  const fail=code=>{throw Object.assign(Error(code),{safeCode:code});};
  if(++count>D.maxReads||req.id!==count)fail('read_cap');
  let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(D.timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let n=0,parts=[];try{for await(const chunk of res.body){n+=chunk.length;if(n>D.maxResponseBytes)fail('response_too_large');parts.push(chunk);}}catch(e){if(e.safeCode)throw e;fail('response_read_error');}
  const raw=Buffer.concat(parts).toString('utf8');if(raw.includes(key)||raw.includes(u.href))fail('credential_echo_refused');
  let m;try{m=JSON.parse(raw);}catch{fail('malformed_json');}
  if(m?.jsonrpc!=='2.0'||m.id!==req.id||m.error||!Object.hasOwn(m,'result'))fail('provider_rpc_error');
  return m.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const result=new URL(base+'result.json',dir),journal=new URL(base+'journal.jsonl',dir);
  assert(process.argv.length===2&&!fs.existsSync(result)&&!fs.existsSync(journal),'fixed_sample_already_retained');
  const rpc=transport(process.env.BASE_RPC_URL||'');
  fs.writeFileSync(journal,'',{flag:'wx'});
  const a=await run(rpc,{onRow:r=>fs.appendFileSync(journal,JSON.stringify(r)+'\n')});
  fs.writeFileSync(result,JSON.stringify(a,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,rows:a.rows.map(({id,status})=>({id,status}))}));
  if(a.failure)process.exitCode=1;
 }catch{console.error('fixed historical holdout unavailable');process.exitCode=1;}
}

export const RESULT_SHA='72fcaf7df74f73bdae37c70b34a6e537b926e370322f79c1b844a525be0aacaa';
export const JOURNAL_SHA='f9a612ffbc43bdf9746bb768fb9baceb94e6eb778899d0d21e4f45a3d25247e4';
export async function verifyPinnedHoldout(){
 const result=fs.readFileSync(new URL(base+'result.json',dir)),journal=fs.readFileSync(new URL(base+'journal.jsonl',dir));
 assert(hash(result)===RESULT_SHA&&hash(journal)===JOURNAL_SHA,'archive_digest_mismatch');
 const a=JSON.parse(result),lines=journal.toString('utf8').trim().split('\n').map(JSON.parse);
 assert(JSON.stringify(lines)===JSON.stringify(a.journal),'archive_journal_mismatch');
 await replay(a);
 return a;
}
