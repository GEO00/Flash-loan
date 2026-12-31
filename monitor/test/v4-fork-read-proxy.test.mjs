import test from 'node:test';
import assert from 'node:assert/strict';
import {HEADS,LIMITS,qualify,createReadGate,createProxyServer} from '../v4-fork-read-proxy.mjs';
const H=HEADS.parent,A='0x'+'12'.repeat(20),E='https://base-mainnet.g.alchemy.com/v2/synthetic_token_test_only';
const r=(method,params=[],id=1)=>({jsonrpc:'2.0',id,method,params});
const upstream=(fn)=>{const seen=[],audit=[];let time=1000;const gate=createReadGate({role:'parent',endpoint:E,now:()=>time,sleep:async n=>{time+=n},audit:x=>audit.push(x),fetcher:async(url,opts)=>{assert.equal(url,E);assert.equal(opts.redirect,'error');const req=JSON.parse(opts.body);seen.push({req,time});return fn?fn(req):new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:req.method==='eth_chainId'?'0x2105':'0x1'}));}});return {gate,seen,audit,advance:n=>time+=n};};
test('static scope, latest replacement, state anchor only, known headers only',()=>{
 assert.equal(qualify(r('eth_getCode',[A,'latest']),'parent').params[1],H.number);
 assert.equal(qualify(r('eth_getCode',[A,'latest']),'parent').mappedLatest,true);
 assert.equal(qualify(r('eth_getBalance',[A,H.hash]),'parent').params[1],H.hash);
 assert.equal(qualify(r('eth_getBlockByHash',[H.previousHash,false]),'parent').expectedHeader.number,H.previousNumber);
 assert.equal(qualify(r('eth_getBlockByNumber',['latest',true]),'parent').params[0],H.number);
 assert.throws(()=>qualify(r('eth_getBalance',[A,H.previousNumber]),'parent'),/unpinned/);
 assert.throws(()=>qualify(r('eth_getBlockByNumber',[HEADS.event.number,false]),'parent'),/unpinned/);
 assert.throws(()=>qualify(r('eth_getCode',[A,'pending']),'parent'),/unpinned/);
});
test('reject writes, unknown metadata, invalid shapes, arbitrary endpoints',()=>{
 for(const m of ['eth_sendRawTransaction','eth_sendTransaction','debug_traceTransaction','eth_call','eth_sign','personal_unlockAccount','anvil_setBalance'])assert.throws(()=>qualify(r(m),'parent'));
 assert.throws(()=>qualify({...r('eth_chainId'),url:E},'parent'));
 assert.throws(()=>qualify(r('eth_getStorageAt',[A,'0x'+'11'.repeat(33),H.number]),'parent'));
 assert.throws(()=>qualify(r('eth_getProof',[A,Array(33).fill('0x0'),H.number]),'parent'));
 for(const endpoint of ['http://base-mainnet.g.alchemy.com/v2/test','https://base-mainnet.g.alchemy.com.evil.test/v2/test','https://base-mainnet.g.alchemy.com/v2/synthetic_token_test_only?x=1'])assert.throws(()=>createReadGate({role:'parent',endpoint}),/dedicated/);
});
test('serialized mixed batches and concurrent callers; all origin reads paced; latest never forwarded',async()=>{
 const {gate,seen,audit}=upstream();const [a,b]=await Promise.all([gate.handle([r('eth_chainId'),r('eth_blockNumber',[],2),r('eth_getBalance',[A,'latest'],3)]),gate.handle(r('eth_getTransactionCount',[A,H.hash],4))]);
 assert.equal(a[0].result,'0x2105');assert.equal(a[1].result,H.number);assert.equal(a[2].result,'0x1');assert.equal(b.result,'0x1');assert.equal(seen.length,3);
 assert.deepEqual(seen.map(x=>x.time),[1000,1150,1300]);assert.equal(seen[1].req.params[1],H.number);
 assert.ok(audit.every(x=>x.resultSHA256.length===64));assert.equal(audit[1].synthetic,true);assert.equal(audit[2].mappedLatest,true);
 assert.ok(!JSON.stringify(audit).includes('synthetic_token_test_only'));
});
test('unsupported request never goes upstream',async()=>{const {gate,seen}=upstream();assert.ok((await gate.handle(r('eth_sendRawTransaction',['bad']))).error);assert.equal(seen.length,0);});
test('HTTP failure, wrong response id, JSON error, wrong historical header, credential reflection stop gate',async()=>{
 for(const response of [()=>new Response('',{status:429}),()=>new Response('',{status:503}),req=>new Response(JSON.stringify({jsonrpc:'2.0',id:req.id+1,result:'0x1'})),req=>new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,error:{message:'private'}})),req=>new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:{number:H.number,hash:HEADS.event.hash}})),req=>new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:E}))]){
  const {gate,seen,audit}=upstream(response);assert.ok((await gate.handle(r('eth_getBlockByNumber',[H.number,false]))).error);assert.equal(gate.state().stopped,true);assert.ok((await gate.handle(r('eth_chainId'))).error);assert.equal(seen.length,1);assert.ok(!JSON.stringify(audit).includes(E));
 }
});
test('exact 500 origin cap, max runtime and bounded batch',async()=>{
 const {gate,seen}=upstream();for(let i=0;i<LIMITS.maxReads;i++)assert.equal((await gate.handle(r('eth_getBalance',[A,H.number]))).result,'0x1');assert.ok((await gate.handle(r('eth_getBalance',[A,H.number]))).error);assert.equal(seen.length,500);
 const x=upstream();x.advance(LIMITS.maxTime);assert.ok((await x.gate.handle(r('eth_chainId'))).error);assert.equal(x.seen.length,0);
 const y=upstream();assert.ok((await y.gate.handle(Array(17).fill(r('eth_chainId')))).error);assert.equal(y.seen.length,0);
});
test('loopback HTTP mock gate handles success but refuses invalid method and paths',async()=>{
 const {gate}=upstream();const server=createProxyServer(gate);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const url='http://127.0.0.1:'+server.address().port;const opts={method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(r('eth_chainId'))};assert.equal((await (await fetch(url+'/',opts)).json()).result,'0x2105');assert.equal((await fetch(url+'/bad',opts)).status,400);assert.equal((await fetch(url+'/')).status,400);}finally{await new Promise(r=>{server.close(r);server.closeAllConnections()});}
});

