import { scan, createRpc } from './scanner.mjs';
const [amount='1000', fee=null, gas=null, ...rest]=process.argv.slice(2);
if(rest.length){console.error('Usage: npm run scan -- [USDC amount] [loan fee bps] [gas reserve USDC]');process.exitCode=1;}
else try {
  const result=await scan({amount,loanFeeBps:fee,gasUsdc:gas,rpc:createRpc(process.env.BASE_RPC_URL)});
  console.log(JSON.stringify(result,null,2));
  if(result.status==='unavailable')process.exitCode=1;
} catch(error){console.error('Scan unavailable:',error.message);process.exitCode=1;}
