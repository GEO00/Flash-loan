// Published historical exemplars: receipt/log accounting only. No trades,
// execution, net profit, participant ownership, or protocol identity inferred.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {encodeRlp,keccak256,toBeHex,id,AbiCoder} from 'ethers';
export const PREFIX='base-2026-12-31-published-arb-cases-';
export const START='2026-12-31T10:40:00.000Z',END='2026-12-31T11:15:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:45,paceMs:545,minPaceMs:535,timeoutMs:12000,maxElapsedMs:180000,maxResponseBytes:600000,maxArchiveBytes:48*1024*1024,maxJournalBytes:24*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>typeof x==='string'?x.toLowerCase():null;
const hex=(x,n)=>typeof x==='string'&&new RegExp('^0x[0-9a-f]{'+2*n+'}$','i').test(x);
const hash=x=>hex(x,32)&&!/^0x0{64}$/i.test(x);
const address=x=>hex(x,20);
const quantity=x=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(x);
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s;
const shape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),[...k].sort());
const normalized=x=>quantity(x)?String(BigInt(x)):null;
const qeq=(x,y)=>quantity(x)&&quantity(y)&&BigInt(x)===BigInt(y);
const read=n=>readFileSync(new URL(n,import.meta.url));
const FALSE_FLAGS=Object.freeze({providerCompletenessProven:false,headerConsensusIndependentlyVerified:false,transactionTrieInclusionIndependentlyVerified:false,receiptTrieInclusionIndependentlyVerified:false,sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,tokenSettlementProven:false,accountOwnershipInferred:false,authorLabelsIndependentlyValidated:false,actualProfitDetermined:false,allInCostDetermined:false,netProfitDetermined:false,quoteAttempted:false,currentVerified:false,candidateEligible:false,executable:false});
// Exact header serialization for pre-/post-Cancun and Prague formats. Only
// contiguous present fork suffixes (no opportunistic alternate hash trials).
export function reconstructPublishedHeaderHash(h){
 const b=(x,n)=>{ok(hex(x,n),'header_reconstruction_mismatch');return lower(x)};
 const q=x=>{ok(quantity(x),'header_reconstruction_mismatch');return BigInt(x)===0n?'0x':toBeHex(BigInt(x))};
 ok(h&&typeof h==='object'&&typeof h.extraData==='string'&&/^0x(?:[0-9a-f]{2}){0,256}$/i.test(h.extraData),'header_reconstruction_mismatch');
 const a=[b(h.parentHash,32),b(h.sha3Uncles,32),b(h.miner,20),b(h.stateRoot,32),b(h.transactionsRoot,32),b(h.receiptsRoot,32),b(h.logsBloom,256),q(h.difficulty),q(h.number),q(h.gasLimit),q(h.gasUsed),q(h.timestamp),lower(h.extraData),b(h.mixHash,32),b(h.nonce,8),q(h.baseFeePerGas)];
 let missing=false;
 const suffix=[['withdrawalsRoot',x=>b(x,32)],['blobGasUsed',q],['excessBlobGas',q],['parentBeaconBlockRoot',x=>b(x,32)],['requestsHash',x=>b(x,32)]];
 for(const [key,fn] of suffix){if(h[key]===null||h[key]===undefined)missing=true;else{ok(!missing,'header_reconstruction_mismatch');a.push(fn(h[key]))}}
 ok([16,17,20,21].includes(a.length),'header_reconstruction_mismatch');
 return keccak256(encodeRlp(a));
}
const TOPIC=Object.freeze({transfer:id('Transfer(address,address,uint256)'),v2:id('Swap(address,uint256,uint256,uint256,uint256,address)'),aeroBasic:id('Swap(address,address,uint256,uint256,uint256,uint256)'),v4:id('Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)'),v3:id('Swap(address,address,int256,int256,uint160,uint128,int24)'),pancake:id('Swap(address,address,int256,int256,uint160,uint128,int24,uint128,uint128)'),hydrex:id('Swap(address,address,int256,int256,uint160,uint128,int24,uint24,uint24)')});
const coder=AbiCoder.defaultAbiCoder();
function indexedAddress(x){ok(hex(x,32)&&/^0x0{24}/i.test(x),'event_layout_mismatch');return '0x'+x.slice(26).toLowerCase()}
function decodeData(types,data){ok(hex(data,types.length*32),'event_layout_mismatch');const v=coder.decode(types,data);ok(lower(coder.encode(types,v))===lower(data),'event_layout_mismatch');return [...v].map(String)}
export function classifyLog(log){
 const topics=log.topics.map(lower),data=lower(log.data),t=topics[0];
 try{
  if(t===TOPIC.transfer){
   if(topics.length===3){const [value]=decodeData(['uint256'],data);return {kind:'transfer_erc20_layout',from:indexedAddress(topics[1]),to:indexedAddress(topics[2]),rawValue:value,tokenBehaviorProven:false}}
   if(topics.length===4&&data==='0x')return {kind:'transfer_erc721_layout',from:indexedAddress(topics[1]),to:indexedAddress(topics[2]),rawTokenId:String(BigInt(topics[3])),tokenBehaviorProven:false};
   throw Error('event_layout_mismatch');
  }
  if(t===TOPIC.v2||t===TOPIC.aeroBasic){
   ok(topics.length===3,'event_layout_mismatch');
   const [amount0In,amount1In,amount0Out,amount1Out]=decodeData(['uint256','uint256','uint256','uint256'],data);
   return {kind:t===TOPIC.v2?'swap_v2_signature_layout':'swap_indexed_address_pair_uint256_signature_layout',indexedSender:indexedAddress(topics[1]),indexedRecipient:indexedAddress(topics[2]),amount0In,amount1In,amount0Out,amount1Out,venueIdentityProven:false};
  }
  if(t===TOPIC.v4){
   ok(topics.length===3,'event_layout_mismatch');
   const [amount0,amount1,sqrtPriceX96,liquidity,tick,feeRawWord]=decodeData(['int128','int128','uint160','uint128','int24','uint24'],data);
   return {kind:'swap_v4_signature_layout',indexedPoolId:topics[1],indexedSender:indexedAddress(topics[2]),amount0,amount1,sqrtPriceX96,liquidity,tick,feeRawWord,venueIdentityProven:false,effectiveFeeProven:false};
  }
  if([TOPIC.v3,TOPIC.pancake,TOPIC.hydrex].includes(t)){
   ok(topics.length===3,'event_layout_mismatch');
   const suffix=t===TOPIC.pancake?['uint128','uint128']:t===TOPIC.hydrex?['uint24','uint24']:[];
   const [amount0,amount1,sqrtPriceX96,liquidity,tick,...extra]=decodeData(['int256','int256','uint160','uint128','int24',...suffix],data);
   return {kind:t===TOPIC.v3?'swap_v3_signature_layout':t===TOPIC.pancake?'swap_extended_uint128_signature_layout':'swap_extended_uint24_signature_layout',indexedSender:indexedAddress(topics[1]),indexedRecipient:indexedAddress(topics[2]),amount0,amount1,sqrtPriceX96,liquidity,tick,extraRawWords:extra,venueIdentityProven:false,effectiveFeeProven:false};
  }
 }catch{return {kind:'recognized_topic_unclassified_layout'}}
 return {kind:'unknown_event'};
}
function bloom(values){let b=0n;for(const v of values){const x=keccak256(v).slice(2);for(let i=0;i<12;i+=4)b|=1n<<BigInt(parseInt(x.slice(i,i+4),16)&2047)}return b}
function transaction(x,c){ok(x&&lower(x.hash)===c.transactionHash&&hash(x.blockHash)&&quantity(x.blockNumber)&&BigInt(x.blockNumber)>0n&&quantity(x.transactionIndex)&&BigInt(x.transactionIndex)<100000n&&address(x.from)&&(x.to===null||address(x.to)),'transaction_mismatch');return {transactionHash:c.transactionHash,blockHash:lower(x.blockHash),blockNumber:lower(x.blockNumber),transactionIndex:lower(x.transactionIndex),outerFrom:lower(x.from),outerTo:lower(x.to)}}
function receipt(r,t){
 ok(r&&lower(r.transactionHash)===t.transactionHash&&lower(r.blockHash)===t.blockHash&&qeq(r.blockNumber,t.blockNumber)&&qeq(r.transactionIndex,t.transactionIndex)&&quantity(r.status)&&[0n,1n].includes(BigInt(r.status))&&quantity(r.gasUsed)&&quantity(r.effectiveGasPrice)&&hex(r.logsBloom,256)&&Array.isArray(r.logs)&&r.logs.length<=8192,'receipt_mismatch');
 for(const k of ['from','to'])if(Object.hasOwn(r,k))ok(lower(r[k])===t[k==='from'?'outerFrom':'outerTo'],'receipt_mismatch');
 let previous=-1n,mask=0n;const logs=r.logs.map(l=>{
  ok(l&&address(l.address)&&lower(l.transactionHash)===t.transactionHash&&lower(l.blockHash)===t.blockHash&&qeq(l.blockNumber,t.blockNumber)&&qeq(l.transactionIndex,t.transactionIndex)&&quantity(l.logIndex)&&BigInt(l.logIndex)>previous&&(!Object.hasOwn(l,'removed')||l.removed===false)&&Array.isArray(l.topics)&&l.topics.length<=4&&l.topics.every(x=>hex(x,32))&&typeof l.data==='string'&&/^0x(?:[0-9a-f]{2})*$/i.test(l.data),'receipt_log_mismatch');
  previous=BigInt(l.logIndex);mask|=bloom([l.address,...l.topics]);
  return {address:lower(l.address),logIndex:String(previous),topics:l.topics.map(lower),data:lower(l.data),classification:classifyLog(l)};
 });
 ok(BigInt(r.status)!==0n||logs.length===0,'receipt_mismatch');
 ok(mask===BigInt(r.logsBloom),'receipt_bloom_mismatch');
 const optional={};for(const key of ['l1Fee','l1GasUsed','l1GasPrice','operatorFee','operatorFeeScalar','operatorFeeConstant']){const v=r[key];ok(v===undefined||v===null||quantity(v),'receipt_fee_field_malformed');optional[key]=v===undefined||v===null?null:normalized(v)}
 return {...t,status:normalized(r.status),gasUsed:normalized(r.gasUsed),effectiveGasPrice:normalized(r.effectiveGasPrice),executionGasProductWei:String(BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice)),observedReceiptFeeFields:optional,logsBloom:lower(r.logsBloom),logs};
}
function header(h,g){
 ok(h&&lower(h.hash)===g.blockHash&&qeq(h.number,g.blockNumber)&&hash(h.parentHash)&&quantity(h.timestamp)&&Array.isArray(h.transactions)&&h.transactions.length<=100000&&h.transactions.every(hash)&&new Set(h.transactions.map(lower)).size===h.transactions.length,'header_mismatch');
 ok(reconstructPublishedHeaderHash(h)===g.blockHash,'header_reconstruction_mismatch');
 for(const r of g.receipts){ok(lower(h.transactions[Number(BigInt(r.transactionIndex))])===r.transactionHash,'header_transaction_mismatch');ok((BigInt(h.logsBloom)&BigInt(r.logsBloom))===BigInt(r.logsBloom),'header_bloom_mismatch')}
 return {blockHash:g.blockHash,blockNumber:g.blockNumber,parentHash:lower(h.parentHash),timestampSeconds:normalized(h.timestamp),headerHashReconstructed:true,transactionHashes:h.transactions.map(lower)};
}
const ABI_REFERENCE_PINS=Object.freeze({
 './v3-shock-receipt-transfer-parity.mjs':'6243f6edbd3084ac489c7d4d5572fae0298f6b5ea5f5865dbf588b4827c64c4e',
 './aero-token-pool-activity.mjs':'d07cf6aa3cadf3626a4ff0134176b53beb1302b343efad454ffd3e98e52e33e8',
 './hydrex-pool-activity.mjs':'f77a88e8ecba2b63e7528acdcde25723de9de0dc41b1d61c885f777fd4fffd63',
 './v4-event-decoder.mjs':'025a4f2ba22a2ff6da5538159fbf35084967b7d03d629dfc977b6fa6474175e0',
 '../docs/V3_SHOCK_SOURCE_PROVENANCE.md':'8f7f080b9fa0d39ccf6dd303ea1deb5e04ed80bb0533e398187e179869ff864c'
});
const SOURCE='../docs/evidence/BASE_ARBITRAGE_CASE_SOURCE_REFERENCE.json',SOURCE_SHA='a30fd1e37737558f45b47ee0ecf3ca6eebf31b830b6a4f5ca265254276383282';
function witness(){
 const raw=read(SOURCE);ok(sha(raw)===SOURCE_SHA,'source_reference_changed');
 const w=JSON.parse(raw),cases=w.groups.flatMap(g=>g.cases.map(c=>({...c,groupId:g.groupId,publication:g.publication})));
 ok(w.schemaVersion===1&&w.chainId===8453&&w.groups.length===2&&w.groups[0].cases.length===9&&w.groups[1].cases.length===2&&cases.every(c=>c.chainId===8453&&hash(c.transactionHash)&&c.transactionHash===lower(c.transactionHash))&&new Set(cases.map(c=>c.transactionHash)).size===11,'source_scope_changed');return cases;
}
const initial=cases=>[{role:'chain',method:'eth_chainId',params:[]},...cases.flatMap(c=>[{role:'tx',method:'eth_getTransactionByHash',params:[c.transactionHash]},{role:'receipt',method:'eth_getTransactionReceipt',params:[c.transactionHash]}])].map((s,i)=>({id:i+1,...s}));
export function buildManifest(){
 const cases=witness();for(const [p,d] of Object.entries(ABI_REFERENCE_PINS))ok(sha(read(p))===d,'abi_reference_changed');
 return {schemaVersion:1,profile:'base_published_arb_cases_v1',source:{witnessPath:SOURCE,witnessSHA256:SOURCE_SHA,abiLayoutReferenceSHA256:{...ABI_REFERENCE_PINS},observerSHA256:sha(read('./base-published-arb-cases.mjs')),runnerSHA256:sha(read('./base-published-arb-cases-runner.mjs'))},chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:{...LIMITS},cases,requests:initial(cases),dynamicHeaderRule:'After all 11 exact pairs reconcile, first-occurrence unique block numbers, all header_pre then all header_post; exact reconstructed hashes from tx+receipt pairs required; no additional query.',policy:'Preserve citation labels separately from raw logs. Signature/layout interpretation only; no protocol identity, token behavior, settlement, ownership, fee prediction, net profit or execution. Entire public projection withheld absent all terminal headers.',...FALSE_FLAGS};
}
const reasons=new Set(['wrong_chain','transaction_mismatch','receipt_mismatch','receipt_log_mismatch','receipt_bloom_mismatch','receipt_fee_field_malformed','transaction_block_conflict','header_mismatch','header_reconstruction_mismatch','header_transaction_mismatch','header_bloom_mismatch','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget','transport_scope_refused','private_scope_refused']);
const safeCode=x=>typeof x==='string'&&(reasons.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result}}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const x=JSON.stringify(r.result);ok(typeof x==='string','provider_rpc_error');ok(Buffer.byteLength(x)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:s.params,startedAt,finishedAt,result:r.result}}
function specAt(index,staticRequests,groups,receiptCount){
 if(index<staticRequests.length)return staticRequests[index];
 if(receiptCount!==11)return null;
 const n=index-staticRequests.length,count=groups.length;if(n>=count*2)return null;
 return {id:index+1,role:n<count?'header_pre':'header_post',method:'eth_getBlockByNumber',params:[groups[n%count].blockNumber,false]};
}
function addGroup(groups,r){
 let g=groups.find(x=>qeq(x.blockNumber,r.blockNumber));
 if(!g){ok(!groups.some(x=>x.blockHash===r.blockHash),'transaction_block_conflict');g={blockHash:r.blockHash,blockNumber:r.blockNumber,receipts:[],pre:null,post:null};groups.push(g)}
 ok(g.blockHash===r.blockHash&&!g.receipts.some(x=>qeq(x.transactionIndex,r.transactionIndex)),'transaction_block_conflict');
 const known=new Set(g.receipts.flatMap(x=>x.logs.map(l=>l.logIndex)));ok(!r.logs.some(l=>known.has(l.logIndex)),'receipt_log_mismatch');g.receipts.push(r);
}
function project(j,startedAt,finishedAt,final){
 const cases=witness(),requests=initial(cases),groups=[],txs=[],receipts=[];
 ok(Array.isArray(j)&&j.length<=LIMITS.maxOriginReads,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 let failure=null,prev=null;const gates={chainMatched:false,transactionsMatched:0,receiptsMatched:0,uniqueBlocks:0,preHeadersMatched:0,postHeadersMatched:0,allHeadersReconciled:false};
 for(let i=0;i<j.length;i++){
  const r=j[i],s=specAt(i,requests,groups,receipts.length),st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
  ok(!failure&&s&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
  ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');prev=en;
  if(fields[0]==='error'){ok(safeCode(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue}
  ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');
  ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
  try{
   if(s.role==='chain'){ok(r.result==='0x2105','wrong_chain');gates.chainMatched=true}
   else if(s.role==='tx'){const k=Math.floor((i-1)/2);txs[k]=transaction(r.result,cases[k]);gates.transactionsMatched++}
   else if(s.role==='receipt'){const k=Math.floor((i-1)/2),x=receipt(r.result,txs[k]);addGroup(groups,x);receipts.push(x);gates.receiptsMatched++;gates.uniqueBlocks=groups.length}
   else{const g=groups.find(x=>qeq(x.blockNumber,s.params[0]));ok(g,'fixed_scope_refused');const h=header(r.result,g);
    if(s.role==='header_pre'){g.pre=h;gates.preHeadersMatched++}
    else{ok(eq(g.pre,h),'header_mismatch');g.post=h;gates.postHeadersMatched++}
   }
  }catch(e){failure={id:s.id,role:s.role,reason:safeCode(e.message)?e.message:'fixed_scope_refused'}}
 }
 const complete=!failure&&gates.chainMatched&&gates.receiptsMatched===11&&groups.length>0&&gates.preHeadersMatched===groups.length&&gates.postHeadersMatched===groups.length&&j.length===23+2*groups.length;
 gates.allHeadersReconciled=complete;
 let remaining=!complete&&!failure?specAt(j.length,requests,groups,receipts.length):null;
 if(remaining&&journalBytes(j).length+LIMITS.maxResponseBytes+2048>LIMITS.maxJournalBytes){failure={id:remaining.id,role:remaining.role,reason:'journal_archive_budget'};remaining=null}
 if(final&&remaining&&!failure){failure={id:remaining.id,role:remaining.role,reason:'fixed_acquisition_incomplete'};remaining=null}
 const projection=complete?{allHeadersReconciled:true,caseCount:11,uniqueBlocks:groups.length,caseRows:cases.map((c,i)=>{
  const r=receipts[i],g=groups.find(x=>x.blockHash===r.blockHash),counts={};for(const l of r.logs)counts[l.classification.kind]=(counts[l.classification.kind]||0)+1;
  return {publishedCase:c,receipt:r,rawLogCounts:counts,blockTimestampSeconds:g.pre.timestampSeconds,headerHashReconstructed:true,headerRecheckMatched:true,interpretation:'Raw signature/layout counts only. No proof of token swaps, author label, net gain, or account ownership.'};
 }),blocks:groups.map(g=>({blockHash:g.blockHash,blockNumber:g.blockNumber,parentHash:g.pre.parentHash,timestampSeconds:g.pre.timestampSeconds,headerHashReconstructed:true,prePostMatched:true,scopedTransactions:g.receipts.map(r=>r.transactionHash)}))}:null;
 return {failure,gates,next:remaining,projection};
}
export function projectJournal(j,startedAt,finishedAt,final=true){return project(j,startedAt,finishedAt,final)}
export function nextRequest(j,startedAt,finishedAt){return project(j,startedAt,finishedAt,false).next}
function result(m,j,startedAt,finishedAt,fixture=false){
 ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=project(j,startedAt,finishedAt,true);
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_base_published_arb_cases',manifestSHA256:sha(bytes(m)),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':'observed_published_case_receipts_only',requests:j.length,failure:r.failure,gates:r.gates,projection:r.projection?{...r.projection,fixture}:null,projectionWithheldWithoutAllHeaders:!r.gates.allHeadersReconciled,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=false}={}){
 const fixed=buildManifest();ok(typeof fixture==='boolean'&&typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<LIMITS.maxOriginReads;i++){
  const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;
  if(i)await wait(LIMITS.paceMs);
  const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
  let entry;try{
   const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:structuredClone(s.params)}),en=now();
   ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');
   entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());
  }catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safeCode(e.safeCode)?e.safeCode:safeCode(e.message)?e.message:'transport_failed'}}
  j.push(entry);onJournal(structuredClone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 ok(['historical_base_published_arb_cases','synthetic_transport_fixture'].includes(a.sourceType),'archive_source_type');const b=result(m,j,a.startedAt,a.finishedAt,a.sourceType==='synthetic_transport_fixture');ok(eq(a,b),'archive_replay_mismatch');return b;
}
