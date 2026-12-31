// Pure offline V2 profile and journal validation. No transport or execution authority.
// Frozen V1 collectors remain unchanged; this contract checks scope and origin,
// not quote arithmetic, log completeness, source equivalence or live eligibility.
import {createHash} from 'node:crypto';
import {Interface,getAddress,keccak256} from 'ethers';
import {normalizeHead} from './canonical-head-sample.mjs';
import {CATALOG} from './v3-state-profile-catalog.mjs';
import {BASE} from './scanner.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';

const copy=x=>structuredClone(x), fail=code=>{throw Error(code)}, check=(b,c)=>{if(!b)fail(c)};
const registry=copy(CATALOG);
const precisionRegistry=new Map([{address:BASE.usdc,decimals:6},...Object.values(INTERMEDIATES)].map(t=>[t.address.toLowerCase(),t.decimals])); // never accept a caller-provided trust registry
const sha=b=>createHash('sha256').update(b).digest('hex');
const address=x=>getAddress(x);
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const eq=(a,b)=>canonical(a)===canonical(b);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;

// Exactly the existing V1 fixed direct getter schedule, encoded through ABI.
// Decoding, bitmap/arithmetic and delta logic remain owned by existing modules.
const common=new Interface(['function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])','function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function FLASHLOAN_PREMIUM_TOTAL() view returns(uint128)','function lmPool() view returns(address)']);
const slotAbi={'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])};

export function getV3StateProfile(id){
 check(typeof id==='string'&&Object.hasOwn(registry,id),'unknown_profile');
 return copy(registry[id]);
}
function plan(p){
 const rows=[];const add=(method,params,tag)=>rows.push({id:rows.length+1,method,params,tag});
 add('eth_chainId',[],'chain');
 for(const h of p.blocks){
  const numberTag='0x'+BigInt(h.number).toString(16);
  const head=()=>add('eth_getBlockByNumber',[numberTag,false],'head');
  const call=(to,fn,args=[],abi=common)=>add('eth_call',[{to:address(to),data:abi.encodeFunctionData(fn,args)},h.hash],fn);
  head();
  for(const v of p.pools)call(v.factory,'getPool',[...p.tokens.map(t=>t.address),v.feePips]);
  for(const v of p.pools)for(const target of [v.pool,v.lens])add('eth_getCode',[address(target),h.hash],'runtime');
  for(const t of p.tokens)call(t.address,'decimals');
  call(p.loanReference,'FLASHLOAN_PREMIUM_TOTAL');
  for(const v of p.pools){
   for(const fn of ['factory','token0','token1','fee','tickSpacing'])call(v.pool,fn);
   call(v.pool,'slot0',[],slotAbi[v.venue]);call(v.pool,'liquidity');
   if(v.venue==='pancakeswap-v3')call(v.pool,'lmPool');
   for(const word of v.bitmapWords){call(v.pool,'tickBitmap',[word]);call(v.lens,'getPopulatedTicksInWord',[v.pool,word]);}
  }
  head();
 }
 return rows;
}
export function validateV3StateProfile(p){
 try{
  check(p&&p.schemaVersion===2&&typeof p.id==='string'&&Object.hasOwn(registry,p.id),'unknown_profile');
  const approved=registry[p.id];
  // A profile is a reviewed declaration, not an arbitrary caller config. Any
  // new venue/asset/fee/block/word/runtimes requires a new reviewed registry row.
  check(eq(p,approved),'profile_scope_or_origin_mismatch');
  check(p.chainId===8453&&p.mode==='historical_read_only'&&p.blockRule==='exact_hash_with_number_recheck'&&p.executable===false,'invalid_profile_mode');
  check(p.tokens.length===2&&p.tokens.every(t=>integer(t.decimals,0,36)&&precisionRegistry.get(t.address.toLowerCase())===t.decimals)&&p.tokens[0].address.toLowerCase()<p.tokens[1].address.toLowerCase(),'invalid_token_scope');
  const pools=new Set();
  for(const v of p.pools){
   check(Object.hasOwn(slotAbi,v.venue)&&integer(v.feePips,1,999999)&&integer(v.tickSpacing,1,16383),'unsupported_venue_fee_spacing');
   check(!pools.has(address(v.pool)),'duplicate_pool');pools.add(address(v.pool));
   check(Array.isArray(v.bitmapWords)&&v.bitmapWords.length<=16&&v.bitmapWords.every((w,i)=>integer(w,-32768,32767)&&(i===0||w===v.bitmapWords[i-1]+1)),'invalid_bitmap_scope');
   const active=Math.floor(v.anchorTick/v.tickSpacing/256);
   check(p.scopeKind==='identity_preflight'?v.bitmapWords.length===0:v.bitmapWords.includes(active),'unknown_anchor_word');
  }
  for(let i=0;i<p.blocks.length;i++){
   const h=p.blocks[i],prev=p.blocks[i-1];
   check(!prev||(BigInt(h.number)>BigInt(prev.number)&&h.timestampSeconds>=prev.timestampSeconds),'invalid_header_order');
   if(prev&&p.blockContinuity==='consecutive')check(BigInt(h.number)===BigInt(prev.number)+1n&&h.parentHash===prev.hash,'noncontiguous_profile');
  }
  const schedule=plan(p);check(schedule.length<=p.bounds.maxReads&&p.bounds.retries===0&&p.bounds.paceMs>=500,'invalid_read_budget');
  return {status:'declared_scope_valid',profile:copy(p),schedule,executable:false,currentVerified:false};
 }catch(e){return {status:'withheld',reason:e.message,executable:false,currentVerified:false};}
}

export function validateV3StateArchive(profile,{declarationBytes,upstreamBytes,archiveBytes,journalBytes,anchorPreflightBytes=null}={}){
 try{
  const v=validateV3StateProfile(profile);check(v.status==='declared_scope_valid',v.reason);
  const p=v.profile,o=p.origin;
  for(const [b,h] of [[declarationBytes,o.declarationSHA256],[upstreamBytes,o.upstreamSHA256],[archiveBytes,o.archiveSHA256],[journalBytes,o.journalSHA256]])check(Buffer.isBuffer(b)&&b.length<=4*1024*1024&&sha(b)===h,'origin_digest_mismatch');
  check(o.anchorPreflightSHA256===null?anchorPreflightBytes===null:Buffer.isBuffer(anchorPreflightBytes)&&anchorPreflightBytes.length<=4*1024*1024&&sha(anchorPreflightBytes)===o.anchorPreflightSHA256,'preflight_origin_mismatch');
  const a=JSON.parse(archiveBytes),journal=journalBytes.toString('utf8').trim().split('\n').map(JSON.parse);
  check(a.declarationSHA256===o.declarationSHA256&&a.sourceArchiveSHA256===o.upstreamSHA256&&a.provider===p.provider&&a.status==='observed'&&a.executable===false&&a.failure===null,'archive_identity_mismatch');
  check(a.requests===v.schedule.length&&journal.length===a.requests&&eq(a.journal,journal),'journal_count_or_identity_mismatch');
  const start=Date.parse(a.startedAt),end=Date.parse(a.finishedAt);check(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&p.blocks.every(h=>h.timestampSeconds*1000<=start),'archive_time_mismatch');
  let prior=null,minGapMs=null;const gaps=[];
  const code=new Map(p.pools.flatMap(v=>[[address(v.pool),v.poolRuntimeKeccak256],[address(v.lens),v.lensRuntimeKeccak256]]));
  for(let i=0;i<journal.length;i++){
   const row=journal[i],s=v.schedule[i];check(row.id===s.id&&row.method===s.method&&eq(row.params,s.params)&&Object.hasOwn(row,'result')&&!row.error,'journal_scope_mismatch');
   const t=Date.parse(row.startedAt),f=Date.parse(row.finishedAt);check(Number.isFinite(t)&&Number.isFinite(f)&&t>=start&&f<=end&&f>=t&&(prior===null||t>=prior),'journal_clock_mismatch');
   if(prior!==null){const g=t-prior;minGapMs=minGapMs===null?g:Math.min(minGapMs,g);if(g<p.bounds.paceMs)gaps.push({id:row.id,gapMs:g,requiredMs:p.bounds.paceMs});}prior=f;
   if(s.tag==='chain')check(row.result==='0x2105','chain_mismatch');
   if(s.tag==='head'){const h=normalizeHead(row.result),d=p.blocks.find(x=>x.number===h.number);check(d&&['number','hash','parentHash','timestampSeconds'].every(k=>d[k]===h[k]),'header_mismatch');}
   if(s.tag==='runtime')check(typeof row.result==='string'&&/^0x(?:[0-9a-f]{2})+$/i.test(row.result)&&keccak256(row.result)===code.get(row.params[0]),'runtime_hash_mismatch');
  }
  check(a.snapshots.length===p.blocks.length,'state_count_mismatch');
  for(const [i,st] of a.snapshots.entries()){
   check(eq(st.head,p.blocks[i])&&st.canonicalRecheckMatched===true&&eq(st.decimals,p.tokens.map(t=>String(t.decimals)))&&st.pools.length===p.pools.length,'snapshot_scope_mismatch');
   for(const [j,pool] of st.pools.entries()){
    const spec=p.pools[j];check(address(pool.pool)===address(spec.pool)&&address(pool.lens)===address(spec.lens)&&pool.venue===spec.venue&&pool.fee===String(spec.feePips)&&pool.tickSpacing===String(spec.tickSpacing)&&eq(pool.words.map(w=>w.word),spec.bitmapWords),'snapshot_pool_scope_mismatch');
   }
  }
  let preflightPaceViolations=[];
  if(anchorPreflightBytes){const pre=JSON.parse(anchorPreflightBytes);check(pre.snapshots.length===1&&eq(pre.snapshots[0].head,p.blocks[0])&&Date.parse(pre.finishedAt)<=start,'preflight_scope_or_time_mismatch');for(let i=1;i<pre.journal.length;i++){const g=Date.parse(pre.journal[i].startedAt)-Date.parse(pre.journal[i-1].finishedAt);if(g<p.bounds.paceMs)preflightPaceViolations.push({id:pre.journal[i].id,gapMs:g,requiredMs:p.bounds.paceMs});}}
  const strictPacingPassed=gaps.length===0&&preflightPaceViolations.length===0;
  return {status:'historical_scope_reconstructed',requests:journal.length,minGapMs,paceViolations:gaps,preflightPaceViolations,strictPacingPassed,sourceBytecodeEquivalence:false,providerCompletenessProven:false,currentVerified:false,executable:false};
 }catch(e){return {status:'withheld',reason:e.message,executable:false,currentVerified:false};}
}