test('escaped provider credential in otherwise scoped header is withheld before returning',async()=>{
 const token=E.split('/v2/')[1],raw=JSON.stringify({jsonrpc:'2.0',id:1,result:{number:H.number,hash:H.hash,extra:token}});
 const escaped=raw.replace(token,Array.from(token,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join(''));
 assert.ok(!escaped.includes(token));
 const {gate,seen,audit}=upstream(()=>new Response(escaped));
 const reply=await gate.handle(r('eth_getBlockByNumber',[H.number,false]));
 assert.ok(reply.error);assert.equal(gate.state().stopped,true);
 assert.equal(seen.length,1);assert.ok(!JSON.stringify(reply).includes(token));assert.ok(!JSON.stringify(audit).includes(token));
});
test('Anvil observed startup compatibility is target-pinned and synthetic metadata explicit',async()=>{
 const {gate,seen,audit}=upstream(req=>new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:req.method==='eth_getBlockByNumber'?{number:H.number,hash:H.hash}:req.method==='eth_chainId'?'0x2105':req.method==='eth_getCode'?'0x':'0x1'})));
 assert.equal((await gate.handle(r('eth_getBlockByNumber',[H.number,false]))).result.hash,H.hash);
 assert.equal((await gate.handle({...r('eth_gasPrice'),params:null})).result,H.baseFee);
 assert.equal((await gate.handle({...r('eth_chainId'),params:null})).result,'0x2105');
 assert.equal((await gate.handle({...r('anvil_nodeInfo'),params:null})).error.code,-32601);
 assert.equal((await gate.handle(r('eth_getAccountInfo',[A,{blockHash:H.hash}]))).error.code,-32601);
 for(const m of ['eth_getBalance','eth_getTransactionCount','eth_getCode'])assert.ok('result' in await gate.handle(r(m,[A,{blockHash:H.hash}])));
 assert.equal(seen.length,5);
 assert.equal(audit.filter(x=>x.reason==='unsupported_optimization').length,2);
 for(const x of seen.slice(2))assert.deepEqual(x.req.params[1],{blockHash:H.hash,requireCanonical:true});
 assert.equal(audit[1].basis,'fixed_historical_header_baseFee_not_market_gas_price');assert.equal(audit[1].normalizedNullParams,true);assert.equal(audit.find(x=>x.method==='eth_getBalance'&&x.origin).canonicalizedHash,true);
 assert.ok((await gate.handle(r('eth_getBalance',[A,{blockHash:HEADS.event.hash}]))).error);
 assert.ok((await gate.handle({...r('eth_getCode'),params:null})).error);
 assert.ok((await gate.handle(r('eth_gasPrice',[H.number]))).error);
});

