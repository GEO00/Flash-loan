// Fixed historical parent storage prerequisites; no provider transport here.
// Exact source-layout witness, two words only; no dynamic keys or settlement.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {AbiCoder,keccak256,toBeHex} from 'ethers';
import {reconstructHeaderHash} from './header-log-bloom.mjs';
import {readVerifiedEvidence as readNominal} from './candidate-first-hooked-nominal-quote-runner.mjs';
import {verifyPrior as verifyPriorV3} from './base-first-v3-prefix-state.mjs';
import {buildCandidatePrefixObservations} from './base-candidate-prefix-observations.mjs';
import {sqrtPriceAtTick,tickAtSqrtPrice} from './v3-local-quote.mjs';
export const PREFIX='base-2027-01-01-first-v4-parent-state-';
export const START='2027-01-01T01:50:00.000Z',END='2027-01-01T02:20:00.000Z';
export const LIMITS=Object.freeze({maxOriginReads:8,paceMs:1200,minPaceMs:1190,timeoutMs:12000,maxElapsedMs:240000,maxResponseBytes:600000,maxArchiveBytes:16*1024*1024,maxJournalBytes:12*1024*1024});
export const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),sha=x=>createHash('sha256').update(x).digest('hex'),journalBytes=j=>Buffer.from(j.map(x=>JSON.stringify(x)+'\n').join(''));
const ok=(v,r)=>{if(!v)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=structuredClone;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>eq(canonical(a),canonical(b));
const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const read=n=>readFileSync(new URL(n,import.meta.url)),E='../docs/evidence/';
const N='base-2027-01-01-first-candidate-hooked-nominal-quote-';
const NOMINAL={manifest:'838645ae81eef0d87a0113adb4300b5741a757795b750d654d37caf6632e7017',rg:'34651c93fd9b75957d3391099187b443585a7e841f5b5e516f7de97dab92e1ad',rr:'3e3fc48de73d0090802b4ad0c82362c18ddc854dc1ca13b5250079c8caff8eb3',jg:'c8eb018f16f89e4945ec41e0ef7e77456b36e1de84664ceafda6a0f7f690d340',jr:'43bb353f07761b62d442112ee222cfad02c99089e458f6448b356c216a82f0ab'};
const LAYOUT={name:'base-2027-01-01-first-candidate-storage-source-witness.json',sha256:'6f75e18b0d294c4d4e3a3ae58a60b8151784d710748e634fd3a8e30469b77def'};
export const PARENT=Object.freeze({number:'0x49d77c3',hash:'0x35b7981f2252d859831bcd44b0f58a16e8720250467d1b1d4a280bd7df93e980'});
export const MANAGER='0x498581ff718922c3f8e6a244956af099b2652b2b',HOOK='0xb0b24b89db0dafbe43c5b40226b63a179f592880',POOL_ID='0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa';
const TX='0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891',MANAGER_CODE='0x83b2af6e9f3158defc2811cbcb0db71ecf8b2ba2abea39c39e370ac5c6f43eb6';
const ABI=AbiCoder.defaultAbiCoder(),k=(t,v,s)=>keccak256(ABI.encode([t,'uint256'],[v,s])),base=BigInt(k('bytes32',POOL_ID,6));
export const SWAP_INPUT='19709117344370735360',PRIOR_NOMINAL_OUTPUT='1502519',WORDS=Object.freeze([-1180,-1181]);
const WORD_KEYS=Object.freeze(Object.fromEntries(WORDS.map(w=>[w,k('int16',w,base+5n)])));
const SLOTS=Object.freeze({slot0:toBeHex(base,32),liquidity:toBeHex(base+3n,32),hookStart:k('bytes32',POOL_ID,2)});
const FALSE_FLAGS=Object.freeze({transactionBodyRootVerified:false,transactionPrestateVerified:false,fullStateVerified:false,completeBitmapObserved:false,allTicksObserved:false,storageProofVerified:false,actualHistoricalCallModeVerified:false,tokenBalancesVerified:false,permissionlessSettlementVerified:false,allInProfitVerified:false,profitDetermined:false,candidateEligible:false,currentVerified:false,executionAdmitted:false,executable:false});
const SOURCE_FILES=['./base-first-v4-parent-state.mjs','./base-first-v4-parent-state-runner.mjs','./base-first-v3-prefix-state.mjs','./base-candidate-prefix-observations.mjs','./candidate-first-hooked-nominal-quote.mjs','./candidate-first-hooked-nominal-quote-runner.mjs','./first-candidate-conditional-preprice.mjs','./header-log-bloom.mjs','./v3-local-quote.mjs','../package-lock.json'];
let cache;
export function verifyPrior(){
 for(const [name,digest] of [['manifest.json',NOMINAL.manifest],['result.json.gz',NOMINAL.rg],['journal.jsonl.gz',NOMINAL.jg]])ok(sha(read(E+N+name))===digest,'prior_nominal_archive_changed');
 const raw=read(E+LAYOUT.name);ok(sha(raw)===LAYOUT.sha256,'source_layout_changed');
 if(!cache){
 const l=JSON.parse(raw),s=l.scope,ml=l.records.manager.storageLayout,hl=l.records.hook.storageLayout;ok(l.parentBlockHash===PARENT.hash&&s.poolId===POOL_ID&&s.manager.poolBase===SLOTS.slot0&&s.manager.fixed.find(r=>r.offset===3).key===SLOTS.liquidity&&eq(s.manager.bitmap,WORDS.map(word=>({word,key:WORD_KEYS[word]})))&&s.hook.startTimestampKey===SLOTS.hookStart&&ml.storage.find(r=>r.label==='_pools').slot==='6'&&hl.storage.find(r=>r.label==='poolStartedTimestamp').slot==='2','source_layout_scope');
 const q=n=>new URL(E+N+n,import.meta.url);
 ok(sha(read(E+N+'manifest.json'))===NOMINAL.manifest,'prior_nominal_manifest');
 const n=readNominal(q('result.json.gz'),NOMINAL.rg,NOMINAL.rr,q('journal.jsonl.gz'),NOMINAL.jg,NOMINAL.jr);
 const v3=verifyPriorV3(),prefix=buildCandidatePrefixObservations(),previous=prefix.firstCandidate.v4.lastPriorEmittedTuple;
 ok(prefix.receiptContentsRootVerified===true&&prefix.firstCandidate.targetTransactionHash===TX&&prefix.firstCandidate.v4.poolId===POOL_ID&&previous.transactionIndex===17&&previous.logIndex===34&&previous.tick===-302070&&Math.floor(previous.tick/256)===WORDS[0]&&WORDS[1]===WORDS[0]-1,'preceding_event_scope');
 const header=v3.headers.parent,pre=n.journal.find(r=>r.role==='parent_pre'),post=n.journal.find(r=>r.role==='parent_post'),code=n.journal.find(r=>r.role==='parent_v4_manager_code');
 ok(n.fixture===false&&n.requests===40&&n.failure===null&&n.projection.canonicalRecheckMatched===true&&n.projection.anchors.parent.v4Observed.requestedInputRaw===SWAP_INPUT&&n.projection.anchors.parent.v4Observed.amountOut===PRIOR_NOMINAL_OUTPUT&&n.projection.anchors.parent.hookStartObservedUnixSeconds==='1792580400','prior_nominal_scope');
 ok(same(pre.result,header)&&same(post.result,header)&&header.hash===PARENT.hash&&header.number===PARENT.number&&reconstructHeaderHash(header)===PARENT.hash&&code?.params[0]===MANAGER&&code.params[1]===PARENT.hash&&typeof code.result==='string'&&keccak256(code.result)===MANAGER_CODE&&code.result.length===24009*2+2,'prior_runtime_or_header_scope');
 // Earlier v4 event metadata independently verified by verifyPriorV3 prefix
 // archive; the exact preceding observed V4 tick is not a parent getter.
 const pfx=JSON.parse(read(E+'base-2026-12-31-first-candidate-static-source-review.json'));
 ok(pfx.candidateTransactionHash===TX&&pfx.staticRecords.manager.runtimeKeccak256===MANAGER_CODE&&pfx.staticRecords.manager.responseSHA256===l.records.manager.responseSHA256,'layout_runtime_identity');
 cache={header,managerCode:code.result,prefixProvenance:v3.prefixProvenance,layoutSHA256:LAYOUT.sha256,priorEmittedV4:previous};
 }
 for(const w of Object.values(cache.prefixProvenance))for(const [n,d] of [['manifest.json',w.manifest],['result.json.gz',w.rg],['journal.jsonl.gz',w.jg]])ok(sha(read(E+w.prefix+n))===d,'prior_archive_changed');
 return clone(cache);
}
const canonicalTag=()=>({blockHash:PARENT.hash,requireCanonical:true});
const storage=(role,address,key,kind,extra={})=>({role,kind,method:'eth_getStorageAt',params:[address,key,canonicalTag()],...extra});
const SCHEDULE=[{role:'chain',kind:'chain',method:'eth_chainId',params:[]},{role:'parent_pre',kind:'header',method:'eth_getBlockByNumber',params:[PARENT.number,false]},storage('parent_slot0',MANAGER,SLOTS.slot0,'slot0'),storage('parent_liquidity',MANAGER,SLOTS.liquidity,'liquidity'),...WORDS.map(w=>storage('parent_bitmap_'+w,MANAGER,WORD_KEYS[w],'bitmap',{word:w})),storage('parent_hook_start',HOOK,SLOTS.hookStart,'hookStart'),{role:'parent_post',kind:'header',method:'eth_getBlockByNumber',params:[PARENT.number,false]}];
const REQUESTS=SCHEDULE.map((r,i)=>({id:i+1,...r}));ok(REQUESTS.length===8,'scope_count');
export function buildManifest(){
 const p=verifyPrior();
 return{schemaVersion:1,profile:'first_candidate_v4_parent_bounded_storage_prerequisite_v1',provider:'alchemy_base_mainnet_api_key',purpose:'One fixed parent storage prerequisite, no dynamic key, no live or local execution',chainId:8453,startUtc:START,endUtc:END,limits:clone(LIMITS),parent:{...PARENT},manager:MANAGER,hook:HOOK,poolId:POOL_ID,targetTransactionHash:TX,inputRaw:SWAP_INPUT,priorNominalOutputRaw:PRIOR_NOMINAL_OUTPUT,managerCodeKeccak256:MANAGER_CODE,parentHeaderSHA256:sha(bytes(canonical(p.header))),sourceLayoutWitness:clone(LAYOUT),priorNominal:clone(NOMINAL),priorPrefix:clone(p.prefixProvenance),priorEmittedV4:clone(p.priorEmittedV4),scope:{fixedSlots:clone(SLOTS),bitmapWords:clone(WORDS),bitmapKeys:clone(WORD_KEYS),spacing:1,knownWordDerivation:'previous actual V4 event tick -302070 gives signed floor word -1180 and adjacent -1181, not assumed parent tick',policy:'strict gross-input zero-fee conservative lower price stays within one active word and above nearest initialized lower boundary or that known word edge; another word or initialized crossing, unknown liquidityNet, mismatch with observed prior nominal amount, or invalid hook/slot withholds local path; no dynamic key widening or second attempt'},sourcePins:Object.fromEntries(SOURCE_FILES.map(f=>[f,sha(read(f))])),requests:clone(REQUESTS),...FALSE_FLAGS};
}
const uint=raw=>{ok(typeof raw==='string'&&/^0x[0-9a-f]{64}$/.test(raw),'storage_word');return BigInt(raw);};
function validateRaw(s,raw,p){
 if(s.kind==='chain'){ok(raw==='0x2105','wrong_chain');return raw;}
 if(s.kind==='header'){ok(raw?.number===PARENT.number&&raw.hash===PARENT.hash&&reconstructHeaderHash(raw)===PARENT.hash&&same(raw,p.header),'header_mismatch');return raw;}
 const v=uint(raw);
 if(s.kind==='slot0'){
  const price=v&((1n<<160n)-1n),tick=Number(BigInt.asIntN(24,v>>160n)),fee=Number(v>>184n&0xffffffn),lp=Number(v>>208n&0xffffffn),m=tickAtSqrtPrice(price);
  ok(v>>232n===0n&&(tick===m||(tick===m-1&&sqrtPriceAtTick(m)===price))&&(fee&4095)<=1000&&(fee>>12)<=1000&&lp<=1000000,'slot0_invalid');
  return{raw,sqrtPriceX96:String(price),tick,protocolFeePacked:fee,protocolFeeZeroForOne:fee&4095,protocolFeeOneForZero:fee>>12,lpFeePips:lp};
 }
 if(s.kind==='liquidity'){ok(v>0n&&v<(1n<<128n),'liquidity_invalid');return{raw,value:String(v)};}
 if(s.kind==='bitmap')return{raw,word:s.word,value:String(v)};
 if(s.kind==='hookStart')return{raw,value:String(v)};
 throw Error('unknown_kind');
}
const safeError=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(x);
export function classifyRpcEnvelope(v,s){
 ok(v&&typeof v==='object'&&v.jsonrpc==='2.0'&&v.id===s.id,'rpc_envelope');
 if(shape(v,['jsonrpc','id','result']))return{kind:'result',result:v.result};
 ok(shape(v,['jsonrpc','id','error'])&&v.error&&Number.isSafeInteger(v.error.code)&&typeof v.error.message==='string','rpc_envelope');return{kind:'rpcError',rpcError:{code:v.error.code,message:v.error.message}};
}
export function normalizeJournalEntry(s,response,startedAt,finishedAt){
 const head={id:s.id,role:s.role,method:s.method,params:clone(s.params),startedAt,finishedAt};ok(date(startedAt)&&date(finishedAt),'journal_time');
 if(shape(response,['kind','result'])&&response.kind==='result')return{...head,result:clone(response.result)};
 if(shape(response,['kind','rpcError'])&&response.kind==='rpcError')return{...head,error:'provider_rpc_error'};
 if(shape(response,['kind','error'])&&response.kind==='error'&&safeError(response.error))return{...head,error:response.error};
 throw Error('journal_response');
}
function scan(j,startedAt){
 const p=verifyPrior(),rows={};let failure=null,last=null;
 ok(Array.isArray(j)&&j.length<=REQUESTS.length&&journalBytes(j).length<=LIMITS.maxJournalBytes&&date(startedAt),'journal_scope');
 const t0=Date.parse(startedAt);ok(t0>=Date.parse(START)&&t0<Date.parse(END),'start_window_closed');
 for(const [i,r] of j.entries()){
  const s=REQUESTS[i],keys=['id','role','method','params','startedAt','finishedAt'];ok(!failure&&r&&r.id===s.id&&r.role===s.role&&r.method===s.method&&eq(r.params,s.params)&&date(r.startedAt)&&date(r.finishedAt),'journal_scope');
  const st=Date.parse(r.startedAt),fi=Date.parse(r.finishedAt);ok(st>=t0&&fi>=st&&fi-st<=LIMITS.timeoutMs&&fi-t0<=LIMITS.maxElapsedMs&&fi<Date.parse(END)&&(last===null||st-last>=LIMITS.minPaceMs),'journal_time');last=fi;
  if(shape(r,[...keys,'error'])&&safeError(r.error)){failure=r.error;continue;}
  ok(shape(r,[...keys,'result'])&&Buffer.byteLength(JSON.stringify(r.result))<=LIMITS.maxResponseBytes,'journal_result');
  try{rows[s.role]=validateRaw(s,r.result,p)}catch{failure='invalid_'+s.kind+'_result';}
 }
 return{p,rows,failure,last};
}
export function nextRequest(j,startedAt,nextStartedAt){
 const r=scan(j,startedAt);if(r.failure||j.length===REQUESTS.length)return null;
 ok(date(nextStartedAt)&&Date.parse(nextStartedAt)>=Date.parse(startedAt)&&Date.parse(nextStartedAt)-Date.parse(startedAt)<LIMITS.maxElapsedMs&&Date.parse(nextStartedAt)<Date.parse(END)&&(r.last===null||Date.parse(nextStartedAt)-r.last>=LIMITS.minPaceMs),'journal_time');return clone(REQUESTS[j.length]);
}
const ceil=(a,b)=>{ok(a>=0n&&b>0n,'arithmetic_domain');return(a+b-1n)/b;};
const MAX256=(1n<<256n)-1n,Q=1n<<96n;
function analyzePath(slot,liquidity,bitmap,hookStart,header){
 const p=BigInt(slot.sqrtPriceX96),L=BigInt(liquidity.value),g=BigInt(SWAP_INPUT),word=Math.floor(slot.tick/256),bit=slot.tick-word*256;
 const result={activeWord:word,activeBit:bit,strictOneWordNoCrossing:false,conditionalLocalStoragePathCompatible:false,conditionalNominal:null,withheldReason:null};
 const hold=reason=>({...result,withheldReason:reason});
 if(!WORDS.includes(word)||!Object.hasOwn(bitmap,String(word)))return hold('parent_tick_outside_declared_words');
 if(slot.lpFeePips!==100)return hold('lp_fee_not_fixed_key_fee');
 if(BigInt(hookStart.value)!==1792580400n||BigInt(hookStart.value)>BigInt(header.timestamp))return hold('hook_start_guard_mismatch');
 const mask=(1n<<BigInt(bit+1))-1n,masked=BigInt(bitmap[word].value)&mask,hasInitialized=masked!==0n,edge=word*256,lower=hasInitialized?edge+masked.toString(2).length-1:edge;
 const target=sqrtPriceAtTick(lower),num=L*Q,prod=g*p;
 if(target>=p||prod>MAX256||num+prod>MAX256)return hold('starting_boundary_or_overflow_fallback_required');
 const conservative=ceil(num*p,num+prod);result.nearestLowerTickOrWordEdge=lower;result.lowerBoundaryIsInitialized=hasInitialized;result.lowerBoundaryPrice=String(target);result.grossInputNoFeeLowerPriceBound=String(conservative);
 if(conservative<=target)return hold(hasInitialized?'initialized_crossing_not_admitted':'word_boundary_crossing_not_admitted');
 const proto=BigInt(slot.protocolFeeZeroForOne),lp=BigInt(slot.lpFeePips),fee=proto+lp-proto*lp/1000000n;
 const net=g*(1000000n-fee)/1000000n;if(net<=0n)return hold('fee_or_input_domain');
 const next=ceil(num*p,num+net*p),out=L*(p-next)/Q;
 if(next<=target||next>=p||out<=0n)return hold('conditional_step_domain');
 const endTick=tickAtSqrtPrice(next);if(endTick<lower||Math.floor(endTick/256)!==word)return hold('unexpected_lower_tick');
 result.strictOneWordNoCrossing=true;
 result.conditionalNominal={inputRaw:SWAP_INPUT,combinedFeePips:Number(fee),netInputRaw:String(net),feeRaw:String(g-net),outputRaw:String(out),sqrtPriceX96After:String(next),tickAfter:endTick,priorNominalOutputRaw:PRIOR_NOMINAL_OUTPUT,priorNominalMatches:out===BigInt(PRIOR_NOMINAL_OUTPUT),conditionalOnly:true};
 if(!result.conditionalNominal.priorNominalMatches)return hold('historical_nominal_mismatch');
 return{...result,conditionalLocalStoragePathCompatible:true};
}
function project(rows,p){
 const bitmap=Object.fromEntries(WORDS.map(w=>[w,rows['parent_bitmap_'+w]]));
 const slot0=rows.parent_slot0,liquidity=rows.parent_liquidity,hookStart=rows.parent_hook_start;
 const path=analyzePath(slot0,liquidity,bitmap,hookStart,p.header);
 return{canonicalRecheckMatched:true,managerRuntimeMatched:true,managerRuntimeSource:"prior verified historical parent archive; no duplicate runtime read",parentHash:PARENT.hash,slot0,liquidity,bitmap,hookStart,path,conditionalLocalStoragePathCompatible:path.conditionalLocalStoragePathCompatible,interpretation:'Exact historical parent storage words are independent observations; no complete storage trie, transaction prestate, actual settlement, quote availability or execution admission.'};
}
export function projectJournal(j,{fixture=true,startedAt,finishedAt}={}){
 const m=buildManifest(),r=scan(j,startedAt);
 ok(typeof fixture==='boolean'&&date(finishedAt)&&Date.parse(finishedAt)>=Date.parse(startedAt)&&Date.parse(finishedAt)>=(r.last??Date.parse(startedAt))&&Date.parse(finishedAt)-Date.parse(startedAt)<=LIMITS.maxElapsedMs&&Date.parse(finishedAt)<Date.parse(END),'journal_finished_time');
 let failure=r.failure??(j.length===REQUESTS.length?null:'fixed_acquisition_incomplete'),projection=null;
 if(!failure){try{const p=project(r.rows,r.p);projection={...p,localStoragePathCompatible:!fixture&&p.conditionalLocalStoragePathCompatible,fixtureStorageValues:fixture,actualHistoricalParentStorageEvidence:!fixture}}catch{failure='parent_state_reconciliation_failed';}}
 return{schemaVersion:1,sourceType:fixture?'synthetic_fixture_v4_parent_storage':'historical_v4_parent_storage_prerequisite',fixture,manifestSHA256:sha(bytes(m)),journalSHA256:sha(journalBytes(j)),startedAt,finishedAt,requests:j.length,status:failure?'partial_withheld':'complete_historical_observation',failure,projection,journal:clone(j),...FALSE_FLAGS};
}
export function replay(a,m=buildManifest(),j=a.journal){
 ok(eq(m,buildManifest())&&a.manifestSHA256===sha(bytes(m))&&eq(a.journal,j)&&a.journalSHA256===sha(journalBytes(j)),'archive_identity');
 const b=projectJournal(j,{fixture:a.fixture,startedAt:a.startedAt,finishedAt:a.finishedAt});ok(eq(a,b),'archive_replay_mismatch');return b;
}
