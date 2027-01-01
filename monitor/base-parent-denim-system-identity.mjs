// Fixed historical Base Denim system-predeploy identity and deposit inputs. No arbitrary address, RPC transport, or settlement admission.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256,concat,toBeHex,getCreateAddress,encodeRlp,toUtf8Bytes} from 'ethers';
import {readVerifiedEvidence as replayParent} from './base-first-v3-prefix-state-runner.mjs';
import {readVerifiedEvidence as replayCensus} from './base-fixed-receipt-census-runner.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
export const PREFIX='base-2027-01-01-parent-denim-system-identity-';
export const START='2027-01-01T02:15:00.000Z',END='2027-01-01T02:45:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:35,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:240000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=structuredClone;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>eq(canonical(a),canonical(b));
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const read=n=>readFileSync(new URL(n,import.meta.url)),E='../docs/evidence/';

const BT='0x4200000000000000000000000000000000000030',BT_IMPL='0xc0d3c0d3c0d3c0d3c0d3c0d3c0d3c0d3c0d30030';
const L1='0x4200000000000000000000000000000000000015',L1_IMPL='0x3ba4007f5c922fbb33c454b41ea7a1f11e83df2c';
const BASE_FEE='0x4200000000000000000000000000000000000019',L1_FEE='0x420000000000000000000000000000000000001a',OP_FEE='0x420000000000000000000000000000000000001b',COINBASE='0x0000000000000000000000000000000000000000';
const ADMIN='0x4200000000000000000000000000000000000018',SENDER='0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001';
const SLOT_IMPL='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',SLOT_ADMIN='0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103';
ok(SLOT_IMPL===toBeHex(BigInt(keccak256(toUtf8Bytes('eip1967.proxy.implementation')))-1n,32)&&SLOT_ADMIN===toBeHex(BigInt(keccak256(toUtf8Bytes('eip1967.proxy.admin')))-1n,32),'eip1967_slots');
ok(getCreateAddress({from:'0x4210000000000000000000000000000000000006',nonce:0}).toLowerCase()===L1_IMPL,'jovian_impl_derivation');
const H={number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980',stateRoot:'0x4196fea29ff05244c6cd198f626b0bf58c2876dd82256072133cc7e40184750b'};
const ANCHOR={blockHash:H.hash,requireCanonical:true},TX_TIME=1798676110,EXPECTED_PHASE=600;
const EVENT='0x262870fd925eddbf72fb91426f0260b807b37f4ad3bffd070bc330290888eaa1',EXPECTED_NONCE='0x609bbec';
const WITNESSES={
 parent:{prefix:'base-2027-01-01-first-v3-prefix-state-',manifest:'a27c5a37a26af3885e3f4abf391bf64be9baaaac33392e2639bbf0de7a2733d0',rg:'5d9850e83d3f5ed683ceab80b781a86f47181d094b04aec0c3c86520b7a92d02',rr:'c25a4891f4097a0aad7421b166a1e422f177206950e1604b4fdd50ec758a4690',jg:'aeb698a92eb38ba14c0aaa47c7fa9dd174f52ee80ea5e1817d06c3eab3741466',jr:'c38ffec519b396af85d9d956540b2f3f0b835d16570d969bd1a9ab9065badd24'},
 census:{prefix:'base-2026-12-31-fixed-receipt-census-',manifest:'9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5',rg:'dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d',rr:'9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487',jg:'d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23',jr:'38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232'}
};
const SOURCE_PATH=E+PREFIX+'public-source-pins.json';
const SOURCE_SHA='edf86ea076cd3f5c5cb38a7efd2ccd5ade75c84593aba26b2d5c0e0aa8aba638';
const PROXY_HASH='0x1f958654ab06a152993e7a0ae7b6dbb0d4b19265cc9337b8789fe1353bd9dc35';
const BT_HASH='0x9c4c8a497a69d0b8f2ba67be0bee7a1373186055978c3be6ec3068e0ec27f32a';
const L1_HASH='0x5f885ca815d2cf27a203123e50b8ae204fdca910b6995d90b2d7700cbb9240d1';
const codePin=x=>{ok(typeof x==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(x),'invalid_code');const b=Buffer.from(x.slice(2),'hex');return {bytes:b.length,sha256:sha(b),keccak:keccak256(x)};};
const uint=x=>{ok(typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(x),'invalid_quantity');return BigInt(x);};
const exactWord=x=>{ok(typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x),'invalid_storage_word');return x.toLowerCase();};
const addressWord=x=>'0x'+'0'.repeat(24)+x.slice(2);
let prior;
export function verifyPrior(){
 const s=read(SOURCE_PATH);ok(sha(s)===SOURCE_SHA,'public_source_pin_changed');const source=JSON.parse(s);
 ok(source.expected.proxyKeccak===PROXY_HASH&&source.expected.baseTimeImplKeccak===BT_HASH&&source.expected.l1BlockImplKeccak===L1_HASH&&source.expected.defaultLocalCoinbase===COINBASE&&source.expected.zeroBeneficiaryNoGenesisAllocation===true&&eq(source.expected.baseGenesisProxyAddresses,[L1,BT,BASE_FEE,L1_FEE,OP_FEE])&&source.expected.baseGenesisGitBlobSHA1==='29b31ae3b852ad6bbf9aade8c046cd5222ee1ad4','public_source_pin_scope');
 for(const w of Object.values(WITNESSES))for(const [name,h] of [['manifest.json',w.manifest],['result.json.gz',w.rg],['journal.jsonl.gz',w.jg]])ok(sha(read(E+w.prefix+name))===h,'prior_archive_changed');
 if(!prior){
  const load=(w,fn)=>fn(new URL(E+w.prefix+'result.json.gz',import.meta.url),w.rg,w.rr,new URL(E+w.prefix+'journal.jsonl.gz',import.meta.url),w.jg,w.jr);
  const p=load(WITNESSES.parent,replayParent),c=load(WITNESSES.census,replayCensus);
  ok(p.fixture===false&&p.requests===19&&p.failure===null&&p.projection.actualHistoricalEndpointGetterEvidence===true&&c.requests===31&&c.failure===null&&c.projection.completeReceiptCensus===true,'prior_scope');
  const h=p.journal.find(r=>r.role==='parent_pre')?.result,post=p.journal.find(r=>r.role==='parent_post')?.result,event=p.journal.find(r=>r.role==='event_pre')?.result;
  ok(h?.number===H.number&&h.hash===H.hash&&h.stateRoot===H.stateRoot&&reconstructHeaderHash(h)===H.hash&&same(h,post)&&BigInt(h.timestamp)===BigInt(TX_TIME)&&BigInt(h.timestampMs)===BigInt(TX_TIME)*1000n+600n,'prior_header');
  ok(event?.hash===EVENT&&event.parentHash===H.hash&&reconstructHeaderHash(event)===EVENT,'prior_event_header');
  const row=c.projection.rows[0],r=c.journal[2]?.result;
  ok(row?.head?.hash===EVENT&&row.receiptContentsCommitted===true&&row.receiptAndLogOrderMatched===true&&Array.isArray(r)&&r.length===49,'prior_receipts_scope');
  for(const [i,to] of [L1,BT].entries()){
    const t=r[i];ok(t.type==='0x7e'&&t.status==='0x1'&&t.transactionIndex===toBeHex(i).replace(/^0x0(?=.)/,'0x')&&t.from.toLowerCase()===SENDER&&t.to.toLowerCase()===to&&t.depositReceiptVersion==='0x1'&&BigInt(t.depositNonce)===BigInt(EXPECTED_NONCE)+BigInt(i),'prior_deposit_nonce');
  }
  prior={header:h,source};
 }
 return clone(prior);
}
const reqs=[];
function add(role,method,params){reqs.push({id:reqs.length+1,role,method,params});}
const rawSlot=n=>toBeHex(n,32);
function state(role,address,slot){add(role,'eth_getStorageAt',[address,slot,ANCHOR]);}
function code(role,address){add(role,'eth_getCode',[address,ANCHOR]);}
add('chain','eth_chainId',[]);
add('pre_header','eth_getBlockByNumber',[H.number,false]);
for(const [prefix,address,impl] of [['base_time',BT,BT_IMPL],['l1_block',L1,L1_IMPL]]){
 code(prefix+'_proxy_code',address);
 state(prefix+'_admin_slot',address,SLOT_ADMIN);
 state(prefix+'_implementation_slot',address,SLOT_IMPL);
 code(prefix+'_bound_code',impl);
}
for(const n of [0,1,2,3,4,5,7,8])state('l1_word_'+n,L1,rawSlot(n));
state('base_time_word_0',BT,rawSlot(0));
add('system_sender_nonce','eth_getTransactionCount',[SENDER,ANCHOR]);
add('system_sender_balance','eth_getBalance',[SENDER,ANCHOR]);
code('system_sender_code',SENDER);
for(const [name,address] of [['base_fee_vault',BASE_FEE],['l1_fee_vault',L1_FEE],['operator_fee_vault',OP_FEE],['local_beneficiary',COINBASE]]){
 code(name+'_code',address);
 add(name+'_nonce','eth_getTransactionCount',[address,ANCHOR]);
 add(name+'_balance','eth_getBalance',[address,ANCHOR]);
}
add('post_header','eth_getBlockByNumber',[H.number,false]);
ok(reqs.length===35,'fixed_scope_refused');
const FALSE_FLAGS=Object.freeze({transactionPrestateVerified:false,fullStateVerified:false,storageProofVerified:false,systemDepositsExecuted:false,localFeeAccountingExecuted:false,actualSystemDepositIdentityVerified:false,settlementVerified:false,executionAdmitted:false,allInProfitVerified:false,profitDetermined:false,currentVerified:false,candidateEligible:false,executable:false});
export function buildManifest(){
 const p=verifyPrior();
 return {schemaVersion:1,profile:'first_candidate_parent_denim_system_predeploy_identity_and_fee_accounts_v2',purpose:'Fixed historical parent BaseTime and Jovian L1Block proxy/implementation binding, native fee account identities and source-defined system deposit inputs; separate prerequisite, not local execution.',chainId:8453,provider:'alchemy_base_mainnet_api_key',startUtc:START,endUtc:END,limits:clone(LIMITS),parent:clone(H),priorParentHeaderSHA256:sha(bytes(canonical(p.header))),priorArchives:clone(WITNESSES),sourcePins:Object.fromEntries(['./base-parent-denim-system-identity.mjs','./base-parent-denim-system-identity-runner.mjs','./header-log-bloom.mjs','./base-first-v3-prefix-state-runner.mjs','./base-fixed-receipt-census-runner.mjs','../package-lock.json',SOURCE_PATH].map(f=>[f,sha(read(f))])),addresses:{baseTime:BT,baseTimeImplementation:BT_IMPL,l1Block:L1,l1BlockImplementation:L1_IMPL,proxyAdmin:ADMIN,systemDepositor:SENDER,baseFeeVault:BASE_FEE,l1FeeVault:L1_FEE,operatorFeeVault:OP_FEE,localDefaultBeneficiary:COINBASE},expectedHashes:{proxy:PROXY_HASH,baseTimeImplementation:BT_HASH,l1BlockImplementation:L1_HASH},expectedHistoricalPhaseFromPriorUncommittedTimestampMs:EXPECTED_PHASE,expectedSenderNonceFromPriorCommittedNextBlockDepositNonce:EXPECTED_NONCE,requests:clone(reqs),policy:'Exactly 35 fixed origins (supersedes unattempted 23-origin manifest); every mismatch terminal, no substitution/fallback. State reads fixed canonical parent. Fixed expected implementation slot equality gates bound code. No local or upstream writes. Final exact header and all observations required for source-conditional generated local deposit descriptions.',...FALSE_FLAGS};
}
const errors=new Set(['wrong_chain','header_identity_mismatch','header_reconstruction_mismatch','implementation_slot_mismatch','admin_slot_invalid','invalid_code','invalid_quantity','invalid_storage_word','runtime_mismatch','parent_word_invalid','sender_nonce_mismatch','sender_code_nonempty','beneficiary_nonce_nonzero','fee_vault_nonce_invalid','system_state_invalid','fixed_scope_refused','start_window_closed','transport_time_budget','transport_error','response_too_large','response_read_error','invalid_utf8','credential_echo_refused','malformed_json','provider_rpc_error','transport_failed','fixed_acquisition_incomplete','journal_archive_budget']);
const safe=x=>typeof x==='string'&&(errors.has(x)||/^http_[1-5][0-9]{2}$/.test(x));
export function classifyRpcEnvelope(v,s){ok(shape(v,['jsonrpc','id','result'])&&v.jsonrpc==='2.0'&&v.id===s.id,'provider_rpc_error');return {kind:'result',result:v.result};}
export function normalizeJournalEntry(s,r,startedAt,finishedAt){
 ok(shape(r,['kind','result'])&&r.kind==='result','provider_rpc_error');const t=JSON.stringify(r.result);ok(typeof t==='string','provider_rpc_error');ok(Buffer.byteLength(t)<=LIMITS.maxResponseBytes,'response_too_large');return {id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt,finishedAt,result:r.result};
}

