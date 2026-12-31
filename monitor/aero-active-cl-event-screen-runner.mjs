// One frozen historical Aero active CL event-centered raw-state screen, read-only provider calls only.
// No live scan, executable quote, signing, retry, fallback, or arbitrary queries.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,existsSync,fstatSync,lstatSync,unlinkSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {Interface} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {verifyPrecedingControlLanes,readVerifiedEvidence as replayControl} from './weth-usdc-lowfee-control-state-runner.mjs';
import {buildManifest,observe,replay,bytes,sha,journalBytes,PREFIX,nextRequest,normalizeJournalEntry,classifyRpcEnvelope} from './aero-active-cl-event-screen.mjs';

const file=n=>new URL('../docs/evidence/'+PREFIX+n,import.meta.url);
const sharedLock=new URL('../docs/evidence/base-2026-12-31-market-read-exclusive.lock',import.meta.url);
const ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const detach=x=>JSON.parse(JSON.stringify(x));
const LOCAL_FAILURE=Symbol('aero-active-cl-event-screen-transport-local-failure');

const EVENT_HASH='0xe892439d850f2a7aed242fe84fef5d157607c66ec44e1eea7cc59517d8aa90a0';
const EVENT_NUMBER=77556242n,PARENT_NUMBER=77556241n;
const TX_IDS=Object.freeze(['0x09632cd1bff0d462a3b91381e81e814af746c3f3bdeddb54b27fa3331179b6ea','0x084c24ed49be3db46654c50bb537f3953440f3d2d0140e7f1056b60ccd829ba2']);
const EVENT_HEX='0x'+EVENT_NUMBER.toString(16),PARENT_HEX='0x'+PARENT_NUMBER.toString(16);
const validHash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x)&&!/^0x0{64}$/.test(x);
const validAddress=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x);
const quantityEquals=(x,n)=>typeof x==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(x)&&BigInt(x)===BigInt(n);
const lower=x=>typeof x==='string'?x.toLowerCase():null;
const selectedTxsBound=h=>Array.isArray(h?.transactions)&&TX_IDS.every((id,i)=>lower(h.transactions[i+2])===id);
function headerBound(h,number,hash){
 if(!h||h.number!==number||h.hash!==hash||!validHash(h.parentHash))return false;
 try{return reconstructHeaderHash(h)===hash}catch{return false}
}
// Pure evidence inspection only. Explicit expected fields allow synthetic
// header unit tests without changing the actual transport's frozen scope.
export function inspectHeaderBinding(event,parent,{eventHash,eventNumber,parentNumber}){
 try{
  if(!validHash(eventHash)||BigInt(eventNumber)-BigInt(parentNumber)!==1n||!headerBound(event,eventNumber,eventHash)||!headerBound(parent,parentNumber,event.parentHash))return null;
  return parent.hash;
 }catch{return null}
}
// Pure substitution, not an RPC entry point. Only one immutable template
// position can bind a parent hash. Production supplies verifiedParentHash
// only after BOTH independently reconstructed headers agree.
export function materializeParentTemplate(template,verifiedParentHash){
 const x=detach(template);
 if(x.params?.[1]!=='$parentHash')return x;
 ok(validHash(verifiedParentHash)&&['eth_getCode','eth_call'].includes(x.method)&&x.params.length===2,'parent_binding_unverified');
 x.params[1]=verifiedParentHash;return x;
}
// Independent finite target and calldata inventory per head. The manifest
// alone is not allowed to expand this cohort. All getters are read-only
// selectors and exact fixed arguments, with no caller context or unknown
// pointer follow-up.
const KNOWN=Object.freeze({
 aero_factory:'0x9cb220581b91b0c83223012fe69688b92ad07a76',
 aero_implementation:'0x1642634c8cb1c9f1b84c9a1a08534f8c3f4e89f8',
 aero_usdc_clone:'0x422df9aa896e883c9cdcbad309c0785b7364a1cf',
 aero_weth_clone:'0xc85d5cb72d1aad6f152a8decad228ae4a59ac9b3',
 hook:'0xc0ed888afe87ed1acf01d9f19bb850159e3ce434',
 uni_factory:'0x33128a8fc17869897dce68ed026d694621f6fdfd',
 uni_pool:'0xb4cb800910b228ed3d0834cf79d697127bbb00e5'
});
const WETH='0x4200000000000000000000000000000000000006',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const VIEW_ABI=new Interface(['function poolImplementation() view','function defaultSwapHook() view','function poolSwapHook(address) view','function getPoolSwapHook(address) view','function FACTORY() view','function factory() view','function token0() view','function token1() view','function tickSpacing() view','function slot0() view','function liquidity() view','function getPool(address,address,uint24) view','function fee() view','function dynamicFeeConfig(address) view','function blockFee(address,uint256) view']);
const codeKey=(role,to)=>JSON.stringify(['eth_getCode','code',role,to.toLowerCase()]);
const viewKey=(role,to,data)=>JSON.stringify(['eth_call',role,to.toLowerCase(),data.toLowerCase()]);
function expectedHeadKeys(number){
 const keys=Object.entries(KNOWN).map(([role,to])=>codeKey(role,to));
 const call=(role,to,fn,args=[])=>keys.push(viewKey(role,to,VIEW_ABI.encodeFunctionData(fn,args)));
 call('pool_implementation',KNOWN.aero_factory,'poolImplementation');
 call('default_hook',KNOWN.aero_factory,'defaultSwapHook');
 for(const pool of [KNOWN.aero_usdc_clone,KNOWN.aero_weth_clone]){call('raw_hook',KNOWN.aero_factory,'poolSwapHook',[pool]);call('resolved_hook',KNOWN.aero_factory,'getPoolSwapHook',[pool]);}
 call('hook_factory',KNOWN.hook,'FACTORY');
 for(const pool of [KNOWN.aero_usdc_clone,KNOWN.aero_weth_clone]){
  for(const [role,fn] of [['pool_factory','factory'],['token0','token0'],['token1','token1'],['tick_spacing','tickSpacing'],['slot0','slot0'],['liquidity','liquidity']])call(role,pool,fn);
 }
 call('uni_registration',KNOWN.uni_factory,'getPool',[WETH,USDC,100]);
 for(const [role,fn] of [['pool_factory','factory'],['token0','token0'],['token1','token1'],['fee','fee'],['tick_spacing','tickSpacing'],['slot0','slot0'],['liquidity','liquidity']])call(role,KNOWN.uni_pool,fn);
 for(const pool of [KNOWN.aero_usdc_clone,KNOWN.aero_weth_clone]){call('dynamic_fee_config',KNOWN.hook,'dynamicFeeConfig',[pool]);call('block_fee',KNOWN.hook,'blockFee',[pool,number]);}
 return keys.sort();
}
function headScopeMatches(rows,number){
 try{
  const got=rows.map(r=>r.method==='eth_getCode'?codeKey(r.codeRole,r.params[0]):viewKey(r.role,r.params[0].to,r.params[0].data)).sort();
  return got.length===38&&eq(got,expectedHeadKeys(number));
 }catch{return false}
}
export function validateFixedScope(m){
 if(!Array.isArray(m.requests)||m.requests.length!==85||!m.requests.every((r,i)=>r.id===i+1)||m.heads?.event?.hash!==EVENT_HASH||m.heads.event.numberHex!==EVENT_HEX||m.heads?.parent?.numberHex!==PARENT_HEX||m.heads.parent.hash!==null)return false;
 const [chain,event,parent,tx0,receipt0,tx1,receipt1]=m.requests;
 if(!eq(m.requests.slice(0,7).map(r=>r.role),['chain','event_pre','parent_pre','selected_tx','selected_receipt','selected_tx','selected_receipt'])||!eq(m.requests.slice(-2).map(r=>r.role),['event_post','parent_post'])||!Array.isArray(m.selectedEvents)||m.selectedEvents.length!==2||!m.selectedEvents.every((r,i)=>r.transactionHash===TX_IDS[i]&&r.blockHash===EVENT_HASH&&r.blockNumber===String(EVENT_NUMBER)&&r.transactionIndex===String(i+2)&&r.logIndex===(i?'5':'2')&&r.poolAddress===(i?KNOWN.aero_weth_clone:KNOWN.aero_usdc_clone)))return false;
 const pair=(r,method,params)=>r.method===method&&eq(r.params,params);
 if(!pair(chain,'eth_chainId',[])||!pair(event,'eth_getBlockByNumber',[EVENT_HEX,false])||!pair(parent,'eth_getBlockByNumber',[PARENT_HEX,false])||!pair(tx0,'eth_getTransactionByHash',[TX_IDS[0]])||!pair(receipt0,'eth_getTransactionReceipt',[TX_IDS[0]])||!pair(tx1,'eth_getTransactionByHash',[TX_IDS[1]])||!pair(receipt1,'eth_getTransactionReceipt',[TX_IDS[1]])||!pair(m.requests[83],'eth_getBlockByNumber',[EVENT_HEX,false])||!pair(m.requests[84],'eth_getBlockByNumber',[PARENT_HEX,false]))return false;
 const slots=m.requests.slice(7,83);
 if(slots.filter(r=>r.params[1]==='$parentHash').length!==38||slots.filter(r=>r.params[1]===EVENT_HASH).length!==38)return false;
 if(!slots.slice(0,38).every(r=>r.headRole==='parent'&&r.params[1]==='$parentHash')||!slots.slice(38).every(r=>r.headRole==='event'&&r.params[1]===EVENT_HASH)||!headScopeMatches(slots.slice(0,38),PARENT_NUMBER)||!headScopeMatches(slots.slice(38),EVENT_NUMBER))return false;
 return slots.every(r=>r.params.length===2&&(
  r.method==='eth_getCode'&&validAddress(r.params[0])||
  r.method==='eth_call'&&r.params[0]&&eq(Object.keys(r.params[0]).sort(),['data','to'])&&validAddress(r.params[0].to)&&/^0x[0-9a-f]{8}(?:[0-9a-f]{64})*$/i.test(r.params[0].data)
 ));
}
function privateTransport(endpoint,m,{fetcher=fetch,now=Date.now}={}){
 const fixed=buildManifest();
 ok(eq(m,fixed),'transport_manifest_changed');
 // Do not retain the caller's mutable manifest, or trust the caller's
 // toJSON hook when constructing the actual wire payload.
 m=detach(fixed);
 ok(validateFixedScope(m)&&m.limits.maxOriginReads===85&&m.limits.paceMs===545&&m.limits.minPaceMs===535&&m.limits.timeoutMs===12000&&m.limits.maxResponseBytes===600000&&m.limits.maxElapsedMs===180000&&m.limits.maxArchiveBytes===12*1024*1024&&m.limits.maxJournalBytes===6*1024*1024&&m.startUtc==='2026-12-31T10:30:00.000Z'&&m.endUtc==='2026-12-31T10:55:00.000Z','transport_manifest_scope');
 ok(typeof endpoint==='string'&&/^https:\/\/base-mainnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(endpoint),'dedicated_endpoint_required');
 let u;try{u=new URL(endpoint)}catch{throw Error('dedicated_endpoint_required')}
 ok(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_endpoint_required');
 const key=u.pathname.slice(4),target=u.href,start=Date.parse(m.startUtc),end=Date.parse(m.endUtc);
 let stopped=false,busy=false,first=null,last=null,journalSize=0,eventHeader=null,verifiedParentHash=null;const privateJournal=[];
 return async req=>{
  const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r,[LOCAL_FAILURE]:true})};
  if(stopped||busy||privateJournal.length>=m.requests.length||privateJournal.length>=m.limits.maxOriginReads)fail('fixed_scope_refused');
  const t=now();
  if(!Number.isSafeInteger(t))fail('transport_time_budget');
  if(first===null){if(t<start||t>=end)fail('start_window_closed');first=t;}
  if(t<start||t>=end||t-first>=m.limits.maxElapsedMs||t<first||(last!==null&&t-last<m.limits.minPaceMs))fail('transport_time_budget');
  const st=new Date(t).toISOString(),budget=Math.min(m.limits.timeoutMs,m.limits.maxElapsedMs-(t-first),end-t);
  let s;
  try{
   s=nextRequest(privateJournal,new Date(first).toISOString(),st);
   // The next request must satisfy both independent replay and the frozen
   // immutable sequence, not arbitrary data contained in provider results.
   if(!s||!eq(s,materializeParentTemplate(m.requests[privateJournal.length],verifiedParentHash)))fail('fixed_scope_refused');
   if(req?.jsonrpc!=='2.0'||Object.keys(req).sort().join(',')!=='id,jsonrpc,method,params'||req.id!==s.id||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');
  }catch(e){if(e?.[LOCAL_FAILURE])throw e;fail('fixed_scope_refused');}
  busy=true;
  // Replay work itself may consume the remaining time; re-read the real
  // clock before any origin is authorized, without shifting journal start.
  const preflight=now();
  if(!Number.isSafeInteger(preflight)||preflight<t||preflight>=end||preflight-first>=m.limits.maxElapsedMs||preflight-t>=budget)fail('transport_time_budget');
  const remaining=Math.min(budget-(preflight-t),m.limits.maxElapsedMs-(preflight-first),end-preflight);
  let res;
  try{
   res=await fetcher(target,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:s.id,method:s.method,params:s.params}),
    redirect:'error',signal:AbortSignal.timeout(Math.max(1,remaining))});
  }catch{fail('transport_error');}
  if(!res?.ok){
   try{await res?.body?.cancel()}catch{}
   // Never interpolate untrusted arbitrary provider text into safe errors.
   const status=res?.status;
   if(Number.isInteger(status)&&status>=100&&status<=599)fail('http_'+status);
   fail('transport_error');
  }
  let n=0,parts=[];
  try{
   for await(const chunk of res.body){
    if(!(chunk instanceof Uint8Array))fail('response_read_error');
    n+=chunk.length;if(n>m.limits.maxResponseBytes)fail('response_too_large');
    parts.push(chunk);
   }
  }catch(e){if(e?.[LOCAL_FAILURE])throw e;fail('response_read_error');}
  let raw;
  try{raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(raw.includes(key)||raw.includes(target))fail('credential_echo_refused');
  let v;try{v=JSON.parse(raw);}catch{fail('malformed_json');}
  // Parse then serialize as well to detect escaped credential echoes.
  const parsed=JSON.stringify(v);if(parsed.includes(key)||parsed.includes(target))fail('credential_echo_refused');
  let response;
  try{response=classifyRpcEnvelope(v,s);}catch{fail('provider_rpc_error');}
  if(response?.kind!=='result'||Object.keys(response).sort().join(',')!=='kind,result')fail('provider_rpc_error');
  if(Buffer.byteLength(JSON.stringify(response.result))>m.limits.maxResponseBytes)fail('response_too_large');
  const f=now();
  if(stopped)fail('fixed_scope_refused');
  if(!Number.isSafeInteger(f)||f<t||f-t>budget||f-first>m.limits.maxElapsedMs||f>=end)fail('transport_time_budget');
  const fi=new Date(f).toISOString();
  // Detached raw-response evidence. Malformed event/header content remains
  // visible to the collector's journal; its nextRequest replay cannot advance
  // on invalid evidence. The returned object cannot mutate the private journal.
  let row;try{row=normalizeJournalEntry(s,detach(response),st,fi);}
  catch{fail('provider_rpc_error');}
  const rowBytes=journalBytes([row]).length;
  // Reserve a bounded final error-row slot; never permit a retained result
  // to push the independent journal over its frozen archive allowance.
  if(journalSize+rowBytes+4096>m.limits.maxJournalBytes)fail('response_too_large');
  journalSize+=rowBytes;privateJournal.push(row);
  // Retain the exact contrary response for observer/replay, but do not let
  // failed independent header or transaction binding authorize another read.
  const value=response.result;
  if(s.id===2){if(headerBound(value,EVENT_HEX,EVENT_HASH)&&selectedTxsBound(value))eventHeader=detach(value);else stopped=true;}
  if(s.id===3){verifiedParentHash=inspectHeaderBinding(eventHeader,value,{eventHash:EVENT_HASH,eventNumber:EVENT_HEX,parentNumber:PARENT_HEX});if(!verifiedParentHash)stopped=true;}
  if(s.id===4||s.id===6){const i=(s.id-4)/2,tx=TX_IDS[i];if(!value||value.hash!==tx||value.blockHash!==EVENT_HASH||value.blockNumber!==EVENT_HEX||typeof value.transactionIndex!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/.test(value.transactionIndex)||BigInt(value.transactionIndex)!==BigInt(m.selectedEvents[i].transactionIndex))stopped=true;}
  if(s.id===5||s.id===7){
   const i=(s.id-5)/2,tx=TX_IDS[i],prior=privateJournal[s.id-2]?.result,e=m.selectedEvents[i];
   if(!value||lower(value.transactionHash)!==tx||lower(value.blockHash)!==EVENT_HASH||!quantityEquals(value.blockNumber,EVENT_NUMBER)||!quantityEquals(value.status,1)||!quantityEquals(value.transactionIndex,e.transactionIndex)||!quantityEquals(prior?.transactionIndex,e.transactionIndex)||!Array.isArray(value.logs)||value.logs.length>1024)stopped=true;
   else{const logs=value.logs.filter(l=>quantityEquals(l?.logIndex,e.logIndex));const l=logs[0];if(logs.length!==1||lower(l.address)!==e.poolAddress||lower(l.transactionHash)!==tx||lower(l.blockHash)!==EVENT_HASH||!quantityEquals(l.blockNumber,EVENT_NUMBER)||!quantityEquals(l.transactionIndex,e.transactionIndex)||Object.hasOwn(l,'removed')&&l.removed!==false||!Array.isArray(l.topics)||!eq(l.topics.map(lower),e.topics)||lower(l.data)!==e.data)stopped=true;}
  }
  if(s.id===84&&(!headerBound(value,EVENT_HEX,EVENT_HASH)||!selectedTxsBound(value)))stopped=true;
  if(s.id===85&&(!verifiedParentHash||!headerBound(value,PARENT_HEX,verifiedParentHash)))stopped=true;
  busy=false;last=f;return response;
 };
}

