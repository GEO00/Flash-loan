// Dedicated Alchemy HTTPS read-only fixed second observation, no public fallback.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createRpc} from './scanner.mjs';
import {sourcePools,observeNextCanonicalLogs} from './canonical-log-observation.mjs';
const declarationSHA256='4fff5c2607fbfaab90dc57764f99465a4880bccb28c342346d2776062efe7da7';
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function fixedScope(){
 const base=new URL('../docs/evidence/',import.meta.url);
 const declaration=await readFile(new URL('base-2026-12-30-canonical-log-next-declaration.json',base));
 if(sha(declaration)!==declarationSHA256)throw Error('Fixed declaration mismatch');
 return sourcePools(await readFile(new URL('base-2026-12-30-expanded-triangle-0-result.json',base)));
}
export async function sampleDedicated({rpc,now=Date.now,wait}={}){
 const scope=await fixedScope(),journal=[],startedAt=new Date(now()).toISOString();
 const record=async(method,params)=>{
  const entry={method,params,startedAt:new Date(now()).toISOString()};
  journal.push(entry);
  try{entry.result=await rpc(method,params);return entry.result;}
  catch{entry.error='read_unavailable';throw Error('Dedicated provider read unavailable');}
  finally{entry.finishedAt=new Date(now()).toISOString();}
 };
 let observation=null,error=null;
 try{observation=await observeNextCanonicalLogs({rpc:record,addresses:scope.addresses,now,wait});}
 catch{error='fixed_observation_unavailable';}
 return {provider:'alchemy_base_mainnet_api_key',host:'base-mainnet.g.alchemy.com',declarationSHA256,sourceArchiveSHA256:scope.sourceSha,startedAt,finishedAt:new Date(now()).toISOString(),status:observation?'observed':'unavailable',observation,error,journal,executable:false,retry:false};
}
export async function replayDedicated(archive){
 const scope=await fixedScope();
 if(archive.provider!=='alchemy_base_mainnet_api_key'||archive.declarationSHA256!==declarationSHA256||archive.sourceArchiveSHA256!==scope.sourceSha||archive.status!=='observed'||!Array.isArray(archive.journal)||archive.journal.length!==9)throw Error('Not a complete fixed dedicated observation');
 let cursor=0;
 const rpc=async(method,params)=>{
  const row=archive.journal[cursor++];
  if(!row||row.method!==method||JSON.stringify(row.params)!==JSON.stringify(params)||!Object.hasOwn(row,'result')||row.error)throw Error('Journal scope mismatch');
  if(cursor>1&&Date.parse(row.startedAt)-Date.parse(archive.journal[cursor-2].finishedAt)<500)throw Error('Journal pacing mismatch');
  return row.result;
 };
 const clock=Date.parse(archive.observation.observedAt);
 const actual=await observeNextCanonicalLogs({rpc,addresses:scope.addresses,now:()=>clock,wait:async()=>{}});
 if(cursor!==9||JSON.stringify(actual)!==JSON.stringify(archive.observation))throw Error('Replay differs');
 return actual;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==2)throw Error('No CLI arguments');
  const endpoint=new URL(process.env.BASE_RPC_URL||'');
  if(endpoint.protocol!=='https:'||endpoint.hostname!=='base-mainnet.g.alchemy.com'||endpoint.port||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||!/^\/v2\/[A-Za-z0-9_-]+$/.test(endpoint.pathname))throw Error('Dedicated endpoint required');
  const archive=await sampleDedicated({rpc:createRpc(endpoint.href)});
  console.log(JSON.stringify(archive,null,2));if(archive.status!=='observed')process.exitCode=1;
 }catch{console.error('Fixed dedicated observation unavailable');process.exitCode=1;}
}
