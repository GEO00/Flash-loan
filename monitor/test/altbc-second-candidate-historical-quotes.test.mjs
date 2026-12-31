import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {AbiCoder} from 'ethers';
import {buildManifest,observe,replay,bytes,sha,nextRequest,journalBytes,START,LIMITS} from '../altbc-second-candidate-historical-quotes.mjs';
import {validateQuoteScope,mockTransport,readVerifiedEvidence,mockExclusiveLock} from '../altbc-second-candidate-historical-quotes-runner.mjs';
const m=buildManifest(),t0=Date.parse(START)+1000,abi=AbiCoder.defaultAbiCoder(),root=new URL('../../docs/evidence/',import.meta.url);
const S=JSON.parse(readFileSync(new URL('base-2026-12-31-second-candidate-static-source-review.json',root)));
const prior=gunzipSync(readFileSync(new URL('base-2026-12-31-fixed-receipt-census-journal.jsonl.gz',root))).toString().trimEnd().split('\n').map(JSON.parse);
const staticDir=new URL('../../../flash-second-candidate-static-source/',import.meta.url),lnPath=new URL('../../../flash-ln-compiler-review/ln-runtime-hypothesis.bin',import.meta.url);
const haveStatic=S.pools.every(p=>existsSync(new URL(p.address+'.json',staticDir))),haveLn=existsSync(lnPath);
function poolRuntime(s){const p=S.pools[s.target==='pool1'?0:1],b=readFileSync(new URL(p.address+'.json',staticDir));assert.equal(sha(b),p.archiveSHA256);return JSON.parse(b).runtimeBytecode.onchainBytecode;}
const headers=Object.fromEntries(Object.entries(m.heads).map(([key,h])=>[key,prior.find(r=>r.role==='pre_header'&&r.params[0]===h.numberHex).result]));
const enc=(types,vals)=>abi.encode(types,vals);
const poolCodes=haveStatic?Object.fromEntries(['pool1','pool2'].map(target=>[target,poolRuntime({target})])):{};
function response(s,{lnMatch=false}={}){
 if(s.role==='chain')return '0x2105';
 if(s.method==='eth_getBlockByNumber')return headers[s.head];
 if(s.method==='eth_getCode'){
  if(['pool1','pool2'].includes(s.target))return poolCodes[s.target]||'0x6000';
  if(s.target==='ln'&&lnMatch&&haveLn){const b=readFileSync(lnPath);assert.equal(sha(b),m.lnHypothesis.sha256);return '0x'+b.toString('hex')}
  return '0x6000'; // explicitly synthetic unknown dependency code, not a historical observation
 }
 const address={xToken:'weth',yToken:'usdc',lpToken:'lp'};
 if(address[s.fn])return enc(['address'],[m.addresses[address[s.fn]]]);
 if(s.fn==='paused')return enc(['bool'],[false]);
 if(s.fn==='getFeeInfo')return enc(['uint16','uint16','address','address','uint256'],[0,0,m.addresses.lp,m.addresses.lp,0]);
 if(s.fn==='getPoolConstants')return enc(['uint256','uint256','uint256','uint16','uint16'],[18,10n**18n,10000,20,4980]);
 if(s.fn==='x')return enc(['uint256'],[1]);
 if(s.fn==='tbc')return enc(Array(7).fill('uint256'),[1,2,3,4,5,6,7]);
 if(s.fn==='decimals')return enc(['uint8'],[s.target==='weth'?18:6]);
 if(s.fn==='simSwap')return enc(['uint256','uint256','uint256'],[m.receiptAmounts[s.target].amountOut,0,0]);
 throw Error('unexpected fixture role');
}
const wire=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
async function run(mutate=(s,v)=>v,{lnMatch=false,waitScale=1}={}){
 let t=t0;const calls=[],durable=[];
 const a=await observe(async q=>{const s=m.requests[q.id-1];calls.push(q);assert.deepEqual(q,wire(s));return{kind:'result',result:mutate(s,structuredClone(response(s,{lnMatch})))};},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms*waitScale},onJournal:r=>durable.push(r)});
 assert.deepEqual(a.journal,durable);return{a,calls};
}
test('frozen 57-origin manifest, exact scopes, input amounts and hierarchy',()=>{
 assert.equal(validateQuoteScope(m),true);assert.equal(m.requests.length,57);assert.equal(m.requests.filter(r=>r.method==='eth_getBlockByNumber').length,4);assert.equal(m.requests.filter(r=>r.method==='eth_getCode').length,12);assert.equal(m.requests.filter(r=>r.fn==='simSwap').length,4);assert.equal(m.requests.filter(r=>r.fn==='getPoolConstants').length,4);assert.equal(m.requests.filter(r=>r.fn==='decimals').length,4);assert.equal(m.limits.maxElapsedMs,240000);assert.ok(m.requests.filter(r=>['eth_call','eth_getCode'].includes(r.method)).every(r=>r.params.at(-1)===m.heads[r.head].hash));assert.ok(m.requests.filter(r=>r.fn==='simSwap').every(r=>r.params[0].data.startsWith('0x296fbd20')));
 const bad=structuredClone(m);bad.requests.at(-2).params[0]='latest';assert.equal(validateQuoteScope(bad),false);
});
test('canonical header reconstruction and prior transaction list; exact historical pool runtime',async()=>{
 for(const [v,reason] of [[{...headers.parent,gasUsed:'0x0'},'header_reconstruction_mismatch'],[{...headers.parent,transactions:[...headers.parent.transactions].reverse()},'header_transaction_list_mismatch']]){
  const {a,calls}=await run((s,r)=>s.role==='parent_pre'?v:r);assert.equal(calls.length,2);assert.equal(a.failure.reason,reason);assert.equal(a.projection.projectionRows,null);
 }
 const {a,calls}=await run((s,r)=>s.role==='parent_pool1_code'?'0x6000':r);assert.equal(calls.length,4);assert.equal(a.failure.reason,'runtime_length_mismatch');assert.equal(a.projection.projectionRows,null);
});
test('complete fixture has four nominal quotes with unresolved linked runtime hypothesis and no execution claims',{skip:!haveStatic},async()=>{
 const {a,calls}=await run();assert.equal(calls.length,57);assert.equal(a.fixture,true);assert.equal(a.failure,null);assert.equal(a.gates.nominalQuoteResponses,4);assert.equal(a.projection.lnExactCompiledHypothesisMatchedBoth,false);assert.equal(a.projection.projectionRows.parent_pool1_simSwap.exactReceiptOutputAndFeeMatch,null);
 for(const k of ['transactionPrestateVerified','transactionBodyRootVerified','tokenTransferBehaviorVerified','lpBehaviorVerified','linkedLnIndependentlyAudited','permissionlessExecutionVerified','allInProfitVerified','profitDetermined','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 assert.equal(a.projection.projectionRows.event_pool2_simSwap.amountOutRaw,'372316014');assert.deepEqual(replay(a,m),a);
});
test('exact compiled Ln candidate comparison still not separate deployment audit; actual provenance false',{skip:!haveStatic||!haveLn},async()=>{
 const {a}=await run((s,v)=>v,{lnMatch:true});assert.equal(a.failure,null);assert.equal(a.projection.lnExactCompiledHypothesisMatchedBoth,true);assert.equal(a.projection.independentlyVerifiedLibrarySourceRuntime,false);assert.equal(a.projection.projectionRows.event_pool2_simSwap.exactReceiptOutputAndFeeMatch,true);assert.equal(a.executable,false);
});
test('mismatched dependency, paused, ABI noncanonical, wrong decimals, fee mismatch and final header stop all projection',{skip:!haveStatic},async()=>{
 for(const [role,v,reason] of [
  ['event_ln_code','0x6001','linked_runtime_changed'],
  ['parent_pool1_paused',enc(['bool'],[true]),'paused_withheld'],
  ['parent_pool1_paused','0x'+'00'.repeat(31)+'02','abi_invalid'],
  ['parent_usdc_decimals',enc(['uint8'],[18]),'getter_mismatch'],
  ['parent_pool1_getPoolConstants',enc(['uint256','uint256','uint256','uint16','uint16'],[18,10n**18n,10000,21,4980]),'constants_mismatch'],
  ['parent_pool1_simSwap',enc(['uint256','uint256','uint256'],[86458727,1,0]),'quote_fee_mismatch'],
  ['event_post',{...headers.event,gasUsed:'0x0'},'header_reconstruction_mismatch']
 ]){
  const {a,calls}=await run((s,r)=>s.role===role?v:r);assert.equal(a.failure.reason,reason,role);assert.equal(a.projection.projectionRows,null);assert.equal(calls.length,m.requests.find(r=>r.role===role).id);
 }
});
test('nonzero exact fee integer quotient+one and signed receipt delta; no conversion assumptions',{skip:!haveStatic},async()=>{
 const {a}=await run((s,r)=>{
  if(s.target==='pool1'&&s.fn==='getFeeInfo')return enc(['uint16','uint16','address','address','uint256'],[10,5,m.addresses.lp,m.addresses.lp,0]);
  if(s.target==='pool1'&&s.fn==='simSwap')return enc(['uint256','uint256','uint256'],[99848,101,51]); // gross 100000
  return r;
 });assert.equal(a.failure,null);const q=a.projection.projectionRows.parent_pool1_simSwap;assert.equal(q.grossBeforeFeesYRaw,'100000');assert.equal(q.receiptOutputDeltaRaw,String(99848n-86458727n));assert.equal(q.lpFeeAmountYRaw,'101');
});
test('scope mutation, noncanonical rewritten archive, credential echo and fixture refusal',async()=>{
 const bad=structuredClone(m);bad.requests[3].params[1]='latest';let calls=0;await assert.rejects(observe(async()=>{calls++},{m:bad,approvedSHA:sha(bytes(bad)),now:()=>t0}),/manifest_scope/);assert.equal(calls,0);
 const {a}=await run((s,v)=>v,{waitScale:0});assert.equal(a.failure.reason,'fixed_acquisition_incomplete');const forged=structuredClone(a);forged.candidateEligible=true;assert.throws(()=>replay(forged,m),/archive_replay_mismatch/);
 const rp=bytes(a),jp=journalBytes(a.journal),rg=gzipSync(rp),jg=gzipSync(jp),dir=mkdtempSync(join(tmpdir(),'altbc-fixture-'));
 try{const r=join(dir,'r.gz'),j=join(dir,'j.gz');writeFileSync(r,rg);writeFileSync(j,jg);assert.throws(()=>readVerifiedEvidence(r,sha(rg),sha(rp),j,sha(jg),sha(jp)),/fixture_archive_refused/);}
 finally{rmSync(dir,{recursive:true,force:true})}
 let requests=0;const key='fixture_key_for_redaction',endpoint='https://base-mainnet.g.alchemy.com/v2/'+key;
 const provider=mockTransport(endpoint,m,{now:()=>t0,fetcher:async()=>{requests++;return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:key}),{status:200})}});
 await assert.rejects(provider(wire(m.requests[0])),/credential_echo_refused/);await assert.rejects(provider(wire(m.requests[0])),/fixed_scope_refused/);assert.equal(requests,1);
});
