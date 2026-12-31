import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface,keccak256} from 'ethers';
import {reconstructHeaderHash} from '../header-log-bloom.mjs';
import {START,END,buildManifest,bytes,sha,journalBytes,observe,replay,nextRequest,projectFixtureJournal,normalizeJournalEntry} from '../aero-active-cl-event-screen.mjs';

const load=n=>JSON.parse(gunzipSync(readFileSync(new URL('../../docs/evidence/'+n,import.meta.url))));
const prior=load('base-2026-12-31-v4-event-census-result.json.gz');
const template=prior.journal.find(x=>x.role==='last_pre').result;
const m=buildManifest(),start=Date.parse(START)+1000;
const ZERO='0x'+'0'.repeat(40),hash=n=>'0x'+BigInt(n).toString(16).padStart(64,'0'),hex=n=>'0x'+BigInt(n).toString(16),wordAddr=s=>'0x'+s.slice(2).padStart(64,'0'),word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const sender='0x1234567890123456789012345678901234567890',recipient='0x2345678901234567890123456789012345678901';
const ABI=new Interface(['function dynamicFeeConfig(address) view returns(uint24,uint24,uint64,bool,uint24)']);
const AERO_SLOT=new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,bool)']);
const UNI_SLOT=new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']);
const cached=new Map();
function priorCode(c){if(!cached.has(c.priorArchive))cached.set(c.priorArchive,load('base-2026-12-31-'+c.priorArchive+'-result.json.gz'));return cached.get(c.priorArchive).journal.find(r=>r.id===c.priorReceiptId).result}
function bloom(values){let b=0n;for(const v of values){const d=keccak256(v).slice(2);for(let i=0;i<12;i+=4)b|=1n<<BigInt(parseInt(d.slice(i,i+4),16)&2047)}return '0x'+b.toString(16).padStart(512,'0')}
// These are invented internally consistent headers built from an archived
// header layout, not actual event/parent headers. Fixture reducer is pure.
const parent={...template,number:m.heads.parent.numberHex,timestamp:m.heads.event.timestamp,parentHash:hash(77),transactions:[]};
parent.hash=reconstructHeaderHash(parent);
const event={...template,number:m.heads.event.numberHex,timestamp:m.heads.event.timestamp,parentHash:parent.hash,transactions:[hash(1),hash(2),...m.selectedEvents.map(x=>x.transactionHash)],logsBloom:bloom(m.selectedEvents.flatMap(x=>[x.poolAddress,...x.topics]))};
event.hash=reconstructHeaderHash(event);
const fixtureEvent=x=>({...x,blockHash:event.hash});
function tx(e){return {hash:e.transactionHash,blockHash:event.hash,blockNumber:m.heads.event.numberHex,transactionIndex:hex(e.transactionIndex),from:sender,to:recipient}}
function receipt(e){const log={address:e.poolAddress,blockHash:event.hash,blockNumber:m.heads.event.numberHex,transactionHash:e.transactionHash,transactionIndex:hex(e.transactionIndex),logIndex:hex(e.logIndex),topics:e.topics,data:e.data,removed:false};
 return {transactionHash:e.transactionHash,blockHash:event.hash,blockNumber:m.heads.event.numberHex,transactionIndex:hex(e.transactionIndex),from:sender,to:recipient,status:'0x1',effectiveGasPrice:'0x10',gasUsed:'0x100',logsBloom:bloom([e.poolAddress,...e.topics]),logs:[log]}}
