/** Actual public Base state, isolated local Anvil. No mainnet signer or broadcast. */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { Contract, ContractFactory, JsonRpcProvider, Interface, parseUnits } from 'ethers';
import { BASE } from './scanner.mjs';

const anvil=process.env.ANVIL_PATH || 'anvil';
const block=Number(process.env.FORK_BLOCK);
if(!Number.isSafeInteger(block)||block<1)throw Error('Set FORK_BLOCK to a known Base block number');
const local='http://127.0.0.1:38546';
const forkRpc=process.env.FORK_RPC_URL||BASE.rpc;
if(new URL(forkRpc).protocol!=='https:')throw Error('HTTPS read-only fork provider required');
// Refuse an already occupied loopback port rather than attaching to another node.
await new Promise((resolve,reject)=>{
 const check=createServer();check.once('error',()=>reject(Error('Loopback fork port already in use')));
 check.listen(38546,'127.0.0.1',()=>check.close(resolve));
});
const child=spawn(anvil,['--fork-url',forkRpc,'--fork-block-number',String(block),'--chain-id','31337','--hardfork','base:Denim','--host','127.0.0.1','--port','38546','--silent'],{stdio:['ignore','ignore','pipe']});
let childError;
child.on('error',e=>{childError=e;});
const stopChild=()=>{if(child.exitCode===null)child.kill('SIGTERM');process.exitCode=130;};
process.once('SIGINT',stopChild);process.once('SIGTERM',stopChild);
let stderr='';
child.stderr.on('data',b=>{stderr=(stderr+b.toString()).slice(-2000);});
const provider=new JsonRpcProvider(local,31337,{staticNetwork:false});
async function ready(){
 for(let i=0;i<100;i++){
  if(childError||child.exitCode!==null)throw Error('Local Anvil startup failed; verify Foundry v1.9+ and provider access');
  try {
   const r=await fetch(local,{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(1000),body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]})});
   if((await r.json()).result==='0x7a69')return;
  }catch{}
  await sleep(250);
 }
 throw Error('Local fork unavailable');
}
async function artifact(file,name) {
 return JSON.parse(await readFile(new URL('../.research-build/artifacts/contracts/research/'+file+'/'+name+'.json',import.meta.url),'utf8'));
}
async function deploy(file,name,signer,args=[]){
 const a=await artifact(file,name);const c=await new ContractFactory(a.abi,a.bytecode,signer).deploy(...args);
 await c.waitForDeployment();return c;
}
const AAVE='0xA238Dd80C259a72e81d7e4664a9801593F98d1c5';
const DATA='0x0F43731EB8d45A581f4a36DD74F5f358bc90C73A';
const UNI='0x2626664c2603336E57B271c5C0b26F421741e481';
try{
 await ready();
 if((await provider.getNetwork()).chainId!==31337n || await provider.getBlockNumber()!==block)throw Error('Local chain/block mismatch');
 const info=await provider.send('anvil_nodeInfo',[]);
 if(!info)throw Error('Node does not identify as Anvil');
 for(const address of [AAVE,DATA,BASE.usdc,BASE.weth,UNI,BASE.aerodromeRouter]){
  if(await provider.getCode(address)==='0x')throw Error('Documented address has no fork code');
 }
 const pool=new Contract(AAVE,['function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)'],provider);
 const data=new Contract(DATA,['function getFlashLoanEnabled(address) view returns(bool)','function getPaused(address) view returns(bool)'],provider);
 const premium=await pool.FLASHLOAN_PREMIUM_TOTAL();
 const enabled=await data.getFlashLoanEnabled(BASE.usdc);const paused=await data.getPaused(BASE.usdc);
 console.log(JSON.stringify({forkBlock:block,localChain:31337,aavePremiumBps:String(premium),usdcFlashLoanEnabled:enabled,usdcPaused:paused}));
 if(!enabled||paused)throw Error('Reserve not enabled for flash loan; no execution experiment');
 const signer=await provider.getSigner(0); // unlocked *local* development account only
 const a=await deploy('LocalBaseAdapters.sol','LocalBaseUniswapAdapter',signer);
 const b=await deploy('LocalBaseAdapters.sol','LocalBaseAerodromeAdapter',signer);
 const arb=await deploy('LocalFlashArbitrage.sol','LocalFlashArbitrage',signer,[AAVE,BASE.usdc,BASE.weth,await a.getAddress(),await b.getAddress()]);
 const arbAddress=await arb.getAddress();
 const usdc=new Contract(BASE.usdc,['function balanceOf(address) view returns(uint256)','function allowance(address,address) view returns(uint256)'],provider);
 // Explicitly compare actual fork pool prices at the same pinned state.
 const quoter=new Contract(BASE.uniswapQuoter,['function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns(uint256,uint160,uint32,uint256)'],provider);
 const aero=new Contract(BASE.aerodromeRouter,['function getAmountsOut(uint256,(address,address,bool,address)[]) view returns(uint256[])'],provider);
 const amount=parseUnits('1000',6);
 const quoteUni=async(i,o,n)=>(await quoter.quoteExactInputSingle.staticCall([i,o,n,500,0]))[0];
 const quoteAero=async(i,o,n)=>(await aero.getAmountsOut(n,[[i,o,false,BASE.aerodromeFactory]]))[1];
 const lossResults=[];
 for(const reverse of [false,true]){
  const first=reverse?quoteAero:quoteUni, second=reverse?quoteUni:quoteAero;
  const middle=await first(BASE.usdc,BASE.weth,amount);const returned=await second(BASE.weth,BASE.usdc,middle);
  const fee=(amount*premium+9999n)/10000n;
  if(returned>=amount+fee+1n)throw Error('This proof validates negative route rejection only; select a verified negative block');
  const d=await provider.getBlock('latest');
  const request={amount,minIntermediate:middle*99n/100n,minReturn:amount+1n,maxPremium:fee,minProfit:1n,deadline:BigInt(d.timestamp+120),reverse};
  let reason;
  try{await arb.execute.staticCall(request);throw Error('Unprofitable execution did not revert');}
  catch(e){
   if(e.code!=='CALL_EXCEPTION')throw e;
   const errorData=e.data||e.info?.error?.data;
   const insufficient=new Interface(['error InsufficientOutputAmount()']).getError('InsufficientOutputAmount').selector;
   const msg=e.reason||e.shortMessage||'';
   // Match the documented second router slippage rejection, not arbitrary startup or callback errors.
   if(!reverse&&typeof errorData==='string'&&errorData.startsWith(insufficient))reason='Aerodrome minimum output rejected';
   else if(reverse&&msg.includes('Too little received'))reason='Uniswap minimum output rejected';
   else throw Error('Unexpected revert; cannot establish actual swap path: '+msg+' '+String(errorData).slice(0,130));
  }
  if(await usdc.balanceOf(arbAddress)!==0n||await usdc.allowance(arbAddress,AAVE)!==0n)throw Error('Failed fork call changed balance or allowance');
  lossResults.push({reverse,quotedReturnUsdcUnits:String(returned),premiumUnits:String(fee),outcome:reason});
 }
 console.log(JSON.stringify({result:'actual fork negative routes rejected',routes:lossResults,scope:'local disposable fork only; no transaction broadcast to Base, no profitable-path proof'}));
 // Real lender-only repayment on the fork. Buy exactly enough USDC for the
 // fee with locally funded Anvil development ETH; never use an owner's wallet.
 const principal=parseUnits('1000',6), fee=(principal*premium+9999n)/10000n;
 const owner=await signer.getAddress();
 const weth=new Contract(BASE.weth,['function deposit() payable','function approve(address,uint256) returns(bool)'],signer);
 const funding=parseUnits('0.002',18);
 await (await weth.deposit({value:funding})).wait();
 await (await weth.approve(UNI,funding)).wait();
 const v3=new Contract(UNI,['function exactInputSingle((address,address,uint24,address,uint256,uint256,uint160)) payable returns(uint256)'],signer);
 await (await v3.exactInputSingle([BASE.weth,BASE.usdc,500,owner,funding,fee+1n,0])).wait();
 const probe=await deploy('LocalRepaymentProbe.sol','LocalRepaymentProbe',signer);
 const probeAddress=await probe.getAddress();
 const signedUSDC=new Contract(BASE.usdc,['function approve(address,uint256) returns(bool)','function balanceOf(address) view returns(uint256)'],signer);
 const prior=await signedUSDC.balanceOf(owner);
 if(prior<fee)throw Error('Local fee funding insufficient');
 await (await signedUSDC.approve(probeAddress,fee)).wait();
 const receipt=await (await probe.run(principal,fee)).wait();
 if(receipt.status!==1||await signedUSDC.balanceOf(owner)!==prior-fee||await usdc.balanceOf(probeAddress)!==0n||await usdc.allowance(probeAddress,AAVE)!==0n)throw Error('Actual lender repayment probe mismatch');
 console.log(JSON.stringify({result:'actual Aave flash-loan repayment observed on local fork',principalUnits:String(principal),premiumUnits:String(fee),localReceiptStatus:receipt.status,localTransactionHash:receipt.hash,scope:'locally funded development account, no profitable arbitrage or real-chain transaction'}));
}finally{
 process.removeListener('SIGINT',stopChild);process.removeListener('SIGTERM',stopChild);
 provider.destroy();
 if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([new Promise(resolve=>child.once('exit',resolve)),sleep(5000)]);if(child.exitCode===null)child.kill('SIGKILL');}
}
