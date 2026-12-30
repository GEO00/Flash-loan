import { mkdir, appendFile, open, stat, unlink } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

const DEFAULT = resolve(process.cwd(),'monitor-data','scans.jsonl');
const MAX_BYTES=2*1024*1024;
const MAX_ROW=16000;
export const historyPath=()=>DEFAULT;

function validateRecord(r){
  if(!r||r.mode!=='read_only'||r.chainId!==8453||!['complete','partial','unavailable'].includes(r.status)||!r.block||
      !/^\d+$/.test(r.block.number)||!/^0x[0-9a-f]{64}$/i.test(r.block.hash)||
      !Number.isFinite(Date.parse(r.block.timestamp))||!Number.isFinite(Date.parse(r.scannedAt))||
      typeof r.inputUsdc!=='string'||!/^\d+(?:\.\d{1,6})?$/.test(r.inputUsdc)||
      !Array.isArray(r.routes)||r.routes.length!==2||!r.routes.every(x=>x&&typeof x.buy==='string'&&typeof x.sell==='string'&&['quoted','unavailable'].includes(x.status)&&
      (x.status==='unavailable'||['outputUsdc','grossSpreadUsdc'].every(k=>typeof x[k]==='string'&&/^-?\d+(?:\.\d+)?$/.test(x[k])))))throw new Error('Invalid history record');
  // Keep only public quote information; no arbitrary raw RPC or user credentials.
  return {mode:'read_only',chainId:8453,status:r.status,block:{number:r.block.number,hash:r.block.hash,timestamp:r.block.timestamp},scannedAt:r.scannedAt,inputUsdc:r.inputUsdc,
   routes:r.routes.map(x=>({buy:x.buy,sell:x.sell,status:x.status,...(x.status==='quoted'?{outputUsdc:x.outputUsdc,grossSpreadUsdc:x.grossSpreadUsdc}:{})}))};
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
