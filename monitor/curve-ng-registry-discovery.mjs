// A frozen read-only registry inventory. No arbitrary addresses, quote or transaction methods.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,keccak256,getAddress,ZeroAddress} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-curve-ng-registry-discovery-';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(v,r)=>{if(!v)throw Error(r)},lower=x=>String(x).toLowerCase(),copy=x=>structuredClone(x);
const pinned=(name,digest,compressed=false)=>{const raw=readFileSync(new URL(name,dir));ensure(sha(raw)===digest,'pinned_source_digest');return JSON.parse(compressed?gunzipSync(raw,{maxOutputLength:8*1024*1024}):raw);};
const sourceName='base-2026-12-31-curve-ng-source-reference.json',sourceSHA='be498ad56e2d7937403cd4556c636bd33bc11d56c928c4b2baf10d65a090352f';
const source=pinned(sourceName,sourceSHA),streamName='base-2026-12-31-cross-family-temporal-stream-result.json.gz',streamSHA='709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637';
const stream=pinned(streamName,streamSHA,true);
const head=Object.freeze({number:'77486951',hash:'0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb',parentHash:'0xfab50b9e1a842ed7b29076a6383be006940263448721ccdf64b231b56c3f5dcd',timestampSeconds:1798687765});
ensure(stream.status==='observed'&&eq(stream.selection.anchors[0].head,head),'pinned_anchor_mismatch');
const roles=Object.freeze(source.deploymentSource.addresses);
ensure(source.chainId===8453&&Object.keys(roles).length===5&&new Set(Object.values(roles)).size===5&&Object.values(roles).every(a=>/^0x[0-9a-f]{40}$/.test(a)),'invalid_role_addresses');
export const ABI=new Interface([...source.factorySource.selectedABI,'function decimals() view returns(uint8)']);
const tokens=[{symbol:'USDC',address:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',decimals:6},{symbol:'USDbC',address:'0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',decimals:6},{symbol:'EURC',address:'0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',decimals:6}];
const lookupCap=4,pairs=[['USDC','USDbC'],['USDC','EURC']].map(([a,b])=>({pair:a+'/'+b,token0:tokens.find(x=>x.symbol===a).address,token1:tokens.find(x=>x.symbol===b).address}));
const pace=525,minPace=520,tag='0x'+BigInt(head.number).toString(16),maxBytes=600000,timeoutMs=12000;
const view=(to,fn,args=[])=>({method:'eth_call',params:[{to:getAddress(to),data:ABI.encodeFunctionData(fn,args)},head.hash],fn});
const header={method:'eth_getBlockByNumber',params:[tag,false]};
const schedule=[
 {method:'eth_chainId',params:[],role:'chain'}, {...header,role:'pre_header'},
 ...Object.entries(roles).map(([contractRole,address])=>({method:'eth_getCode',params:[getAddress(address),head.hash],role:'runtime',contractRole,address})),
 ...['views','math'].map(contractRole=>({...view(roles.factory,contractRole+'_implementation'),role:'factory_pointer',contractRole,address:roles[contractRole]})),
 ...tokens.map(token=>({...view(token.address,'decimals'),role:'precision',token})),
 ...pairs.flatMap(p=>Array.from({length:lookupCap},(_,index)=>({...view(roles.factory,'find_pool_for_coins',[p.token0,p.token1,index]),role:'lookup',pair:p.pair,token0:p.token0,token1:p.token1,index}))),
 {...header,role:'post_header'}
];
const maxReads=21;ensure(schedule.length===maxReads,'schedule_budget_mismatch');
export function declaration(){return copy({schemaVersion:1,profileId:'curve-base-ng-registry-only-v1',purpose:'Fixed indexed StableSwap-NG registry lookup only; no new pool detail calls or quotes',chainId:8453,head,sourceReference:{path:sourceName,sha256:sourceSHA},priorAnchor:{path:streamName,sha256:streamSHA},contracts:roles,tokens,pairs,indexSlotsPerPair:lookupCap,bounds:{maxOriginReads:maxReads,paceMs:pace,minimumObservedPaceMs:minPace,timeoutMs,maxResponseBytes:maxBytes,maxArchiveBytes:8*1024*1024,retries:0},schedule,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,executable:false});}
export const declarationBytes=()=>Buffer.from(JSON.stringify(declaration(),null,2)+'\n');
const slot=s=>({pair:s.pair,token0:s.token0,token1:s.token1,index:s.index,status:'not_attempted',poolAddress:null,receiptJournalId:null,duplicateScope:null});
const checkHeader=raw=>ensure(eq(normalizeHead(raw),head)&&reconstructHeaderHash(raw)===head.hash,'header_hash_mismatch');
const decode=(fn,raw)=>{ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'malformed_abi');let r;try{r=ABI.decodeFunctionResult(fn,raw);ensure(lower(ABI.encodeFunctionResult(fn,r))===lower(raw),'noncanonical_abi');}catch{throw Error('noncanonical_abi');}return r[0];};
const safeReason=e=>typeof e?.message==='string'&&/^[a-z0-9_]{1,80}$/.test(e.message)?e.message:'validation_error';
export async function acquire(rpc,{fixture=false,wait=sleep,now=Date.now,onJournal=()=>{}}={}){
 const journal=[],runtimes=[],pointers=[],precisions=[],slots=schedule.filter(s=>s.role==='lookup').map(slot),seen=new Map(),start=now();
 let failure=null,chainVerified=false,preHeaderMatched=false,postHeaderMatched=false,active=null,slotIndex=0;
 const read=async s=>{ensure(journal.length<maxReads,'read_cap');if(journal.length)await wait(pace);const row={id:journal.length+1,role:s.role,method:s.method,params:copy(s.params),startedAt:new Date(now()).toISOString()};
  ensure(!journal.length||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=minPace,'pace_violation');journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id:row.id,method:row.method,params:row.params});ensure(row.result!==undefined,'provider_result_absent');}
  catch(e){delete row.result;row.error=typeof e?.safeCode==='string'&&/^[a-z0-9_]{1,80}$/.test(e.safeCode)?e.safeCode:'transport_or_provider_error';throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(copy(row));}
  return row;
 };
 try{for(const s of schedule){active={role:s.role,contractRole:s.contractRole??null,pair:s.pair??null,index:s.index??null};const l=s.role==='lookup'?slots[slotIndex++]:null;if(l)l.status='unknown';const r=await read(s);if(l)l.receiptJournalId=r.id;
  if(s.role==='chain'){ensure(r.result==='0x2105','wrong_chain');chainVerified=true;}
  else if(s.role==='pre_header'){checkHeader(r.result);preHeaderMatched=true;}
  else if(s.role==='post_header'){checkHeader(r.result);postHeaderMatched=true;}
  else if(s.role==='runtime'){ensure(typeof r.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.result)&&r.result.length<=maxBytes,'invalid_runtime');runtimes.push({role:s.contractRole,address:s.address,observedRuntimeKeccak256:keccak256(r.result),receiptJournalId:r.id,priorFingerprintMatched:null,sourceBytecodeEquivalent:false});}
  else if(s.role==='factory_pointer'){const value=lower(decode(s.fn,r.result));ensure(value===s.address,'factory_pointer_mismatch');pointers.push({role:s.contractRole,address:value,receiptJournalId:r.id});}
  else if(s.role==='precision'){const n=decode(s.fn,r.result);ensure(n===BigInt(s.token.decimals),'precision_mismatch');precisions.push({symbol:s.token.symbol,address:s.token.address,decimals:Number(n),receiptJournalId:r.id});}
  else if(l){const a=lower(decode(s.fn,r.result));if(a===lower(ZeroAddress)){l.status='zero_address_observed';continue;}
   ensure(!Object.values(roles).includes(a)&&!tokens.some(t=>t.address===a),'lookup_address_aliases_known_contract');l.poolAddress=a;l.status='nonzero_lookup_observed';
   const prior=seen.get(a)??[];if(prior.length){l.duplicateScope=prior.some(i=>slots[i].pair===l.pair)?'same_pair':'cross_pair';for(const i of prior){const old=slots[i];if(old.pair===l.pair)old.duplicateScope='same_pair';else if(old.duplicateScope===null)old.duplicateScope='cross_pair';}}
   prior.push(slotIndex-1);seen.set(a,prior);
  }
 }}catch(e){failure={...active,reason:safeReason(e)};const last=journal.at(-1);if(active?.role==='lookup'&&last?.role==='lookup'&&slots[slotIndex-1].receiptJournalId===null&&eq(last.params,schedule.filter(s=>s.role==='lookup')[slotIndex-1].params))slots[slotIndex-1].receiptJournalId=last.id;}
 const complete=!failure&&chainVerified&&preHeaderMatched&&postHeaderMatched&&journal.length===maxReads;
 const counts={plannedSlots:slots.length,nonzeroSlots:slots.filter(s=>s.status==='nonzero_lookup_observed').length,zeroSlots:slots.filter(s=>s.status==='zero_address_observed').length,unknownSlots:slots.filter(s=>s.status==='unknown').length,notAttemptedSlots:slots.filter(s=>s.status==='not_attempted').length,uniqueNonzeroAddresses:seen.size,samePairDuplicateSlots:slots.filter(s=>s.duplicateScope==='same_pair').length,crossPairDuplicateSlots:slots.filter(s=>s.duplicateScope==='cross_pair').length};
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_exact_hash_registry_discovery',declarationSHA256:sha(declarationBytes()),head:copy(head),startedAt:journal[0]?.startedAt??new Date(start).toISOString(),finishedAt:journal.at(-1)?.finishedAt??new Date(now()).toISOString(),status:complete?'observed_registry_only':'partial_or_unavailable',failure,requests:journal.length,chainVerified,preHeaderMatched,postHeaderMatched,canonicalRecheckMatched:complete,runtimes,pointers,precisions,slots,counts,journal,registryMembershipVerified:false,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,quoteAttempted:false,currentVerified:false,executable:false};
}
export async function replayEvidence(a,lines=a.journal){
 ensure(a.schemaVersion===1&&['synthetic_transport_fixture','historical_exact_hash_registry_discovery'].includes(a.sourceType)&&a.declarationSHA256===sha(declarationBytes())&&eq(a.head,head)&&a.requests===a.journal.length&&eq(lines,a.journal),'archive_scope_mismatch');
 let index=0,clock=Date.parse(a.startedAt),corrupt=false;
 const out=await acquire(async req=>{const r=lines[index++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params)&&Date.parse(r.startedAt)===clock,'journal_scope_or_time');clock=Date.parse(r.finishedAt);ensure(Number.isFinite(clock)&&clock>=Date.parse(r.startedAt),'journal_time');if(r.error)throw Object.assign(Error(r.error),{safeCode:r.error});ensure(Object.hasOwn(r,'result'),'journal_result_missing');return r.result;}catch(e){if(!r?.error||e.safeCode!==r.error)corrupt=true;throw e;}},{fixture:a.sourceType==='synthetic_transport_fixture',now:()=>clock,wait:async()=>{clock=Date.parse(lines[index]?.startedAt??a.finishedAt);}});
 ensure(!corrupt&&index===lines.length&&eq(out,a),'archive_replay_mismatch');return out;
}
export function transport(endpoint){
 const url=new URL(endpoint);ensure(url.protocol==='https:'&&url.hostname==='base-mainnet.g.alchemy.com'&&!url.port&&!url.username&&!url.password&&!url.hash&&!url.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(url.pathname),'endpoint_not_approved');
 const key=url.pathname.split('/').at(-1);let n=0,stopped=false;
 return async req=>{const fail=reason=>{stopped=true;throw Object.assign(Error(reason),{safeCode:reason});};const s=schedule[n];if(stopped||!s||req.jsonrpc!=='2.0'||req.id!==n+1||req.method!==s.method||!eq(req.params,s.params))fail('request_scope_mismatch');n++;
  let res;try{res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(timeoutMs)});}catch{fail('transport_error');}
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status);}
  let length=0,parts=[];try{for await(const chunk of res.body){length+=chunk.length;if(length>maxBytes)fail('response_too_large');parts.push(chunk);}}catch(e){fail(e.safeCode??'body_read_failure');}
  let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));}catch{fail('invalid_utf8');}
  if(txt.includes(key)||txt.includes(url.href))fail('credential_echo_refused');let o;try{o=JSON.parse(txt);}catch{fail('malformed_json');}
  if(o?.jsonrpc!=='2.0'||o.id!==req.id||o.error||!Object.hasOwn(o,'result'))fail('provider_rpc_error');return o.result;
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length===3&&process.argv[2]==='--declaration')process.stdout.write(declarationBytes());
  else{ensure(process.argv.length===4&&process.argv[2]==='--run'&&/^[a-f0-9]{64}$/.test(process.argv[3]),'explicit_frozen_declaration_required');const d=readFileSync(new URL(prefix+'declaration.json',dir));ensure(sha(d)===process.argv[3]&&d.equals(declarationBytes()),'declaration_changed');const f=new URL(prefix+'result.json.gz',dir),j=new URL(prefix+'journal.jsonl.gz',dir);ensure(!existsSync(f)&&!existsSync(j),'output_exists');
   const a=await acquire(transport(process.env.BASE_RPC_URL));const bytes=Buffer.from(JSON.stringify(a,null,2)+'\n'),lines=Buffer.from(a.journal.map(r=>JSON.stringify(r)).join('\n')+'\n');ensure(bytes.length<=8*1024*1024,'archive_cap');writeFileSync(f,gzipSync(bytes),{flag:'wx'});writeFileSync(j,gzipSync(lines),{flag:'wx'});await replayEvidence(a);console.log(JSON.stringify({status:a.status,counts:a.counts,requests:a.requests,sha256:sha(readFileSync(f)),journalSHA256:sha(readFileSync(j)),executable:false}));if(a.failure)process.exitCode=1;
  }
 }catch{console.error('Bounded Curve registry discovery unavailable');process.exitCode=1;}
}
