// Fixed read-only NEW Aero registry observation only. No quote, no pool
// runtime proof, no arbitrary targets, no fee/hook/source approval.
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {Interface,getAddress,keccak256,ZeroAddress} from 'ethers';
import {readArchive as readStream} from './cross-family-temporal-stream.mjs';
import {readVerifiedEvidence as readTemporalQuote} from './cross-family-temporal-quote.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),prefix='base-2026-12-31-aero-new-registry-discovery-';
const sha=b=>createHash('sha256').update(b).digest('hex'),digest=x=>sha(Buffer.from(JSON.stringify(x))),source=n=>sha(readFileSync(new URL(n,import.meta.url))),ensure=(ok,r)=>{if(!ok)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),lower=x=>String(x).toLowerCase(),addr=getAddress;
const readPinned=(path,expected)=>{const b=readFileSync(new URL(path,dir));ensure(sha(b)===expected,'source_digest_mismatch');return JSON.parse(b);};
const DOC_SHA='4233b6fc8e626873f657992063649fc98991382557143012cd9a43cc4c163c91',ABI_SHA='ea2852c2efb83d9e1f8dc75999de0bf63aef69d381363c06fd5a31aeb64481b3',RUNTIME_SHA='2e992e769c083e73fa2da69c8517b9b6d0183956dcad8a845f82b2522448c3cb',RUNTIME_DECL_SHA='08f95f70f0c59abc5f429f6d40c03f6f1ff8f6912e4f80ce8a4031332056ebb0',STREAM_SHA='709a3275666f7573f057cd498277535992eee194554babea7b94688a5c4e3637',TEMPORAL_SHA='3ab04d2a862cc2e3af858f80ecd50474481a30f80aa4d8f5a992c44a98b1bfcf';
const docs=readFileSync(new URL('../docs/AERO_UPGRADE_RESEARCH.md',import.meta.url));ensure(sha(docs)===DOC_SHA,'deployment_document_changed');
const abiReference=readPinned('base-2026-12-30-aero-sourcify-abi-reference.json',ABI_SHA),runtimeReference=readPinned('base-2026-12-30-aero-runtime-reference-result.json',RUNTIME_SHA),runtimeDeclaration=readPinned('base-2026-12-30-aero-runtime-reference-declaration.json',RUNTIME_DECL_SHA);
const ROLE=Object.freeze({registry:'0x7b2a2c12dc5ea2a31455952a05031c3e4bb28f3e',stable:'0x78589e876edcebdce72ee3436ab3c9ad3a7cef2d',volatile:'0x8e6a9fcd1d638cc760ffba397605fe3355de76d2',cl:'0x9cb220581b91b0c83223012fe69688b92ad07a76',metaquoter:'0x1ddfec5058180c207f55bb77d95acdd0d8227868'});
for(const a of Object.values(ROLE))ensure(docs.toString().toLowerCase().includes(a),'deployment_scope_missing');
ensure(docs.toString().includes('tickSpacings()')&&docs.toString().includes('getPool(address,address,int24)')&&docs.toString().includes('metadex-slipstream-public/blob/main/contracts/core/interfaces/ICLFactory.sol'),'cl_interface_reference_missing');
for(const role of ['stable','volatile','metaquoter']){
 const c=abiReference.contracts.find(c=>c.role===role),d=runtimeDeclaration.contracts.find(c=>c.role===role),r=runtimeReference.result.contracts.find(c=>c.role===role);
 ensure(c&&d&&r&&[c,d,r].every(x=>lower(x.address)===ROLE[role])&&c.runtimeMatch==='match'&&d.runtimeMatch==='match'&&r.match===true&&r.observedRuntimeKeccak256===d.storedRuntimeKeccak256,'archived_identity_mismatch');
 const wanted=role==='metaquoter'?['quoteExactInputSingleV2','address,address,uint256','uint256']:['getPool','address,address','address'];
 const fn=c.selectedPublicABI.find(f=>f.name===wanted[0]);ensure(fn&&fn.inputs.map(x=>x.type).join(',')===wanted[1]&&fn.outputs.map(x=>x.type).join(',')===wanted[2],'archived_abi_mismatch');
}
ensure(runtimeReference.result.status==='all_runtime_hashes_match'&&runtimeReference.error===null,'runtime_reference_unavailable');
const stream=await readStream(new URL('base-2026-12-31-cross-family-temporal-stream-result.json.gz',dir),STREAM_SHA),prior=await readTemporalQuote(new URL('base-2026-12-31-cross-family-temporal-quote-result.json.gz',dir),TEMPORAL_SHA);
const head=stream.selection.anchors[0]?.head;
ensure(stream.status==='observed'&&stream.selection.status==='selected_two_historical_anchors'&&head?.number==='77486951'&&head.hash==='0x77586c69cf37d4e95f057d96f39354bafd11830acc39d180f2d3a4a1441130fb','anchor_scope_invalid');
const exactPrior=prior.cohorts.find(c=>eq(c.head,head));ensure(prior.status==='observed'&&exactPrior?.canonicalRecheckMatched&&exactPrior.coverage.quotedRows===40,'prior_runtime_evidence_missing');
const newMeta=Object.values(exactPrior.poolMeta).find(p=>p.venue==='aero-new');
ensure(newMeta?.status==='identity_observed','prior_new_aero_identity_missing');
const expected={registry:newMeta.runtime.registry.observedKeccak256,stable:runtimeReference.result.contracts.find(p=>p.role==='stable').observedRuntimeKeccak256,volatile:newMeta.runtime.factory.observedKeccak256,cl:null,metaquoter:newMeta.runtime.view.observedKeccak256};
for(const [k,v] of Object.entries(expected))ensure(v===null&&k==='cl'||/^0x[0-9a-f]{64}$/.test(v),'runtime_fingerprint_invalid');
ensure(newMeta.runtime.registry.address===ROLE.registry&&newMeta.runtime.factory.address===ROLE.volatile&&newMeta.runtime.view.address===ROLE.metaquoter&&expected.volatile===runtimeReference.result.contracts.find(p=>p.role==='volatile').observedRuntimeKeccak256&&expected.metaquoter===runtimeReference.result.contracts.find(p=>p.role==='metaquoter').observedRuntimeKeccak256,'runtime_version_conflict');
const tokens=[
 {symbol:'USDC',address:'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',decimals:6},
 {symbol:'EURC',address:'0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42',decimals:6},
 {symbol:'USDbC',address:'0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca',decimals:6},
 {symbol:'WETH',address:'0x4200000000000000000000000000000000000006',decimals:18},
 {symbol:'cbBTC',address:'0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',decimals:8}
];
for(const t of tokens.filter(x=>x.symbol!=='USDC'))ensure(lower(INTERMEDIATES[t.symbol].address)===t.address&&INTERMEDIATES[t.symbol].decimals===t.decimals,'token_registry_changed');
const tok=s=>tokens.find(t=>t.symbol===s);
const pairs=[['USDC','EURC'],['USDC','USDbC'],['EURC','USDbC'],['USDC','WETH'],['USDC','cbBTC']].map(([a,b])=>({pair:a+'/'+b,tokens:[tok(a).address,tok(b).address].sort()}));
const maxSpacing=16,maxReads=104,pace=525,minPace=520,tag='0x'+BigInt(head.number).toString(16);
export const ABI=new Interface(['function decimals() view returns(uint8)','function tickSpacings() view returns(int24[])','function getPool(address,address) view returns(address)','function getPool(address,address,int24) view returns(address)']);
const call=(to,fn,args=[])=>({method:'eth_call',params:[{to:addr(to),data:ABI.encodeFunctionData(fn,args)},head.hash],fn});
const header={method:'eth_getBlockByNumber',params:[tag,false]};
const fixed=[{method:'eth_chainId',params:[],role:'chain'}, {...header,role:'pre_header'},...Object.keys(ROLE).map(role=>({method:'eth_getCode',params:[addr(ROLE[role]),head.hash],role:'runtime',contractRole:role})),...tokens.map(t=>({...call(t.address,'decimals'),role:'precision',token:t})),{...call(ROLE.cl,'tickSpacings'),role:'enabled_spacings'}];
ensure(fixed.length===13,'fixed_request_count');
export function declaration(){return {schemaVersion:1,profileId:'aero-new-registry-discovery-v1',purpose:'Observe full enabled NEW Aero CL spacing registry and Basic stable/volatile for exactly five pairs; no price, pool runtime, liquidity, source or execution approval',provider:'alchemy_base_mainnet_api_key',chainId:8453,head,anchorStreamSHA256:STREAM_SHA,priorTemporalQuoteSHA256:TEMPORAL_SHA,sourceEvidence:{deploymentDocumentSHA256:DOC_SHA,sourcifySelectedABISHA256:ABI_SHA,priorRuntimeResultSHA256:RUNTIME_SHA,priorRuntimeDeclarationSHA256:RUNTIME_DECL_SHA,clInterfaceReference:'https://github.com/dromos-labs/metadex-slipstream-public/blob/main/contracts/core/interfaces/ICLFactory.sol',clRawABIIndependentlyArchived:false,clSourceBytecodeEquivalence:false,metaquoterIdentity:'archived source/runtime reference; code read only, no quoter calls',basicLookupABI:'getPool(address,address)',clLookupABI:'getPool(address,address,int24)',enabledSpacingsABI:'tickSpacings() returns(int24[])'},contracts:ROLE,expectedRuntimeHashes:expected,tokens,pairs,spacingRule:{maxEnabledSpacings:maxSpacing,filter:'none; preserve full validated enabled list sorted numerically; duplicates/nonpositive/overbound stop; no truncation'},bounds:{maxOriginReads:maxReads,plannedExactReadFormula:'24+5*n enabled spacings',maxDiscoverySlots:90,paceMs:pace,minimumObservedPaceMs:minPace,timeoutMs:10000,maxResponseBytes:600000,maxArchiveBytes:8*1024*1024},sourceSHA256:{trial:source('./aero-new-registry-discovery.mjs'),stream:source('./cross-family-temporal-stream.mjs'),priorQuote:source('./cross-family-temporal-quote.mjs'),registry:source('./market-matrix.mjs'),header:source('./header-log-bloom.mjs'),head:source('./canonical-head-sample.mjs')},poolRuntimeVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};}
function decode(fn,raw){ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(raw),'abi_invalid');try{const r=ABI.decodeFunctionResult(fn,raw);ensure(lower(ABI.encodeFunctionResult(fn,r))===lower(raw),'abi_noncanonical');return r}catch{throw Error('abi_invalid')}}
export function decodeEnabledSpacings(raw){
 ensure(typeof raw==='string'&&/^0x(?:[0-9a-f]{64}){2,}$/i.test(raw),'spacing_abi_invalid');
 ensure(BigInt('0x'+raw.slice(2,66))===32n,'spacing_offset_invalid');
 const n=BigInt('0x'+raw.slice(66,130));ensure(n>=0n&&n<=BigInt(maxSpacing),'spacing_count_over_cap');ensure(raw.length===2+64*(2+Number(n)),'spacing_length_invalid');
 const [v]=decode('tickSpacings',raw);ensure(v.length===Number(n)&&v.every(x=>x>0n&&x<1n<<23n),'spacing_value_invalid');const original=v.map(Number),sorted=[...original].sort((a,b)=>a-b);ensure(new Set(sorted).size===sorted.length,'duplicate_spacing');return {original,sorted,count:sorted.length};
}
export function discoveryPlan(spacings){
 ensure(Array.isArray(spacings)&&spacings.length<=maxSpacing&&spacings.every((n,i)=>Number.isInteger(n)&&n>0&&n<2**23&&(i===0||n>spacings[i-1])),'spacing_scope_invalid');
 return pairs.flatMap(p=>[...['stable','volatile'].map(role=>({...call(ROLE[role],'getPool(address,address)',p.tokens),role:'lookup',pair:p.pair,tokenAddresses:p.tokens,factoryRole:role,tickSpacing:null})),...spacings.map(n=>({...call(ROLE.cl,'getPool(address,address,int24)',[...p.tokens,n]),role:'lookup',pair:p.pair,tokenAddresses:p.tokens,factoryRole:'cl',tickSpacing:n}))]);
}
const lookupBase=s=>({pair:s.pair,tokenAddresses:s.tokenAddresses,factoryRole:s.factoryRole,factoryAddress:ROLE[s.factoryRole],tickSpacing:s.tickSpacing,status:'not_attempted',poolAddress:null,receiptJournalId:null,poolRuntimeVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false});
function checkHeader(raw){const h=normalizeHead(raw);ensure(eq({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds},head)&&reconstructHeaderHash(raw)===head.hash,'canonical_header_mismatch');}
export async function acquire(rpc,{wait=sleep,now=Date.now,onJournal=()=>{},fixture=false}={}){
 const journal=[],start=now(),runtimes=[],precision=[],baseOnly=discoveryPlan([]),seen=new Map();let lookups=baseOnly.map(lookupBase),enabled=null,failure=null,preHeaderReceiptId=null,postHeaderReceiptId=null,canonicalRecheckMatched=false,active=null,declaredExactReads=null;
 const read=async spec=>{ensure(journal.length<maxReads,'read_budget');if(journal.length)await wait(pace);
  const id=journal.length+1,row={id,method:spec.method,params:spec.params,role:spec.role,startedAt:new Date(now()).toISOString()};ensure(id===1||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=minPace,'observed_pace_violation');journal.push(row);
  try{row.result=await rpc({jsonrpc:'2.0',id,method:spec.method,params:spec.params});return row;}
  catch(e){row.error=e?.safeCode||'transport_or_provider_error';throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 };
 try{
  for(const spec of fixed){active={role:spec.role,contractRole:spec.contractRole??null,token:spec.token?.symbol??null};const r=await read(spec);
   if(spec.role==='chain')ensure(r.result==='0x2105','wrong_chain');
   else if(spec.role==='pre_header'){checkHeader(r.result);preHeaderReceiptId=r.id;}
   else if(spec.role==='runtime'){ensure(typeof r.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(r.result)&&r.result.length<=49154,'runtime_invalid');const hash=keccak256(r.result),e=expected[spec.contractRole];runtimes.push({role:spec.contractRole,address:ROLE[spec.contractRole],observedKeccak256:hash,priorExpectedKeccak256:e,priorFingerprintMatched:e===null?null:e===hash,receiptJournalId:r.id,receiptSHA256:digest({method:r.method,params:r.params,result:r.result}),sourceBytecodeEquivalence:false,runtimeApproved:false});ensure(e===null||e===hash,'runtime_hash_mismatch');}
   else if(spec.role==='precision'){const value=decode(spec.fn,r.result)[0];ensure(value===BigInt(spec.token.decimals),'precision_mismatch');precision.push({token:spec.token.symbol,address:spec.token.address,decimals:Number(value),receiptJournalId:r.id});}
   else {enabled=decodeEnabledSpacings(r.result);enabled.receiptJournalId=r.id;enabled.receiptSHA256=digest({method:r.method,params:r.params,result:r.result});}
  }
  const schedule=discoveryPlan(enabled.sorted);lookups=schedule.map(lookupBase);declaredExactReads=24+5*enabled.count;ensure(fixed.length+schedule.length+1===declaredExactReads&&declaredExactReads<=maxReads,'request_formula_mismatch');
  for(let i=0;i<schedule.length;i++){const s=schedule[i],l=lookups[i];active={role:'lookup',pair:s.pair,factoryRole:s.factoryRole,tickSpacing:s.tickSpacing};l.status='attempted_unverified';const r=await read(s);l.receiptJournalId=r.id;l.receiptSHA256=digest({method:r.method,params:r.params,result:r.result});const pool=lower(decode(s.fn,r.result)[0]);l.poolAddress=pool===lower(ZeroAddress)?null:pool;
   if(l.poolAddress===null){l.status='zero_address_observed';continue;}
   ensure(!Object.values(ROLE).includes(pool)&&!tokens.some(t=>t.address===pool),'invalid_published_pool_address');
   if(seen.has(pool)){const priorIndex=seen.get(pool);lookups[priorIndex].status='duplicate_identity_conflict';l.status='duplicate_identity_conflict';throw Error('duplicate_pool_address');}
   seen.set(pool,i);l.status='nonzero_factory_lookup_observed';
  }
  active={role:'post_header'};const r=await read({...header,role:'post_header'});checkHeader(r.result);postHeaderReceiptId=r.id;canonicalRecheckMatched=true;ensure(journal.length===declaredExactReads,'request_formula_mismatch');
 }catch(e){failure={...active,reason:/^[a-z_0-9]+$/.test(e.message)?e.message:'validation_error'};}
 const complete=canonicalRecheckMatched&&!failure;
 const coverage={enabledSpacingCount:enabled?.count??null,basicPlannedSlots:10,clPlannedSlots:enabled===null?null:enabled.count*5,plannedSlots:enabled===null?null:lookups.length,attemptedSlots:lookups.filter(l=>l.status!=='not_attempted').length,nonzeroLookupRows:lookups.filter(l=>l.status==='nonzero_factory_lookup_observed').length,zeroAddressRows:lookups.filter(l=>l.status==='zero_address_observed').length,withheldOrUnknownRows:lookups.filter(l=>!['nonzero_factory_lookup_observed','zero_address_observed'].includes(l.status)).length,distinctNonzeroAddressesObserved:seen.size,allEnabledSlotsObserved:complete};
 return {schemaVersion:1,sourceType:fixture?'synthetic_transport_fixture':'historical_exact_hash_registry_discovery',declarationSHA256:sha(Buffer.from(JSON.stringify(declaration(),null,2)+'\n')),head,startedAt:new Date(start).toISOString(),finishedAt:new Date(now()).toISOString(),status:complete?'observed_registry_only':'partial_or_unavailable',failure,requests:journal.length,declaredExactReads,preHeaderReceiptId,postHeaderReceiptId,canonicalRecheckMatched,runtimes,precision,enabled,lookups,coverage,journal,poolRuntimeVerified:false,registryMembershipVerified:false,feeContextVerified:false,hookSemanticsVerified:false,quoteAttempted:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false};
}
function transport(endpoint){const u=new URL(endpoint);ensure(u.protocol==='https:'&&u.hostname==='base-mainnet.g.alchemy.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/v2\/[A-Za-z0-9_-]+$/.test(u.pathname),'dedicated_required');const key=u.pathname.slice(4);let n=0,stopped=false,schedule=[...fixed];
 return async req=>{const fail=r=>{stopped=true;throw Object.assign(Error(r),{safeCode:r})};const s=schedule[n];if(stopped||!s||n>=maxReads||req?.jsonrpc!=='2.0'||req.id!==n+1||req.method!==s.method||!eq(req.params,s.params))fail('fixed_scope_refused');n++;
 let res;try{res=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req),redirect:'error',signal:AbortSignal.timeout(10000)})}catch{fail('transport_error')}
 if(!res.ok){await res.body?.cancel().catch(()=>{});fail('http_'+res.status)}let size=0,parts=[];try{for await(const c of res.body){size+=c.length;if(size>600000)fail('response_too_large');parts.push(c)}}catch(e){if(e.safeCode)throw e;fail('response_read_error')}
 let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))}catch{fail('invalid_utf8')}if(t.includes(key)||t.includes(u.href))fail('credential_echo_refused');
 let m;try{m=JSON.parse(t)}catch{fail('malformed_json')}if(m?.jsonrpc!=='2.0'||m.id!==req.id||m.error||!Object.hasOwn(m,'result'))fail('provider_rpc_error');
 if(s.role==='enabled_spacings'){try{const full=decodeEnabledSpacings(m.result);schedule.push(...discoveryPlan(full.sorted),{...header,role:'post_header'});}catch{stopped=true;}}
 return m.result;
 };
}
export async function replayEvidence(a,lines=a.journal){
 ensure(a.schemaVersion===1&&['historical_exact_hash_registry_discovery','synthetic_transport_fixture'].includes(a.sourceType)&&a.declarationSHA256===sha(Buffer.from(JSON.stringify(declaration(),null,2)+'\n'))&&eq(a.head,head)&&a.requests===a.journal.length&&a.requests<=maxReads&&eq(lines,a.journal),'archive_scope_mismatch');
 let i=0,last=null,invalid=false,now=Date.parse(a.startedAt);const b=await acquire(async req=>{const r=a.journal[i++];try{ensure(r&&r.id===req.id&&r.method===req.method&&eq(r.params,req.params),'journal_scope_mismatch');const s=Date.parse(r.startedAt),e=Date.parse(r.finishedAt);ensure(Number.isFinite(s)&&Number.isFinite(e)&&e>=s&&s>=Date.parse(a.startedAt)&&e<=Date.parse(a.finishedAt)&&(last===null||s-last>=minPace),'journal_time_mismatch');last=e;ensure(r.error?(!Object.hasOwn(r,'result')&&/^[a-z_0-9]+$/.test(r.error)):Object.hasOwn(r,'result')&&Buffer.byteLength(JSON.stringify(r.result))<=600000,'journal_result_missing');}catch{invalid=true;throw Error('replay_invalid')}if(r.error)throw Object.assign(Error('recorded_failure'),{safeCode:r.error});return r.result;},{wait:async()=>{now+=pace},now:()=>now,fixture:a.sourceType==='synthetic_transport_fixture'});
 ensure(!invalid&&i===a.journal.length&&eq(a.journal.map(r=>r.role),b.journal.map(r=>r.role))&&['status','failure','requests','declaredExactReads','preHeaderReceiptId','postHeaderReceiptId','canonicalRecheckMatched','runtimes','precision','enabled','lookups','coverage','poolRuntimeVerified','registryMembershipVerified','feeContextVerified','hookSemanticsVerified','quoteAttempted','sourceBytecodeEquivalence','currentVerified','candidateEligible','executable','sourceType'].every(k=>eq(a[k],b[k])),'replay_mismatch');return b;
}
export async function readVerifiedEvidence(path,expectedSHA){const raw=readFileSync(path);ensure(raw.length<=8*1024*1024&&sha(raw)===expectedSHA,'archive_digest_mismatch');const b=String(path).endsWith('.gz')?gunzipSync(raw,{maxOutputLength:8*1024*1024}):raw;const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));await replayEvidence(a);return a;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const D=declaration();if(process.argv.length===3&&process.argv[2]==='--declaration')console.log(JSON.stringify(D,null,2));
 else{ensure(process.argv.length===3&&/^[a-f0-9]{64}$/.test(process.argv[2]),'declaration_sha_required');const d=readFileSync(new URL(prefix+'declaration.json',dir));ensure(sha(d)===process.argv[2]&&d.toString()===JSON.stringify(D,null,2)+'\n','declaration_changed');const f=new URL(prefix+'result.json',dir),gz=new URL(prefix+'result.json.gz',dir),j=new URL(prefix+'journal.jsonl',dir);ensure([f,gz,j].every(x=>!existsSync(x)),'sample_already_retained');const rpc=transport(process.env.BASE_RPC_URL||'');writeFileSync(j,'',{flag:'wx'});const a=await acquire(rpc,{onJournal:r=>appendFileSync(j,JSON.stringify(r)+'\n')});
 const raw=Buffer.from(JSON.stringify(a,null,2)+'\n');ensure(raw.length<=D.bounds.maxArchiveBytes,'archive_limit');writeFileSync(raw.length>100000?gz:f,raw.length>100000?gzipSync(raw):raw,{flag:'wx'});await replayEvidence(a);console.log(JSON.stringify({status:a.status,failure:a.failure,requests:a.requests,declaredExactReads:a.declaredExactReads,coverage:a.coverage,enabled:a.enabled?.sorted??null,canonicalRecheckMatched:a.canonicalRecheckMatched}));if(a.failure)process.exitCode=1;}
 }catch{console.error('Bounded Aero registry discovery unavailable');process.exitCode=1;}
}
