import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeAeroFirstCrossPoolActualResponse as decode} from '../aero-first-cross-pool-actual-response.mjs';
const fakeKey='notRealFixtureKey_providerResponse123',fakeEndpoint='https://aero-response.invalid/'+fakeKey;
const secrets=[fakeKey,fakeEndpoint];
const body=(result,id=1)=>JSON.stringify({jsonrpc:'2.0',id,result});
function refuses(raw,reason,id=1,provided=secrets){
 assert.throws(()=>decode(raw,id,provided),e=>{
  assert.equal(e.message,reason);assert.equal(e.cause,undefined);
  assert(!String(e).includes(fakeKey));assert(!String(e).includes(fakeEndpoint));return true;
 });
}
test('real provider JSON whitespace and nested result, UTF8 Buffer/Uint8Array/string, exact result only',()=>{
 const result={number:'0x49f6a2a',transactions:['0x1234'],nested:[true,null,-12.125,{},['é','😀','a\n b','{}[]',true]]};
 const text=' \r\n'+JSON.stringify({id:42,result,jsonrpc:'2.0'},null,2)+'\t ';
 for(const wire of [text,Buffer.from(text),Uint8Array.from(Buffer.from(text))])assert.deepEqual(decode(wire,42,secrets),result);
 assert.equal(decode(body(null,63),63,secrets),null);
 assert.equal(decode(body('0x2105'),1,secrets),'0x2105');
 assert.equal(decode('{"jsonrpc":"2.0","id":1,"result":{"\u0061":true,"b":{"a":false}}}',1,secrets).a,true);
});
test('duplicate keys rejected at every level, including escaped equivalents, regardless of whitespace',()=>{
 for(const raw of [
  '{"jsonrpc":"2.0","id":2,"id":1,"result":"0x2105"}',
  '{"jsonrpc":"2.0","id":1,"result":1,"result":2}',
  '{"jsonrpc":"2.0","id":1,"result":{"a":1,"a":1}}',
  '{"jsonrpc":"2.0","id":1,"result":[ {"nested": {"a": 1, "\\u0061":2}}]}',
  '{"jsonrpc":"2.0","\\u0069d":2,"id":1,"result":null}',
  '{"jsonrpc":"2.0","id":1,"result":{"😀":1,"\\ud83d\\ude00":2}}',
  '{"jsonrpc":"2.0","id":1,"result":{"\\/":1,"/":2}}',
  '{"jsonrpc":"2.0","id":1,"result":{"x\\n":1,"x\\u000a":2}}'
 ])refuses(raw,'malformed_json');
 assert.deepEqual(decode('{"jsonrpc":"2.0","id":1,"result":{"a":1,"nested":{"a":2}}}',1,secrets),{a:1,nested:{a:2}});
});
test('malformed JSON lexical grammar, malformed Unicode and prototype-related keys fail closed',()=>{
 for(const token of ['[1,]','{"a":1,}','[1 2]','{"a" 2}','01','-.2','+1','1.','1e+','NaN','Infinity','1e400','9007199254740993','-0','"\\q"','"\\u00xx"','"\\ud800"','"\\udc00"','{"__proto__":1}','{"\\u0063onstructor":1}','{"prototype":1}','{"toJSON":1}','"\t"','false false'])refuses('{"jsonrpc":"2.0","id":1,"result":'+token+'}','malformed_json');
 refuses('','malformed_json');refuses(body(null)+'junk','malformed_json');
 refuses('\uFEFF'+body(null),'malformed_json');
 refuses(body(null).replace('null','"\uD800"'),'invalid_utf8');
 // Raw UTF-8 malformed bytes, overlong and encoded lone surrogate.
 for(const invalid of [[0xff],[0xc0,0xaf],[0xed,0xa0,0x80],[0xe2,0x82]])refuses(new Uint8Array(invalid),'invalid_utf8');
});
test('strict exact numeric ID token and response envelope; error body never leaked',()=>{
 for(const raw of [
  '{"jsonrpc":"2.0","id":2,"result":null}',
  '{"jsonrpc":"2.0","id":"1","result":null}',
  '{"jsonrpc":"2.0","id":1.000000000000000000001,"result":null}',
  '{"jsonrpc":"2.0","id":1e0,"result":null}',
  '{"jsonrpc":"2.0","id":1,"error":{"message":"untrusted arbitrary detail"}}',
  '{"jsonrpc":"2.0","id":1,"result":null,"error":null}',
  '{"jsonrpc":"2.0","id":1,"result":null,"extra":false}',
  '{"jsonrpc":"2.0","id":1}',
  '{"jsonrpc":2,"id":1,"result":null}',
  'null','[]','"result"'
 ])refuses(raw,'provider_rpc_error');
 for(const id of [0,64,1.5,'1',null,Infinity])refuses(body(null),'provider_rpc_error',id);
});
test('raw, escaped, decoded key/value and normalized secret echo refusals',()=>{
 refuses(body(fakeKey),'credential_echo_refused');
 refuses('{"jsonrpc":"2.0","id":1,"result":"\\u006eotRealFixtureKey_providerResponse123"}','credential_echo_refused');
 refuses('{"jsonrpc":"2.0","id":1,"result":{"\\u006eotRealFixtureKey_providerResponse123":true}}','credential_echo_refused');
 refuses('{"jsonrpc":"2.0","id":1,"result":"https:\\/\\/aero-response.invalid/notRealFixtureKey_providerResponse123"}','credential_echo_refused');
 refuses('malformed prefix '+fakeKey,'credential_echo_refused');
 refuses(JSON.stringify({jsonrpc:'2.0',id:1,error:{message:fakeEndpoint}}),'credential_echo_refused');
 // Secret containing a quote and backslash is detected in the decoded string.
 const special='fake"secret\\value';
 refuses(body(special),'credential_echo_refused',1,[special]);
});
test('strict length, node and depth caps; no caller-supplied JS callbacks or secret-list hooks',()=>{
 const exact=body('x'.repeat(600000-body('').length));
 assert.equal(Buffer.byteLength(exact),600000);assert.equal(decode(exact,1,secrets).length,600000-body('').length);
 refuses(exact+' ','response_too_large');
 refuses(Buffer.alloc(600001,32),'response_too_large');
 refuses(body('😀'.repeat(150001)),'response_too_large');
 refuses(body('['.repeat(25)),'provider_rpc_error',64);
 refuses('{"jsonrpc":"2.0","id":1,"result":'+'['.repeat(25)+'0'+']'.repeat(25)+'}','response_too_large');
 refuses('{"jsonrpc":"2.0","id":1,"result":['+'0,'.repeat(200000)+'0]}','response_too_large');
 refuses(body(null),'provider_rpc_error',1,[]);
 refuses(body(null),'provider_rpc_error',1,['']);
 refuses(body(null),'provider_rpc_error',1,['x'.repeat(32769)]);
 let calls=0;
 const bad=[fakeKey];Object.defineProperty(bad,'0',{enumerable:true,get(){calls++;return fakeKey;}});
 refuses(body(null),'provider_rpc_error',1,bad);
 const proxy=new Proxy([fakeKey],{ownKeys(){calls++;return ['0','length'];}});refuses(body(null),'provider_rpc_error',1,proxy);
 const hidden=[fakeKey];hidden[Symbol('hidden')]=1;refuses(body(null),'provider_rpc_error',1,hidden);
 const input=new Proxy(Buffer.from(body(null)),{get(){calls++;return null;}});refuses(input,'provider_rpc_error');
 const typed=Uint8Array.from(Buffer.from(body(null)));Object.defineProperty(typed,'byteLength',{get(){calls++;return 0;}});
 assert.equal(decode(typed,1,secrets),null);assert.equal(calls,0);
});
