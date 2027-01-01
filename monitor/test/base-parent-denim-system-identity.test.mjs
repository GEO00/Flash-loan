import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {toBeHex} from 'ethers';
import {buildManifest,observe,bytes,sha,nextRequest,normalizeJournalEntry,verifyPrior,validateIdentityResult,START,END,LIMITS} from '../base-parent-denim-system-identity.mjs';
import {mockTransport,validateIdentityScope} from '../base-parent-denim-system-identity-runner.mjs';
const m=buildManifest(),approvedSHA=sha(bytes(m)),start=Date.parse(START),parent=verifyPrior().header;
const word=x=>toBeHex(x,32),addr=x=>word(BigInt(x));
const fixed=()=>({m,approvedSHA,now:()=>start,wait:async()=>{}});
function fakeClock(){let t=start;return {now:()=>t,wait:async ms=>{t+=ms;}}}
const envelope=result=>({kind:'result',result});
test('fixed 35-origin scope, exact EIP1898 storage and fixed code identities',()=>{
 assert.equal(validateIdentityScope(m),true);assert.equal(m.requests.length,35);assert.deepEqual(m.limits,LIMITS);
 assert.equal(m.startUtc,START);assert.equal(m.endUtc,END);assert.equal(m.addresses.systemDepositor.length,42);
 assert.deepEqual(m.requests[0],{id:1,role:'chain',method:'eth_chainId',params:[]});
 for(const r of m.requests.slice(2,-1))assert.deepEqual(r.params.at(-1),{blockHash:m.parent.hash,requireCanonical:true});
 assert.deepEqual(m.requests[10].params,[m.addresses.l1Block,word(0),{blockHash:m.parent.hash,requireCanonical:true}]);
 for(const [r,a] of [[5,'baseTimeImplementation'],[9,'l1BlockImplementation']])assert.equal(m.requests[r].params[0],m.addresses[a]);
 for(const [i,k] of [[22,'baseFeeVault'],[25,'l1FeeVault'],[28,'operatorFeeVault'],[31,'localDefaultBeneficiary']])assert.deepEqual(m.requests.slice(i,i+3).map(x=>[x.method,x.params[0]]),[['eth_getCode',m.addresses[k]],['eth_getTransactionCount',m.addresses[k]],['eth_getBalance',m.addresses[k]]]);
 assert.equal(m.expectedHashes.proxy,'0x1f958654ab06a152993e7a0ae7b6dbb0d4b19265cc9337b8789fe1353bd9dc35');
 const forged=structuredClone(m);forged.requests[5].params[0]=m.addresses.systemDepositor;assert.equal(validateIdentityScope(forged),false);
});
test('terminal mismatch on chain and exact parent header identity',async()=>{
 for(const [target,value] of [[1,'0x1'],[2,{...parent,timestampMs:'0x1'}]]){
  const clock=fakeClock(),sent=[];
  const a=await observe(async r=>{sent.push(r.id);return envelope(r.id===target?value:'0x2105');},{m,approvedSHA,...clock});
  assert.equal(a.requests,target);assert.equal(a.failure.id,target);assert.equal(a.projection.conditionalSystemDeposits,null);assert.equal(a.executionAdmitted,false);assert.deepEqual(sent,Array.from({length:target},(_,i)=>i+1));
 }
});
test('fixed proxy, admin and implementation mismatches cannot advance',()=>{
 for(const id of [3,6,7,10,23,26,29])assert.throws(()=>validateIdentityResult(id,'0x6000'),/runtime_mismatch/);
 for(const id of [4,8])assert.throws(()=>validateIdentityResult(id,word(0)),/admin_slot_invalid/);
 for(const id of [5,9])assert.throws(()=>validateIdentityResult(id,word(0)),/implementation_slot_mismatch/);
 assert.equal(validateIdentityResult(5,addr(m.addresses.baseTimeImplementation)).address,m.addresses.baseTimeImplementation);
 assert.equal(validateIdentityResult(9,addr(m.addresses.l1BlockImplementation)).address,m.addresses.l1BlockImplementation);
});
test('bounded packing, explicit phase and actual next-block deposit nonce gate',()=>{
 for(const [id,value,err] of [[11,word(0),/parent_word_invalid/],[12,word(1n<<64n),/parent_word_invalid/],[14,word(0),/parent_word_invalid/],[15,word(0),/parent_word_invalid/],[17,word(1n<<128n),/parent_word_invalid/],[18,word(0),/parent_word_invalid/],[19,word(800),/parent_word_invalid/],[20,'0x0',/sender_nonce_mismatch/],[21,'0x00',/invalid_quantity/],[22,'0x6000',/sender_code_nonempty/],[24,'0x10000000000000000',/fee_vault_nonce_invalid/],[32,'0x6000',/sender_code_nonempty/],[33,'0x1',/beneficiary_nonce_nonzero/]])assert.throws(()=>validateIdentityResult(id,value),err);
 assert.equal(validateIdentityResult(19,word(600)).word,word(600));
 assert.equal(validateIdentityResult(20,m.expectedSenderNonceFromPriorCommittedNextBlockDepositNonce).nonce,'101301228');
 assert.equal(validateIdentityResult(21,'0x0').balanceWei,'0');assert.equal(validateIdentityResult(22,'0x').code,'0x');
});
test('private transport refuses unknown scope, credential echo, retries and too early requests',async()=>{
 let hits=0;const clock=fakeClock(),url='https://base-mainnet.g.alchemy.com/v2/FIXTURE_KEY_2027';
 const rpc=mockTransport(url,m,{now:clock.now,fetcher:async()=>{hits++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'FIXTURE_KEY_2027'}))}});
 const {role,...r}=m.requests[0];await assert.rejects(rpc({jsonrpc:'2.0',...r}),/credential_echo_refused/);
 await assert.rejects(rpc({jsonrpc:'2.0',...r}),/fixed_scope_refused/);assert.equal(hits,1);
 const forged=mockTransport(url,m,{now:clock.now,fetcher:async()=>{hits++;throw Error('should_not_fetch')}});
 await assert.rejects(forged({jsonrpc:'2.0',...r,params:['forged']}),/fixed_scope_refused/);assert.equal(hits,1);
});
test('offline partial journal retains actual supplied error and no positive flags',async()=>{
 const clock=fakeClock(),a=await observe(async r=>{if(r.id===1)return envelope('0x2105');throw Object.assign(Error('provider_rpc_error'),{safeCode:'provider_rpc_error'});},{m,approvedSHA,...clock});
 assert.equal(a.fixture,true);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.requests,2);assert.equal(a.journal[1].error,'provider_rpc_error');assert.equal(a.projection.projectionRows,null);
 for(const k of ['fullStateVerified','systemDepositsExecuted','settlementVerified','executionAdmitted','profitDetermined','candidateEligible','executable'])assert.equal(a[k],false);
});
const staticDir=process.env.DENIM_SYSTEM_STATIC_FIXTURE_DIR;
test('optional isolated full 35-origin static runtime fixture exercises terminal recheck and generated arithmetic', {skip:!staticDir},async()=>{
 const source=verifyPrior().source;
 const runtime=(n,skip=0)=>{const b=readFileSync(resolve(staticDir,n));assert.equal(sha(b),source.files[n].sha256);return '0x'+b.toString().trim().replace(/^0x/,'').slice(skip*2);};
 const genesis=readFileSync(resolve(staticDir,'fee-review-base-genesis.json'));assert.equal(sha(genesis),source.files['fee-review-base-genesis.json'].sha256);
 const allocations=JSON.parse(genesis).alloc,proxied=source.expected.baseGenesisProxyAddresses.map(a=>(allocations[a]||allocations[a.slice(2)]).code);assert.equal(new Set(proxied).size,1);
 const proxy=proxied[0],bt=runtime('base-time.hex'),l1=runtime('jovian-l1-block-deployment.hex',32),fallback=runtime('proxy.hex');
 assert.notEqual(proxy,fallback);assert.throws(()=>validateIdentityResult(3,fallback),/runtime_mismatch/);
 const val=['0x2105',parent,proxy,addr(m.addresses.proxyAdmin),addr(m.addresses.baseTimeImplementation),bt,proxy,addr(m.addresses.proxyAdmin),addr(m.addresses.l1BlockImplementation),l1,word((1798676000n<<64n)|123n),word(400000000n),word(42),word((2269n<<96n)|(1055762n<<64n)|10n),word(443),word(0),word(1234567),word((148n<<96n)|(100n<<64n)|20n),word(600),m.expectedSenderNonceFromPriorCommittedNextBlockDepositNonce,'0x0','0x',proxy,'0x1','0x10',proxy,'0x2','0x20',proxy,'0x3','0x30','0x','0x0','0x40',parent];
 const run=async(v)=>{const clock=fakeClock();return observe(async r=>envelope(v[r.id-1]),{m,approvedSHA,...clock});};
 const a=await run(val);assert.equal(a.failure,null);assert.equal(a.requests,35);assert.equal(a.fixture,true);assert.equal(a.status,'fixture_only_identity_reference');assert.equal(a.executionAdmitted,false);
 const [one,two]=a.projection.conditionalSystemDeposits.generatedConditionalDeposits;
 assert.equal(one.localExpectedMillisPart,800);assert.equal(two.localExpectedMillisPart,0);assert.equal(two.localExpectedTimestampSeconds,one.localExpectedTimestampSeconds+1);assert.equal(one.expectedL1Sequence,'11');assert.equal(two.expectedL1Sequence,'12');
 const f=a.projection.conditionalSystemDeposits.feeAccounts;assert.equal(f.base_fee_vault.balanceWei,'16');assert.equal(f.l1_fee_vault.balanceWei,'32');assert.equal(f.operator_fee_vault.balanceWei,'48');assert.equal(f.local_beneficiary.balanceWei,'64');assert.equal(f.local_beneficiary.nonce,'0');assert.equal(f.base_fee_vault.feeCreditObserved,false);
 assert.equal(a.projection.conditionalSystemDeposits.localBeneficiarySourceExpected,'0x0000000000000000000000000000000000000000');assert.equal(a.localFeeAccountingExecuted,false);
 assert.equal(one.transactions[1].sourceHash,'0xfb248d9b652889b8fb6aa7a9deaeda5879cb8a22b51f2b8e100ff18a6b915961');
 for(const d of [...one.transactions,...two.transactions]){assert.equal(d.executed,false);assert.equal(d.mint,'0x0');assert.equal(d.value,'0x0');assert.match(d.conditionalTransactionHash,/^0x[0-9a-f]{64}$/);}
 for(const [idx,repl] of [[2,fallback],[4,word(0)],[8,word(0)],[22,fallback],[25,fallback],[28,fallback],[31,'0x6000'],[32,'0x1'],[34,{...parent,timestampMs:'0x1'}]]){
  const v=val.slice();v[idx]=repl;const bad=await run(v);assert.equal(bad.requests,idx+1);assert.equal(bad.projection.conditionalSystemDeposits,null);
 }
});
