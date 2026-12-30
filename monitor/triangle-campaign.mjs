// A two-size historical triangle research run with one invocation-local
// transport cache. Public endpoint only, serial, no retries/candidate trades.
import {pathToFileURL} from 'node:url';
import {BASE,createRpc,parseAmount} from './scanner.mjs';
import {TRIANGLE_INTERMEDIATES} from './triangle-assets.mjs';
import {scanTriangles} from './triangle-market.mjs';
import {createHistoricalReadCache} from './historical-read-cache.mjs';
const MAX_ORIGIN=280;
export async function runHistoricalTriangleCampaign({
 intermediates,amounts,targetBlock,gasReserveUsdc,beamWidth=1,
 rpc=createRpc(BASE.rpc),scan=scanTriangles,now=Date.now,paceMs=500,maxOriginReads=MAX_ORIGIN
}={}){
 if(!Array.isArray(intermediates)||intermediates.length!==2||new Set(intermediates).size!==2||
    !intermediates.every(x=>typeof x==='string'&&Object.hasOwn(TRIANGLE_INTERMEDIATES,x))||
    !Array.isArray(amounts)||amounts.length!==2||typeof targetBlock!=='string'||!/^[1-9]\d{0,15}$/.test(targetBlock)||
    BigInt(targetBlock)>BigInt(Number.MAX_SAFE_INTEGER)||!Number.isInteger(beamWidth)||beamWidth<1||beamWidth>2||
    !Number.isInteger(maxOriginReads)||maxOriginReads<5||maxOriginReads>MAX_ORIGIN||!Number.isInteger(paceMs)||paceMs<0||paceMs>5000||
    typeof scan!=='function'||typeof rpc!=='function'||typeof now!=='function')throw Error('Invalid two-size historical declaration');
 const raw=amounts.map(a=>parseAmount(a));
 if(raw[0]===raw[1])throw Error('Duplicate principal size');
 parseAmount(gasReserveUsdc,'gas reserve',true);
 // All selections are copied before any external call; no result-driven tuning.
 const declared={intermediates:[...intermediates],amounts:[...amounts],targetBlock,gasReserveUsdc,beamWidth,parallelism:1,paceMs,maxOriginReads};
 let originReads=0,blocked=false,transportFailures=0;
 const origin=async(method,params)=>{
  if(blocked)throw Error('Campaign origin read budget or transport stop');
  if(originReads>=maxOriginReads){blocked=true;throw Error('Campaign origin read budget exhausted');}
  originReads++;
  try{return await rpc(method,params);}
  catch(error){
   if(error instanceof Error){
    if(/^Base RPC HTTP (?:429|503)$/.test(error.message)||error.message==='Base RPC provider rate or service limit')blocked=true;
    if(error.message==='Base RPC unreachable or timed out'&&++transportFailures>=2)blocked=true;
   }
   throw error;
  }
 };
 const cache=createHistoricalReadCache({rpc:origin,maxScans:2,now});
 const samples=[];let stopReason=null;
 try{
  for(const amount of declared.amounts){
   const requested={intermediates:[...declared.intermediates],amount,targetBlock:declared.targetBlock,gasReserveUsdc:declared.gasReserveUsdc,beamWidth:declared.beamWidth};
   if(stopReason!==null){samples.push({status:'not_attempted',requested,reason:stopReason,report:null});continue;}
   const scope=cache.begin(declared.targetBlock);
   try{
    const report=await scan({...requested,rpc:scope.rpc,parallelism:1,paceMs,now});
    if(!report||report.mode!=='historical'||report.block?.number!==declared.targetBlock||
      report.requested?.amount!==amount||report.executable!==false)throw Error('Historical result does not match declared sample');
    const readStats=scope.end();
    samples.push({status:'observed',requested,readStats,report});
   }catch(error){
    scope.abort();stopReason='prior_sample_failed_closed';
    samples.push({status:'failed',requested,reason:error instanceof Error?error.message:'Historical scan failed',readStats:scope.stats(),report:null});
   }
  }
  const stats=cache.stats();
  // The previous result was valid at its own check, but a contradictory
  // identity within the same campaign makes publishing either unsafe.
  if(stats.poisoned)for(const sample of samples){
   if(sample.status==='observed'){sample.status='invalidated';sample.reason='campaign_block_or_response_conflict';sample.report=null;}
  }
  return {mode:'historical_read_only_campaign',declared,samples,originReads,originReadLimit:maxOriginReads,cacheStats:stats,executable:false,
   notice:'Exactly two predeclared sizes; same-block successful response cache only, never persisted. Metadata is re-read and both final checks must pass. Cache saves origin requests, not established latency. All failures retained; no retry or trade.'};
 }finally{cache.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const args=process.argv.slice(2);
  if(args.length<5||args.length>6)throw Error('Usage: triangle:campaign <A> <B> <amount1,amount2> <historical block> <gas reserve> [beamWidth]');
  const [a,b,amountList,targetBlock,gasReserveUsdc,beam='1']=args;
  if(!/^[12]$/.test(beam))throw Error('Beam width must be 1 or 2');
  const report=await runHistoricalTriangleCampaign({intermediates:[a,b],amounts:amountList.split(','),targetBlock,gasReserveUsdc,beamWidth:Number(beam)});
  console.log(JSON.stringify(report,null,2));
  if(report.samples.some(x=>x.status!=='observed'))process.exitCode=1;
 }catch(e){console.error('Historical triangle campaign unavailable:',e.message);process.exitCode=1;}
}
