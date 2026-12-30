import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {AbiCoder,Interface,keccak256} from 'ethers';
import {
  MORPHO_PROOF_PIN as P, validateMorphoProofArchive, requireDedicatedMorphoEndpoint,
  verifyPinnedMorphoHeader, verifyPinnedMorphoWords, verifyPinnedMorphoReads,
  validatePinnedMorphoProbeArtifact, expectedMorphoProbeRuntime,
  verifyMorphoLoopbackListener, validateMorphoLocalPayload, validateMorphoRepaymentReceipt
} from '../morpho-local-fork-proof.mjs';

const referencePath=new URL('../../docs/evidence/base-2026-12-30-morpho-reference.json',import.meta.url);
const sourceMatchPath=new URL('../../docs/evidence/MORPHO_SOURCIFY_RUNTIME.json',import.meta.url);
const probeSourcePath=new URL('../../contracts/research/LocalMorphoRepaymentProbe.sol',import.meta.url);
const modulePath=new URL('../morpho-local-fork-proof.mjs',import.meta.url);
const amount=BigInt(P.principalUnits), recorded=BigInt(P.observedBalanceUnits);
const owner='0x'+'12'.repeat(20),probe='0x'+'34'.repeat(20);
const txHash='0x'+'56'.repeat(32),minedHash='0x'+'78'.repeat(32);
const hdr={number:P.blockTag,hash:P.blockHash,timestamp:'0x'+P.timestampSeconds.toString(16)};
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const PROVIDER_CONFIRMATION='dedicated-archival-read-only';
const provider=(url)=>({MORPHO_FORK_PROVIDER_CONFIRMATION:PROVIDER_CONFIRMATION,MORPHO_FORK_RPC_URL:url});

