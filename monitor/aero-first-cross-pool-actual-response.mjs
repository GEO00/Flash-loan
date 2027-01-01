// Pure bounded JSON-RPC response decoding for the fixed 63-read scope.
// Real JSON whitespace is allowed; duplicate decoded object keys are not.
// No I/O, network, environment, capability discovery, or execution authority.
import {types as utilTypes} from 'node:util';

const MAX_BYTES=600000,MAX_DEPTH=24,MAX_NODES=200000,MAX_SECRETS=16,MAX_SECRET_BYTES=32768;
const ERRORS=new Set(['response_too_large','invalid_utf8','malformed_json','credential_echo_refused','provider_rpc_error']);
class SafeResponseError extends Error {}
const refuse=code=>{throw new SafeResponseError(code)};
const need=(v,code)=>{if(!v)refuse(code)};
const intrinsicTypedArray=Object.getPrototypeOf(Uint8Array.prototype);
const viewGet=name=>Object.getOwnPropertyDescriptor(intrinsicTypedArray,name).get;
const getBuffer=viewGet('buffer'),getOffset=viewGet('byteOffset'),getLength=viewGet('byteLength');
const applyGet=(getter,value)=>Reflect.apply(getter,value,[]);
const isWellFormed=s=>String.prototype.isWellFormed.call(s);

function explicitSecrets(list){
 need(typeof list==='object'&&list!==null&&!utilTypes.isProxy(list)&&Array.isArray(list)&&Object.getPrototypeOf(list)===Array.prototype,'provider_rpc_error');
 const ds=Object.getOwnPropertyDescriptors(list),keys=Reflect.ownKeys(ds),length=ds.length;
 need(length&&Object.hasOwn(length,'value')&&Number.isSafeInteger(length.value)&&length.value>=1&&length.value<=MAX_SECRETS&&keys.length===length.value+1&&keys.every(k=>typeof k==='string'),'provider_rpc_error');
 const secrets=[];let total=0;
 for(let i=0;i<length.value;i++){
  const k=String(i),d=ds[k];
  need(Object.hasOwn(ds,k)&&d&&d.enumerable&&Object.hasOwn(d,'value')&&typeof d.value==='string'&&d.value.length>0&&d.value.length<=MAX_SECRET_BYTES&&isWellFormed(d.value),'provider_rpc_error');
  total+=Buffer.byteLength(d.value);need(total<=MAX_SECRET_BYTES,'provider_rpc_error');secrets.push(d.value);
 }
 return secrets;
}
function rawText(raw){
 if(typeof raw==='string'){
  need(raw.length<=MAX_BYTES&&Buffer.byteLength(raw)<=MAX_BYTES,'response_too_large');
  need(isWellFormed(raw),'invalid_utf8');return raw;
 }
 need(raw!==null&&typeof raw==='object'&&!utilTypes.isProxy(raw)&&utilTypes.isUint8Array(raw),'provider_rpc_error');
 // Use intrinsic accessors, never caller-supplied Buffer/typed-array properties.
 const n=applyGet(getLength,raw),buffer=applyGet(getBuffer,raw),offset=applyGet(getOffset,raw);
 need(n<=MAX_BYTES,'response_too_large');
 need(!utilTypes.isSharedArrayBuffer(buffer),'provider_rpc_error');
 try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(new Uint8Array(buffer,offset,n));}
 catch{refuse('invalid_utf8');}
}
const secretScreen=(s,secrets)=>{if(secrets.some(key=>s.includes(key)))refuse('credential_echo_refused');};
const forbiddenKeys=new Set(['__proto__','constructor','prototype','toJSON']);

