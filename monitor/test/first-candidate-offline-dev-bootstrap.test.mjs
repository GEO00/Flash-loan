import test from 'node:test';import assert from 'node:assert/strict';
import {OFFLINE_BOOTSTRAP_ENABLED,REQUESTS,bootstrapRequest,parseBootstrapEnvelope} from '../first-candidate-offline-dev-bootstrap.mjs';
const addr='0x'+'4'.repeat(40);
test('disabled bootstrap only allows seven fixed local read RPC shapes',()=>{
 assert.equal(OFFLINE_BOOTSTRAP_ENABLED,false);assert.equal(REQUESTS.length,7);
 for(let i=0;i<7;i++){const req=bootstrapRequest(i,addr);assert.equal(req.method,REQUESTS[i]);assert.deepEqual(req.params,i>=2&&i<=4?[addr,'latest']:[]);}
 for(const i of [-1,7,'eth_sendTransaction','eth_sign','anvil_reset'])assert.throws(()=>bootstrapRequest(i,addr));
 assert.throws(()=>bootstrapRequest(2,'other'));
});
test('strict public results reject wrong chain, extra account, nonzero seed balance/nonce or code',()=>{
 const values=['0x7a69',[addr],'0x0','0x0','0x',{pending:{},queued:{}},false];
 const envelope=(i,result)=>({jsonrpc:'2.0',id:i+1,result});
 for(let i=0;i<7;i++)assert.deepEqual(parseBootstrapEnvelope(envelope(i,values[i]),i),values[i]);
 for(const [i,v] of [[0,'0x2105'],[1,[addr,addr]],[2,'0x1'],[3,'0x1'],[4,'0x02'],[5,{pending:{[addr]:{}},queued:{}}],[6,true]])assert.throws(()=>parseBootstrapEnvelope(envelope(i,v),i));
 assert.throws(()=>parseBootstrapEnvelope({...envelope(1,[addr]),secret:'fixture'},1));
});

test('direct loopback request fixes numeric host, one-use agent, exact method/path and never follows redirect',async()=>{
 const {mockDirectLoopbackRead}=await import('../first-candidate-offline-dev-bootstrap.mjs');
 const {EventEmitter}=await import('node:events');
 let count=0;
 const fake=status=>(opts,callback)=>{
  count++;assert.deepEqual({host:opts.host,port:opts.port,agent:opts.agent,method:opts.method,path:opts.path},{host:'127.0.0.1',port:38553,agent:false,method:'POST',path:'/'});
  assert.equal(Object.hasOwn(opts,'proxy'),false);assert.equal(Object.hasOwn(opts,'socketPath'),false);
  const req=new EventEmitter();req.destroy=()=>{};req.end=payload=>{
   assert.equal(JSON.parse(payload).method,'eth_chainId');assert.equal(Number(opts.headers['content-length']),payload.length);
   const res=new EventEmitter();res.statusCode=status;res.headers={location:'https://must-not-follow.invalid'};res.destroy=()=>{};
   queueMicrotask(()=>{callback(res);if(status===200){res.emit('data',Buffer.from('{"jsonrpc":"2.0","id":1,"result":"0x7a69"}'));res.emit('end');}});
  };return req;
 };
 assert.deepEqual(await mockDirectLoopbackRead(bootstrapRequest(0),fake(200)),{jsonrpc:'2.0',id:1,result:'0x7a69'});
 assert.equal(count,1);await assert.rejects(mockDirectLoopbackRead(bootstrapRequest(0),fake(302)),/bootstrap_read_http/);assert.equal(count,2);
 const http=(await import('node:http')).default;
 await assert.rejects(mockDirectLoopbackRead(bootstrapRequest(0),http.request),/fixture_transport_required/);
});
test('direct loopback fixture fails on oversized response and malformed UTF8',async()=>{
 const {mockDirectLoopbackRead}=await import('../first-candidate-offline-dev-bootstrap.mjs');
 const {EventEmitter}=await import('node:events');
 const fake=chunk=>(_opts,callback)=>{
  const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{
   const res=new EventEmitter();res.statusCode=200;res.destroy=()=>{};
   queueMicrotask(()=>{callback(res);res.emit('data',chunk);res.emit('end');});
  };return req;
 };
 await assert.rejects(mockDirectLoopbackRead(bootstrapRequest(0),fake(Buffer.alloc(65537))),/bootstrap_response_cap/);
 await assert.rejects(mockDirectLoopbackRead(bootstrapRequest(0),fake(Buffer.from([0xff]))),/bootstrap_response_invalid/);
});