// Explicit test-only injection; the production transport is private to the
// gated CLI path and cannot run as an arbitrary imported default fetch.
export function mockTransport(endpoint,m,options){
 ok(typeof options?.fetcher==='function'&&options.fetcher!==fetch,'mock_fetcher_required');
 return privateTransport(endpoint,m,options);
}

// Exact latest actual terminal acquisition; previous older lineage is
// recursively replayed by its own frozen verification gate.
const PRIOR_CONTROL=Object.freeze({manifest:'12ea2a64fa2265ac5d48775809dcce3c3a44fb2adcf339a234c47a7f91f8cdef',rg:'f0171704ebedce5bef15be56b7e51907c183ff0023cc3c53615292da7a76fb70',rr:'10d408cb181d210d5c2ca7c4043690c7626e5837034dd72221d1ba3e724a43ad',jg:'1f7de5e01b21c7c06e654d78c2efc320a5c3cde37c465585a51b12039bf34e5a',jr:'fb1774df37497d72810de34a1c78aaf1bc5aac260704de9e3b339a100e4ffced'});
export function verifyPrecedingEventLanes(now=Date.now()){
 const preceding=verifyPrecedingControlLanes(now),p=PRIOR_CONTROL;
 const f=n=>new URL('../docs/evidence/base-2026-12-31-weth-usdc-lowfee-control-state-'+n,import.meta.url);
 ok(sha(readFileSync(f('manifest.json')))===p.manifest,'control_manifest_mismatch');
 const lock=JSON.parse(readFileSync(f('acquisition.lock')));ok(lock.manifestSHA256===p.manifest,'control_lock_mismatch');
 const a=replayControl(f('result.json.gz'),p.rg,p.rr,f('journal.jsonl.gz'),p.jg,p.jr);
 ok(a.sourceType==='historical_weth_usdc_lowfee_control_state'&&a.status==='observed_historical_lowfee_control_state_only'&&a.failure===null&&a.requests===26&&a.manifestSHA256===p.manifest&&a.projection.canonicalRecheckMatched===true&&Date.parse(a.startedAt)>=Date.parse(lock.startedAt),'control_terminal_not_complete');
 ok(Number.isSafeInteger(now)&&Date.parse(a.startedAt)-Date.parse(preceding.finishedAt)>=535&&now-Date.parse(a.finishedAt)>=535&&now-Date.parse(a.journal.at(-1).finishedAt)>=535,'control_overlap_or_pace');
 return {...preceding,lowfeeControlRequests:26,finishedAt:a.finishedAt};
}
export function readVerifiedEvidence(resultPath,gzipResultSHA,rawResultSHA,journalPath,gzipJournalSHA,rawJournalSHA){
 const m=buildManifest(),read=(p,g,r,cap)=>{
  ok(/^[0-9a-f]{64}$/.test(g)&&/^[0-9a-f]{64}$/.test(r),'archive_hash_shape');
  const b=readFileSync(p);ok(b.length<=cap&&sha(b)===g,'gzip_digest');
  const raw=gunzipSync(b,{maxOutputLength:cap});ok(sha(raw)===r,'raw_digest');return raw;
 };
 const raw=read(resultPath,gzipResultSHA,rawResultSHA,m.limits.maxArchiveBytes),journal=read(journalPath,gzipJournalSHA,rawJournalSHA,m.limits.maxJournalBytes);
 const a=JSON.parse(raw),j=journal.length?journal.toString().trimEnd().split('\n').map(JSON.parse):[];
 ok(bytes(a).equals(raw)&&journalBytes(j).equals(journal),'archive_noncanonical');
 return replay(a,m,j);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let sharedFd=null,sharedIdentity=null;
 try{
  const m=buildManifest();
  if(process.argv.length===3&&process.argv[2]==='--manifest')process.stdout.write(bytes(m));
  else if(process.argv.length===7&&process.argv[2]==='--replay'){
   const [rg,rr,jg,jr]=process.argv.slice(3),a=readVerifiedEvidence(file('result.json.gz'),rg,rr,file('journal.jsonl.gz'),jg,jr);
   console.log(JSON.stringify({verifiedArchiveReplay:true,status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
  }else{
   ok(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'approved_manifest_required');
   const mf=readFileSync(file('manifest.json'));ok(sha(mf)===process.argv[3]&&bytes(m).equals(mf),'approved_manifest_changed');
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   verifyPrecedingEventLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   ok(['acquisition.lock','result.json','result.json.gz','journal.jsonl','journal.jsonl.gz'].every(n=>!existsSync(file(n))),'sample_already_retained');
   sharedFd=openSync(sharedLock,'wx',0o600);sharedIdentity=fstatSync(sharedFd);
   writeFileSync(sharedFd,JSON.stringify({profile:'aero-active-cl-event-screen',manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(sharedFd);
   verifyPrecedingEventLanes(Date.now());
   ok(Date.now()>=Date.parse(m.startUtc)&&Date.now()<Date.parse(m.endUtc),'start_window_closed');
   const persistent=openSync(file('acquisition.lock'),'wx',0o600);try{writeFileSync(persistent,JSON.stringify({manifestSHA256:process.argv[3],startedAt:new Date().toISOString()})+'\n');fsyncSync(persistent);}finally{closeSync(persistent);}
   const rpc=privateTransport(process.env.BASE_RPC_URL||'',m),fd=openSync(file('journal.jsonl'),'wx',0o600);let a;
   try{a=await observe(rpc,{m,approvedSHA:process.argv[3],onJournal:r=>{writeFileSync(fd,JSON.stringify(r)+'\n');fsyncSync(fd);}});}finally{closeSync(fd);}
   ok(a.sourceType==='historical_aero_cl_event_screen','actual_source_required');
   const b=bytes(a),j=readFileSync(file('journal.jsonl'));ok(b.length<=m.limits.maxArchiveBytes&&j.length<=m.limits.maxJournalBytes&&journalBytes(a.journal).equals(j),'archive_limit_or_journal_mismatch');
   const r=file('result.json.gz'),jp=file('journal.jsonl.gz');writeFileSync(r,gzipSync(b),{flag:'wx',mode:0o600});writeFileSync(jp,gzipSync(j),{flag:'wx',mode:0o600});
   const rg=sha(readFileSync(r)),rr=sha(b),jg=sha(readFileSync(jp)),jr=sha(j);
   readVerifiedEvidence(r,rg,rr,jp,jg,jr);
   console.log(JSON.stringify({status:a.status,requests:a.requests,failure:a.failure,projection:a.projection,rg,rr,jg,jr}));
   if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Fixed historical Aero active CL event screen unavailable');process.exitCode=1;}
 finally{if(sharedFd!==null){try{const current=lstatSync(sharedLock);if(sharedIdentity&&current.isFile()&&current.dev===sharedIdentity.dev&&current.ino===sharedIdentity.ino)unlinkSync(sharedLock);}catch{}finally{closeSync(sharedFd);}}}
}
