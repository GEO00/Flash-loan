// Actual fixed holdout runner. One invocation only. No signing, broadcast,
// retries, endpoint serialization, or future block/size selection.
// Dedicated authorized Base provider; no public RPC access.
import {open,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseEnv} from 'node:util';
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const root=process.cwd(),out=resolve(root,'../flash-holdout1-alchemy-evidence');
const commit='869ffe4ea35aea6e228a4baa70d7ba5c030e3d95',tree='616fd03d514c69de128d9081033269405a58858b';
const declarationSHA='1901e8a4cdd7055985ea94caccb3e3cedfca371e2e9529a9b942aee479acca06',moduleSHA='2eccec47344f96ebbfd0de1c0f02eb03702fb3289930da3cfaa493bb02cbdf6f';
const targetBlock='77198766',provider='alchemy_base_mainnet_api_key';
const sha=b=>createHash('sha256').update(b).digest('hex'), stamp=()=>new Date().toISOString(),git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
check(git('rev-parse','HEAD^{tree}')===tree&&git('status','--porcelain')==='','Wrong or dirty source tree');
const declPath=resolve(root,'docs/evidence/base-2026-12-30-size-holdout-declaration.json'),modulePath=resolve(root,'monitor/size-holdout.mjs');
check(sha(await readFile(declPath))===declarationSHA&&sha(await readFile(modulePath))===moduleSHA,'Frozen inputs changed');
const d=JSON.parse(await readFile(declPath,'utf8'));check(d.blocks[1]===targetBlock&&d.maxRpcPerBlock===130&&d.paceMsAfterCompletion===500,'Declaration mismatch');
const preflight={sourceCommit:commit,sourceTree:tree,declarationSHA256:declarationSHA,probeSHA256:moduleSHA,sampleIndex:1,targetBlock,provider,networkUsed:false};
if(process.argv.length===3&&process.argv[2]==='--preflight')console.log(JSON.stringify(preflight));
else{
 check(process.argv.length===3&&process.argv[2]==='--run-fixed','Explicit fixed run required');
 // The parent separately authorized this provider's free dedicated quota.
 // Load the credential only inside this process; no public fallback.
 const credentialFile=resolve(root,'../flash-loan-review/.env');
 const env=parseEnv(await readFile(credentialFile,'utf8'));
 const key=env.ALCHEMY_API_KEY;
 check(typeof key==='string'&&/^[A-Za-z0-9_-]{12,128}$/.test(key),'Authorized Alchemy key unavailable');
 const endpoint='https://base-mainnet.g.alchemy.com/v2/'+key;
 check(env.BASE_RPC_URL===endpoint,'Configured endpoint not the dedicated Base provider');
 const safe=x=>String(x).split(endpoint).join('[redacted]').split(key).join('[redacted]').replace(/https?:\/\/[^\s]+/g,'[redacted-url]').slice(0,200);
 const {createRpc}=await import(pathToFileURL(resolve(root,'monitor/scanner.mjs')));
 const {observeHistoricalSizeHoldout}=await import(pathToFileURL(modulePath));
 const journal=await open(resolve(out,'actual.jsonl'),'wx',0o600);
 const add=async row=>{const line=JSON.stringify(row)+'\n';check(!line.includes(key)&&!line.includes(endpoint),'Credential disclosure refused');await journal.appendFile(line);await journal.sync();};
 const startedAt=stamp(),requests=[],tag='0x'+BigInt(targetBlock).toString(16);
 let stopped=null,report=null,error=null;
 await add({type:'start',...preflight,networkUsed:true,startedAt,retries:0});
 // Capture only the bounded read receipt, never a wallet, key or transaction.
 // Check RPC envelope on the generic error lane so a mismatched response
 // cannot silently look like an ordinary on-chain revert.
 let copy=null;
 const transport=createRpc(endpoint,async(url,init)=>{
  const row=requests.at(-1),body=JSON.parse(init.body);
  check(body.method===row.method&&JSON.stringify(body.params)===JSON.stringify(row.params),'Read request mismatch');
  check(String(url)===endpoint,'Provider URL mismatch');
  const res=await fetch(url,init);row.httpStatus=res.status;row.jsonRpcId=body.id;
  if(res.ok)copy=res.clone();
  return res;
 });
 const rpc=async(method,params)=>{
  check(!stopped,'Provider stopped: '+stopped);
  check(requests.length<d.maxRpcPerBlock&&['eth_chainId','eth_getBlockByNumber','eth_call'].includes(method),'Read budget or method');
  if(method==='eth_call')check(params[1]===tag,'Unpinned quote');
  if(method==='eth_getBlockByNumber')check(['latest',tag].includes(params[0])&&params[1]===false,'Unapproved block');
  const row={method,params:structuredClone(params),startedAt:stamp()};
  requests.push(row);await add({type:'request',index:requests.length,...row});
  copy=null;
  try{
   const value=await transport(method,params);
   if(method==='eth_getBlockByNumber'){
    check(value&&typeof value.number==='string'&&/^0x[0-9a-f]{1,16}$/i.test(value.number)&&typeof value.hash==='string'&&/^0x[0-9a-f]{64}$/i.test(value.hash)&&typeof value.timestamp==='string'&&/^0x[0-9a-f]{1,16}$/i.test(value.timestamp),'Malformed block metadata');
    row.response={number:value.number,hash:value.hash,timestamp:value.timestamp};
   }else{
    check(typeof value==='string'&&/^0x[0-9a-f]*$/i.test(value)&&value.length<=8194,'Malformed result');
    check(!value.includes(key),'Credential-shaped result refused');
    row.response=value;
   }
   return value;
  }catch(e){
   row.error=safe(e.message);
   // Standard matching JSON-RPC eth_call revert with bounded message only.
   let ordinary=false;
   if(method==='eth_call'&&row.httpStatus===200&&row.error==='RPC eth_call failed or returned mismatched response'&&copy){
    try{
     const raw=await copy.text();check(raw.length<=65536,'Unbounded error');const p=JSON.parse(raw);
     ordinary=p?.jsonrpc==='2.0'&&p.id===row.jsonRpcId&&!Object.hasOwn(p,'result')&&p.error&&[-32000,3].includes(p.error.code)&&typeof p.error.message==='string'&&/execution revert|reverted|revert/i.test(p.error.message)&&!/rate|limit exceeded|quota|timeout/i.test(p.error.message);
     if(ordinary)row.revertEnvelope={code:p.error.code,message:safe(p.error.message)};
    }catch{}
   }
   if(!ordinary){stopped=row.error;throw Error('Dedicated holdout transport stopped: '+stopped);}
   throw e;
  }finally{
   // Avoid retaining duplicate streams for successful calls.
   if(copy&&!copy.bodyUsed)void copy.body?.cancel().catch(()=>{});
   row.completedAt=stamp();await add({type:'receipt',index:requests.length,...row});
  }
 };
 try{
  report=await observeHistoricalSizeHoldout({targetBlock,rpc});
  check(!stopped&&report.block?.number===targetBlock&&report.executable===false&&report.rpcCalls===requests.length&&report.coverage.declaredRows===48&&report.routes.length===48,'Holdout result mismatch or provider stop');
 }catch(e){error=safe(e.message);report=null;}
 const record={...preflight,networkUsed:true,startedAt,finishedAt:stamp(),requestCount:requests.length,requests,stopped,error,report,retries:0};
 await add({type:'end',finishedAt:record.finishedAt,requestCount:requests.length,stopped,error});await journal.close();
 const output=JSON.stringify(record,null,2)+'\n';
 check(!output.includes(key)&&!output.includes(endpoint),'Credential disclosure refused');
 await writeFile(resolve(out,'actual.json'),output,{flag:'wx',mode:0o600});
 console.log(JSON.stringify({requestCount:requests.length,stopped,error,coverage:report?.coverage,block:report?.block},null,2));
 if(error)process.exitCode=1;
}