function validate(s,raw){
 if(s.role==='chain'){ok(raw==='0x2105','wrong_chain');return {chainId:8453};}
 if(s.method==='eth_getBlockByNumber'){ok(raw?.number===H.number&&raw.hash===H.hash&&raw.stateRoot===H.stateRoot&&same(raw,prior.header),'header_identity_mismatch');let hash;try{hash=reconstructHeaderHash(raw)}catch{throw Error('header_reconstruction_mismatch')}ok(hash===H.hash,'header_reconstruction_mismatch');return {hash};}
 if(s.role==='system_sender_code'||s.role==='local_beneficiary_code'){ok(raw==='0x','sender_code_nonempty');return {code:'0x'};}
 if(s.role==='local_beneficiary_nonce'){ok(uint(raw)===0n,'beneficiary_nonce_nonzero');return {nonce:'0'};}
 if(s.role==='local_beneficiary_balance'||/^(base|l1|operator)_fee_vault_balance$/.test(s.role))return {balanceWei:String(uint(raw))};
 if(/^(base|l1|operator)_fee_vault_nonce$/.test(s.role)){const n=uint(raw);ok(n<(1n<<64n),'fee_vault_nonce_invalid');return {nonce:String(n)};}
 if(/^(base|l1|operator)_fee_vault_code$/.test(s.role)){const got=codePin(raw),pin=prior.source.expected.proxyRuntime;ok(got.keccak===PROXY_HASH&&got.bytes===pin.bytes&&got.sha256===pin.sha256,'runtime_mismatch');return got;}
 if(s.role==='system_sender_nonce'){ok(uint(raw)===BigInt(EXPECTED_NONCE),'sender_nonce_mismatch');return {nonce:String(uint(raw))};}
 if(s.role==='system_sender_balance')return {balanceWei:String(uint(raw))};
 if(s.role.endsWith('_admin_slot')){ok(exactWord(raw)===addressWord(ADMIN),'admin_slot_invalid');return {address:ADMIN,word:exactWord(raw)};}
 if(s.role.endsWith('_implementation_slot')){const expected=s.role.startsWith('base_time')?BT_IMPL:L1_IMPL;ok(exactWord(raw)===addressWord(expected),'implementation_slot_mismatch');return {address:expected,word:exactWord(raw)};}
 if(s.role.endsWith('_proxy_code')||s.role.endsWith('_bound_code')){
  const expected=s.role.endsWith('_proxy_code')?PROXY_HASH:s.role.startsWith('base_time')?BT_HASH:L1_HASH,got=codePin(raw);
  const pin=s.role.endsWith('_proxy_code')?prior.source.expected.proxyRuntime:s.role.startsWith('base_time')?prior.source.expected.baseTimeRuntime:prior.source.expected.l1BlockRuntime;
  ok(got.keccak===expected&&got.bytes===pin.bytes&&got.sha256===pin.sha256,'runtime_mismatch');return got;
 }
 const w=exactWord(raw),v=BigInt(w),b=Buffer.from(w.slice(2),'hex'),n=s.role;
 if(n==='base_time_word_0')ok(v===600n,'parent_word_invalid');
 else if(n==='l1_word_0')ok(b.subarray(0,16).every(x=>x===0)&&b.readBigUInt64BE(24)>0n&&b.readBigUInt64BE(16)>0n&&b.readBigUInt64BE(16)<=BigInt(TX_TIME),'parent_word_invalid');
 else if(n==='l1_word_1')ok(v>0n&&v<(1n<<64n),'parent_word_invalid');
 else if(n==='l1_word_2')ok(v>0n,'parent_word_invalid');
 else if(n==='l1_word_3')ok(b.subarray(0,16).every(x=>x===0)&&b.readBigUInt64BE(24)<=(1n<<64n)-3n&&(b.readUInt32BE(16)>0||b.readUInt32BE(20)>0),'parent_word_invalid');
 else if(n==='l1_word_4')ok(b.subarray(0,12).every(x=>x===0)&&v>0n,'parent_word_invalid');
 else if(n==='l1_word_7')ok(v<(1n<<128n),'parent_word_invalid');
 else if(n==='l1_word_8')ok(b.subarray(0,18).every(x=>x===0)&&b.readUInt16BE(18)>0,'parent_word_invalid');
 else ok(n==='l1_word_5','fixed_scope_refused');
 return {word:w};
}
const padded=(x,n)=>toBeHex(x,n);
function decodeAndDescribe(rows){
 const word=n=>rows['l1_word_'+n].word,buf=n=>Buffer.from(word(n).slice(2),'hex');
 const w0=buf(0),w3=buf(3),w8=buf(8),sequence=w3.readBigUInt64BE(24),senderNonce=BigInt(rows.system_sender_nonce.nonce);
 const fields={l1Number:String(w0.readBigUInt64BE(24)),l1Timestamp:String(w0.readBigUInt64BE(16)),l1Hash:word(2),l1BaseFee:String(BigInt(word(1))),blobBaseFee:String(BigInt(word(7))),baseFeeScalar:w3.readUInt32BE(16),blobBaseFeeScalar:w3.readUInt32BE(20),sequence:String(sequence),batcher:word(4),operatorScalar:w8.readUInt32BE(20),operatorConstant:String(w8.readBigUInt64BE(24)),daFootprintGasScalar:w8.readUInt16BE(18),legacyOverheadWord:word(5)};
 const hashDomain=(domain,inner)=>keccak256(concat([padded(domain,32),keccak256(inner)]));
 const zero='0x',gas='0x0f4240',make=(role,to,sourceHash,data,index,nonce)=>({role,type:'0x7e',from:SENDER,to,sourceHash,mint:'0x0',value:'0x0',gas:'0xf4240',isSystemTx:false,input:data,transactionIndex:index,expectedPreDepositNonce:String(nonce),expectedReceiptVersion:1,conditionalTransactionHash:keccak256(concat(['0x7e',encodeRlp([sourceHash,SENDER,to,zero,zero,gas,zero,data])])),expectedNativeBalanceChangeWei:'0',expectedNonceIncrement:1,executed:false});
 const generated=[1,2].map(j=>{
  const number=Number(BigInt(H.number))+j,seq=sequence+BigInt(j),phase=(EXPECTED_PHASE+j*200)%1000,time=TX_TIME+Math.floor((EXPECTED_PHASE+j*200)/1000);
  const data=concat(['0x3db6be2b',padded(fields.baseFeeScalar,4),padded(fields.blobBaseFeeScalar,4),padded(seq,8),padded(BigInt(fields.l1Timestamp),8),padded(BigInt(fields.l1Number),8),word(1),word(7),word(2),word(4),padded(fields.operatorScalar,4),padded(BigInt(fields.operatorConstant),8),padded(fields.daFootprintGasScalar,2)]);
  ok(data.length===2+178*2,'system_state_invalid');
  const btData=concat(['0x86bdf394',padded(phase,32)]),nonce=senderNonce+2n*BigInt(j-1);
  return {blockNumber:number,localExpectedTimestampSeconds:time,localExpectedMillisPart:phase,expectedL1Sequence:String(seq),transactions:[make('l1_info',L1,hashDomain(1,concat([word(2),padded(seq,32)])),data,0,nonce),make('base_time',BT,hashDomain(3,padded(number,32)),btData,1,nonce+1n)],expectedSystemSenderNonceAfter:String(nonce+2n),expectedSystemSenderNativeBalanceWei:rows.system_sender_balance.balanceWei,localExecutionVerified:false};
 });
 const feeAccounts=Object.fromEntries([['base_fee_vault',BASE_FEE],['l1_fee_vault',L1_FEE],['operator_fee_vault',OP_FEE],['local_beneficiary',COINBASE]].map(([role,address])=>[role,{address,codeIdentity:rows[role+'_code'],...rows[role+'_nonce'],...rows[role+'_balance'],feeCreditObserved:false}]));
 return {l1Fields:fields,generatedConditionalDeposits:generated,feeAccounts,localBeneficiarySourceExpected:COINBASE,localFeeAccountingExecuted:false,notice:'Source-derived envelopes from fixed parent observations only, never signed or sent. Anvil may generate these during separately reviewed local execution; hash and state effects must be checked then. Local block times are proposed 200ms advancement, not actual chain replay.'};
}
export function validateIdentityResult(id,raw){verifyPrior();const s=reqs[id-1];ok(s?.id===id,'fixed_scope_refused');return validate(s,raw);}
function reduce(j,startedAt,finishedAt,final){
 ok(Array.isArray(j)&&j.length<=35,'journal_scope');
 ok(date(startedAt)&&date(finishedAt)&&Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END)&&Date.parse(finishedAt)>=Date.parse(startedAt),'archive_timing');
 const rows={};let failure=null,prev=null;
 for(let i=0;i<j.length;i++){
 const r=j[i],s=reqs[i],st=Date.parse(r.startedAt),en=Date.parse(r.finishedAt),fields=['result','error'].filter(k=>Object.hasOwn(r,k));
 ok(!failure&&fields.length===1&&shape(r,['id','role','method','params','startedAt','finishedAt',fields[0]])&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params),'journal_scope');
 ok(date(r.startedAt)&&date(r.finishedAt)&&en>=st&&st>=Date.parse(startedAt)&&en<=Date.parse(finishedAt)&&st<Date.parse(END)&&(prev===null||st-prev>=LIMITS.minPaceMs)&&st-Date.parse(startedAt)<LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs+2000,'journal_timing');
 prev=en;if(fields[0]==='error'){ok(safe(r.error),'journal_error');failure={id:s.id,role:s.role,reason:r.error};continue;}
 ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-st<=LIMITS.timeoutMs,'journal_success_time_budget');ok(Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_response_cap');
 try{rows[s.role]=validate(s,r.result);}catch(e){failure={id:s.id,role:s.role,reason:safe(e.message)?e.message:'invalid_code'};}
 }
 const full=!failure&&j.length===35&&Object.keys(rows).length===35;
 if(!full&&!failure&&journalBytes(j).length+LIMITS.maxResponseBytes+4096>LIMITS.maxJournalBytes)failure={id:j.length+1,role:reqs[j.length]?.role||'post_header',reason:'journal_archive_budget'};
 if(final&&!full&&!failure)failure={id:j.length+1,role:reqs[j.length]?.role||'post_header',reason:'fixed_acquisition_incomplete'};
 return {failure,next:!full&&!failure?clone(reqs[j.length]):null,projection:{canonicalRecheckMatched:full,plannedOrigins:35,rawRetainedOrigins:j.length,projectionRows:full?rows:null,conditionalSystemDeposits:full?decodeAndDescribe(rows):null,interpretation:'Observed fixed parent predeploy identities, raw storage, sender and native fee accounts; source-derived conditional local deposits only. No storage proof or system/local execution, settlement or profitability.'}};
}
export function nextRequest(j,startedAt,finishedAt){if(!prior)verifyPrior();return reduce(j,startedAt,finishedAt,false).next;}
function result(m,j,startedAt,finishedAt,fixture){
 ok(typeof fixture==='boolean','archive_fixture_flag_required');ok(journalBytes(j).length<=LIMITS.maxJournalBytes,'journal_archive_cap');const r=reduce(j,startedAt,finishedAt,true);
 return {schemaVersion:1,fixture,sourceType:fixture?'fixture_only_parent_denim_system_identity':'historical_parent_denim_system_identity_reference',manifestSHA256:sha(bytes(m)),parent:clone(H),startedAt,finishedAt,status:r.failure?'partial_or_unavailable':fixture?'fixture_only_identity_reference':'observed_historical_identity_reference_only',requests:j.length,failure:r.failure,projection:r.projection,journalSHA256:sha(journalBytes(j)),journal:j,...FALSE_FLAGS};
}
export async function observe(rpc,{m=buildManifest(),approvedSHA,wait=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,onJournal=()=>{},fixture=true}={}){
 const fixed=buildManifest();ok(typeof rpc==='function'&&eq(m,fixed)&&approvedSHA===sha(bytes(fixed)),'manifest_scope');m=fixed;
 const startedAt=new Date(now()).toISOString(),j=[];ok(Date.parse(startedAt)>=Date.parse(START)&&Date.parse(startedAt)<Date.parse(END),'start_window_closed');
 for(let i=0;i<35;i++){
 const s=nextRequest(j,startedAt,new Date(now()).toISOString());if(!s)break;if(i)await wait(LIMITS.paceMs);
 const t=now(),st=new Date(t).toISOString();if(t>=Date.parse(END)||t-Date.parse(startedAt)>=LIMITS.maxElapsedMs||j.length&&t-Date.parse(j.at(-1).finishedAt)<LIMITS.minPaceMs)break;
 let entry;try{const raw=await rpc({jsonrpc:'2.0',id:s.id,method:s.method,params:clone(s.params)}),en=now();ok(en<Date.parse(END)&&en-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&en-t<=LIMITS.timeoutMs,'transport_time_budget');entry=normalizeJournalEntry(s,raw,st,new Date(en).toISOString());}
 catch(e){entry={id:s.id,role:s.role,method:s.method,params:s.params,startedAt:st,finishedAt:new Date(now()).toISOString(),error:safe(e.safeCode)?e.safeCode:safe(e.message)?e.message:'transport_failed'}}
 j.push(entry);onJournal(clone(entry));
 }
 return result(m,j,startedAt,new Date(now()).toISOString(),fixture);
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');const b=result(m,j,a.startedAt,a.finishedAt,a.fixture);ok(eq(a,b),'archive_replay_mismatch');return b;
}
