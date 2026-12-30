/** Explicit, isolated LOCAL fork proof. Never a public transaction or deploy target. */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { open, mkdtemp, writeFile, rm, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { Contract, ContractFactory, JsonRpcProvider, getAddress } from 'ethers';
import { BASE, createRpc, parseAmount } from './scanner.mjs';
import { classifyCandidate } from './candidate-gate.mjs';
import { INTERMEDIATES } from './market-matrix.mjs';
import { validateCampaign } from './campaign.mjs';
import { observeLoanAvailability } from './loan-availability.mjs';

const MAX_CAMPAIGN_BYTES=8*1024*1024;
const MAX_ARTIFACT_BYTES=2*1024*1024;
const LOCAL_PORT=38547, LOCAL_URL='http://127.0.0.1:'+LOCAL_PORT;
const LOCAL_CHAIN=31337n;
const ANVIL_BYTES=48642896;
export const PINNED_ANVIL_SHA256='cc6b5239d4c0cacc6a5086619eee1e4a9ec6aa7a21bf1df631ebaa7816139d16';
const POSITIVE='historical_positive_estimate_only';
const HASH=/^0x[0-9a-f]{64}$/i, QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const UINT=/^(?:0|[1-9][0-9]{0,77})$/;
const ZERO_ADDRESS='0x'+'0'.repeat(40);
const sameAddress=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const hash=(v)=>createHash('sha256').update(v).digest('hex');
const declarationHash=(samples)=>hash(JSON.stringify(samples));
function exactUInt(s, name='integer') {
  if(typeof s!=='string'||!UINT.test(s)||BigInt(s)>((1n<<256n)-1n))throw Error('Invalid '+name);
  return BigInt(s);
}
function canonicalTime(s) {
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s))throw Error('Invalid evidence time');
  const ms=Date.parse(s);
  if(!Number.isSafeInteger(ms)||ms<0||new Date(ms).toISOString()!==s)throw Error('Invalid evidence time');
  return ms;
}
function blockEqual(a,b) {
  return !!(a&&b&&a.number===b.number&&typeof a.hash==='string'&&typeof b.hash==='string'&&
    HASH.test(a.hash)&&a.hash.toLowerCase()===b.hash.toLowerCase()&&a.timestamp===b.timestamp);
}
function sameRequest(a,b) {
  return !!(a&&b&&a.pair===b.pair&&a.blockNumber===b.blockNumber&&a.gasReserveUsdc===b.gasReserveUsdc&&
    Array.isArray(a.amounts)&&a.amounts.length===b.amounts.length&&a.amounts.every((v,i)=>v===b.amounts[i]));
}

