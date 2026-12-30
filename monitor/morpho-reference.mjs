/**
 * Separate read-only Morpho Blue Base USDC balance reference. No route/candidate
 * eligibility, lender substitution, execution simulation, transaction or wallet.
 * Source policy is not verified at runtime by the presence of bytecode.
 *
 * Deployment: https://docs.morpho.org/developers/contracts/addresses/#morpho-blue
 * Interface: https://docs.morpho.org/developers/contracts/blue/#flashloan
 * Source: https://github.com/morpho-org/morpho-blue/blob/main/src/Morpho.sol
 * Public RPC: https://docs.base.org/get-started/connect-to-base
 */
import { Interface, keccak256 } from 'ethers';
import { pathToFileURL } from 'node:url';
import { BASE, createRpc } from './scanner.mjs';

export const MORPHO_BASE = Object.freeze({
  chainId:8453,
  singleton:'0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb',
  asset:BASE.usdc
});
const ERC20 = new Interface(['function balanceOf(address account) view returns (uint256)']);
const QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]*)$/;
const HASH=/^0x[0-9a-f]{64}$/i;
const MAX_AGE=120, FUTURE_TOLERANCE=15, MAX_CODE_BYTES=24576;

function blockTag(value){
  if(value===null)return 'latest';
  if(typeof value!=='string'||!QUANTITY.test(value)||value.length>18)throw Error('Invalid pinned block tag');
  return value;
}
function blockMetadata(raw,requestedTag){
  if(!raw||typeof raw.number!=='string'||!QUANTITY.test(raw.number)||raw.number.length>18||
     typeof raw.timestamp!=='string'||!QUANTITY.test(raw.timestamp)||raw.timestamp.length>18||
     typeof raw.hash!=='string'||!HASH.test(raw.hash)||/^0x0{64}$/i.test(raw.hash)||
     (requestedTag!=='latest'&&raw.number!==requestedTag))throw Error('Missing or inconsistent block metadata');
  const timestamp=Number(BigInt(raw.timestamp));
  if(!Number.isSafeInteger(timestamp)||timestamp<1||timestamp>8_640_000_000_000)throw Error('Invalid block timestamp');
  return {tag:raw.number,number:BigInt(raw.number).toString(),hash:raw.hash.toLowerCase(),timestampSeconds:timestamp};
}
function nowSeconds(now){
  const ms=now();
  if(typeof ms!=='number'||!Number.isFinite(ms)||ms<0||ms>8.64e15)throw Error('Invalid clock');
  return ms/1000;
}
function requireFreshHead(head,now){
  const age=nowSeconds(now)-head.timestampSeconds;
  if(age>MAX_AGE||age < -FUTURE_TOLERANCE)throw Error('RPC head timestamp is stale or invalid');
}
function requireHistoricalOrder(block,head){
  if(BigInt(block.tag)>BigInt(head.tag)||block.timestampSeconds>head.timestampSeconds||
     (block.tag===head.tag&&(block.hash!==head.hash||block.timestampSeconds!==head.timestampSeconds)))throw Error('Pinned block inconsistent with verified head');
}
function renderBlock(block){
  return {...block,timestamp:new Date(block.timestampSeconds*1000).toISOString()};
}

/**
 * A complete latest-head observation uses exactly five sequential RPC calls.
 * An explicitly historical observation uses seven (fresh head before/after).
 * Calls fail closed without retry, and no partial values are returned after a
 * transport, malformed payload, staleness, or changed-block failure.
 * Numeric amount is raw singleton USDC balance, not a callable loan quote.
 * A zero balance is explicit; missing/failed data is an error, never zero.
 */
