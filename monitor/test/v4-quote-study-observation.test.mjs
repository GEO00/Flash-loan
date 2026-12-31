import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {V4_QUOTE_ROWS,v4QuoteSpec,V4_QUOTER_ABI} from '../v4-quote-study.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,QUOTER_IDENTITY_PINS,START,nextRequest,classifyRpcEnvelope,expectedOuterLiquidityRevert,normalizeJournalEntry} from '../v4-quote-study-observation.mjs';
import {privateTransport} from '../v4-quote-study-runner.mjs';
const time=()=>{let t=Date.parse(START)+1000;return {now:()=>t,wait:async ms=>{t+=ms},advance:ms=>{t+=ms}};};
const envelope=(s,role)=>({jsonrpc:'2.0',id:s.id,...role});
const request=s=>({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params});
const first={id:6,role:'quote',...v4QuoteSpec(V4_QUOTE_ROWS[0].rowId,0)};
const direct=s=>'0x7a5ed734'+s.poolId.slice(2);
const wrapper=s=>expectedOuterLiquidityRevert(s.poolId);
const rpcError=(s,data)=>envelope(s,{error:{code:3,message:'execution reverted',data}});
const result=s=>envelope(s,{result:V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',[25n,100000n])});
const fixtureOnly={skip:!QUOTER_IDENTITY_PINS?'Actual six-read pin required; intentionally disabled before acquisition':false};

test('canonical outer liquidity error only, exact expected fixed pool ID and exact data; direct inner is separately withheld',()=>{
 assert.equal(wrapper(first).length,266);assert.equal(direct(first).length,74);
 assert.deepEqual(classifyRpcEnvelope(rpcError(first,wrapper(first)),first),{kind:'not_enough_liquidity',error:{code:3,data:wrapper(first)}});
 assert.throws(()=>classifyRpcEnvelope(rpcError(first,direct(first)),first),/provider_direct_inner_error_unverified/);
 const wrongPool={...first,poolId:V4_QUOTE_ROWS[0].order[1]};
 for(const data of [wrapper(wrongPool),wrapper(first)+'00',wrapper(first).slice(0,-2)+'01',wrapper(first).replace('6190b2b0','ecbd9804')])assert.throws(()=>classifyRpcEnvelope(rpcError(first,data),first),/provider_rpc_error/);
 assert.throws(()=>classifyRpcEnvelope(envelope(first,{error:{code:-32000,message:'error',data:wrapper(first)}}),first),/provider_rpc_error/);
 assert.throws(()=>classifyRpcEnvelope({...rpcError(first,wrapper(first)),result:'0x'},first),/provider_rpc_error/);
 assert.throws(()=>classifyRpcEnvelope(rpcError(first,{data:wrapper(first)}),first),/provider_rpc_error/);
 assert.throws(()=>classifyRpcEnvelope(rpcError({...first,id:7},wrapper(first)),first),/provider_rpc_error/);
});
test('quote result must have exact ABI raw length, tagged return cannot confuse error',()=>{
 assert.equal(classifyRpcEnvelope(result(first),first).kind,'result');
 assert.throws(()=>classifyRpcEnvelope(envelope(first,{result:'0x'}),first),/invalid_nominal_quote/);
 assert.throws(()=>classifyRpcEnvelope(envelope(first,{result:{kind:'not_enough_liquidity',error:{code:3,data:wrapper(first)}}}),first),/invalid_nominal_quote/);
});
test('pre-gate dynamic scope is fixed and a failed chain stops without quote',()=>{
 const t=time(),st=new Date(t.now()).toISOString(),s=nextRequest([],st,st);
 assert.deepEqual(s,{id:1,role:'chain',method:'eth_chainId',params:[]});
 const r=normalizeJournalEntry(s,{kind:'result',result:'0x1'},st,st);
 assert.equal(nextRequest([r],st,st),null);
 assert.throws(()=>nextRequest([{...r,method:'eth_sendRawTransaction'}],st,st),/journal_scope/);
});
test('successful response cannot overrun per-call timeout or window even on replay',()=>{
 const st=new Date(Date.parse(START)+1000).toISOString(),s=nextRequest([],st,st);
 const late=new Date(Date.parse(st)+12001).toISOString();
 assert.throws(()=>nextRequest([normalizeJournalEntry(s,{kind:'result',result:'0x2105'},st,late)],st,late),/journal_success_time_budget/);
 const edge='2026-12-31T08:37:59.900Z',end='2026-12-31T08:38:00.000Z';
 assert.throws(()=>nextRequest([normalizeJournalEntry(s,{kind:'result',result:'0x2105'},edge,end)],edge,end),/journal_success_time_budget/);
});
test('strict manifest cannot be built or open a transport before actual identity pin',()=>{
 if(QUOTER_IDENTITY_PINS){assert.equal(buildManifest().source.priorQuoterIdentity.manifestSHA256,QUOTER_IDENTITY_PINS.manifestSHA256);return;}
 assert.throws(()=>buildManifest(),/identity_pin_required/);
 assert.throws(()=>privateTransport('https://base-mainnet.g.alchemy.com/v2/fake-mock-only',{}),/identity_pin_required/);
});
function actualGateFixture(){
 const p=new URL('../../docs/evidence/'+QUOTER_IDENTITY_PINS.prefix+'result.json.gz',import.meta.url);
 const j=JSON.parse(gunzipSync(readFileSync(p))).journal;
 return Object.fromEntries(j.map(x=>[x.role,x.result]));
}
async function mockStudy({mode='all'}={}){
 const m=buildManifest(),fixture=actualGateFixture(),clock=time(),j=[],seen=[];
 const startedAt=new Date(clock.now()).toISOString();
 const a=await observe(async q=>{
  const s=nextRequest(j,startedAt,new Date(clock.now()).toISOString());assert.deepEqual(q,request(s));seen.push(s);
  if(s.role!=='quote'){
   if(s.role==='post_header'&&mode==='bad_final')return {kind:'result',result:{...fixture.post_header,hash:'0x'+'00'.repeat(32)}};
   return {kind:'result',result:fixture[s.role]};
  }
  if(s.id===6&&mode==='liquidity')return {kind:'not_enough_liquidity',error:{code:3,data:wrapper(s)}};
  if(s.id===6&&mode==='unknown'){
   throw Object.assign(Error('mock arbitrary unknown credential string'),{safeCode:'provider_rpc_error'});
  }
  if(s.id===6&&mode==='zero')return {kind:'result',result:V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',[0n,100000n])};
  // Explicitly synthetic amounts in unit tests; never persisted as actual evidence.
  return {kind:'result',result:V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',[s.legIndex===0?25n:10000n,100000n])};
 },{m,approvedSHA:sha(bytes(m)),now:clock.now,wait:clock.wait,onJournal:r=>j.push(r)});
 return {a,m,seen,j};
}
test('full fake 38-call study using the separately pinned actual gate fixtures; exact chaining, canonical replay and tampering',fixtureOnly,async()=>{
 const {a,m,seen,j}=await mockStudy();
 assert.equal(a.status,'historical_nominal_quotes_observed');assert.equal(a.requests,38);assert.equal(a.quoteAttempts,32);
 assert.equal(a.gates.canonicalRecheckMatched,true);assert.equal(a.projectionWithheldWithoutPostHeader,false);
 assert.equal(a.projection.rows.length,16);assert.ok(a.projection.rows.every(r=>r.costProjection!==null&&r.eligible===false&&r.executable===false));
 assert.equal(seen[6].amountInUnits,'25');assert.equal(seen.at(-1).role,'post_header');
 assert.deepEqual(replay(a,m,j),a);
 const tampered=structuredClone(a);tampered.journal[6].spec.amountInUnits='26';tampered.journalSHA256=sha(journalBytes(tampered.journal));
 assert.throws(()=>replay(tampered,m,tampered.journal),/journal_quote_spec/);
});
test('exact wrapped liquidity skip preserves next predeclared row, all other errors stop, no numeric comparison without final header',fixtureOnly,async()=>{
 const l=await mockStudy({mode:'liquidity'});assert.equal(l.a.status,'historical_nominal_quotes_observed');assert.equal(l.a.requests,37);assert.equal(l.a.quoteAttempts,31);assert.equal(l.a.explicitNotEnoughLiquidityCount,1);
 assert.equal(l.seen[6].rowId,V4_QUOTE_ROWS[1].rowId);assert.equal(l.seen[6].legIndex,0);assert.equal(l.a.projection.rows[0].status,'first_leg_unavailable');
 for(const mode of ['unknown','zero','bad_final']){
  const {a}=await mockStudy({mode});assert.equal(a.status,'partial_or_unavailable');assert.equal(a.projectionWithheldWithoutPostHeader,true);
  assert.equal(a.gates.canonicalRecheckMatched,false);assert.ok(a.projection.rows.every(r=>r.costProjection===null&&r.firstLeg===null&&r.secondLeg===null));
  assert.equal(a.requests,mode==='bad_final'?38:6);assert.ok(a.failure);
 }
});
test('wire reconstruction ignores malicious caller toJSON and dynamic request cannot expand scope',fixtureOnly,async()=>{
 const m=buildManifest(),c=time(),fixture=actualGateFixture(),wire=[];
 const fake=async(u,o)=>{const q=JSON.parse(o.body);wire.push(q);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:fixture[m.preGates[q.id-1].role]}));};
 const rpc=privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture-mock-only',m,{fetcher:fake,now:c.now});
 const s={id:1,...m.preGates[0]},q=request(s);Object.defineProperty(q,'toJSON',{value:()=>({method:'eth_sendRawTransaction'})});
 const r=await rpc(q);assert.deepEqual(r,{kind:'result',result:'0x2105'});assert.deepEqual(wire,[request(s)]);
 c.advance(530);
 await assert.rejects(rpc({jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['latest',false]}),/fixed_scope_refused/);
 assert.equal(wire.length,1);
});
test('wire credential echo, concurrent read rejection, and no restart',fixtureOnly,async()=>{
 const m=buildManifest(),c=time(),s={id:1,...m.preGates[0]},q=request(s);
 const key='fixture-mock-only';
 const escaped=[...key].map(x=>'\\u'+x.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 const rpc=privateTransport('https://base-mainnet.g.alchemy.com/v2/'+key,m,{now:c.now,fetcher:async()=>new Response('{"jsonrpc":"2.0","id":1,"result":"'+escaped+'"}')});
 await assert.rejects(rpc(q),/credential_echo_refused/);await assert.rejects(rpc(q),/fixed_scope_refused/);
 let unblock,origins=0;
 const rpc2=privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture-mock-only',m,{now:c.now,fetcher:()=>{origins++;return new Promise(r=>{unblock=r;});}});
 const waiting=rpc2(q);await assert.rejects(rpc2(q),/fixed_scope_refused/);unblock(new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:'0x2105'})));
 await assert.rejects(waiting,/fixed_scope_refused/);assert.equal(origins,1);
});
test('private wire journal binds the dynamic second amount independently of returned-object mutation',fixtureOnly,async()=>{
 const m=buildManifest(),c=time(),fixture=actualGateFixture(),wire=[];
 const fake=async(_u,o)=>{const q=JSON.parse(o.body);wire.push(q);const data=q.id<=5?fixture[m.preGates[q.id-1].role]:V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',[25n,100000n]);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:data}));};
 const rpc=privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture-mock-only',m,{now:c.now,fetcher:fake});
 for(let i=0;i<5;i++){await rpc(request({id:i+1,...m.preGates[i]}));c.advance(530);}
 const row=V4_QUOTE_ROWS[0],q1={id:6,role:'quote',...v4QuoteSpec(row.rowId,0)};
 const ret=await rpc(request(q1));ret.result=V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',[26n,100000n]);c.advance(530);
 const wrong={id:7,role:'quote',...v4QuoteSpec(row.rowId,1,'26')};
 await assert.rejects(rpc(request(wrong)),/fixed_scope_refused/);assert.equal(wire.length,6);
});
test('full fake provider wire scope matches observer journal without any market RPC',fixtureOnly,async()=>{
 const m=buildManifest(),fixture=actualGateFixture(),clock=time(),wire=[];
 const fetcher=async(_u,o)=>{const q=JSON.parse(o.body);wire.push(q);
  const role=q.id<=5?m.preGates[q.id-1].role:q.id===38?'post_header':null;
  const data=role?fixture[role]:V4_QUOTER_ABI.encodeFunctionResult('quoteExactInputSingle',[q.id%2===0?25n:10000n,100000n]);
  return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:data}));
 };
 const rpc=privateTransport('https://base-mainnet.g.alchemy.com/v2/fixture-mock-only',m,{fetcher,now:clock.now});
 const a=await observe(rpc,{m,approvedSHA:sha(bytes(m)),now:clock.now,wait:clock.wait});
 assert.equal(a.requests,38);assert.equal(a.status,'historical_nominal_quotes_observed');assert.deepEqual(wire,a.journal.map(request));
 assert.equal(a.projection.rows.length,16);assert.ok(a.projection.rows.every(r=>r.status==='historical_two_leg_nominal_outputs'));
});