function raw(s){
 const p=m.pools.find(x=>x.poolId===s.poolId);
 switch(s.role){
 case 'chain':return '0x2105';
 case 'event_pre':case 'event_post':return event;
 case 'parent_pre':case 'parent_post':return parent;
 case 'selected_tx':return tx(fixtureEvent(m.selectedEvents[s.anchorIndex]));
 case 'selected_receipt':return receipt(fixtureEvent(m.selectedEvents[s.anchorIndex]));
 case 'code':return priorCode(m.knownCode.find(x=>x.codeRole===s.codeRole));
 case 'pool_implementation':return wordAddr(m.contracts.aeroImplementation);
 case 'default_hook':case 'resolved_hook':return wordAddr(m.contracts.hook);
 case 'raw_hook':return word(0);
 case 'hook_factory':return wordAddr(m.contracts.aeroFactory);
 case 'uni_registration':return wordAddr(p.address);
 case 'pool_factory':return wordAddr(p.factory);
 case 'token0':return wordAddr(p.token0);
 case 'token1':return wordAddr(p.token1);
 case 'tick_spacing':return word(p.tickSpacing);
 case 'fee':return word(100);
 case 'liquidity':return word(1000);
 case 'slot0':{
  const sqrt=2n**96n*(s.headRole==='event'&&p.poolId==='aero_weth_cl200'?2n:1n);
  return p.venue==='uniswap-v3'?UNI_SLOT.encodeFunctionResult('slot0',[sqrt,0,1,2,2,0,true]):AERO_SLOT.encodeFunctionResult('slot0',[sqrt,0,1,2,2,true]);
 }
 case 'dynamic_fee_config':return ABI.encodeFunctionResult('dynamicFeeConfig',[p.poolId==='aero_usdc_cl100'?153:954,50000,10800000,false,0]);
 case 'block_fee':return word(s.headRole==='parent'?0:100);
 default:throw Error('unexpected fixture '+s.role);
 }
}
function simulate(mutate=(s,v)=>v){
 const j=[],specs=[];let time=start;
 const iso=t=>new Date(t).toISOString(),first=iso(start);
 while(true){
  const r=projectFixtureJournal(j,first,iso(time),event.hash,false);if(!r.next)return {j,specs,r:projectFixtureJournal(j,first,iso(time),event.hash,true),finish:iso(time)};
  const s=r.next;specs.push(s);
  if(j.length)time+=545;
  const t=iso(time),value=mutate(s,structuredClone(raw(s)));
  j.push(normalizeJournalEntry(s,{kind:'result',result:value},t,t));
 }
}
test('fixed 85 manifest, only literal parent hash template deferred, exact event transaction/log anchors',()=>{
 assert.equal(m.requests.length,85);assert.deepEqual(m.selectedEvents.map(x=>[x.transactionIndex,x.logIndex]),[['2','2'],['3','5']]);
 assert.equal(m.heads.parent.hash,null);assert.equal(m.heads.event.hash,'0xe892439d850f2a7aed242fe84fef5d157607c66ec44e1eea7cc59517d8aa90a0');
 assert.equal(m.requests.filter(x=>x.headRole==='parent').length,38);assert.equal(m.requests.filter(x=>x.headRole==='event').length,38);
 for(const s of m.requests.filter(x=>x.headRole))assert.equal(s.params[1],s.headRole==='parent'?'$parentHash':m.heads.event.hash);
 assert.equal(m.requests.filter(x=>x.method==='eth_getTransactionByHash').length,2);assert.equal(m.requests.filter(x=>x.method==='eth_getTransactionReceipt').length,2);
 assert.equal(m.quoteAttempted,false);assert.equal(m.effectiveFeeVerified,false);assert.equal(m.intermediateTransactionStateVerified,false);
 assert.throws(()=>projectFixtureJournal([],new Date(start).toISOString(),new Date(start).toISOString(),m.heads.event.hash,false),/fixture_hash_not_distinct/);
});
test('complete pure synthetic 85-read projection binds only reconstructed parent hash, compares independent rational products',()=>{
 const {j,specs,r}=simulate();assert.equal(j.length,85);assert.equal(r.failure,null);assert.equal(r.gates.bothHeadersReconciled,true);
 assert.equal(r.projection.fixture,true);assert.equal(r.projection.selectedReceipts.length,2);
 assert.equal(r.projection.headViews.parent.head.hash,parent.hash);assert.equal(r.projection.headViews.event.head.hash,event.hash);
 assert.ok(specs.filter(s=>s.headRole==='parent').every(s=>s.params[1]===parent.hash));
 assert.ok(specs.filter(s=>s.headRole==='event').every(s=>s.params[1]===event.hash));
 const p=r.projection;
 assert.equal(p.headViews.parent.marginal.forward.numerator,'1');assert.equal(p.headViews.parent.marginal.forward.denominator,'1');
 assert.equal(p.headViews.event.marginal.forward.numerator,'4');assert.equal(p.headViews.event.marginal.forward.denominator,'1');assert.equal(p.marginalChange.forward.numerator,'3');assert.equal(p.marginalChange.reverse.numerator,'-3');assert.equal(p.marginalChange.reverse.denominator,'4');
 assert.equal(p.headViews.parent.pools[0].blockFeeCacheRaw,'0');assert.equal(p.headViews.parent.pools[0].dynamicFeeConfig.effectiveFeePips,null);
});
test('parent hash, selected receipt and unknown hook contradictions stop immediately',()=>{
 for(const [role,mutate,reason] of [
  ['parent_pre',v=>({...v,hash:hash(99)}),'header_identity_mismatch'],
  ['selected_receipt',v=>({...v,logs:[{...v.logs[0],data:'0x00'}]}),'selected_log_mismatch'],
  ['raw_hook',()=>wordAddr(sender),'hook_binding_mismatch'],
  ['fee',()=>word(500),'pool_identity_mismatch']
 ]){
  const {specs,r}=simulate((s,v)=>s.role===role?mutate(v):v);assert.equal(specs.at(-1).role,role);assert.equal(r.failure.reason,reason);assert.equal(r.projection,null);
 }
});
test('failed second-head code or either final header withholds both independent head views',()=>{
 const {r:a}=simulate((s,v)=>s.headRole==='event'&&s.codeRole==='aero_factory'?'0x6000':v);assert.equal(a.failure.reason,'runtime_fingerprint_mismatch');assert.equal(a.projection,null);
 for(const role of ['event_post','parent_post']){
  const {r}=simulate((s,v)=>s.role===role?{...v,timestamp:'0x0'}:v);assert.equal(r.projection,null);assert.equal(r.rawRetainedStateReads,76);assert.equal(r.failure.reason,role==='event_post'?'header_identity_mismatch':'header_reconstruction_mismatch');
 }
});
test('raw zero active liquidity is not marginal availability; tampered parent-head request fails replay scope',()=>{
 const {r,j,finish}=simulate((s,v)=>s.headRole==='parent'&&s.role==='liquidity'?word(0):v);
 assert.equal(r.failure,null);assert.equal(r.projection.headViews.parent.marginal.status,'unavailable_raw_state');assert.equal(r.projection.marginalChange,null);
 const bad=structuredClone(j);bad[7].params[1]=event.hash;
 assert.throws(()=>projectFixtureJournal(bad,new Date(start).toISOString(),finish,event.hash,true),/journal_scope/);
});
test('production path cannot use invented event header; synthetic transport labeled, exact deadline enforced',async()=>{
 let time=start,calls=0;
 const a=await observe(async q=>{calls++;return {kind:'result',result:q.id===1?'0x2105':event}},{m,approvedSHA:sha(bytes(m)),now:()=>time,wait:ms=>{time+=ms},fixture:true});
 assert.equal(calls,2);assert.equal(a.sourceType,'synthetic_transport_fixture');assert.equal(a.failure.reason,'header_identity_mismatch');assert.equal(a.projection,null);assert.deepEqual(replay(a,m),a);
 assert.equal(nextRequest(a.journal,a.startedAt,a.finishedAt),null);
 let t=Date.parse(END)-10;
 const b=await observe(async()=>{t+=10;return {kind:'result',result:'0x2105'}},{m,approvedSHA:sha(bytes(m)),now:()=>t,wait:ms=>{t+=ms},fixture:true});
 assert.equal(b.failure.reason,'transport_time_budget');
 const c=structuredClone(b);delete c.journal[0].error;c.journal[0].result='0x2105';c.journalSHA256=sha(journalBytes(c.journal));assert.throws(()=>replay(c,m),/journal_success_time_budget/);
});
