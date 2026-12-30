// Explicitly separate historical-only CLI. Does not alter triangle or campaign defaults.
import {pathToFileURL} from 'node:url';
import {scanHistoricalSixFamilyTriangles} from './triangle-market.mjs';
export {scanHistoricalSixFamilyTriangles};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const args=process.argv.slice(2);
  if(args.length<4||args.length>6)throw Error('Usage: node monitor/triangle-six-family.mjs <A> <B> <USDC amount> <historical block> [gas reserve] [beamWidth]');
  const [a,b,amount,targetBlock,gasReserveUsdc=null,width='1']=args;
  if(!/^[12]$/.test(width))throw Error('Beam width must be 1 or 2');
  const report=await scanHistoricalSixFamilyTriangles({intermediates:[a,b],amount,targetBlock,gasReserveUsdc,beamWidth:Number(width),parallelism:1});
  console.log(JSON.stringify(report,null,2));if(report.status==='unavailable')process.exitCode=1;
 }catch(error){console.error('Historical six-family graph unavailable:',error.message);process.exitCode=1;}
}
