// Pure offline classifier only. No network, process environment, logging,
// message/stack, endpoint or arbitrary cause data. Never changes retry/authority.
const CODE_CATEGORY=Object.freeze({
 ENOTFOUND:'dns_resolution',EAI_AGAIN:'dns_resolution',EAI_FAIL:'dns_resolution',
 ETIMEDOUT:'connect_timeout',UND_ERR_CONNECT_TIMEOUT:'connect_timeout',
 ECONNREFUSED:'connection_refused',ECONNRESET:'connection_reset',EPIPE:'connection_reset',UND_ERR_SOCKET:'connection_reset',
 ENETUNREACH:'network_unreachable',EHOSTUNREACH:'network_unreachable',EACCES:'network_access_denied',EPERM:'network_access_denied',
 UNABLE_TO_VERIFY_LEAF_SIGNATURE:'tls_trust',SELF_SIGNED_CERT_IN_CHAIN:'tls_trust',DEPTH_ZERO_SELF_SIGNED_CERT:'tls_trust',
 UNABLE_TO_GET_ISSUER_CERT:'tls_trust',UNABLE_TO_GET_ISSUER_CERT_LOCALLY:'tls_trust',CERT_HAS_EXPIRED:'tls_trust',CERT_NOT_YET_VALID:'tls_trust',
 ERR_TLS_CERT_ALTNAME_INVALID:'tls_identity',ERR_SSL_WRONG_VERSION_NUMBER:'tls_protocol',ERR_SSL_UNSUPPORTED_PROTOCOL:'tls_protocol',
 UND_ERR_HEADERS_TIMEOUT:'response_timeout',UND_ERR_BODY_TIMEOUT:'response_timeout',
 ABORT_ERR:'aborted',UND_ERR_ABORTED:'aborted'
});
const NAME_CATEGORY=Object.freeze({AbortError:'aborted',TimeoutError:'operation_timeout'});
const ownValue=(x,k)=>{
 try{if(!x||typeof x!=='object')return undefined;const d=Object.getOwnPropertyDescriptor(x,k);return d&&Object.hasOwn(d,'value')?d.value:undefined;}catch{return undefined;}
};
function nativeDomName(x){
 try{const getter=Object.getOwnPropertyDescriptor(DOMException.prototype,'name')?.get;return typeof getter==='function'?getter.call(x):undefined;}catch{return undefined;}
}
function collect(error){
 const seen=new Set(),work=[error],categories=new Set();let visits=0;
 while(work.length&&visits<8){
  const x=work.shift();visits++;if(!x||typeof x!=='object'||seen.has(x))continue;seen.add(x);
  const code=ownValue(x,'code'),name=ownValue(x,'name')??nativeDomName(x);
  if(typeof code==='string'&&Object.hasOwn(CODE_CATEGORY,code))categories.add(CODE_CATEGORY[code]);
  else if(typeof name==='string'&&Object.hasOwn(NAME_CATEGORY,name))categories.add(NAME_CATEGORY[name]);
  const cause=ownValue(x,'cause');if(cause&&typeof cause==='object')work.push(cause);
  const errors=ownValue(x,'errors');
  try{if(Array.isArray(errors)){const n=ownValue(errors,'length');if(!Number.isSafeInteger(n)||n<0||n>4)return 'unknown_transport';for(let i=0;i<n;i++){const z=ownValue(errors,String(i));if(z&&typeof z==='object')work.push(z);}}}catch{return 'unknown_transport';}
 }
 return work.length===0&&categories.size===1?[...categories][0]:'unknown_transport';
}
// status is the caller-observed numeric response status, never a status
// extracted from an exception message. A success status is not a diagnosis.
export function classifyUpstreamFailure({error,httpStatus}={}){
 const status=Number.isInteger(httpStatus)&&httpStatus>=100&&httpStatus<=599&&httpStatus!==200?httpStatus:null;
 const category=status===null?collect(error):'http_status';
 return Object.freeze({schemaVersion:1,category,httpStatus:status,retryAllowed:false,authorityExpanded:false});
}
