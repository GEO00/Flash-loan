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
