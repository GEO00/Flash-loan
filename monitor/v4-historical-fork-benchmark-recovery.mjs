// Authorized disposable historical fork benchmark only. This module cannot
// launch a fork, select an upstream RPC, sign with a key, or send externally.
import {readFileSync,statSync,readlinkSync,readdirSync,openSync,closeSync,writeFileSync,fsyncSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import solc from 'solc';
import {Interface,keccak256} from 'ethers';
import {readVerifiedEvidence as replayQuotes} from './v4-published-cycle-quotes-runner.mjs';
import {readVerifiedEvidence as replayState} from './v4-published-cycle-runner.mjs';
import {reconstructPublishedHeaderHash} from './base-published-arb-cases.mjs';
import {V4_STATE_ABI} from './v4-identity-state.mjs';

const ROOT=new URL('../',import.meta.url),file=n=>new URL(n,ROOT);
const ok=(x,r)=>{if(!x)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x),address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x);
const w=x=>{ok(typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x),'invalid_abi_word');return BigInt(x)};
const q=x=>{ok(typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(x),'invalid_quantity');return BigInt(x)},hx=n=>'0x'+BigInt(n).toString(16);
const P=Object.freeze({parent:{port:38550,number:'0x1db0b86',hash:'0xa7ee105f94222e924af644e2566a4f5672e397ea658a531f7203100cc2916fde',timestamp:'1749054447',positive:['25000','50000','122875','250000']},event:{port:38551,number:'0x1db0b87',hash:'0x88108204fa53dba1359f1ce2a8c38de2dc710d8b22d7c31ef02a97347de4cb6d',timestamp:'1749054449',positive:['25000','50000','122875']}});
const ANVIL_SHA='cc6b5239d4c0cacc6a5086619eee1e4a9ec6aa7a21bf1df631ebaa7816139d16',ANVIL_SIZE=48642896;
const SOURCE='contracts/research/LocalV4PublishedCycleProbe.sol',SOURCE_SHA='af2e794cd01265143beb902f3cda6ee1d60a0420684dc5493d25ee59a7d63544',CREATION_HASH='0xf23fc9430488692aa0c3f93c8169366652f47129290929435ccb82ae47044317',COMPILER='0.8.26+commit.8a97fa7a.Emscripten.clang';
const C=Object.freeze({manager:'0x498581ff718922c3f8e6a244956af099b2652b2b',view:'0xa3c0c9b65bad0b08107aa264b0f3db444b867a71',usdc:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',usdt:'0xfde4c96c8593536e31f229ea8f37b2ada2699bb2',morpho:'0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb'});
const QPIN={prefix:'base-2026-12-31-v4-published-cycle-quotes-',manifest:'086ce5b991cdf08b5221f225c5f5eaa0904111609fce356047edfdf960820b8f',rg:'14a377ca2ddb8ee071e375227be1f5cb3b126709b7df1d3c584837353c499326',rr:'3ec6a2539150bb3f0dd868eaf2e1979572bf7bbfdca6ae249c1acd4ab86677a4',jg:'1aa8175d9899490196d759796d0280cd2fd01cd1ec729a01b9d75c5cc68eeeef',jr:'50259b815d59113933c9728b4463da5f25a9e33f1f78bd4c61e5a12a94432ec6'};
const SPIN={prefix:'base-2026-12-31-v4-published-cycle-state-',manifest:'0a2da7d5cf83d12bfaa31fff845248982812a8cf9d940fce72a4d440e6e29367',rg:'d37d84812b2359fa8644b9ab11ebaac952a42ae5a5e2cec1cb2166fddd5ba019',rr:'1508465bb87f06eb383f6762827c178c17e064210dee695c64d5e4fff3f783c0',jg:'55f4c2d85bb980da148d5b1959735e3d0e8735d09a099b6252e5ac6801be8265',jr:'3dd36d4f50bd0c634ddbaff4eb822441e4a863c14dde9f6a1ecc6e7f077f9c1d'};
const dir=n=>file('docs/evidence/'+n);
const ERC=new Interface(['function balanceOf(address) view returns(uint256)','function allowance(address,address) view returns(uint256)','function decimals() view returns(uint8)']);
const PROBE=new Interface(['function run(uint256)','function owner() view returns(address)','function nonce() view returns(uint256)','event CycleObserved(uint256 principal,uint256 ethIntermediate,uint256 usdtIntermediate,uint256 returnedUsdc,int256 grossDelta,uint8 mode)']);
const MAX_LOCAL_REQUESTS=500,MAX_GAS=8000000n;
// Explicit local-only EIP-1559 envelope. A fixed, generous max and zero
// priority avoid any unpinned fee-estimation RPC; neither is live gas evidence.
const LOCAL_MAX_FEE='0x3b9aca00',LOCAL_PRIORITY='0x0';
const FAILED_ORIGINAL_SHA='8935e8452910c5759f3b457404335f6549f189016971243b1df4facc62d165e7';
const FAILED=Object.freeze({
 parent:{'attempt.lock':'5566758c5a240c7913024a12ef86b936bdaf95d2b27678bc69d482812ea5a736','result.json':'a3a3f8836602db9679ea67f76bd571211ff0187325bcb14453e4971924f7af19','journal.jsonl':'f2424141f71cf04cd4ad8d563c6969ee765af7b46dd128eec4caa41fc3c8ff92'},
 event:{'attempt.lock':'50b9cfdb9e5cd1aea6e6e9835bdda5fd160df9a9c9e7fbc43876f25180797fcc','result.json':'afbbacfee96ee8d243d2a32c4c2089fdfa97737156c4a4db41123cd75bdb991f','journal.jsonl':'20c0af9411933b679a54a69f49cb0261db995450cee99d63bf2918aaf773bef2'}
});
export function verifyOriginalAttempts(){
 ok(sha(readFileSync(file('monitor/v4-historical-fork-benchmark.mjs')))===FAILED_ORIGINAL_SHA,'original_runner_changed');
 for(const [role,files] of Object.entries(FAILED))for(const [name,digest] of Object.entries(files))ok(sha(readFileSync(dir('base-2026-12-31-v4-published-cycle-local-fork-'+role+'-'+name)))===digest,'failed_original_archive_changed');
 return {runnerSHA256:FAILED_ORIGINAL_SHA,files:FAILED};
}
export function explicitLocalFees(){return {maxFeePerGas:LOCAL_MAX_FEE,maxPriorityFeePerGas:LOCAL_PRIORITY};}
export function validateLocalMinedBlock({before,after,txHash}){
 ok(hash(txHash)&&before&&after&&q(after.number)===q(before.number)+1n&&after.parentHash===before.hash&&hash(after.hash)&&after.hash!==before.hash&&Array.isArray(after.transactions)&&after.transactions.length===1&&lower(after.transactions[0])===lower(txHash),'local_send_not_proven_mined');
 return true;
}
export function poolTransactions(pool){
 ok(pool&&typeof pool==='object'&&!Array.isArray(pool)&&pool.pending&&pool.queued&&typeof pool.pending==='object'&&typeof pool.queued==='object'&&!Array.isArray(pool.pending)&&!Array.isArray(pool.queued),'local_pool_shape_invalid');
 const extract=part=>Object.entries(part).flatMap(([sender,rows])=>{
  ok(address(sender)&&rows&&typeof rows==='object'&&!Array.isArray(rows),'local_pool_shape_invalid');
  return Object.entries(rows).map(([nonce,tx])=>{ok(tx&&typeof tx==='object'&&!Array.isArray(tx),'local_pool_shape_invalid');return {sender,nonce,tx};});
 });
 return {pending:extract(pool.pending),queued:extract(pool.queued)};
}
export function validateExactPending(pool,expected,txHash){
 const rows=poolTransactions(pool);ok(rows.queued.length===0&&rows.pending.length===1,'local_pool_not_exactly_one');
 const [{sender,nonce,tx}]=rows.pending;
 ok(hash(txHash)&&lower(tx.hash)===lower(txHash)&&lower(sender)===lower(expected.from)&&lower(tx.from)===lower(expected.from)&&(expected.to===undefined?tx.to===null:lower(tx.to)===lower(expected.to))&&tx.input===expected.data&&tx.nonce===expected.nonce&&BigInt(nonce)===q(expected.nonce)&&tx.value==='0x0'&&tx.gas===expected.gas&&tx.maxFeePerGas===LOCAL_MAX_FEE&&tx.maxPriorityFeePerGas===LOCAL_PRIORITY&&q(tx.chainId)===31337n,'local_pending_transaction_mismatch');
 return true;
}
function assertEmptyPool(pool){const r=poolTransactions(pool);ok(r.pending.length===0&&r.queued.length===0,'local_pool_not_empty');}
export function sanitizedRpcDiagnostic(v){
 const code=Number.isSafeInteger(v?.error?.code)?v.error.code:null;
 const message=typeof v?.error?.message==='string'?v.error.message:null;
 const categories=['request refused','scope closed','upstream observation withheld','Method not found'];
 return {code,category:categories.includes(message)?message:'other_or_invalid',messageSHA256:message===null?null:sha(Buffer.from(message))};
}
const asStrings=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,String(v)]));