// Validate the whole JSON grammar and record each decoded object key before
// JSON.parse can silently collapse duplicates. Escapes are decoded per string
// with the built-in parser only after their lexical extent has been checked.
// No regex split/parsing of object members or bracket nesting.
function scanStrictJSON(text,secrets){
 let i=0,nodes=0,rootIdToken=null;
 const bad=()=>refuse('malformed_json');
 const count=()=>{need(++nodes<=MAX_NODES,'response_too_large');};
 const ws=()=>{while(i<text.length&&(text[i]===' '||text[i]==='\t'||text[i]==='\r'||text[i]==='\n'))i++;};
 const digit=c=>typeof c==='string'&&c>='0'&&c<='9';
 const hex=c=>typeof c==='string'&&((c>='0'&&c<='9')||(c>='a'&&c<='f')||(c>='A'&&c<='F'));
 function string(){
  if(text[i]!=='"')bad();
  const start=i++;
  while(i<text.length){
   const c=text[i++];
   if(c==='"'){
    let value;try{value=JSON.parse(text.slice(start,i));}catch{bad();}
    if(!isWellFormed(value))bad();
    secretScreen(value,secrets);return value;
   }
   if(c.charCodeAt(0)<32)bad();
   if(c==='\\'){
    const escaped=text[i++];
    if(escaped==='u'){
     for(let j=0;j<4;j++)if(!hex(text[i++]))bad();
    }else if(!['"','\\','/','b','f','n','r','t'].includes(escaped))bad();
   }
  }
  bad();
 }
 function number(){
  const start=i;
  if(text[i]==='-')i++;
  if(text[i]==='0')i++;
  else {
   if(!digit(text[i])||text[i]==='0')bad();
   do{i++;}while(digit(text[i]));
  }
  if(text[i]==='.'){
   i++;if(!digit(text[i]))bad();
   do{i++;}while(digit(text[i]));
  }
  if(text[i]==='e'||text[i]==='E'){
   i++;if(text[i]==='+'||text[i]==='-')i++;
   if(!digit(text[i]))bad();
   do{i++;}while(digit(text[i]));
  }
  const v=Number(text.slice(start,i));
  if(!Number.isFinite(v)||Object.is(v,-0)||(Number.isInteger(v)&&!Number.isSafeInteger(v)))bad();
 }
 function object(depth){
  i++;ws();const keys=new Set();
  if(text[i]==='}'){i++;return;}
  while(i<text.length){
   count();const key=string();
   if(keys.has(key)||forbiddenKeys.has(key))bad();keys.add(key);
   ws();if(text[i++]!==':')bad();ws();const start=i;value(depth+1);
   if(depth===0&&key==='id')rootIdToken=text.slice(start,i);
   ws();
   const delimiter=text[i++];
   if(delimiter==='}')return;
   if(delimiter!==',')bad();ws();
  }
  bad();
 }
 function array(depth){
  i++;ws();if(text[i]===']'){i++;return;}
  while(i<text.length){
   value(depth+1);ws();const delimiter=text[i++];
   if(delimiter===']')return;
   if(delimiter!==',')bad();ws();
  }
  bad();
 }
 function value(depth){
  need(depth<=MAX_DEPTH,'response_too_large');count();ws();
  const c=text[i];
  if(c==='{')object(depth);
  else if(c==='[')array(depth);
  else if(c==='"')string();
  else if(c==='-'||digit(c))number();
  else if(text.startsWith('true',i))i+=4;
  else if(text.startsWith('false',i))i+=5;
  else if(text.startsWith('null',i))i+=4;
  else bad();
 }
 value(0);ws();if(i!==text.length)bad();return rootIdToken;
}

export function decodeAeroFirstCrossPoolActualResponse(raw,expectedId,secretStrings){
 try{
  need(Number.isSafeInteger(expectedId)&&expectedId>=1&&expectedId<=63,'provider_rpc_error');
  const secrets=explicitSecrets(secretStrings);
  const text=rawText(raw);
  secretScreen(text,secrets);
  const rootIdToken=scanStrictJSON(text,secrets);
  let parsed;try{parsed=JSON.parse(text);}catch{refuse('malformed_json');}
  // Normalized JSON and all decoded individual strings (checked by scanner)
  // supplement the raw byte/text echo check, including escaped keys/values.
  secretScreen(JSON.stringify(parsed),secrets);
  need(parsed!==null&&typeof parsed==='object'&&!Array.isArray(parsed)&&Object.keys(parsed).length===3
   &&Object.hasOwn(parsed,'jsonrpc')&&Object.hasOwn(parsed,'id')&&Object.hasOwn(parsed,'result')
   &&parsed.jsonrpc==='2.0'&&rootIdToken===String(expectedId)&&typeof parsed.id==='number'&&Number.isSafeInteger(parsed.id)&&parsed.id===expectedId,'provider_rpc_error');
  return parsed.result;
 }catch(e){
  // Exact safe categories only; never pass through JSON.parse text, a raw
  // response body, caller credential, unexpected exception or exception cause.
  if(e instanceof SafeResponseError&&ERRORS.has(e.message))throw new Error(e.message);
  throw new Error('malformed_json');
 }
}
