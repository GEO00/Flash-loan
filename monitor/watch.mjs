import { scan, createRpc, parseAmount, parseFee } from './scanner.mjs';
import { appendScan, historyPath, lockHistory } from './history.mjs';

const [amount='1000', fee=null, gas=null, intervalRaw='30', ...rest]=process.argv.slice(2);
let stop=false,release=null;
const interval=Number(intervalRaw);
try{
 if(rest.length||!Number.isInteger(interval)||interval<30||interval>3600)throw Error('Polling interval must be 30–3600 seconds');
 parseAmount(amount);parseFee(fee);if(gas!==null)parseAmount(gas,'gas reserve',true);
 const rpc=createRpc(process.env.BASE_RPC_URL);
 release=await lockHistory();
 let wake;
 function quit(){stop=true;wake?.();}
 process.on('SIGINT',quit);process.on('SIGTERM',quit);
 console.log('Read-only watcher; no wallet or trade execution. History:',historyPath());
 while(!stop){
  try{
   const result=await scan({amount,loanFeeBps:fee,gasUsdc:gas,rpc});
   await appendScan(result);
   console.log(result.scannedAt,'pinned block',result.block.number,'latest observed head',result.observedHead.number,result.freshness,result.routes.map(r=>r.status==='quoted'?r.grossSpreadUsdc+' USDC gross':'unavailable').join(' | '));
  }catch(e){
   console.error('Scan unavailable or not retained:',e.message);
   if(e.message.includes('History limit reached')||/Base RPC (?:HTTP (?:429|503)|provider rate or service limit|stopped|unreachable or timed out)/.test(e.message)){process.exitCode=1;break;}
  }
  if(!stop)await new Promise(resolve=>{const timer=setTimeout(()=>{wake=null;resolve();},interval*1000);wake=()=>{clearTimeout(timer);wake=null;resolve();};});
 }
}catch(e){console.error(e.message);process.exitCode=1;}
finally{if(release)await release();}