function readPinned(pin,replay){
 const f=n=>dir(pin.prefix+n);
 ok(sha(readFileSync(f('manifest.json')))===pin.manifest,'prior_manifest_changed');
 return replay(f('result.json.gz'),pin.rg,pin.rr,f('journal.jsonl.gz'),pin.jg,pin.jr);
}
export function buildForkPlan(){
 const a=readPinned(QPIN,replayQuotes),s=readPinned(SPIN,replayState);
 ok(a.sourceType==='historical_v4_published_cycle_nominal_quotes'&&a.status==='observed_v4_published_cycle_nominal_quotes'&&a.failure===null&&a.requests===45&&a.projection.canonicalRecheckMatched&&a.projection.fixture===false&&a.projection.rows.length===12,'prior_quote_unavailable');
 ok(s.sourceType==='historical_v4_published_cycle_state_only'&&s.status==='observed_v4_published_cycle_raw_state_only'&&s.failure===null&&s.requests===43&&s.projection.canonicalRecheckMatched&&s.projection.fixture===false,'prior_state_unavailable');
 const heads={};
 for(const [id,p] of Object.entries(P)){
  const sv=s.projection.headViews[id],rows=a.projection.rows.filter(r=>r.headRole===id);
  ok(sv.head.hash===p.hash&&sv.head.numberHex===p.number&&sv.head.timestampSeconds===p.timestamp&&rows.length===6&&eq(rows.filter(r=>BigInt(r.costProjection.grossDeltaUnits)>0n).map(r=>r.principalUnits),p.positive),'prior_scope_changed');
  heads[id]={...p,state:sv,rows:rows.map(r=>({rowId:r.rowId,principalUnits:r.principalUnits,legs:r.legs,costProjection:r.costProjection,positiveNominal:BigInt(r.costProjection.grossDeltaUnits)>0n}))};
 }
 return {scope:'local_disposable_historical_fork_only',quoteManifest:QPIN.manifest,stateManifest:SPIN.manifest,heads,productionEligible:false,allInProfitDetermined:false};
}
export function compileReviewedProbe(sourceSha){
 const src=readFileSync(file(SOURCE));ok(sourceSha===SOURCE_SHA&&sha(src)===sourceSha&&solc.version()===COMPILER,'probe_source_or_compiler_mismatch');
 // No import callback, no filesystem output, no arbitrary compiler inputs.
 const input={language:'Solidity',sources:{[SOURCE]:{content:src.toString('utf8')}},settings:{optimizer:{enabled:true,runs:200},evmVersion:'cancun',outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}};
 const out=JSON.parse(solc.compile(JSON.stringify(input)));
 ok(!(out.errors??[]).some(e=>e.severity==='error'),'probe_compile_failed');
 const a=out.contracts?.[SOURCE]?.LocalV4PublishedCycleProbe,code='0x'+a?.evm?.bytecode?.object;
 ok(/^0x(?:[0-9a-f]{2})+$/i.test(code)&&code.length===2+9632*2&&keccak256(code)===CREATION_HASH&&a.abi.some(x=>x.type==='constructor'&&x.inputs.length===0),'probe_artifact_invalid');
 return {sourceSha,compiler:COMPILER,bytecode:code,creationKeccak:keccak256(code),creationBytes:(code.length-2)/2};
}

