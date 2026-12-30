/**
 * Future, deliberately opt-in LOCAL Morpho no-op repayment proof.
 * No actual fork invocation is required by this module's offline unit tests.
 * The only transaction destination is a verified child Anvil process bound
 * to fixed loopback/chain 31337. One deployment, one nonmutating static call,
 * one repayment transaction; no owner wallet, swap or public send.
 */
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer,isIP} from 'node:net';
import {open,mkdtemp,writeFile,chmod,rm,readdir,readlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {isAbsolute,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {AbiCoder,Contract,ContractFactory,FetchRequest,Interface,JsonRpcProvider,keccak256} from 'ethers';
import {BASE,createRpc} from './scanner.mjs';
import {MORPHO_BASE} from './morpho-reference.mjs';

const REF_FILE=new URL('../docs/evidence/base-2026-12-30-morpho-reference.json',import.meta.url);
const SOURCE_MATCH_FILE=new URL('../docs/evidence/MORPHO_SOURCIFY_RUNTIME.json',import.meta.url);
const PROBE_SOURCE=new URL('../contracts/research/LocalMorphoRepaymentProbe.sol',import.meta.url);
const PROBE_ARTIFACT=new URL('../.research-build/artifacts/contracts/research/LocalMorphoRepaymentProbe.sol/LocalMorphoRepaymentProbe.json',import.meta.url);
export const MORPHO_PROOF_PIN=Object.freeze({
  chainId:8453,localChainId:31337,loopbackPort:38548,
  blockNumber:'77189766',blockTag:'0x499d286',
  blockHash:'0x2dc52ed7d37dc820ef69f7b2cf5bf65bced2ab52a5e02f39ce05476bf7e183b0',
  blockTimestamp:'2026-12-30T10:58:48.000Z',timestampSeconds:1798628328,
  lender:MORPHO_BASE.singleton,asset:BASE.usdc,principalUnits:'1000000000',
  observedBalanceUnits:'145905358684755',
  runtimeHash:'0xaa76348c0b91e5dfcece228ef6847b0c5081656d2def05c5617bcab659f0b819',
  runtimeBytes:15623,referenceSha256:'8648b24fca238f2bce17b11104a84a412c1d89958b87022cce009cd50bd99f4c',
  sourceMatchSha256:'3c4517a7868e3f0d2e6a1a9d53ed41337576858cc3f41508e44ef14a173a395f',
  matchedMorphoSourceSha256:'7f66c064ad0bdc046382fa65f449bb5a0b9181d5d03b65e3c8438226d437b9ce',
  probeSourceSha256:'11c647f31a01403860c40cb1b97236513517849fd0483a00f2fbc7eec45ecfab',
  probeArtifactSha256:'f5d0c77e6a0a9f36aecca8594ca68d0c316c41645d87517c4fb8509d195d1806',
  probeCreationKeccak:'0x96d6930a24bf28bbaf9f5d98011e2daf440d3e660afbdd7efaf974fc9b9601e6',
  probeRuntimeTemplateKeccak:'0x78e64da6800cf58c2119fbd0c4471c46f708c3942f9c56b6c5a480ed01f9358e',
  probeCreationBytes:6517,probeRuntimeBytes:5839,
  anvilSha256:'cc6b5239d4c0cacc6a5086619eee1e4a9ec6aa7a21bf1df631ebaa7816139d16',anvilBytes:48642896
});
const P=MORPHO_PROOF_PIN;
const LOCAL_URL='http://127.0.0.1:'+P.loopbackPort+'/';
const PRINCIPAL=BigInt(P.principalUnits), MAX_BALANCE=BigInt(P.observedBalanceUnits);
const ERC20=new Interface(['function decimals() view returns(uint8)','function balanceOf(address) view returns(uint256)',
  'function allowance(address,address) view returns(uint256)','event Transfer(address indexed from,address indexed to,uint256 value)']);
const PROBE=new Interface(['function MORPHO() view returns(address)','function USDC() view returns(address)',
  'function owner() view returns(address)','function nonce() view returns(uint256)','function MAX_PRINCIPAL() view returns(uint256)',
  'function lenderCodeHash() view returns(bytes32)','function assetCodeHash() view returns(bytes32)',
  'function run(uint256 amount)','event RepaymentObserved(uint256 amount,uint256 fee,uint256 requestNonce,bytes32 requestHash)']);
const PROBE_RUN=PROBE.encodeFunctionData('run',[PRINCIPAL]);
const HEX=/^0x(?:[0-9a-fA-F]{2})+$/;
const HASH=/^0x[0-9a-fA-F]{64}$/;
const ADDRESS=/^0x[0-9a-fA-F]{40}$/;
const ZERO_ADDRESS='0x'+'0'.repeat(40);
const MAX_CODE_BYTES=24576, MAX_FILE=2*1024*1024;
const hashBytes=b=>createHash('sha256').update(b).digest('hex');
const sameAddress=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const validAddress=a=>typeof a==='string'&&ADDRESS.test(a)&&a.toLowerCase()!==ZERO_ADDRESS;
const validHash=h=>typeof h==='string'&&HASH.test(h)&&!/^0x0+$/.test(h);
const eqHash=(a,b)=>validHash(a)&&validHash(b)&&a.toLowerCase()===b.toLowerCase();

class ProofFailure extends Error {}
const refuse=(message)=>{throw new ProofFailure(message);};
const check=(ok,message)=>{if(!ok)refuse(message);};
function parseFixedJson(bytes,digest,message){
  check(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=MAX_FILE&&hashBytes(bytes)===digest,message);
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch{refuse(message);}
}
function uint(value){return typeof value==='bigint'&&value>=0n&&value<(1n<<256n);}
function decimalUnits(s){return typeof s==='string'&&/^(?:0|[1-9][0-9]{0,77})$/.test(s)&&uint(BigInt(s));}

/** Exact archived observations, not arbitrary caller-supplied market state. */
export function validateMorphoProofArchive(referenceBytes,sourceMatchBytes){
  const r=parseFixedJson(referenceBytes,P.referenceSha256,'Archived Morpho reference bytes do not match the fixed observation');
  const s=parseFixedJson(sourceMatchBytes,P.sourceMatchSha256,'Archived source-match bytes do not match the fixed comparison');
  check(r.mode==='read_only'&&r.scope==='historical_lender_reference'&&r.chainId===8453&&r.provider==='Morpho Blue'&&
    sameAddress(r.asset,P.asset)&&r.block?.number===P.blockNumber&&r.block.tag===P.blockTag&&
    r.block.timestamp===P.blockTimestamp&&r.block.timestampSeconds===P.timestampSeconds&&eqHash(r.block.hash,P.blockHash)&&
    sameAddress(r.deployment?.singleton,P.lender)&&r.deployment.codePresent===true&&
    eqHash(r.deployment.runtimeCodeKeccak256,P.runtimeHash)&&r.deployment.identityVerified===false&&
    r.deployment.bytecodeAuditPerformed===false&&r.feePolicy?.basisPoints==='0'&&r.feePolicy.status==='documented_zero_fee'&&
    r.feePolicy.observedOnChain===false&&r.liquidity?.status==='observed_token_balance'&&
    r.liquidity.singletonTokenBalanceUnits===P.observedBalanceUnits&&r.liquidity.documentedRawUpperReferenceUnits===P.observedBalanceUnits&&
    r.liquidity.guaranteedBorrowable===false&&r.executionEligible===false&&r.rpcCalls===7&&
    MAX_BALANCE>=PRINCIPAL,'Recorded Morpho observation is not the authorized fixed reference');
  check(s.evidenceType==='public_verifier_runtime_hash_corroboration'&&s.observedBlock===P.blockNumber&&
    s.chainId==='8453'&&sameAddress(s.address,P.lender)&&eqHash(s.expectedPreviouslyObservedRuntimeKeccak256,P.runtimeHash)&&
    s.verification?.match==='match'&&s.verification.runtimeMatch==='match'&&s.verification.creationMatch==='match'&&
    s.verification.chainId==='8453'&&sameAddress(s.verification.address,P.lender)&&s.compilation?.fullyQualifiedName==='src/Morpho.sol:Morpho'&&
    s.runtime?.bytes===P.runtimeBytes&&eqHash(s.runtime.storedOnchainBytecodeKeccak256,P.runtimeHash)&&
    eqHash(s.runtime.transformedRecompiledBytecodeKeccak256,P.runtimeHash)&&s.runtime.transformedBytesEqualStoredOnchainBytes===true&&
    s.runtime.storedOnchainHashEqualsPinnedObservedHash===true&&s.verifiedSource?.sameVerificationRecord===true&&
    s.verifiedSource.sourcePath==='src/Morpho.sol'&&s.verifiedSource.sourceContentSha256===P.matchedMorphoSourceSha256&&
    s.verifiedSource.method==='flashLoan(address,uint256,bytes)'&&s.limitations?.sourceMatchNotExactMatch===true&&
    s.limitations.independentCompilerRebuild===false&&s.limitations.independentSecurityAudit===false&&
    s.limitations.callableLoanProven===false&&s.limitations.executionEligible===false,
    'Source-match evidence does not corroborate the fixed reference');
  return {blockNumber:P.blockNumber,blockHash:P.blockHash,blockTimestamp:P.blockTimestamp,
    recordedBalanceUnits:P.observedBalanceUnits,sourceMatch:'match',matchedSourceSha256:P.matchedMorphoSourceSha256,
    runtimeHash:P.runtimeHash,executionEligible:false};
}

/** URL syntax and explicit operator scope only; syntax cannot prove that an
 * upstream service is dedicated, archival, or read-only. Those remain owner
 * requirements. No default or alternate public endpoint is ever selected.
 */
export function requireDedicatedMorphoEndpoint(env){
  check(env&&env.MORPHO_FORK_PROVIDER_CONFIRMATION==='dedicated-archival-read-only',
    'Explicit dedicated archival read-only provider confirmation is required');
  const raw=env.MORPHO_FORK_RPC_URL;
  check(typeof raw==='string'&&raw.length>0&&raw.length<=2048&&raw.trim()===raw&&
    !/[\s,@?#\\\x00-\x1f\x7f]/.test(raw)&&!/%(?:2c|40|0a|0d|09|00)/i.test(raw),
    'Explicit HTTPS dedicated archival Morpho endpoint required');
  let u;
  try{u=new URL(raw);}catch{refuse('Invalid dedicated archival Morpho endpoint');}
  const host=u.hostname.toLowerCase().replace(/\.$/,'');
  const shared=[
    'mainnet.base.org','sepolia.base.org','base.publicnode.com','base-rpc.publicnode.com',
    'base.llamarpc.com','base.drpc.org','1rpc.io','rpc.ankr.com',
    'base-mainnet.public.blastapi.io','base.gateway.tenderly.co','base.meowrpc.com','base.public-rpc.com'
  ];
  check(u.protocol==='https:'&&u.username===''&&u.password===''&&u.search===''&&u.hash===''&&u.port===''&&
    host.includes('.')&&isIP(host)===0&&!host.includes(':')&&host!=='localhost'&&
    !host.endsWith('.localhost')&&!host.endsWith('.local')&&!host.endsWith('.internal')&&
    !shared.some(h=>host===h||host.endsWith('.'+h)),
    'Dedicated archival HTTPS endpoint required; shared public, local, or credential-bearing URL options refused');
  return u.href;
}

function codeHash(code,maxBytes=MAX_CODE_BYTES){
  check(typeof code==='string'&&code.length<=2+maxBytes*2&&HEX.test(code),'Malformed or missing runtime code');
  return keccak256(code);
}
function exactWord(raw){
  check(typeof raw==='string'&&/^0x[0-9a-fA-F]{64}$/.test(raw),'Malformed exact ABI word');
  return BigInt(raw);
}
export function verifyPinnedMorphoHeader(raw){
  check(raw&&raw.number===P.blockTag&&raw.timestamp==='0x'+P.timestampSeconds.toString(16)&&eqHash(raw.hash,P.blockHash),
    'Pinned Morpho block identity mismatch');
  return {number:P.blockNumber,tag:P.blockTag,hash:P.blockHash,timestamp:P.blockTimestamp};
}
export function verifyPinnedMorphoWords(decimalsRaw,balanceRaw){
  check(exactWord(decimalsRaw)===6n,'Native USDC precision mismatch');
  const balance=exactWord(balanceRaw);
  check(balance===MAX_BALANCE&&balance>=PRINCIPAL,'Pinned Morpho token balance differs or is insufficient');
  return balance;
}
export function verifyPinnedMorphoReads({header,lenderCode,assetCode,decimalsRaw,balanceRaw}={}){
  verifyPinnedMorphoHeader(header);
  check(codeHash(lenderCode)===P.runtimeHash&&(lenderCode.length-2)/2===P.runtimeBytes,'Morpho runtime does not match the fixed observed and source-matched hash');
  const tokenHash=codeHash(assetCode);
  const balance=verifyPinnedMorphoWords(decimalsRaw,balanceRaw);
  return {block:verifyPinnedMorphoHeader(header),runtimeHash:P.runtimeHash,assetCodeHash:tokenHash,
    observedBalanceUnits:balance.toString(),principalUnits:P.principalUnits,loanAvailabilityGuaranteed:false};
}
async function fixedPinnedReads(rpc,chain){
  check(await rpc('eth_chainId',[])===chain,'Pinned read chain mismatch');
  const tag=P.blockTag,header=await rpc('eth_getBlockByNumber',[tag,false]);
  verifyPinnedMorphoHeader(header);
  const lenderCode=await rpc('eth_getCode',[P.lender,tag]);
  const assetCode=await rpc('eth_getCode',[P.asset,tag]);
  const decimalsRaw=await rpc('eth_call',[{to:P.asset,data:ERC20.encodeFunctionData('decimals')},tag]);
  const balanceRaw=await rpc('eth_call',[{to:P.asset,data:ERC20.encodeFunctionData('balanceOf',[P.lender])},tag]);
  const state=verifyPinnedMorphoReads({header,lenderCode,assetCode,decimalsRaw,balanceRaw});
  verifyPinnedMorphoHeader(await rpc('eth_getBlockByNumber',[tag,false]));
  return state;
}

/** Pin the already-reviewed compilation, and use only the fixed ABI above. */
export function validatePinnedMorphoProbeArtifact(artifactBytes,sourceBytes){
  check(Buffer.isBuffer(sourceBytes)&&hashBytes(sourceBytes)===P.probeSourceSha256,'Fixed Morpho probe source changed');
  const a=parseFixedJson(artifactBytes,P.probeArtifactSha256,'Fixed Morpho probe artifact changed or is unavailable');
  check(a.contractName==='LocalMorphoRepaymentProbe'&&a.sourceName==='contracts/research/LocalMorphoRepaymentProbe.sol'&&
    Array.isArray(a.abi)&&a.abi.filter(x=>x.type==='constructor').length===1&&
    a.abi.find(x=>x.type==='constructor').inputs.length===0&&
    codeHash(a.bytecode)===P.probeCreationKeccak&&(a.bytecode.length-2)/2===P.probeCreationBytes&&
    codeHash(a.deployedBytecode)===P.probeRuntimeTemplateKeccak&&(a.deployedBytecode.length-2)/2===P.probeRuntimeBytes,
    'Fixed Morpho probe compilation mismatch');
  return {bytecode:a.bytecode,deployedBytecode:a.deployedBytecode};
}
// These four immutable offsets are from the existing pinned solc 0.8.10
// compilation: lenderCodeHash (395, 3613), assetCodeHash (179, 3677).
// Only the known template is accepted, and only exact code-hash words replace
// its zero slots. This is an expected-code comparison, not a deployment.
function exactImmutableWord(buffer,offset,value){
  check(validHash(value)&&buffer.subarray(offset,offset+32).every(b=>b===0),'Fixed probe immutable template mismatch');
  Buffer.from(value.slice(2),'hex').copy(buffer,offset);
}
export function expectedMorphoProbeRuntime(template,assetHash){
  check(codeHash(template)===P.probeRuntimeTemplateKeccak&&(template.length-2)/2===P.probeRuntimeBytes,
    'Unexpected fixed probe runtime template');
  const code=Buffer.from(template.slice(2),'hex');
  for(const offset of [395,3613])exactImmutableWord(code,offset,P.runtimeHash);
  for(const offset of [179,3677])exactImmutableWord(code,offset,assetHash);
  return '0x'+code.toString('hex');
}

/** Linux listener ownership parser. Fixed port and IPv4 loopback only; an
 * already-running service or another process sharing the port is rejected.
 */
export function verifyMorphoLoopbackListener(tcp4,tcp6,childFdLinks){
  check(typeof tcp4==='string'&&typeof tcp6==='string'&&Array.isArray(childFdLinks),'Local listener ownership unavailable');
  const port=P.loopbackPort.toString(16).toUpperCase().padStart(4,'0');
  const rows=[];
  for(const [v,text] of [[4,tcp4],[6,tcp6]])for(const line of text.split('\n')){
    const parts=line.trim().split(/\s+/);
    if(parts[3]!=='0A'||typeof parts[1]!=='string'||!parts[1].toUpperCase().endsWith(':'+port))continue;
    const address=parts[1].split(':')[0].toUpperCase();
    check(/^\d+$/.test(parts[9]??'')&&parts[9]!=='0','Local listener inode unavailable');
    rows.push({v,address,inode:parts[9]});
  }
  if(!rows.length)return false;
  check(rows.length===1&&rows[0].v===4&&rows[0].address==='0100007F'&&
    childFdLinks.includes('socket:['+rows[0].inode+']'),'Local listener is not exclusively the spawned loopback child');
  return true;
}

const READ_METHODS=new Set(['eth_chainId','eth_accounts','eth_getBlockByNumber','eth_getBlockByHash','eth_blockNumber',
  'eth_getCode','eth_getBalance','eth_getTransactionCount','eth_call','eth_estimateGas','eth_gasPrice','eth_feeHistory',
  'eth_maxPriorityFeePerGas','eth_getTransactionByHash','eth_getTransactionReceipt','anvil_nodeInfo','net_version']);
/** Pure local transport payload guard; exact two write intents only. Caller
 * owns state tracking so an ambiguous send is never retried or reauthorized.
 */
export function validateMorphoLocalPayload(payload,intent=null){
  const p=Array.isArray(payload)?(payload.length===1?payload[0]:null):payload;
  check(p&&p.jsonrpc==='2.0'&&typeof p.method==='string'&&Array.isArray(p.params),'Unapproved local RPC payload');
  if(READ_METHODS.has(p.method))return 'read';
  check(p.method==='eth_sendTransaction'&&p.params.length===1&&intent&&validAddress(intent.owner),
    'Unapproved local RPC method or transaction');
  const tx=p.params[0],allowed=new Set(['from','to','data','gas','gasPrice','maxFeePerGas','maxPriorityFeePerGas',
    'value','nonce','type','chainId','accessList']);
  check(tx&&typeof tx==='object'&&!Array.isArray(tx)&&Object.keys(tx).every(k=>allowed.has(k))&&
    sameAddress(tx.from,intent.owner)&&(tx.value===undefined||tx.value==='0x0')&&
    (tx.chainId===undefined||tx.chainId==='0x7a69')&&
    (tx.accessList===undefined||Array.isArray(tx.accessList)&&tx.accessList.length===0),
    'Unapproved local transaction fields');
  if(intent.kind==='deploy'){
    check((tx.to===undefined||tx.to===null)&&codeHash(tx.data)===P.probeCreationKeccak,
      'Unexpected local deployment transaction');
  }else{
    check(intent.kind==='repay'&&validAddress(intent.probeAddress)&&sameAddress(tx.to,intent.probeAddress)&&
      typeof tx.data==='string'&&tx.data.toLowerCase()===PROBE_RUN.toLowerCase(),
      'Unexpected local repayment transaction');
  }
  return 'write';
}

/** Validate local repayment evidence, including the exact source of the two
 * ERC20 transfer events; not a general transaction parser or profit estimate.
 */
export function validateMorphoRepaymentReceipt({receipt,before,after,owner,probeAddress,transactionHash}={}){
  check(validAddress(owner)&&validAddress(probeAddress)&&!sameAddress(owner,probeAddress)&&
    !sameAddress(owner,P.asset)&&!sameAddress(owner,P.lender)&&
    !sameAddress(probeAddress,P.asset)&&!sameAddress(probeAddress,P.lender),
    'Invalid local dev owner or probe address');
  for(const s of [before,after])
    check(s&&['ownerUnits','probeUnits','lenderUnits','allowance','nonce'].every(k=>uint(s[k])),
      'Missing exact local balance evidence');
  check(before.ownerUnits===0n&&before.probeUnits===0n&&before.lenderUnits===MAX_BALANCE&&
    before.allowance===0n&&before.nonce===0n&&
    after.ownerUnits===before.ownerUnits&&after.probeUnits===before.probeUnits&&
    after.lenderUnits===before.lenderUnits&&after.allowance===0n&&after.nonce===1n,
    'Exact local principal, retained balance, allowance or nonce mismatch');
  check(receipt&&receipt.status===1&&eqHash(receipt.hash,transactionHash)&&sameAddress(receipt.from,owner)&&
    sameAddress(receipt.to,probeAddress)&&(receipt.contractAddress===null||receipt.contractAddress===undefined)&&
    Number.isSafeInteger(receipt.blockNumber)&&receipt.blockNumber>Number(P.blockNumber)&&validHash(receipt.blockHash)&&
    uint(receipt.gasUsed)&&receipt.gasUsed>0n&&uint(receipt.gasPrice)&&uint(receipt.fee)&&
    receipt.fee===receipt.gasUsed*receipt.gasPrice&&Array.isArray(receipt.logs)&&receipt.logs.length<=128,
    'Local repayment receipt or gas evidence mismatch');
  const repaymentTopic=PROBE.getEvent('RepaymentObserved').topicHash;
  const transferTopic=ERC20.getEvent('Transfer').topicHash;
  const requestHash=keccak256(AbiCoder.defaultAbiCoder().encode(['address','address','uint256','uint256'],
    [probeAddress,P.asset,PRINCIPAL,1n]));
  const probeEvents=[],transfers=[];
  try{
    for(const log of receipt.logs){
      if(sameAddress(log?.address,probeAddress)&&log?.topics?.[0]===repaymentTopic)
        probeEvents.push(PROBE.parseLog(log).args);
      if(sameAddress(log?.address,P.asset)&&log?.topics?.[0]===transferTopic)
        transfers.push(ERC20.parseLog(log).args);
    }
  }catch{refuse('Local repayment event malformed');}
  check(probeEvents.length===1&&probeEvents[0].amount===PRINCIPAL&&probeEvents[0].fee===0n&&
    probeEvents[0].requestNonce===1n&&eqHash(probeEvents[0].requestHash,requestHash),
    'Exact single local zero-fee repayment event required');
  check(transfers.length===2&&sameAddress(transfers[0].from,P.lender)&&sameAddress(transfers[0].to,probeAddress)&&
    transfers[0].value===PRINCIPAL&&sameAddress(transfers[1].from,probeAddress)&&
    sameAddress(transfers[1].to,P.lender)&&transfers[1].value===PRINCIPAL,
    'Exact two USDC principal transfer events required');
  return {principalUnits:P.principalUnits,localFeeUsdcUnits:'0',requestNonce:'1',requestHash,
    localReceiptStatus:1,localTxHash:receipt.hash,localReceiptBlockNumber:receipt.blockNumber,
    localReceiptBlockHash:receipt.blockHash,localGasUsed:String(receipt.gasUsed),
    localGasPriceWei:String(receipt.gasPrice),localReceiptFeeWei:String(receipt.fee),
    localLenderDeltaUnits:'0',localProbeDeltaUnits:'0',localOwnerUsdcDeltaUnits:'0',
    localRemainingAllowanceUnits:'0'};
}

async function boundedFile(path,max){
  const f=await open(path,'r');
  try{
    const st=await f.stat();
    check(st.isFile()&&st.size<=max,'Required local file exceeds size/type limit');
    const b=Buffer.alloc(max+1);let total=0;
    while(total<b.length){
      const {bytesRead}=await f.read(b,total,b.length-total,total);
      if(!bytesRead)break;
      total+=bytesRead;
    }
    check(total<=max,'Required local file exceeds size limit');
    return b.subarray(0,total);
  }finally{await f.close();}
}
async function loadPinnedAnvil(path){
  check(typeof path==='string'&&isAbsolute(path)&&path.length<4096&&!path.includes('\0'),
    'Set ANVIL_PATH to the reviewed absolute pinned Linux x64 executable');
  const bytes=await boundedFile(path,P.anvilBytes);
  check(bytes.length===P.anvilBytes&&hashBytes(bytes)===P.anvilSha256,'Anvil executable differs from pinned release');
  return bytes;
}
async function reservePort(){
  await new Promise((resolve,reject)=>{
    const server=createServer();
    server.once('error',()=>reject(new ProofFailure('Fixed loopback proof port unavailable')));
    server.listen(P.loopbackPort,'127.0.0.1',()=>server.close(resolve));
  });
}
function childRunning(child){
  return child&&Number.isSafeInteger(child.pid)&&child.pid>0&&child.exitCode===null&&child.signalCode===null;
}
function childAlive(child){return childRunning(child)&&!child.spawnError;}
async function isOwnedListener(child){
  check(childAlive(child),'Local Anvil process is not running');
  let v4,v6,links;
  try{
    v4=(await boundedFile('/proc/net/tcp',1024*1024)).toString('utf8');
    v6=(await boundedFile('/proc/net/tcp6',1024*1024)).toString('utf8');
    const dir='/proc/'+child.pid+'/fd',fds=await readdir(dir);
    check(fds.length<=4096,'Local child fd limit exceeded');
    links=await Promise.all(fds.map(async f=>{
      try{return await readlink(join(dir,f));}catch{return null;}
    }));
  }catch{refuse('Cannot verify local Anvil child listener ownership');}
  check(childAlive(child),'Local Anvil process is not running');
  return verifyMorphoLoopbackListener(v4,v6,links);
}
async function requireChildListener(child){
  check(await isOwnedListener(child),'Local Anvil child listener unavailable');
}
function safeLocalProvider(child,interrupted){
  // Use explicit HTTP transport with no redirect/retry of an ambiguous local
  // transaction. Guard EVERY network request with both exact loopback URL and
  // owned listening socket before passing it to ethers' one-shot HTTP helper.
  const request=new FetchRequest(LOCAL_URL);
  request.timeout=15000;
  request.retryFunc=()=>false;
  request.setThrottleParams({maxAttempts:1});
  const getUrl=FetchRequest.createGetUrlFunc();
  let intent=null,writes=0;
  request.getUrlFunc=async(req,signal)=>{
    check(!interrupted()&&req.url===LOCAL_URL&&req.method==='POST','Local transport is no longer authorized');
    await requireChildListener(child);
    check(!interrupted(),'Local proof interrupted');
    let data;
    try{data=req.bodyJson;}catch{refuse('Malformed local RPC request');}
    const kind=validateMorphoLocalPayload(data,intent);
    if(kind==='write'){
      writes++;intent=null; // consumed before submitting, never retry ambiguity
    }
    const response=await getUrl(req,signal);
    check(response.statusCode===200&&(!response.body||response.body.byteLength<=2*1024*1024),
      'Unexpected local RPC HTTP reply (no redirect or retry)');
    return response;
  };
  const provider=new JsonRpcProvider(request,P.localChainId,{staticNetwork:false,batchMaxCount:1});
  function authorize(kind,owner,probeAddress){
    check(!intent&&((kind==='deploy'&&writes===0)||(kind==='repay'&&writes===1))&&validAddress(owner),
      'Local proof write authorization already consumed');
    intent={kind,owner,probeAddress};
  }
  return {provider,authorize,writes:()=>writes};
}
async function waitForListener(child,interrupted){
  for(let n=0;n<120;n++){
    check(childAlive(child)&&!interrupted(),'Local Anvil startup failed or was interrupted');
    if(await isOwnedListener(child))return;
    await sleep(250);
  }
  refuse('Local Anvil startup timed out');
}
async function ready(child,transport,interrupted){
  await localChain(child,transport.provider,interrupted);
  const info=await transport.provider.send('anvil_nodeInfo',[]);
  check(info&&typeof info==='object'&&!Array.isArray(info),'Local node did not identify as Anvil');
  verifyPinnedMorphoHeader(await transport.provider.send('eth_getBlockByNumber',['latest',false]));
}
async function localChain(child,provider,interrupted){
  check(!interrupted(),'Local proof interrupted');
  await requireChildListener(child);
  check(await provider.send('eth_chainId',[])==='0x7a69'&&(await provider.getNetwork()).chainId===31337n,
    'Local proof chain guard failed');
}
function exactLocalTx(tx,owner,to,data){
  check(tx&&tx.chainId===31337n&&validHash(tx.hash)&&sameAddress(tx.from,owner)&&
    (to===null?tx.to===null:sameAddress(tx.to,to))&&typeof tx.data==='string'&&
    tx.data.toLowerCase()===data.toLowerCase()&&tx.value===0n,'Unexpected local transaction response');
}
async function verifyMinedBlock(provider,receipt){
  const b=await provider.getBlock(receipt.blockNumber);
  check(b&&b.number===receipt.blockNumber&&eqHash(b.hash,receipt.blockHash),'Local receipt mined-block mismatch');
}
async function snapshot(asset,probe,owner,probeAddress){
  return {ownerUnits:await asset.balanceOf(owner),probeUnits:await asset.balanceOf(probeAddress),
    lenderUnits:await asset.balanceOf(P.lender),allowance:await asset.allowance(probeAddress,P.lender),
    nonce:await probe.nonce()};
}
function sameSnapshot(a,b){return Object.keys(a).every(k=>a[k]===b[k]);}
async function childStop(child){
  if(!childRunning(child))return;
  function waitExit(ms){return new Promise(resolve=>{
    let timer;
    const done=()=>{clearTimeout(timer);child.removeListener('exit',done);resolve();};
    child.once('exit',done);timer=setTimeout(done,ms);
  });}
  child.kill('SIGTERM');await waitExit(5000);
  if(childRunning(child)){child.kill('SIGKILL');await waitExit(5000);}
  check(!childRunning(child),'Could not cleanly terminate disposable local proof process');
}

async function executeDisposableMorphoProof({endpoint,anvilBytes,compiled,publicState}){
  const temp=await mkdtemp(join(tmpdir(),'morpho-local-proof-'));
  let child,transport,interrupted=false;
  const onSignal=()=>{
    interrupted=true;
    if(childRunning(child))child.kill('SIGTERM');
    if(transport)transport.provider.destroy();
    process.exitCode=130;
  };
  process.once('SIGINT',onSignal);process.once('SIGTERM',onSignal);
  try{
    await chmod(temp,0o700);
    const binary=join(temp,'anvil');
    await writeFile(binary,anvilBytes,{flag:'wx',mode:0o700});await chmod(binary,0o700);
    check(hashBytes(await boundedFile(binary,P.anvilBytes))===P.anvilSha256,'Private copied Anvil executable mismatch');
    await reservePort();
    check(!interrupted,'Local proof interrupted');
    // One explicitly configured endpoint, no sharding, user key or
    // inherited credentials/config/cache. Endpoint may contain a tenant
    // path; never return child argv/stdout/stderr or raw provider errors.
    child=spawn(binary,['--fork-url',endpoint,'--fork-block-number',P.blockNumber,
      '--chain-id',String(P.localChainId),'--hardfork','base:Denim','--host','127.0.0.1',
      '--port',String(P.loopbackPort),'--accounts','1','--balance','100',
      '--mnemonic-random','12','--no-cors','--no-storage-caching','--retries','0','--timeout','15000','--silent'],
      {cwd:temp,env:{PATH:'/usr/bin:/bin',HOME:temp,XDG_CACHE_HOME:join(temp,'cache'),
        XDG_CONFIG_HOME:join(temp,'config'),XDG_DATA_HOME:join(temp,'data'),TMPDIR:temp,LANG:'C',NO_COLOR:'1'},
      stdio:['ignore','ignore','ignore'],shell:false});
    child.on('error',()=>{child.spawnError=true;});
    await waitForListener(child,()=>interrupted);
    transport=safeLocalProvider(child,()=>interrupted);
    const provider=transport.provider;
    await ready(child,transport,()=>interrupted);
    const localState=await fixedPinnedReads((method,params)=>provider.send(method,params),'0x7a69');
    check(eqHash(localState.assetCodeHash,publicState.assetCodeHash),'Native USDC code differs across pinned endpoint and local fork');
    await localChain(child,provider,()=>interrupted);
    const accounts=await provider.send('eth_accounts',[]);
    check(Array.isArray(accounts)&&accounts.length===1&&validAddress(accounts[0]),'Exactly one automatic local dev account required');
    const signer=await provider.getSigner(0),owner=await signer.getAddress();
    check(sameAddress(owner,accounts[0])&&!sameAddress(owner,P.asset)&&!sameAddress(owner,P.lender),
      'Local dev signer identity mismatch');

    // Fixed-creation-code deployment, with empty constructor arguments only.
    transport.authorize('deploy',owner);
    const created=await new ContractFactory(PROBE,compiled.bytecode,signer).deploy();
    const deployment=created.deploymentTransaction();
    exactLocalTx(deployment,owner,null,compiled.bytecode);
    const deploymentReceipt=await deployment.wait(1,60_000);
    const probeAddress=await created.getAddress();
    check(deploymentReceipt&&deploymentReceipt.status===1&&eqHash(deploymentReceipt.hash,deployment.hash)&&
      sameAddress(deploymentReceipt.from,owner)&&sameAddress(deploymentReceipt.contractAddress,probeAddress)&&
      deploymentReceipt.to===null&&uint(deploymentReceipt.gasUsed)&&deploymentReceipt.gasUsed>0n,
      'Local fixed probe deployment receipt mismatch');
    check(transport.writes()===1,'Unexpected local deployment send count');
    await localChain(child,provider,()=>interrupted);
    await verifyMinedBlock(provider,deploymentReceipt);
    const actualProbeCode=await provider.getCode(probeAddress);
    const expectedProbeCode=expectedMorphoProbeRuntime(compiled.deployedBytecode,localState.assetCodeHash);
    check(typeof actualProbeCode==='string'&&actualProbeCode.toLowerCase()===expectedProbeCode.toLowerCase(),
      'Deployed local probe runtime/immutable binding mismatch');
    const probe=new Contract(probeAddress,PROBE,signer);
    const asset=new Contract(P.asset,ERC20,provider);
    check(sameAddress(await probe.MORPHO(),P.lender)&&sameAddress(await probe.USDC(),P.asset)&&sameAddress(await probe.owner(),owner)&&
      await probe.MAX_PRINCIPAL()===100_000_000_000n&&eqHash(await probe.lenderCodeHash(),P.runtimeHash)&&
      eqHash(await probe.assetCodeHash(),localState.assetCodeHash),'Fixed probe constructor binding mismatch');
    const before=await snapshot(asset,probe,owner,probeAddress);
    check(before.ownerUnits===0n&&before.probeUnits===0n&&before.lenderUnits===MAX_BALANCE&&before.allowance===0n&&before.nonce===0n,
      'Fresh local probe or dev account balance evidence mismatch');
    await localChain(child,provider,()=>interrupted);
    await probe.run.staticCall(PRINCIPAL);
    check(sameSnapshot(before,await snapshot(asset,probe,owner,probeAddress))&&transport.writes()===1,
      'Local static call changed settlement state');

    await localChain(child,provider,()=>interrupted);
    transport.authorize('repay',owner,probeAddress);
    const transaction=await probe.run(PRINCIPAL);
    exactLocalTx(transaction,owner,probeAddress,PROBE_RUN);
    const receipt=await transaction.wait(1,60_000);
    await localChain(child,provider,()=>interrupted);
    check(transport.writes()===2&&receipt&&receipt.blockNumber>deploymentReceipt.blockNumber,
      'Unexpected local repayment send count or block');
    await verifyMinedBlock(provider,receipt);
    const exact=validateMorphoRepaymentReceipt({receipt,before,after:await snapshot(asset,probe,owner,probeAddress),
      owner,probeAddress,transactionHash:transaction.hash});
    return {
      mode:'local_disposable_fork_morpho_noop_repayment_proof',chainId:31337,publicTarget:localState.block,
      sourceMatch:'match',matchedMorphoSourceSha256:P.matchedMorphoSourceSha256,
      archivedReadSha256:P.referenceSha256,archivedSourceMatchSha256:P.sourceMatchSha256,
      actualPinnedMorphoRuntimeHash:localState.runtimeHash,actualPinnedUsdcCodeHash:localState.assetCodeHash,
      observedPinnedBalanceUnits:localState.observedBalanceUnits,loanAvailabilityGuaranteed:false,
      localProbeRuntimeHash:keccak256(actualProbeCode),localProbeDeploymentTxHash:deployment.hash,
      localDeploymentGasUsed:String(deploymentReceipt.gasUsed),localDevTransactions:2,localStaticRepaymentPassed:true,
      ...exact,executable:false,
      notice:'One exact zero-fee no-op repayment on a disposable local fork only; no swaps, route profit, public transaction, real funds, owner wallet, verified Base fees or live execution authorization. The archived source classification is match, not exact_match or an independent audit.'
    };
  }finally{
    process.removeListener('SIGINT',onSignal);process.removeListener('SIGTERM',onSignal);
    try{transport?.provider.destroy();}finally{
      try{await childStop(child);}finally{await rm(temp,{recursive:true,force:true});}
    }
  }
}

/** Only explicitly running this CLI enters the disposable fork workflow. Unit
 * tests use pure exported validators, never this entry point or a provider. */
async function main(){
  try{
    check(process.argv.length===2,'This fixed Morpho proof accepts no positional arguments');
    const endpoint=requireDedicatedMorphoEndpoint(process.env);
    validateMorphoProofArchive(await boundedFile(REF_FILE,MAX_FILE),await boundedFile(SOURCE_MATCH_FILE,MAX_FILE));
    const compiled=validatePinnedMorphoProbeArtifact(await boundedFile(PROBE_ARTIFACT,MAX_FILE),
      await boundedFile(PROBE_SOURCE,MAX_FILE));
    const anvilBytes=await loadPinnedAnvil(process.env.ANVIL_PATH);
    // Before launch, independently re-observe exact archival block/code/words
    // at the one configured dedicated read-only upstream. No fallback.
    const publicState=await fixedPinnedReads(createRpc(endpoint),'0x2105');
    const result=await executeDisposableMorphoProof({endpoint,anvilBytes,compiled,publicState});
    console.log(JSON.stringify(result,null,2));
  }catch(error){
    // Never print raw errors (which can contain upstream URL/API path/argv),
    // child output, provider credentials, private keys or owner information.
    console.error('Local Morpho proof unavailable:',error instanceof ProofFailure?error.message:
      'Dedicated archive, local artifact, process or repayment check failed; no successful proof reported');
    process.exitCode=process.exitCode||1;
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