const fixedVenues=Object.freeze({
  'uniswap-v3':{file:'LocalBasePairAdapters.sol',name:'LocalBasePairUniswapAdapter',values:[100,500,3000,10000]},
  'aerodrome-classic':{file:'LocalBasePairAdapters.sol',name:'LocalBasePairAerodromeAdapter',values:[false,true]},
  'aerodrome-slipstream-v1':{file:'LocalBaseSlipstreamAdapter.sol',name:'LocalBaseSlipstreamAdapter',values:[1,50,100,200,2000]},
  'pancakeswap-v3':{file:'LocalBasePancakeAdapter.sol',name:'LocalBasePancakeAdapter',values:[100,500,2500,10000]},
  'sushi-v3':{file:'LocalBaseSushiAdapter.sol',name:'LocalBaseSushiAdapter',values:[100,500,3000,10000]},
});
/** Only fixed identifiers from the reviewed registry can create adapter args. */
export function resolveAdapter(descriptor,intermediate){
  if(!descriptor||!Object.hasOwn(fixedVenues,descriptor.venue)||descriptor.status!=='registered'||
     typeof descriptor.id!=='string')throw Error('Unsupported or unavailable pool descriptor');
  if(!Object.values(INTERMEDIATES).some(x=>sameAddress(x.address,intermediate)))throw Error('Unsupported intermediate');
  const venue=fixedVenues[descriptor.venue], parameter=venue.values.find(v=>descriptor.id===descriptor.venue+'-'+String(v));
  if(parameter===undefined)throw Error('Unsupported venue parameter');
  const expectedPool=getAddress(descriptor.poolAddress);
  if(expectedPool===ZERO_ADDRESS||sameAddress(expectedPool,BASE.usdc)||sameAddress(expectedPool,intermediate))throw Error('Invalid expected pool');
  return {file:venue.file,name:venue.name,args:[getAddress(intermediate),parameter,expectedPool]};
}
function descriptorMatches(a,b){
  return !!(a&&b&&a.venue===b.venue&&a.id===b.id&&a.status===b.status&&sameAddress(a.poolAddress,b.poolAddress));
}
function buildRegistry(report,intermediate){
  if(!Array.isArray(report.discovery)||report.discovery.length>19)throw Error('Invalid discovery registry');
  const identity=[BASE.usdc.toLowerCase(),intermediate.toLowerCase()].sort();
  const registry=[];
  const registeredIds=new Set(),registeredAddresses=new Set();
  for(const item of report.discovery){
    if(!item||!['registered','unavailable'].includes(item.status))throw Error('Invalid discovery record');
    if(item.status!=='registered')continue;
    resolveAdapter(item,intermediate); // IDs and parameters already fixed here
    const poolId=getAddress(item.poolAddress).toLowerCase();
    if(registeredAddresses.has(poolId)||registeredIds.has(item.id))throw Error('Duplicate verified discovery pool');
    registeredIds.add(item.id);registeredAddresses.add(poolId);
    registry.push({poolId,venue:item.venue,token0:identity[0],token1:identity[1],block:report.block,status:'registered_at_block'});
  }
  return registry;
}
function reclassify(candidate,registry,clock){
  const result=classifyCandidate(candidate,{verifiedPools:registry,nowMs:clock});
  if(result.status!==POSITIVE||result.executable!==false||exactUInt(result.estimatedNetUsdcUnits,'net estimate')===0n)throw Error('Candidate is not a consistent historical positive estimate');
  return result;
}

