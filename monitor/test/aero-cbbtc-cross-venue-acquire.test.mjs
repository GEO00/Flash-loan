import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Interface} from 'ethers';
import {buildManifest,manifestSHA256,acquire,replayEvidence,quoteSpec} from '../aero-cbbtc-cross-venue-acquire.mjs';
import {privateTransport} from '../aero-cbbtc-cross-venue-runner.mjs';
import {AERO_ABI} from '../aero-cbbtc-cross-venue-plan.mjs';
import {volatileInputArithmetic} from '../aero-volatile-arithmetic.mjs';
const m=await buildManifest(),p=m.plan;
const V3=new Interface(['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns(uint256,uint160,uint32,uint256)','function getPool(address,address,uint24) view returns(address)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function decimals() view returns(uint8)']);
const dir=new URL('../../docs/evidence/',import.meta.url),load=n=>JSON.parse(gunzipSync(readFileSync(new URL(n,dir))));
const ar=load('base-2026-12-31-aero-basic-identity-stage-b-result.json.gz'),ag=load('base-2026-12-31-v3-temporal-spot-aggregate-result.json.gz'),td=load('base-2026-12-31-v3-temporal-direct-followup-result.json.gz');
const code=new Map([...ar.journal,...ag.journal,...td.journal].filter(r=>r.method==='eth_getCode'&&r.params[1]===p.head.hash).map(r=>[r.params[0].toLowerCase(),r.result]));
const header=ar.journal.find(r=>r.role==='pre_header').result;
const [u,c]=p.tokens.map(t=>t.address),a=p.aeroContext;
function formula(t,input){return volatileInputArithmetic({reserve0:BigInt(a.reserves.reserve0),reserve1:BigInt(a.reserves.reserve1),tokenInIndex:t===u?0:1,grossInput:BigInt(input),feeBps:30n}).formulaOutputUnits}
function fixed(s){if(s.role==='chain')return '0x2105';if(s.role.endsWith('_header'))return header;if(s.method==='eth_getCode')return code.get(s.params[0].toLowerCase());if(s.expectedRawResult!==undefined)return s.expectedRawResult;
 let value=s.expectedAddress??s.expected;if(s.role==='precision')value=p.tokens.find(t=>t.address===s.params[0].to.toLowerCase()).decimals;return V3.encodeFunctionResult(s.fn,[value]);}
function dynamic(req){
 const d=req.params[0].data,to=req.params[0].to.toLowerCase();let parsed;
 try{parsed=V3.parseTransaction({data:d})}catch{}
 if(parsed?.name==='quoteExactInputSingle'){const [t,,n,f]=parsed.args[0],extra=BigInt(f)+(to===p.v3[0].quoter?1n:2n),out=t.toLowerCase()===u?n/2000n+extra:n*2000n-extra;
 return V3.encodeFunctionResult('quoteExactInputSingle',[out,1000000000000000000000000000n,1,10000]);}
 const q=AERO_ABI.parseTransaction({data:d}),x=q.args;
 if(q.name==='getBaseFee')return AERO_ABI.encodeFunctionResult(q.name,[30]);
 if(q.name==='getFee')return AERO_ABI.encodeFunctionResult(q.name,[30,0,false]);
 const [token,n]=q.name==='quoteExactInputSingleV2'?[x[1],x[2]]:[x[1],x[0]];
 return AERO_ABI.encodeFunctionResult(q.name,[formula(token.toLowerCase(),n)]);
}
function fixture(req,s){return s.role==='post_header'||p.fixedPreQuoteRequests.includes(s)?fixed(s):dynamic(req);}
async function run(mutate=(req,s,v)=>v,opts={}){let t=1000;
 return acquire(async(req,s,ctx)=>{const v=ctx===null?fixed(s):dynamic(req);return mutate(req,s,v,ctx)},{manifest:m,approvedManifestSHA256:manifestSHA256(m),wait:async()=>{t+=525},now:()=>t,fixture:true,...opts});}