// The root-launched PID must be the exclusive IPv4 loopback listener; no
// cmdline read (it could contain the upstream credential). Check PID start
// time and binary inode continuously, hash the pinned executable once.
export function listenerOwned(tcp4,tcp6,links,port){
 const rows=[],p=port.toString(16).toUpperCase().padStart(4,'0');
 for(const [v,text] of [[4,tcp4],[6,tcp6]])for(const line of text.split('\n')){
  const a=line.trim().split(/\s+/);if(a[3]!=='0A'||!a[1]?.toUpperCase().endsWith(':'+p))continue;
  rows.push({v,ip:a[1].split(':')[0].toUpperCase(),inode:a[9]});
 }
 return rows.length===1&&rows[0].v===4&&rows[0].ip==='0100007F'&&/^\d+$/.test(rows[0].inode??'')&&links.includes('socket:['+rows[0].inode+']');
}
function processIdentity(pid){
 const exe=statSync('/proc/'+pid+'/exe'),raw=readFileSync('/proc/'+pid+'/stat','utf8'),tail=raw.slice(raw.lastIndexOf(')')+2).split(' ');
 return {dev:exe.dev,ino:exe.ino,size:exe.size,start:tail[19],uid:statSync('/proc/'+pid).uid};
}
function processGuard(pid,port){
 ok(Number.isSafeInteger(pid)&&pid>1&&[38550,38551].includes(port),'invalid_local_process');
 const identity=processIdentity(pid);ok(identity.uid===process.getuid()&&identity.size===ANVIL_SIZE&&sha(readFileSync('/proc/'+pid+'/exe'))===ANVIL_SHA,'local_binary_mismatch');
 return ()=>{
  ok(eq(processIdentity(pid),identity),'local_process_changed');
  const links=readdirSync('/proc/'+pid+'/fd').flatMap(n=>{try{return [readlinkSync('/proc/'+pid+'/fd/'+n)]}catch{return []}});
  const tcp4=readFileSync('/proc/net/tcp','utf8'),tcp6=readFileSync('/proc/net/tcp6','utf8');
  ok(listenerOwned(tcp4,tcp6,links,port),'local_listener_not_owned');
  const other=(port===38550?38551:38550).toString(16).toUpperCase().padStart(4,'0');
  ok(![tcp4,tcp6].some(t=>t.split('\n').some(l=>{const a=l.trim().split(/\s+/);return a[3]==='0A'&&a[1]?.toUpperCase().endsWith(':'+other)})),'second_fork_listener_present');
 };
}
const READ=new Set(['eth_chainId','eth_accounts','anvil_nodeInfo','anvil_getAutomine','txpool_content','eth_getBlockByNumber','eth_getCode','eth_getBalance','eth_getTransactionCount','eth_call','eth_getTransactionByHash','eth_getTransactionReceipt']);
export function validateLocalWrite(tx,intent){
 ok(intent&&address(intent.owner)&&tx&&lower(tx.from)===lower(intent.owner)&&tx.value==='0x0'&&tx.gas===hx(MAX_GAS)&&tx.maxFeePerGas===LOCAL_MAX_FEE&&tx.maxPriorityFeePerGas===LOCAL_PRIORITY&&Object.keys(tx).every(k=>['from','to','data','gas','value','nonce','maxFeePerGas','maxPriorityFeePerGas'].includes(k))&&typeof tx.nonce==='string','local_write_refused');
 if(intent.kind==='deploy')ok(tx.to===undefined&&keccak256(tx.data)===intent.creationKeccak,'unexpected_deploy');
 else ok(intent.kind==='run'&&address(intent.probe)&&lower(tx.to)===lower(intent.probe)&&tx.data===PROBE.encodeFunctionData('run',[intent.amount]),'unexpected_run');
 return true;
}
function localTransport(pid,port,onDiagnostic=()=>{}){
 const guard=processGuard(pid,port),url='http://127.0.0.1:'+port+'/',count={n:0};
 async function one(method,params){
  guard();ok(++count.n<=MAX_LOCAL_REQUESTS,'local_request_budget');
  const id=count.n;let r;
  try{r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params})});}catch{throw Error('local_transport_failed')}
  ok(r.ok,'local_http_error');let n=0,parts=[];
  for await(const b of r.body){n+=b.length;ok(n<=2*1024*1024,'local_response_cap');parts.push(b);}
  let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));}catch{throw Error('local_response_malformed')}
  if(!(v?.jsonrpc==='2.0'&&v.id===id&&Object.hasOwn(v,'result')&&!Object.hasOwn(v,'error'))){onDiagnostic({kind:'local_rpc_error',requestId:id,method,...sanitizedRpcDiagnostic(v)});throw Error('local_rpc_error');}return v.result;
 }
 const read=(method,params=[])=>{ok(READ.has(method),'local_read_refused');return one(method,params)};
 async function chain(){ok(await read('eth_chainId')==='0x7a69','local_chain_guard_failed');}
 return {read,chain,count:()=>count.n,
  snapshot:async()=>{await chain();return one('evm_snapshot',[])},
  disableAutomine:async()=>{await chain();return one('evm_setAutomine',[false])},
  mineExact:async expected=>{ok(expected&&hash(expected.hash)&&expected.tx,'local_mine_scope_invalid');await chain();validateExactPending(await read('txpool_content'),expected.tx,expected.hash);return one('evm_mine',[])},
  revert:async id=>{await chain();ok(typeof id==='string'&&/^0x[0-9a-f]+$/i.test(id),'snapshot_id_invalid');return one('evm_revert',[id])},
  send:async(tx,intent)=>{validateLocalWrite(tx,intent);await chain();return one('eth_sendTransaction',[tx]);}};
}
async function localHeader(t,tag='latest'){return t.read('eth_getBlockByNumber',[tag,false]);}
// Anvil may return the send hash before its autominer commits the block.
// Never query the receipt while the anchored/local head has not advanced;
// a missing hash would trigger Anvil's prohibited remote receipt fallback.
export async function waitForLocalMined(readHead,before,txHash,{now=Date.now,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const start=now();ok(Number.isSafeInteger(start),'local_mine_clock_invalid');
 for(let i=0;i<30;i++){
  const current=now();ok(Number.isSafeInteger(current)&&current>=start&&current-start<10000,'local_mine_wait_limit');
  const after=await readHead();
  const finished=now();ok(Number.isSafeInteger(finished)&&finished>=current&&finished-start<10000,'local_mine_wait_limit');
  if(after?.hash===before.hash&&after.number===before.number){await wait(300);continue;}
  validateLocalMinedBlock({before,after,txHash});return after;
 }
 throw Error('local_mine_wait_limit');
}
async function proveLocalMined(t,before,id,tx,emit,phase){
 // Only the fixed local send is pending, checked immediately prior to mine.
 ok(await t.read('anvil_getAutomine')===false,'local_automine_changed');
 validateExactPending(await t.read('txpool_content'),tx,id);
 emit({kind:'exact_local_pending_confirmed',phase,localTransactionHash:id});
 await t.mineExact({hash:id,tx});
 const after=await waitForLocalMined(()=>localHeader(t),before,id);
 emit({kind:'mined_block_membership',phase,localTransactionHash:id,blockNumber:after.number,blockHash:after.hash});assertEmptyPool(await t.read('txpool_content'));return after;
}
async function receipt(t,id){ok(hash(id),'local_send_hash_invalid');const r=await t.read('eth_getTransactionReceipt',[id]);ok(r&&lower(r.transactionHash)===lower(id)&&['0x0','0x1'].includes(r.status)&&q(r.gasUsed)>0n,'local_receipt_unavailable');return r;}
async function balance(t,token,who){return w(await t.read('eth_call',[{to:token,data:ERC.encodeFunctionData('balanceOf',[who])},'latest']));}
async function call(t,to,data){return t.read('eth_call',[{to,data},'latest']);}
async function snapshotState(t,owner,probe){
 const h=await localHeader(t);
 return {blockHash:h.hash,blockNumber:h.number,ownerNonce:await t.read('eth_getTransactionCount',[owner,'latest']),
  ownerUsdc:String(await balance(t,C.usdc,owner)),probeUsdc:String(await balance(t,C.usdc,probe)),lenderUsdc:String(await balance(t,C.usdc,C.morpho)),managerUsdc:String(await balance(t,C.usdc,C.manager)),
  ownerUsdt:String(await balance(t,C.usdt,owner)),probeUsdt:String(await balance(t,C.usdt,probe)),managerUsdt:String(await balance(t,C.usdt,C.manager)),
  ownerEth:String(q(await t.read('eth_getBalance',[owner,'latest']))),probeEth:String(q(await t.read('eth_getBalance',[probe,'latest']))),managerEth:String(q(await t.read('eth_getBalance',[C.manager,'latest']))),
  allowance:String(w(await call(t,C.usdc,ERC.encodeFunctionData('allowance',[probe,C.morpho])))),probeNonce:String(w(await call(t,probe,PROBE.encodeFunctionData('nonce'))))};
}
export function validateSuccessfulCycle({before,after,receipt,owner,probe,row}){
 ok(receipt.status==='0x1'&&lower(receipt.from)===lower(owner)&&lower(receipt.to)===lower(probe),'local_receipt_scope_mismatch');
 const events=receipt.logs.filter(x=>lower(x.address)===lower(probe)&&x.topics[0]===PROBE.getEvent('CycleObserved').topicHash);
 ok(events.length===1,'cycle_event_missing');const a=PROBE.parseLog(events[0]).args,[principal,ethIntermediate,usdtIntermediate,returnedUsdc,grossDelta,mode]=a;
 ok(mode===1n&&String(principal)===row.principalUnits&&returnedUsdc-principal===grossDelta,'cycle_event_mismatch');
 const delta=k=>BigInt(after[k])-BigInt(before[k]);
 ok(delta('probeUsdc')===grossDelta&&delta('managerUsdc')===-grossDelta&&delta('ownerUsdc')===0n&&delta('lenderUsdc')===0n&&delta('probeUsdt')===0n&&delta('managerUsdt')===0n&&delta('ownerUsdt')===0n&&delta('probeEth')===0n&&delta('managerEth')===0n&&after.allowance==='0'&&BigInt(after.probeNonce)===BigInt(before.probeNonce)+1n,'cycle_balance_mismatch');
 return {principalUnits:String(principal),ethIntermediateUnits:String(ethIntermediate),usdtIntermediateUnits:String(usdtIntermediate),returnedUsdcUnits:String(returnedUsdc),grossDeltaUnits:String(grossDelta),measuredLenderFeeUnits:String(delta('lenderUsdc')),nominalClosingDeltaUnits:String(returnedUsdc-BigInt(row.costProjection.closingOutputUnits)),nominalLegOutputDeltas:[ethIntermediate,usdtIntermediate,returnedUsdc].map((n,i)=>String(n-BigInt(row.legs[i].outputUnits)))};
}
async function retainMined(t,r,txExpected){
 const tx=await t.read('eth_getTransactionByHash',[r.transactionHash]),h=await localHeader(t,r.blockNumber);
 ok(tx&&lower(tx.hash)===lower(r.transactionHash)&&lower(tx.from)===lower(txExpected.from)&&(txExpected.to===undefined?tx.to===null:lower(tx.to)===lower(txExpected.to))&&tx.input===txExpected.data&&q(tx.value)===0n&&q(tx.chainId)===31337n&&tx.nonce===txExpected.nonce&&tx.maxFeePerGas===LOCAL_MAX_FEE&&tx.maxPriorityFeePerGas===LOCAL_PRIORITY&&h.hash===r.blockHash,'mined_local_identity_mismatch');
 const gas=q(r.gasUsed),price=q(r.effectiveGasPrice);
 return {receipt:r,localTransactionHash:r.transactionHash,localBlockNumber:r.blockNumber,localBlockHash:r.blockHash,localBlockTimestampSeconds:String(q(h.timestamp)),gasUsed:String(gas),effectiveGasPriceWei:String(price),localExecutionGasProductWei:String(gas*price),baseFeePerGasWei:h.baseFeePerGas===undefined?null:String(q(h.baseFeePerGas)),observedL1FeeWei:r.l1Fee===undefined?null:String(q(r.l1Fee)),allInBaseCostDetermined:false};
}

async function verifyForkState(t,head){
 await t.chain();const info=await t.read('anvil_nodeInfo');ok(info&&typeof info==='object','local_node_not_anvil');
 const block=await localHeader(t);
 ok(block.number===head.number&&block.hash===head.hash&&String(q(block.timestamp))===head.timestamp&&reconstructPublishedHeaderHash(block)===head.hash,'local_anchor_mismatch');
 for(const [role,addr] of [['manager_code',C.manager],['state_view_code',C.view],['usdc_code',C.usdc],['usdt_code',C.usdt]]){
  const raw=await t.read('eth_getCode',[addr,'latest']),expected=head.state.runtime[role];
  ok(/^0x(?:[0-9a-f]{2})+$/i.test(raw)&&(raw.length-2)/2===expected.bytes&&keccak256(raw)===expected.keccak256&&sha(Buffer.from(raw.slice(2),'hex'))===expected.sha256,'fork_runtime_mismatch');
 }
 const morphoCode=await t.read('eth_getCode',[C.morpho,'latest']);
 ok(/^0x(?:[0-9a-f]{2})+$/i.test(morphoCode)&&keccak256(morphoCode)==='0xaa76348c0b91e5dfcece228ef6847b0c5081656d2def05c5617bcab659f0b819','historical_morpho_runtime_mismatch');
 for(const token of [C.usdc,C.usdt])ok(w(await call(t,token,ERC.encodeFunctionData('decimals')))===6n,'historical_token_precision_mismatch');
 ok(lower(await call(t,C.view,V4_STATE_ABI.encodeFunctionData('poolManager')))==='0x'+'0'.repeat(24)+C.manager.slice(2),'fork_stateview_binding_mismatch');
 for(const x of head.state.keys){
  const id=x.key.poolId;
  ok(lower(await call(t,C.view,V4_STATE_ABI.encodeFunctionData('getSlot0',[id])))===lower(x.raw.slot0)&&lower(await call(t,C.view,V4_STATE_ABI.encodeFunctionData('getLiquidity',[id])))===lower(x.raw.liquidity),'fork_pool_state_mismatch');
 }
 const accounts=await t.read('eth_accounts');
 ok(Array.isArray(accounts)&&accounts.length===1&&address(accounts[0])&&!Object.values(C).includes(lower(accounts[0])),'not_single_local_dev_account');
 const owner=lower(accounts[0]);ok(q(await t.read('eth_getTransactionCount',[owner,'latest']))===0n&&q(await t.read('eth_getBalance',[owner,'latest']))>0n&&await balance(t,C.usdc,owner)===0n,'local_dev_account_not_fresh');
 return {owner,verifiedAnchorHash:head.hash};
}
const safeReason=e=>typeof e?.message==='string'&&/^[a-z0-9_]{1,90}$/.test(e.message)?e.message:'local_validation_failure';
function unchangedOnRevert(before,after){
 return ['ownerUsdc','probeUsdc','lenderUsdc','managerUsdc','ownerUsdt','probeUsdt','managerUsdt','probeEth','managerEth','allowance','probeNonce'].every(k=>before[k]===after[k]);
}
async function execute(headRole,pid,sourceSha,negativeControls=false){
 const original=verifyOriginalAttempts();
 const plan=buildForkPlan(),head=plan.heads[headRole];ok(head,'unknown_fixed_head');
 const compiled=compileReviewedProbe(sourceSha);
 const prefix='base-2026-12-31-v4-published-cycle-local-fork-recovery-v1-'+headRole+'-',out=dir(prefix+'result.json'),jpath=dir(prefix+'journal.jsonl');
 // Exclusive durable attempt record, no repeated benchmark on same path.
 const lock=openSync(dir(prefix+'attempt.lock'),'wx',0o600);
 try{writeFileSync(lock,JSON.stringify({head:headRole,anchor:head.hash,sourceSha,creationKeccak:compiled.creationKeccak,startedAt:new Date().toISOString()})+'\n');fsyncSync(lock);}finally{closeSync(lock);}
 const fd=openSync(jpath,'wx',0o600),emit=x=>{writeFileSync(fd,JSON.stringify(x)+'\n');fsyncSync(fd);};
 const t=localTransport(pid,head.port,emit);
 let deployment=null,baseline=null,probe=null,owner=null,failure=null,stop=false;const resultRows=[];
 try{
  const scope=await verifyForkState(t,head);owner=scope.owner;emit({kind:'anchor',...scope});
  ok(await t.read('anvil_getAutomine')===true,'local_automine_not_enabled');
  assertEmptyPool(await t.read('txpool_content'));await t.disableAutomine();ok(await t.read('anvil_getAutomine')===false,'local_automine_disable_failed');
  emit({kind:'local_fee_policy',...explicitLocalFees(),basis:'fixed_local_only_not_historical_gas_price'});
  const beforeDeployment=await localHeader(t);
  const deployTx={from:owner,data:compiled.bytecode,gas:hx(MAX_GAS),value:'0x0',nonce:await t.read('eth_getTransactionCount',[owner,'latest']),...explicitLocalFees()};
  const deployId=await t.send(deployTx,{kind:'deploy',owner,creationKeccak:compiled.creationKeccak});
  ok(hash(deployId),'local_send_hash_invalid');emit({kind:'send_acknowledged_unverified',phase:'deployment',localTransactionHash:deployId});
  await proveLocalMined(t,beforeDeployment,deployId,deployTx,emit,'deployment');
  const dr=await receipt(t,deployId);deployment=await retainMined(t,dr,deployTx);emit({kind:'deployment',...deployment});
  ok(dr.status==='0x1'&&address(dr.contractAddress),'local_deployment_failed');probe=lower(dr.contractAddress);
  ok(address(probe)&&!Object.values(C).includes(probe)&&probe!==owner,'local_probe_address_invalid');
  const ownerWord=await call(t,probe,PROBE.encodeFunctionData('owner'));
  ok(lower(ownerWord)==='0x'+'0'.repeat(24)+owner.slice(2),'local_harness_owner_mismatch');
  baseline=await snapshotState(t,owner,probe);
  ok(baseline.ownerUsdc==='0'&&baseline.probeUsdc==='0'&&baseline.probeEth==='0'&&baseline.probeUsdt==='0'&&baseline.probeNonce==='0'&&baseline.allowance==='0','local_harness_baseline_mismatch');
 }catch(e){failure=safeReason(e);stop=true;emit({kind:'setup_failed',reason:failure});}
 for(const row of head.rows){
  const base={rowId:row.rowId,principalUnits:row.principalUnits,positiveNominal:row.positiveNominal,archivedNominalClosingUnits:row.costProjection.closingOutputUnits,archivedNominalGrossUnits:row.costProjection.grossDeltaUnits,illustrativePriorCosts:row.costProjection};
  if(!row.positiveNominal&&!negativeControls){resultRows.push({...base,status:'not_attempted_optional_negative'});emit({kind:'row',...resultRows.at(-1)});continue;}
  if(stop){resultRows.push({...base,status:'not_attempted_after_blocker',reason:failure});emit({kind:'row',...resultRows.at(-1)});continue;}
  let snap=null,r=null;
  try{
   snap=await t.snapshot();const before=await snapshotState(t,owner,probe);ok(eq(before,baseline),'snapshot_baseline_changed');
   const amount=BigInt(row.principalUnits),tx={from:owner,to:probe,data:PROBE.encodeFunctionData('run',[amount]),gas:hx(MAX_GAS),value:'0x0',nonce:before.ownerNonce,...explicitLocalFees()};
   const beforeSend=await localHeader(t);assertEmptyPool(await t.read('txpool_content'));const id=await t.send(tx,{kind:'run',owner,probe,amount});ok(hash(id),'local_send_hash_invalid');emit({kind:'send_acknowledged_unverified',phase:row.rowId,localTransactionHash:id});await proveLocalMined(t,beforeSend,id,tx,emit,row.rowId);const mined=await receipt(t,id),measurement=await retainMined(t,mined,tx),after=await snapshotState(t,owner,probe);
   const gasDebit=String(BigInt(before.ownerEth)-BigInt(after.ownerEth));
   if(mined.status==='0x1'){
    try{const cycle=validateSuccessfulCycle({before,after,receipt:mined,owner,probe,row});r={...base,status:'measured_local_flash_cycle',before,after,...measurement,cycle,localDevEthDebitWei:gasDebit,settlementVerifiedLocalOnly:true};}
    catch(e){r={...base,status:'mined_success_validation_failed',reason:safeReason(e),before,after,...measurement,localDevEthDebitWei:gasDebit};}
   }else r={...base,status:'measured_local_revert',before,after,...measurement,localDevEthDebitWei:gasDebit,revertTokenAndProbeStateUnchanged:unchangedOnRevert(before,after)};
  }catch(e){failure=safeReason(e);r={...base,status:'local_attempt_failed_or_ambiguous',reason:failure};stop=true;}
  finally{
   if(snap!==null){
    try{ok(await t.revert(snap)===true,'snapshot_revert_failed');const restored=await snapshotState(t,owner,probe);ok(eq(restored,baseline),'snapshot_restore_mismatch');r={...r,snapshotReverted:true};}
    catch(e){failure=safeReason(e);stop=true;r={...r,snapshotReverted:false,restoreFailure:failure};}
   }
  }
  if(r.status==='mined_success_validation_failed'||r.status==='measured_local_revert'&&!r.revertTokenAndProbeStateUnchanged){failure=r.reason??'revert_state_mismatch';stop=true;}
  resultRows.push(r);emit({kind:'row',...r});
 }
 const result={schemaVersion:1,sourceType:'actual_disposable_local_historical_fork_recovery_v1',originalAttempts:original,localFeePolicy:{...explicitLocalFees(),basis:'fixed_local_only_not_historical_gas_price'},headRole,anchor:{number:head.number,hash:head.hash,timestampSeconds:head.timestamp},sourceSha,creationKeccak:compiled.creationKeccak,localChainId:31337,quoteManifest:plan.quoteManifest,stateManifest:plan.stateManifest,owner,probe,baseline,deployment,rows:resultRows,failure,localRpcRequests:t.count(),positivePlanned:head.positive.length,positiveMeasured:resultRows.filter(r=>r.positiveNominal&&r.status==='measured_local_flash_cycle').length,externalTransactionsSent:0,allInBaseCostDetermined:false,actualLiveProfitDetermined:false,productionEligible:false};
 try{writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});}finally{closeSync(fd);}
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--plan'){const p=buildForkPlan();console.log(JSON.stringify({scope:p.scope,heads:Object.fromEntries(Object.entries(p.heads).map(([k,v])=>[k,{port:v.port,number:v.number,hash:v.hash,positive:v.positive,rows:v.rows.map(r=>({rowId:r.rowId,principalUnits:r.principalUnits,positiveNominal:r.positiveNominal}))}]))},null,2));}
  else if(process.argv.length===4&&process.argv[2]==='--compile'){const c=compileReviewedProbe(process.argv[3]);console.log(JSON.stringify({sourceSha:c.sourceSha,compiler:c.compiler,creationKeccak:c.creationKeccak,creationBytes:c.creationBytes}));}
  else{
   ok((process.argv.length===6||process.argv.length===7&&process.argv[6]==='--negative-controls')&&process.argv[2]==='--run'&&Object.hasOwn(P,process.argv[3])&&/^[1-9][0-9]*$/.test(process.argv[4])&&process.argv[5]===SOURCE_SHA,'local_run_scope_required');
   const a=await execute(process.argv[3],Number(process.argv[4]),process.argv[5],process.argv[6]==='--negative-controls');
   console.log(JSON.stringify({headRole:a.headRole,positivePlanned:a.positivePlanned,positiveMeasured:a.positiveMeasured,failure:a.failure,localRpcRequests:a.localRpcRequests,rows:a.rows.map(r=>({rowId:r.rowId,status:r.status,cycle:r.cycle,gasUsed:r.gasUsed,localExecutionGasProductWei:r.localExecutionGasProductWei,reason:r.reason,snapshotReverted:r.snapshotReverted}))},null,2));if(a.failure)process.exitCode=1;
  }
 }catch(e){console.error('Local historical fork benchmark unavailable: '+safeReason(e));process.exitCode=1;}
}