/** Pure archive-consistency selection. A campaign JSON is not trusted chain state. */
export function selectCandidate(campaign,sampleIndex,routeIndex){
  if(!Number.isInteger(sampleIndex)||sampleIndex<0||!Number.isInteger(routeIndex)||routeIndex<0)throw Error('Explicit zero-based sample and route indices required');
  if(!campaign||campaign.mode!=='historical_campaign_read_only'||campaign.chainId!==8453)throw Error('Historical Base campaign required');
  const declarations=validateCampaign(campaign.requestedSamples);
  if(declarationHash(declarations)!==campaign.declarationSha256||!Array.isArray(campaign.samples)||campaign.samples.length!==declarations.length||sampleIndex>=declarations.length)throw Error('Invalid campaign declaration binding');
  const declaration=declarations[sampleIndex],observation=campaign.samples[sampleIndex],report=observation?.report;
  if(!report||!['complete','partial'].includes(observation.status)||observation.status!==report.status||
     !sameRequest(observation.requested,declaration)||!sameRequest(report.requested,declaration)||
     report.pair!==declaration.pair||report.mode!=='historical'||report.chainId!==8453||report.executable!==false||
     report.block?.number!==declaration.blockNumber||!Array.isArray(report.routes)||report.routes.length>100||routeIndex>=report.routes.length)
    throw Error('Invalid selected historical sample');
  const intermediate=INTERMEDIATES[declaration.pair].address;
  const row=report.routes[routeIndex],candidate=row?.candidateEvidence;
  if(!row||row.status!=='quoted'||row.assessment!==POSITIVE||row.executable!==false||!declaration.amounts.includes(row.amountUsdc)||!candidate||
     candidate.mode!=='historical'||candidate.chainId!==8453||!blockEqual(candidate.block,report.block)||
     !blockEqual(candidate.observedHead,report.observedHead))throw Error('Selected route is not a bound historical candidate');
  const started=canonicalTime(report.startedAt),finished=canonicalTime(report.finishedAt);
  if(finished<started)throw Error('Invalid original report clock');
  // This gate uses the originally observed wall-clock time, not a historical
  // block time nor today's clock. Its result is archive consistency only.
  const registry=buildRegistry(report,intermediate);
  const selectedPools=[row.buyPool,row.sellPool];
  if(!Array.isArray(candidate.poolIds)||candidate.poolIds.length!==2||selectedPools.some((p,i)=>
       !report.discovery.some(item=>descriptorMatches(item,p))||!sameAddress(p?.poolAddress,candidate.poolIds[i])))
    throw Error('Selected pools do not match the discovery evidence');
  const adapters=selectedPools.map(p=>resolveAdapter(p,intermediate));
  if(sameAddress(candidate.poolIds[0],candidate.poolIds[1]))throw Error('Round trip must use distinct exact pools');
  const principal=parseAmount(row.amountUsdc), gas=parseAmount(declaration.gasReserveUsdc,'gas reserve',true);
  const returned=exactUInt(candidate.returnedUnits,'returned units'),fee=exactUInt(candidate.feeCeilUnits,'loan premium ceiling');
  const net=exactUInt(row.estimatedNetUsdcUnits,'net estimate');
  const first=exactUInt(candidate.legs?.[0]?.amountOutUnits,'intermediate quote');
  const gate=reclassify(candidate,registry,finished);
  if(gas===0n||net===0n||candidate.principalUnits!==String(principal)||candidate.gasReserveUnits!==String(gas)||
     !sameAddress(candidate.legs?.[0]?.tokenOut,intermediate)||!sameAddress(candidate.legs?.[1]?.tokenIn,intermediate)||
     gate.estimatedNetUsdcUnits!==String(net)||returned-principal-fee-gas!==net||
     row.intermediateUnits!==String(first)||row.returnedUnits!==String(returned)||
     row.grossSpreadUsdcUnits!==String(returned-principal)||row.estimatedLoanFeeUsdcUnits!==String(fee)||
     row.gasReserveUsdcUnits!==String(gas))throw Error('Route estimate, amount or pair evidence mismatch');
  return {sampleIndex,routeIndex,declaration,candidate,registry,adapters,intermediate,
    amount:String(principal),quotedIntermediate:String(first),premiumCeil:String(fee),gasReserve:String(gas),
    quotedReturned:String(returned),estimatedNet:String(net),archiveClassification:gate};
}
function rpcBlock(raw){
  if(!raw||!QUANTITY.test(raw.number)||!QUANTITY.test(raw.timestamp)||!HASH.test(raw.hash))throw Error('Invalid Base RPC block header');
  const number=BigInt(raw.number),seconds=BigInt(raw.timestamp);
  if(number<=0n||number>BigInt(Number.MAX_SAFE_INTEGER)||seconds>8_640_000_000_000n)throw Error('Invalid Base RPC block metadata');
  return {number:String(number),hash:raw.hash.toLowerCase(),timestamp:new Date(Number(seconds)*1000).toISOString(),tag:'0x'+number.toString(16)};
}

/** Fresh independent public read. Injected RPC is only for pure fixture tests. */
export async function revalidatePublicCandidate(selection,{rpc,now=Date.now}={}){
  if(typeof rpc!=='function'||!selection?.candidate)throw Error('Public Base evidence reader required');
  if(await rpc('eth_chainId',[])!=='0x2105')throw Error('Actual Base chain required');
  const head=rpcBlock(await rpc('eth_getBlockByNumber',['latest',false]));
  const target=rpcBlock(await rpc('eth_getBlockByNumber',['0x'+BigInt(selection.candidate.block.number).toString(16),false]));
  if(!blockEqual(target,selection.candidate.block))throw Error('Public target block differs from the archive');
  const currentCandidate={...selection.candidate,observedHead:head};
  const currentClassification=reclassify(currentCandidate,selection.registry,now());
  return {...selection,candidate:currentCandidate,revalidatedHead:head,publicTarget:target,currentClassification};
}