test('exact frozen manifest, 16 conditional chained rows, no economic eligibility and replay',async()=>{
 assert.equal(JSON.stringify(m,null,2)+'\n',readFileSync(new URL('base-2026-12-31-aero-cbbtc-cross-venue-manifest.json',dir),'utf8'));
 const a=await run();assert.equal(a.status,'observed_conditional_view_chains');assert.equal(a.coverage.conditionalQuotedRows,16);assert.equal(a.requests,143);assert.equal(a.coverage.uniqueV3,16);assert.equal(a.coverage.uniqueAero,10);assert.ok(a.rows.every(r=>r.actualConsumedInputVerified===false&&r.executable===false&&r.legs[0].amountOutUnits===r.legs[1].inputUnits));assert.equal((await replayEvidence(a,m)).coverage.conditionalQuotedRows,16);
});
test('observed clip/revert unavailable; remaining rows retained, no zero substitution',async()=>{
 let hit=false;const a=await run((req,s,v)=>{if(s.role==='v3_quote'&&!hit){hit=true;return V3.encodeFunctionResult('quoteExactInputSingle',[100,4295128740n,1,10000]);}return v;});assert.equal(a.status,'observed_conditional_view_chains');assert.ok(a.coverage.quoteUnavailableRows>0);assert.ok(a.rows.filter(r=>r.status==='quote_unavailable').every(r=>r.returnedUnits===null));
 let once=false;const b=await run((req,s,v)=>{if(s.role==='v3_quote'&&!once){once=true;throw Object.assign(Error('reverted'),{quoteRevert:{kind:'execution_reverted',code:3,data:null}})}return v;});assert.ok(b.coverage.quoteUnavailableRows>0);assert.equal((await replayEvidence(b,m)).status,b.status);
});
test('fixed identity mismatch, provider failure and post-header mismatch withhold, no replay mutation',async()=>{
 const a=await run((r,s,v)=>s.role==='v3_pool_code'?'0x1234':v);assert.equal(a.status,'partial_or_unavailable');assert.equal(a.coverage.notAttemptedRows,16);
 const b=await run((r,s,v)=>s.role==='post_header'?{...v,hash:'0x'+'1'.repeat(64)}:v);assert.equal(b.status,'partial_or_unavailable');assert.equal(b.coverage.canonicalWithheldRows,16);assert.ok(b.rows.every(r=>r.grossConditionalUsdcUnits===null));
 const c=await run((r,s,v)=>{if(r.id===85)throw Object.assign(Error('limit'),{safeCode:'http_429'});return v});assert.equal(c.requests,85);assert.equal(c.failure.reason,'http_429');assert.equal(c.canonicalRecheckMatched,false);assert.equal((await replayEvidence(c,m)).requests,85);
 c.journal[0].params=['mutated'];await assert.rejects(replayEvidence(c,m));
});
test('private transport validates dynamic prior legs and rejects arbitrary inputs, malicious methods and retry',async()=>{
 const ep='https://base-mainnet.g.alchemy.com/v2/fixture_secret_nonkey';
 let calls=0;const fetcher=async(_u,o)=>{calls++;assert.equal(o.redirect,'error');const req=JSON.parse(o.body);let v=req.id<=66?fixed(p.fixedPreQuoteRequests[req.id-1]):req.method==='eth_getBlockByNumber'?header:dynamic(req);return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:v}));};
 const rpc=await privateTransport(ep,m,{fetcher});let t=1000;const a=await acquire(rpc,{manifest:m,approvedManifestSHA256:manifestSHA256(m),wait:async()=>{t+=525},now:()=>t,fixture:true});assert.equal(a.status,'observed_conditional_view_chains');assert.equal(calls,143);
 const bad=await privateTransport(ep,m,{fetcher});const s=p.fixedPreQuoteRequests[0];await assert.rejects(bad({jsonrpc:'2.0',id:1,method:'eth_sendRawTransaction',params:[]},s,null));await assert.rejects(bad({jsonrpc:'2.0',id:1,method:s.method,params:s.params},s,null));assert.equal(calls,143);
 const wrong=await privateTransport(ep,m,{fetcher});for(let i=0;i<66;i++){const s=p.fixedPreQuoteRequests[i];await wrong({jsonrpc:'2.0',id:i+1,method:s.method,params:s.params},s,null);}
 const row=p.rows[0],arbitrary='9999999',s0=quoteSpec(p,row,0,arbitrary)[0];await assert.rejects(wrong({jsonrpc:'2.0',id:67,method:s0.method,params:s0.params},s0,{rowIndex:0,legIndex:0,inputUnits:arbitrary,priorReceiptIds:[],contextIndex:0}));assert.equal(calls,209);
});
