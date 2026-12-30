import { pathToFileURL } from 'node:url';
import { createRpc } from './scanner.mjs';
import { estimateBaseCost, observeBaseReceiptCost } from './costs.mjs';

function decimal(value, label, max, allowZero=false){
  if(typeof value!=='string'||!/^\d{1,20}$/.test(value))throw Error('Invalid '+label);
  const n=BigInt(value);
  if(n<(allowZero?0n:1n)||n>max)throw Error('Invalid '+label);
  return n;
}
/** Explicit read-only cost lane; all candidate shape inputs are assumptions. */
export async function runCost(args,{rpc=createRpc(process.env.BASE_RPC_URL),paceMs=300}={}){
  if(!Array.isArray(args)||!Number.isInteger(paceMs)||paceMs<0||paceMs>5000)throw Error('Invalid cost input');
  let called=false;
  const paced=async(method,params=[])=>{
    if(called&&paceMs)await new Promise(resolve=>setTimeout(resolve,paceMs));
    called=true;return rpc(method,params);
  };
  const [kind,source,...rest]=args;
  if(kind==='receipt'){
    if(!/^0x[0-9a-f]{64}$/i.test(source??'')||rest.length)throw Error('Usage: cost receipt <public transaction hash>');
    return observeBaseReceiptCost({rpc:paced,transactionHash:source});
  }
  if(kind!=='estimate'||rest.length!==0&&rest.length!==3)throw Error('Usage: cost estimate <block> [gas units priority fee wei unsigned bytes]');
  const blockNumber=decimal(source,'block number',BigInt(Number.MAX_SAFE_INTEGER));
  const tag='0x'+blockNumber.toString(16);
  const [gasUnits,priorityFeeWei,unsignedTxBytes]=rest.length?[
    decimal(rest[0],'gas units',16_777_216n),
    decimal(rest[1],'priority fee',10n**15n,true),
    decimal(rest[2],'unsigned transaction bytes',131_072n)
  ]:[null,null,null];
  const raw=await paced('eth_getBlockByNumber',[tag,false]);
  if(!raw||raw.number!==tag||!/^0x[0-9a-f]{64}$/i.test(raw.hash??''))throw Error('Pinned block unavailable');
  return estimateBaseCost({rpc:paced,block:{tag,hash:raw.hash},gasUnits,priorityFeeWei,unsignedTxBytes});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(await runCost(process.argv.slice(2)),null,2));}
  catch(e){console.error('Cost observation unavailable:',e.message);process.exitCode=1;}
}