/** The exact fork cost guard uses a positive floor, not the original optimistic quote. */
export function candidateRequest(selection,latestTimestamp,actualPremiumBps){
  const amount=exactUInt(selection?.amount,'principal'),fee=exactUInt(selection?.premiumCeil,'premium ceiling');
  const gas=exactUInt(selection?.gasReserve,'gas reserve'),minIntermediate=exactUInt(selection?.quotedIntermediate,'intermediate floor');
  if(!Number.isSafeInteger(latestTimestamp)||latestTimestamp<0||typeof actualPremiumBps!=='bigint'||actualPremiumBps<0n||actualPremiumBps>1000n)
    throw Error('Invalid local time or premium');
  const actualCeil=(amount*actualPremiumBps+9999n)/10000n;
  if(actualCeil!==fee)throw Error('Actual premium differs from quote ceiling');
  if(!amount||!gas||!minIntermediate)throw Error('Invalid fork request');
  const minProfit=gas+1n,minReturn=amount+fee+minProfit;
  if(exactUInt(selection.quotedReturned,'quoted return')<minReturn)throw Error('Quote fails minimum return');
  return {amount,minIntermediate,minReturn,maxPremium:fee,minProfit,deadline:BigInt(latestTimestamp+120),reverse:false};
}

async function boundedFile(path,max){
  const file=await open(path,'r');
  try{
    const st=await file.stat();
    if(!st.isFile()||st.size>max)throw Error('File outside allowed size or type');
    const buffer=Buffer.alloc(max+1);
    let total=0;
    while(total<buffer.length){
      const {bytesRead}=await file.read(buffer,total,buffer.length-total,total);
      if(!bytesRead)break;
      total+=bytesRead;
    }
    if(total>max)throw Error('File outside allowed size');
    return buffer.subarray(0,total);
  }finally{await file.close();}
}
export async function readCandidateCampaign(path){
  const bytes=await boundedFile(path,MAX_CAMPAIGN_BYTES);
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch{throw Error('Malformed campaign JSON');}
}
function forkEndpoint(){
  const u=new URL(process.env.FORK_RPC_URL||BASE.rpc);
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('HTTPS public fork endpoint required; no embedded credentials');
  return u.href;
}
async function validatedAnvil(temp){
  const input=process.env.ANVIL_PATH;
  if(typeof input!=='string'||!isAbsolute(input))throw Error('Set ANVIL_PATH to the absolute reviewed Anvil 1.9.0 Linux x64 binary');
  const bytes=await boundedFile(input,ANVIL_BYTES);
  if(bytes.length!==ANVIL_BYTES||hash(bytes)!==PINNED_ANVIL_SHA256)throw Error('Anvil binary differs from the previously publisher-checksummed Linux x64 release');
  const output=join(temp,'anvil');
  await writeFile(output,bytes,{flag:'wx',mode:0o700});await chmod(output,0o700);
  return output;
}
async function reserveFreePort(){
  await new Promise((resolve,reject)=>{
    const check=createServer();check.once('error',()=>reject(Error('Fixed loopback fork port already in use')));
    check.listen(LOCAL_PORT,'127.0.0.1',()=>check.close(resolve));
  });
}
async function artifact(file,name){
  const path=new URL('../.research-build/artifacts/contracts/research/'+file+'/'+name+'.json',import.meta.url);
  const a=JSON.parse(await boundedFile(path,MAX_ARTIFACT_BYTES));
  if(a.contractName!==name||a.sourceName!=='contracts/research/'+file||
     !Array.isArray(a.abi)||typeof a.bytecode!=='string'||!/^0x[0-9a-f]+$/i.test(a.bytecode))throw Error('Missing or invalid fixed local adapter artifact');
  return a;
}
async function localChain(provider,child){
  if(child.error||!child.pid||child.exitCode!==null||child.signalCode!==null||await provider.send('eth_chainId',[])!=='0x7a69'||
    (await provider.getNetwork()).chainId!==LOCAL_CHAIN)throw Error('Local fork process or chain guard failed');
}
async function deployFixed(provider,child,signer,spec){
  await localChain(provider,child);
  const a=await artifact(spec.file,spec.name);
  const contract=await new ContractFactory(a.abi,a.bytecode,signer).deploy(...spec.args);
  await contract.waitForDeployment();
  await localChain(provider,child);
  return contract;
}
async function forkReady(child,provider,target){
  let ready=false;
  for(let i=0;i<100;i++){
    if(child.error||!child.pid||child.exitCode!==null||child.signalCode!==null)throw Error('Local Anvil startup failed');
    try{
      const response=await fetch(LOCAL_URL,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]}),signal:AbortSignal.timeout(1000)});
      if((await response.json()).result==='0x7a69'){ready=true;break;}
    }catch{}
    await sleep(250);
  }
  if(!ready)throw Error('Local Anvil startup timed out');
  await localChain(provider,child);
  const info=await provider.send('anvil_nodeInfo',[]);
  const localBlock=rpcBlock(await provider.send('eth_getBlockByNumber',['latest',false]));
  if(!info||typeof info!=='object'||!blockEqual(localBlock,target))throw Error('Local Anvil target identity mismatch');
}
async function executeOnDisposableFork(selection,endpoint){
  // No configurable signer, host, chain, transaction endpoint, or arbitrary
  // artifact name. Only this process can enter the local execution path.
  const temp=await mkdtemp(join(tmpdir(),'flash-candidate-fork-'));
  let child,provider;
  const onSignal=()=>{
    if(child&&child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');
    if(provider)provider.destroy();
    process.exitCode=130;
  };
  process.once('SIGINT',onSignal);process.once('SIGTERM',onSignal);
  try{
    const binary=await validatedAnvil(temp);await reserveFreePort();
    child=spawn(binary,['--fork-url',endpoint,'--fork-block-number',selection.publicTarget.number,'--chain-id',String(LOCAL_CHAIN),
      '--hardfork','base:Denim','--host','127.0.0.1','--port',String(LOCAL_PORT),'--accounts','1','--balance','100','--silent'],
      {stdio:['ignore','ignore','ignore']});
    child.on('error',e=>{child.error=e;});
    provider=new JsonRpcProvider(LOCAL_URL,Number(LOCAL_CHAIN),{staticNetwork:false});
    await forkReady(child,provider,selection.publicTarget);
    // Verify actual Aave, token and pool code on the local fork before local
    // development-account deployments. No owner/private account is used.
    for(const a of [BASE.aavePool,BASE.usdc,selection.intermediate,...selection.candidate.poolIds]){
      if(await provider.getCode(a)==='0x')throw Error('Required fork address has no code');
    }
    const loan=await observeLoanAvailability({asset:BASE.usdc,call:(to,data)=>provider.send('eth_call',[{to,data},selection.publicTarget.tag])});
    if(loan.status!=='observed_supported'||loan.supported!==true||loan.feeReferenceStatus!=='observed'||
      loan.feeBasisPoints!==selection.candidate.loanFeeReference.basisPoints||
      exactUInt(loan.availableLiquidityUnits,'fork liquidity')<exactUInt(selection.amount,'principal'))throw Error('Actual local fork loan observation differs or is unavailable');
    await localChain(provider,child);
    const signer=await provider.getSigner(0), owner=await signer.getAddress();
    const [first,second]=await (async()=>{
      const a=await deployFixed(provider,child,signer,selection.adapters[0]);
      const b=await deployFixed(provider,child,signer,selection.adapters[1]);
      return [a,b];
    })();
    const arb=await deployFixed(provider,child,signer,{file:'LocalFlashArbitrage.sol',name:'LocalFlashArbitrage',
      args:[BASE.aavePool,BASE.usdc,selection.intermediate,await first.getAddress(),await second.getAddress()]});
    const arbAddress=await arb.getAddress(), usdc=new Contract(BASE.usdc,
      ['function balanceOf(address) view returns(uint256)','function allowance(address,address) view returns(uint256)'],provider);
    const intermediate=new Contract(selection.intermediate,['function balanceOf(address) view returns(uint256)'],provider);
    const latest=await provider.getBlock('latest');
    const request=candidateRequest(selection,latest.timestamp,BigInt(loan.feeBasisPoints));
    const ownerBefore=await usdc.balanceOf(owner),arbBefore=await usdc.balanceOf(arbAddress),middleBefore=await intermediate.balanceOf(arbAddress);
    await localChain(provider,child);
    // Always prove full atomic callback/repayment on local fork with eth_call
    // before sending the one explicitly selected local development transaction.
    const staticProfit=await arb.execute.staticCall(request);
    if(staticProfit<request.minProfit)throw Error('Local atomic static replay below required profit floor');
    await localChain(provider,child);
    const receipt=await (await arb.execute(request)).wait();
    if(!receipt||receipt.status!==1||await usdc.balanceOf(owner)!==ownerBefore+staticProfit||
      await usdc.balanceOf(arbAddress)!==arbBefore||await intermediate.balanceOf(arbAddress)!==middleBefore||
      await usdc.allowance(arbAddress,BASE.aavePool)!==0n)throw Error('Local receipt or exact token settlement mismatch');
    const settlements=receipt.logs.filter(log=>sameAddress(log.address,arbAddress)).map(log=>{
      try{return arb.interface.parseLog(log);}catch{return null;}
    }).filter(log=>log?.name==='Settled');
    if(settlements.length!==1)throw Error('Expected exactly one local executor settlement event');
    const settled=settlements[0].args;
    if(!sameAddress(settled.owner,owner)||settled.principal!==request.amount||settled.premium>request.maxPremium||
       settled.profit!==staticProfit||settled.reverse!==false)throw Error('Local settlement event mismatch');
    const feeReference=typeof receipt.fee==='bigint'?String(receipt.fee):null;
    return {mode:'local_disposable_fork_candidate_proof',chainId:31337,publicTarget:selection.publicTarget,revalidatedHead:selection.revalidatedHead,
      sampleIndex:selection.sampleIndex,routeIndex:selection.routeIndex,selectedPair:selection.declaration.pair,
      pools:selection.candidate.poolIds,principalUnits:selection.amount,premiumCeilUnits:selection.premiumCeil,localActualPremiumUnits:String(settled.premium),
      localUsdcOwnerDeltaUnits:String(staticProfit),declaredGasReserveUsdcUnits:selection.gasReserve,
      localReceiptStatus:receipt.status,localTxHash:receipt.hash,localGasUsed:String(receipt.gasUsed),localReceiptFeeWei:feeReference,
      localGasPriceWei:typeof receipt.gasPrice==='bigint'?String(receipt.gasPrice):null,
      executable:false,notice:'Actual atomic settlement on a disposable local fork only. Local execution gas and receipt fee are not measured Base L1 data costs or current network inclusion fees. Declared reserve is an assumption, no mainnet transaction, live profitability or authorization.'};
  }finally{
    process.removeListener('SIGINT',onSignal);process.removeListener('SIGTERM',onSignal);
    if(provider)provider.destroy();
    if(child&&child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await Promise.race([new Promise(resolve=>child.once('exit',resolve)),sleep(5000)]);if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');}
    await rm(temp,{recursive:true,force:true});
  }
}
function parseIndex(s){
  if(typeof s!=='string'||!/^(0|[1-9]\d{0,2})$/.test(s))throw Error('Explicit zero-based sample and route indices required');
  return Number(s);
}
async function main(){
  try{
    const [file,sample,route,...extra]=process.argv.slice(2);
    if(!file||sample===undefined||route===undefined||extra.length)throw Error('Usage: node monitor/fork-candidate.mjs <campaign.json> <sample-index> <route-index>');
    const selected=selectCandidate(await readCandidateCampaign(file),parseIndex(sample),parseIndex(route));
    const endpoint=forkEndpoint(); // read-only endpoint, never a signer
    const fresh=await revalidatePublicCandidate(selected,{rpc:createRpc(endpoint)});
    const result=await executeOnDisposableFork(fresh,endpoint);
    console.log(JSON.stringify(result,null,2));
  }catch(e){console.error('Local candidate proof unavailable:',e.message);process.exitCode=process.exitCode||1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