test('fixed archives validate exact prior read and match (not exact_match); no live eligibility',async()=>{
  const ref=await readFile(referencePath), source=await readFile(sourceMatchPath);
  const result=validateMorphoProofArchive(ref,source);
  assert.equal(result.blockNumber,'77189766');
  assert.equal(result.runtimeHash,P.runtimeHash);
  assert.equal(result.sourceMatch,'match');
  assert.equal(result.recordedBalanceUnits,'145905358684755');
  assert.equal(result.executionEligible,false);
  const alteredR=JSON.parse(ref);alteredR.liquidity.guaranteedBorrowable=true;
  assert.throws(()=>validateMorphoProofArchive(Buffer.from(JSON.stringify(alteredR)),source),/Archived Morpho reference bytes/);
  const alteredS=JSON.parse(source);alteredS.verification.match='exact_match';
  assert.throws(()=>validateMorphoProofArchive(ref,Buffer.from(JSON.stringify(alteredS))),/Archived source-match bytes/);
  assert.throws(()=>validateMorphoProofArchive(Buffer.concat([ref,Buffer.from(' ')]),source),/Archived Morpho reference bytes/);
  assert.throws(()=>validateMorphoProofArchive(ref,Buffer.from('{}')),/Archived source-match bytes/);
});
test('provider explicitly confirmed dedicated archival and never defaults to a shared/public or local endpoint',()=>{
  assert.throws(()=>requireDedicatedMorphoEndpoint({}),/confirmation/);
  assert.throws(()=>requireDedicatedMorphoEndpoint({FORK_RPC_URL:'https://archive.example.com/key',BASE_RPC_URL:'https://archive.example.com/key'}),/confirmation/);
  assert.throws(()=>requireDedicatedMorphoEndpoint({MORPHO_FORK_PROVIDER_CONFIRMATION:PROVIDER_CONFIRMATION}),/Explicit HTTPS/);
  assert.throws(()=>requireDedicatedMorphoEndpoint({...provider('https://example.com/archive'),MORPHO_FORK_PROVIDER_CONFIRMATION:'yes'}),/confirmation/);
  assert.equal(requireDedicatedMorphoEndpoint(provider('https://dedicated.example.com/opaque-tenant')),'https://dedicated.example.com/opaque-tenant');
  for(const bad of [
    'https://mainnet.base.org','https://MAINNET.BASE.ORG./private','https://sepolia.base.org/path',
    'https://base.publicnode.com/key','https://base.llamarpc.com','https://base.drpc.org',
    'https://rpc.ankr.com/base','https://1rpc.io/base','https://base-mainnet.public.blastapi.io',
    'https://127.0.0.1','https://[::1]','https://localhost.test.local','https://localhost',
    'https://node.internal','http://dedicated.example.com/archive','ftp://host.example.com',
    'https://archive.example.com:444/key','https://archive.example.com/?key=private',
    'https://user:PRIVATE@archive.example.com','https://archive.example.com/#secret',
    'https://archive.example.com/key,https://another.example.com/key',
    'https://archive.example.com/key%2csecond','https://archive.example.com/key@77189766',
    'https://archive.example.com/key%40block','https://archive.example.com/%0a',
    ' https://archive.example.com ','not-a-url','https://archive.example.com/key?'
  ])assert.throws(()=>requireDedicatedMorphoEndpoint(provider(bad)),undefined,bad.replace(/PRIVATE|secret/g,'REDACTED'));
});
test('fixed block identity and exact native USDC word decoding; insufficient or changed balance rejected',()=>{
  assert.deepEqual(verifyPinnedMorphoHeader(hdr),{number:P.blockNumber,tag:P.blockTag,hash:P.blockHash,timestamp:P.blockTimestamp});
  assert.equal(verifyPinnedMorphoWords(word(6),word(recorded)),recorded);
  for(const patch of [{number:'0x499d287'},{hash:'0x'+'01'.repeat(32)},{timestamp:'0x1'}])
    assert.throws(()=>verifyPinnedMorphoHeader({...hdr,...patch}),/block identity/);
  for(const bad of [word(18),'0x06',6,null,'0x'+'zz'.repeat(32)])
    assert.throws(()=>verifyPinnedMorphoWords(bad,word(recorded)));
  for(const balance of [0n,amount-1n,amount,recorded-1n,recorded+1n])
    assert.throws(()=>verifyPinnedMorphoWords(word(6),word(balance)),/balance/);
  assert.throws(()=>verifyPinnedMorphoReads({header:hdr,lenderCode:'0x6000',assetCode:'0x6000',
    decimalsRaw:word(6),balanceRaw:word(recorded)}),/Morpho runtime does not match/);
});
test('fixed compilation source/artifact and runtime template reject arbitrary replacements offline',async()=>{
  const source=await readFile(probeSourcePath);
  assert.throws(()=>validatePinnedMorphoProbeArtifact(Buffer.from('{}'),source),/artifact changed/);
  assert.throws(()=>validatePinnedMorphoProbeArtifact(Buffer.from('{}'),Buffer.from('contract Unreviewed{}')),/source changed/);
  assert.throws(()=>expectedMorphoProbeRuntime('0x6000','0x'+'12'.repeat(32)),/Unexpected fixed probe runtime template/);
});
test('Linux listener gate requires sole exact IPv4 loopback listener inode held by the child',()=>{
  const h='  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid timeout inode\n';
  const port=P.loopbackPort.toString(16).toUpperCase().padStart(4,'0');
  const row=(address,number,portNo=port,state='0A')=>`   0: ${address}:${portNo} 00000000:0000 ${state} 00000000:00000000 00:00000000 00000000 1000 0 ${number} 1\n`;
  assert.equal(verifyMorphoLoopbackListener(h,h,[]),false);
  assert.equal(verifyMorphoLoopbackListener(h+row('0100007F',123),h,['socket:[123]','/dev/null']),true);
  assert.equal(verifyMorphoLoopbackListener(h+row('0100007F',123,'1234'),h,['socket:[123]']),false);
  assert.throws(()=>verifyMorphoLoopbackListener(h+row('0100007F',123),h,['socket:[456]']),/not exclusively/);
  assert.throws(()=>verifyMorphoLoopbackListener(h+row('00000000',123),h,['socket:[123]']),/not exclusively/);
  assert.throws(()=>verifyMorphoLoopbackListener(h+row('0100007F',123)+row('0100007F',456),h,['socket:[123]','socket:[456]']),/not exclusively/);
  assert.throws(()=>verifyMorphoLoopbackListener(h+row('0100007F',123),h+row('00000000000000000000000000000000',456),['socket:[123]','socket:[456]']),/not exclusively/);
});
const proto=new Interface(['function run(uint256 amount)','event RepaymentObserved(uint256 amount,uint256 fee,uint256 requestNonce,bytes32 requestHash)']);
const token=new Interface(['event Transfer(address indexed from,address indexed to,uint256 value)']);
const callData=proto.encodeFunctionData('run',[amount]);
const newPayload=(method,params)=>({jsonrpc:'2.0',id:1,method,params});
const repayTx={from:owner,to:probe,data:callData,value:'0x0',chainId:'0x7a69'};
test('local transport denies arbitrary methods, raw transaction, multiple sends, arbitrary deployment or repayment shape',()=>{
  const intent={kind:'repay',owner,probeAddress:probe};
  assert.equal(validateMorphoLocalPayload(newPayload('eth_chainId',[])),'read');
  assert.equal(validateMorphoLocalPayload(newPayload('eth_sendTransaction',[repayTx]),intent),'write');
  assert.throws(()=>validateMorphoLocalPayload(newPayload('eth_sendTransaction',[repayTx])),/Unapproved/);
  for(const method of ['eth_sendRawTransaction','personal_sign','eth_sign','anvil_impersonateAccount','anvil_reset','wallet_sendCalls']){
    assert.throws(()=>validateMorphoLocalPayload(newPayload(method,[]),intent),/Unapproved/);
  }
  assert.throws(()=>validateMorphoLocalPayload([
    newPayload('eth_sendTransaction',[repayTx]),newPayload('eth_sendTransaction',[repayTx])
  ],intent),/Unapproved/);
  for(const patch of [
    {from:'0x'+'45'.repeat(20)},{to:P.asset},{data:proto.encodeFunctionData('run',[amount+1n])},
    {data:'0x'},{value:'0x1'},{chainId:'0x2105'},{accessList:[{address:P.lender,storageKeys:[]}]},
    {authorizationList:[]}
  ]){
    assert.throws(()=>validateMorphoLocalPayload(newPayload('eth_sendTransaction',[{...repayTx,...patch}]),intent));
  }
  assert.throws(()=>validateMorphoLocalPayload(newPayload('eth_sendTransaction',[{from:owner,data:'0x6000'}]),{kind:'deploy',owner}),/Unexpected local deployment/);
});
function settlement(){
  // Pure synthetic receipt kept apart from actual local fork evidence.
  const requestHash=keccak256(AbiCoder.defaultAbiCoder().encode(['address','address','uint256','uint256'],[probe,P.asset,amount,1n]));
  const first=token.encodeEventLog('Transfer',[P.lender,probe,amount]);
  const second=token.encodeEventLog('Transfer',[probe,P.lender,amount]);
  const observed=proto.encodeEventLog('RepaymentObserved',[amount,0n,1n,requestHash]);
  const logs=[{address:P.asset,...first},{address:P.asset,...second},{address:probe,...observed}];
  return {receipt:{status:1,hash:txHash,from:owner,to:probe,contractAddress:null,blockNumber:Number(P.blockNumber)+2,
    blockHash:minedHash,gasUsed:100000n,gasPrice:2n,fee:200000n,logs},
    owner,probeAddress:probe,transactionHash:txHash,
    before:{ownerUnits:0n,probeUnits:0n,lenderUnits:recorded,allowance:0n,nonce:0n},
    after:{ownerUnits:0n,probeUnits:0n,lenderUnits:recorded,allowance:0n,nonce:1n}};
}
test('synthetic receipt validator requires exact fee-free repayment, two principal transfers and local gas multiplication',()=>{
  const f=settlement(),result=validateMorphoRepaymentReceipt(f);
  assert.equal(result.principalUnits,'1000000000');
  assert.equal(result.localFeeUsdcUnits,'0');
  assert.equal(result.localReceiptFeeWei,'200000');
  assert.equal(result.localLenderDeltaUnits,'0');
  assert.equal(result.localRemainingAllowanceUnits,'0');
  assert.equal(result.requestNonce,'1');
  for(const patch of [{ownerUnits:1n},{probeUnits:1n},{lenderUnits:recorded+1n},{allowance:1n},{nonce:2n}]){
    const x=settlement();Object.assign(x.after,patch);
    assert.throws(()=>validateMorphoRepaymentReceipt(x),/balance, allowance or nonce mismatch/);
  }
  const initial=settlement();initial.before.ownerUnits=100n;initial.after.ownerUnits=100n;
  assert.throws(()=>validateMorphoRepaymentReceipt(initial),/balance, allowance or nonce mismatch/);
  for(const patch of [{status:0},{to:P.lender},{from:P.asset},{hash:minedHash},{fee:200001n},
    {gasUsed:0n},{gasPrice:-1n},{blockNumber:Number(P.blockNumber)},{blockHash:'0x'+'00'.repeat(32)}]){
    const x=settlement();Object.assign(x.receipt,patch);
    assert.throws(()=>validateMorphoRepaymentReceipt(x),/receipt or gas/);
  }
});
test('receipt event proof rejects nonzero fee, wrong request, missing/duplicate/wrong-source transfer or event',()=>{
  const valid=settlement(),expected=validateMorphoRepaymentReceipt(valid).requestHash;
  for(const values of [[amount,1n,1n,expected],[amount-1n,0n,1n,expected],
    [amount,0n,2n,expected],[amount,0n,1n,minedHash]]){
    const x=settlement();x.receipt.logs[2]={address:probe,...proto.encodeEventLog('RepaymentObserved',values)};
    assert.throws(()=>validateMorphoRepaymentReceipt(x),/repayment event/);
  }
  const missing=settlement();missing.receipt.logs.pop();
  assert.throws(()=>validateMorphoRepaymentReceipt(missing),/repayment event/);
  const duplicate=settlement();duplicate.receipt.logs.push(duplicate.receipt.logs[2]);
  assert.throws(()=>validateMorphoRepaymentReceipt(duplicate),/repayment event/);
  const wrongSource=settlement();wrongSource.receipt.logs[2].address=P.lender;
  assert.throws(()=>validateMorphoRepaymentReceipt(wrongSource),/repayment event/);
  for(const [from,to,value] of [[probe,P.lender,amount],[P.lender,owner,amount],[P.lender,probe,amount-1n]]){
    const x=settlement();x.receipt.logs[0]={address:P.asset,...token.encodeEventLog('Transfer',[from,to,value])};
    assert.throws(()=>validateMorphoRepaymentReceipt(x),/principal transfer/);
  }
  const extra=settlement();extra.receipt.logs.push(extra.receipt.logs[0]);
  assert.throws(()=>validateMorphoRepaymentReceipt(extra),/principal transfer/);
});
test('entrypoint with no provider or credential-bearing invalid endpoint fails closed before any archival/local work',()=>{
  const env={...process.env};
  delete env.MORPHO_FORK_RPC_URL;delete env.MORPHO_FORK_PROVIDER_CONFIRMATION;
  delete env.FORK_RPC_URL;delete env.BASE_RPC_URL;
  const missing=spawnSync(process.execPath,[modulePath.pathname],{env,encoding:'utf8',timeout:10000});
  assert.equal(missing.status,1);
  assert.equal(missing.stdout,'');
  assert.match(missing.stderr,/Explicit dedicated archival read-only provider confirmation/);
  const secret='NO_OUTPUT_SECRET_8276';
  const malformed=spawnSync(process.execPath,[modulePath.pathname],{
    env:{...env,...provider('https://archive.example.com/?token='+secret)},encoding:'utf8',timeout:10000
  });
  assert.equal(malformed.status,1);
  assert.equal(malformed.stdout,'');
  assert.ok(!malformed.stderr.includes(secret));
  const args=spawnSync(process.execPath,[modulePath.pathname,'arbitrary-block'],{env,encoding:'utf8',timeout:10000});
  assert.equal(args.status,1);
  assert.match(args.stderr,/accepts no positional arguments/);
});