export async function observeMorphoReference({rpc,tag=null,now=Date.now}={}){
  if(typeof rpc!=='function'||typeof now!=='function')throw Error('Read-only RPC and clock required');
  const requested=blockTag(tag);
  const chain=await rpc('eth_chainId',[]);
  if(chain!=='0x2105')throw Error('Wrong network: Base mainnet (8453) required');
  const head=blockMetadata(await rpc('eth_getBlockByNumber',['latest',false]),'latest');
  requireFreshHead(head,now);
  const block=requested==='latest'?head:blockMetadata(await rpc('eth_getBlockByNumber',[requested,false]),requested);
  requireHistoricalOrder(block,head);
  const code=await rpc('eth_getCode',[MORPHO_BASE.singleton,block.tag]);
  if(typeof code!=='string'||code.length<4||code.length>2+MAX_CODE_BYTES*2||!/^0x(?:[0-9a-f]{2})+$/i.test(code))throw Error('Singleton bytecode missing or malformed');
  const codeHash=keccak256(code);
  const data=ERC20.encodeFunctionData('balanceOf',[MORPHO_BASE.singleton]);
  const raw=await rpc('eth_call',[{to:MORPHO_BASE.asset,data},block.tag]);
  if(typeof raw!=='string'||!/^0x[0-9a-f]{64}$/i.test(raw))throw Error('Malformed singleton token balance');
  const [units]=ERC20.decodeFunctionResult('balanceOf',raw);
  if(ERC20.encodeFunctionResult('balanceOf',[units]).toLowerCase()!==raw.toLowerCase())throw Error('Noncanonical singleton token balance');

  let finalHead=null;
  if(requested!=='latest'){
    finalHead=blockMetadata(await rpc('eth_getBlockByNumber',['latest',false]),'latest');
    requireHistoricalOrder(block,finalHead);
    requireHistoricalOrder(head,finalHead);
  }
  const final=blockMetadata(await rpc('eth_getBlockByNumber',[block.tag,false]),block.tag);
  if(final.hash!==block.hash||final.timestampSeconds!==block.timestampSeconds)throw Error('Pinned block changed; discarded observation');
  finalHead??=final;
  requireFreshHead(finalHead,now);
  return {
    mode:'read_only',scope:'historical_lender_reference',provider:'Morpho Blue',
    network:'Base Mainnet',chainId:MORPHO_BASE.chainId,asset:MORPHO_BASE.asset,
    block:renderBlock(block),headAtStart:renderBlock(head),headAtEnd:renderBlock(finalHead),
    observedAt:new Date(nowSeconds(now)*1000).toISOString(),
    deployment:{singleton:MORPHO_BASE.singleton,addressBasis:'official_documentation',codePresent:true,
      runtimeCodeKeccak256:codeHash,identityVerified:false,bytecodeAuditPerformed:false},
    feePolicy:{basisPoints:'0',status:'documented_zero_fee',observedOnChain:false},
    liquidity:{status:'observed_token_balance',singletonTokenBalanceUnits:units.toString(),
      documentedRawUpperReferenceUnits:units.toString(),guaranteedBorrowable:false},
    executionEligible:false,
    rpcCalls:requested==='latest'?5:7,
    sources:{
      deployment:'https://docs.morpho.org/developers/contracts/addresses/#morpho-blue',
      feePolicy:'https://docs.morpho.org/developers/contracts/blue/#flashloan',
      implementation:'https://github.com/morpho-org/morpho-blue/blob/main/src/Morpho.sol'
    },
    limitations:'A historical same-block token balance and runtime-code hash at the documented address. Bytecode presence/hash is not deployed implementation identity or an audit. Zero fee is source-documented policy, not an observed getter. The raw balance is not a guaranteed available loan, atomic simulation, gas estimate or route eligibility. No transaction simulated or sent.'
  };
}

/** Fixed public endpoint, no arbitrary RPC methods/targets, serial/no retry.
 * 500ms post-completion interval is self-imposed, not a Base provider quota.
 * Optional historical block is canonical hexadecimal; omitted pins current head.
 */
export async function runMorphoReference(args,{rpc,now=Date.now,paceMs=500,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
  if(!Array.isArray(args)||args.length>1||!Number.isInteger(paceMs)||paceMs<500||paceMs>5000||typeof wait!=='function')throw Error('Usage: morpho-reference [canonical hex block number]');
  const tag=args.length===1?blockTag(args[0]):null;
  const transport=rpc??createRpc(BASE.rpc);
  let called=false;
  const paced=async(method,params)=>{
    if(called)await wait(paceMs);
    called=true;
    return transport(method,params);
  };
  return observeMorphoReference({rpc:paced,tag,now});
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try { console.log(JSON.stringify(await runMorphoReference(process.argv.slice(2)),null,2)); }
  catch(error){ console.error('Morpho reference unavailable:',error.message);process.exitCode=1; }
}
