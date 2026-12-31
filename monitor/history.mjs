import { mkdir, appendFile, open, stat, unlink } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { parseUnits } from 'ethers';
import { parseAmount } from './scanner.mjs';
import {candidateHeadRejection} from './candidate-head-policy.mjs';

const DEFAULT = resolve(process.cwd(),'monitor-data','scans.jsonl');
const MAX_BYTES=2*1024*1024;
const MAX_ROW=16000;
export const historyPath=()=>DEFAULT;

const routeDirections=[
  ['Uniswap V3 · 0.05%','Aerodrome · volatile'],
  ['Aerodrome · volatile','Uniswap V3 · 0.05%']
];
const unitPattern=/^-?\d{1,78}(?:\.\d{1,6})?$/;
const maxUint=(1n<<256n)-1n;
function units(value){
  if(typeof value!=='string'||!unitPattern.test(value))throw new Error('Invalid history record');
  const n=parseUnits(value,6);
  if(n < -maxUint || n > maxUint)throw new Error('Invalid history record');
  return n;
}
function exactTime(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))throw new Error('Invalid history record');
  const n=Date.parse(value);
  if(!Number.isFinite(n)||new Date(n).toISOString()!==value)throw new Error('Invalid history record');
  return n;
}
// Preserve completion-head evidence on new records without treating an
// old stored observation as current. Legacy rows retain their old shape and
// explicitly have no completion-head proof on the display.
function headIdentity(v){
  if(!v||typeof v.number!=='string'||! /^[1-9]\d{0,15}$/.test(v.number)||BigInt(v.number)>BigInt(Number.MAX_SAFE_INTEGER)||
     typeof v.hash!=='string'||!/^0x[0-9a-f]{64}$/i.test(v.hash)||/^0x0+$/.test(v.hash.toLowerCase()))throw Error();
  const number=BigInt(v.number),idHash=v.hash.toLowerCase(),time=exactTime(v.timestamp);
  if(v.tag!==undefined&&v.tag!=='0x'+number.toString(16))throw Error();
  return {number,idHash,time};
}
function validateRecord(r){
  try{
    if(!r||r.mode!=='read_only'||r.chainId!==8453||!r.block||
       typeof r.block.number!=='string'||!/^\d{1,19}$/.test(r.block.number)||
       BigInt(r.block.number)<=0n||BigInt(r.block.number)>BigInt(Number.MAX_SAFE_INTEGER)||
       typeof r.block.hash!=='string'||!/^0x[0-9a-f]{64}$/i.test(r.block.hash)||
       !Array.isArray(r.routes)||r.routes.length!==2)throw Error();
    const principal=parseAmount(r.inputUsdc);
    const clock=exactTime(r.scannedAt),age=clock-exactTime(r.block.timestamp);
    // Same clock bound as the live scanner, not a claim that stored data remains fresh.
    if(age < -15000 || age > 120000)throw Error();
    let freshnessFields={};
    if(Object.hasOwn(r,'freshness')||Object.hasOwn(r,'observedHead')){
      const pinned=headIdentity(r.block),head=headIdentity(r.observedHead);
      const reason=candidateHeadRejection({mode:'live',expected:pinned,head,nowMs:clock,maxAge:120000});
      if(reason!==null&&reason!=='live_head_advanced')throw Error();
      const freshness=reason==='live_head_advanced'?'superseded_by_observed_head':'same_latest_observed_head';
      if(r.freshness!==freshness||(r.executable!==undefined&&r.executable!==false))throw Error();
      freshnessFields={freshness,observedHead:{number:head.number.toString(),hash:head.idHash,timestamp:r.observedHead.timestamp}};
    }
    let quoted=0;
    const routes=r.routes.map((x,i)=>{
      const [buy,sell]=routeDirections[i];
      if(!x||x.buy!==buy||x.sell!==sell||!['quoted','unavailable'].includes(x.status))throw Error();
      if(x.status==='unavailable'){
        if(Object.hasOwn(x,'outputUsdc')||Object.hasOwn(x,'grossSpreadUsdc'))throw Error();
        return {buy,sell,status:x.status};
      }
      const output=units(x.outputUsdc),gross=units(x.grossSpreadUsdc);
      if(output<=0n||gross!==output-principal)throw Error();
      quoted++;
      return {buy,sell,status:x.status,outputUsdc:x.outputUsdc,grossSpreadUsdc:x.grossSpreadUsdc};
    });
    const status=quoted===2?'complete':quoted===1?'partial':'unavailable';
    if(r.status!==status)throw Error();
    // Only reviewed public quote fields; no arbitrary raw RPC or credentials.
    return {mode:'read_only',chainId:8453,status,block:{number:r.block.number,hash:r.block.hash,timestamp:r.block.timestamp},scannedAt:r.scannedAt,inputUsdc:r.inputUsdc,routes,...freshnessFields};
  }catch{throw new Error('Invalid history record');}
}
export async function lockHistory(path=DEFAULT) {
 const lock=path+'.lock';
 await mkdir(dirname(path),{recursive:true,mode:0o700});
 let handle;
 try{handle=await open(lock,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw new Error('History watcher already active or stale lock present');throw e;}
 try{await handle.writeFile(String(process.pid)+'\n');}finally{await handle.close();}
 let released=false;
 return async()=>{if(!released){released=true;await unlink(lock);}};
}
export async function appendScan(record,path=DEFAULT){
 const line=JSON.stringify(validateRecord(record))+'\n';
 if(Buffer.byteLength(line)>MAX_ROW)throw new Error('History record too large');
 await mkdir(dirname(path),{recursive:true,mode:0o700});
 // Local research history is append-only and bounded. Do not silently delete prior records.
 let size=0;try{size=(await stat(path)).size;}catch(e){if(e.code!=='ENOENT')throw e;}
 if(size+Buffer.byteLength(line)>MAX_BYTES)throw new Error('History limit reached; archive scans.jsonl before recording more');
 await appendFile(path,line,{encoding:'utf8',mode:0o600});
}
export async function readHistory(path=DEFAULT,limit=20){
 if(!Number.isInteger(limit)||limit<1||limit>100)throw new Error('Invalid history limit');
 let file;try{file=await open(path,'r');}catch(e){if(e.code==='ENOENT')return {records:[],rejected:0};throw e;}
 try{
  const size=(await file.stat()).size;if(size>MAX_BYTES)throw new Error('History exceeds local limit');
  const data=await file.readFile('utf8');let rejected=0;
  const records=[];
  for(const line of data.split('\n')){
   if(!line)continue;
   try{if(Buffer.byteLength(line)>MAX_ROW)throw Error();records.push(validateRecord(JSON.parse(line)));}catch{rejected++;}
  }
  return {records:records.slice(-limit).reverse(),rejected};
 }finally{await file.close();}
}