test('actual Anvil omitted params accepted only for fixed no-argument metadata',async()=>{
 const {gate,seen}=upstream();
 const z={jsonrpc:'2.0',method:'eth_chainId',id:0};
 assert.equal((await gate.handle(z)).result,'0x2105');assert.deepEqual(seen[0].req.params,[]);
 assert.ok((await gate.handle({jsonrpc:'2.0',method:'eth_getBalance',id:1})).error);
 assert.ok((await gate.handle({jsonrpc:'2.0',method:'eth_sendTransaction',id:2})).error);
 assert.equal(seen.length,1);
});
test('one early wake is recorded and corrected without an early origin',async()=>{
 let now=1000,sleeps=0;const seen=[],audit=[];
 const gate=createReadGate({role:'parent',endpoint:E,now:()=>now,sleep:async ms=>{now+=++sleeps===1?ms-1:ms;},audit:x=>audit.push(x),fetcher:async(_url,opts)=>{const q=JSON.parse(opts.body);seen.push(now);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:'0x1'}));}});
 assert.equal((await gate.handle(r('eth_getBalance',[A,H.number]))).result,'0x1');assert.equal((await gate.handle(r('eth_getTransactionCount',[A,H.number]))).result,'0x1');
 assert.deepEqual(seen,[1000,1150]);assert.equal(sleeps,2);assert.equal(audit.find(x=>x.status==='pace_early_wake').remainingMs,1);assert.equal(gate.state().stopped,false);
});
test('repeated early wakes, wall regression and expiry fail closed before origin increment',async()=>{
 for(const mode of ['repeated','regress','deadline']){let now=1000;const audit=[],seen=[];const gate=createReadGate({role:'parent',endpoint:E,now:()=>now,sleep:async ms=>{if(mode==='regress')now-=1;else if(mode==='deadline')now+=LIMITS.maxTime;else now+=0;},audit:x=>audit.push(x),fetcher:async(_url,opts)=>{const q=JSON.parse(opts.body);seen.push(now);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:'0x1'}));}});
  await gate.handle(r('eth_getBalance',[A,H.number]));assert.ok((await gate.handle(r('eth_getTransactionCount',[A,H.number]))).error);assert.equal(seen.length,1);assert.equal(gate.state().stopped,true);assert.equal(audit.at(-1).reason,'time_limit');assert.equal(audit.filter(x=>x.status==='pace_early_wake').length,mode==='repeated'?LIMITS.maxEarlyWakes:0);
 }
});
test('local rejection metadata contains safe enum only, no raw request secrets',async()=>{
 const {gate,seen,audit}=upstream();assert.ok((await gate.handle(r('https://user:secret@example.com',[E]))).error);assert.equal(seen.length,0);assert.equal(audit[0].method,'other_or_invalid');assert.equal(audit[0].reason,'method_not_allowed');assert.ok(!JSON.stringify(audit).includes('secret'));assert.ok(!JSON.stringify(audit).includes(E));
});

test('external stop while pacing prevents any new origin dispatch',async()=>{
 let now=1000,gate;const seen=[];
 gate=createReadGate({role:'parent',endpoint:E,now:()=>now,sleep:async ms=>{now+=ms;gate.stop();},fetcher:async(_url,opts)=>{const q=JSON.parse(opts.body);seen.push(now);return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result:'0x1'}));}});
 assert.equal((await gate.handle(r('eth_getBalance',[A,H.number]))).result,'0x1');
 assert.ok((await gate.handle(r('eth_getBalance',[A,H.number]))).error);
 assert.deepEqual(seen,[1000]);assert.equal(gate.state().stopped,true);
});
