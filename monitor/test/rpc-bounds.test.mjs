import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE,createRpc} from '../scanner.mjs';

test('do not buffer beyond a bounded RPC response or trust claimed Content-Length',async()=>{
 let pulled=0,cancelled=false;
 const encoder=new TextEncoder();
 const rpc=createRpc(BASE.rpc,async()=>{
   const body=new ReadableStream({
     pull(controller){pulled++;controller.enqueue(encoder.encode('x'.repeat(250000)));if(pulled===9)controller.close();},
     cancel(){cancelled=true;}
   });
   return new Response(body,{headers:{'content-length':'1000'}});
 });
 await assert.rejects(()=>rpc('eth_chainId'),/too large/);
 assert.ok(pulled<9,'reader must stop before all response bytes are buffered');
 assert.equal(cancelled,true);
});
test('declared excessive RPC response is refused before pulling the body',async()=>{
 const rpc=createRpc(BASE.rpc,async()=>new Response('short',{headers:{'content-length':'900000'}}));
 await assert.rejects(()=>rpc('eth_chainId'),/too large/);
});
test('RPC invalid UTF-8 and unexpected result envelope are not accepted',async()=>{
 const rpc=createRpc(BASE.rpc,async()=>new Response(new Uint8Array([0xff,0xfe,0xfd])));
 await assert.rejects(()=>rpc('eth_chainId'),/invalid JSON|invalid UTF-8/);
});

test('direct economics rejects malformed and negative costs, without inventing profit',async()=>{
 const {calculateEconomics}=await import('../scanner.mjs');
 for(const costs of [[-1n,0n],[1001n,0n],[0n,-1n],[5,0n],[5n,1]]){
   assert.throws(()=>calculateEconomics(100n,101n,...costs),/Invalid cost/);
 }
});

test('canonical log RPC accepts only a bounded exact-block address filter, rejects ranges or wildcards before fetch',async()=>{
 let called=0;
 const rpc=createRpc('https://example.invalid',async(_u,options)=>{
  called++;const req=JSON.parse(options.body);
  assert.equal(req.method,'eth_getLogs');
  return new Response(JSON.stringify({jsonrpc:'2.0',id:req.id,result:[]}),{status:200});
 });
 const address=['0x'+'12'.repeat(20)],blockHash='0x'+'34'.repeat(32);
 for(const f of [{fromBlock:'0x1',toBlock:'latest',address},{blockHash},{blockHash,address:[]},{blockHash,address:[...address,...address]},{blockHash,address,topics:[]},{blockHash:'latest',address},{blockHash,address:Array.from({length:65},(_,i)=>'0x'+(i+1).toString(16).padStart(40,'0'))}])await assert.rejects(rpc('eth_getLogs',[f]));
 assert.equal(called,0);
 assert.deepEqual(await rpc('eth_getLogs',[{blockHash,address}]),[]);
 assert.equal(called,1);
});

test('read-only client stops further requests after rate/service limit and two transport failures',async()=>{
 for(const status of [429,503]){
  let calls=0;
  const rpc=createRpc(BASE.rpc,async()=>{calls++;return new Response('',{status});});
  await assert.rejects(rpc('eth_chainId'),new RegExp('HTTP '+status));
  await assert.rejects(rpc('eth_getBlockByNumber',['latest',false]),/stopped/);
  assert.equal(calls,1);
 }
 let calls=0;
 const timeout=createRpc(BASE.rpc,async()=>{calls++;throw Error('timeout');});
 for(let i=0;i<2;i++)await assert.rejects(timeout('eth_chainId'),/unreachable or timed out/);
 await assert.rejects(timeout('eth_chainId'),/stopped/);
 assert.equal(calls,2);
});
