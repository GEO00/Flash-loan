// Experimental historical coverage extension planner only, no provider or transport.
// Pool selection uses independently observed local bitmap topology, never price,
// quote outcome, profit, direct endpoint or locally withheld leg selection.
import {createHash} from 'node:crypto';
import {Interface,getAddress} from 'ethers';
import {readVerifiedMultipoolState} from './v3-multipool-state-replay.mjs';
import {buildV3MarketScope} from './v3-market-scope.mjs';
const policy=Object.freeze({id:'sparse_active_word_symmetric_radius8_v1',anchorWordEmpty:true,adjacentMaxInitializedTicks:1,originalRadius:1,extensionRadius:8,maximumSelectedPools:2,maximumWordPairs:34,maximumReads:94,paceMs:520,minimumObservedPaceMs:500,maxResponseBytes:600000,timeoutMs:12000,retries:0});
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(b,r)=>{if(!b)throw Error(r)},sha=b=>createHash('sha256').update(b).digest('hex');
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const hash=x=>sha(Buffer.from(canonical(x)));
const abi=new Interface(['function getPool(address,address,uint24) view returns(address)','function decimals() view returns(uint8)','function factory() view returns(address)','function token0() view returns(address)','function token1() view returns(address)','function fee() view returns(uint24)','function tickSpacing() view returns(int24)','function feeAmountTickSpacing(uint24) view returns(int24)','function liquidity() view returns(uint128)','function tickBitmap(int16) view returns(uint256)','function getPopulatedTicksInWord(address,int16) view returns((int24 tick,int128 liquidityNet,uint128 liquidityGross)[])']);
const slot=new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']);
const scope=buildV3MarketScope('weth-cbbtc-usdc-common-low-fees-v2');
const exactHead={number:'77474371',hash:'0x5ba3eda65d650e85b9ed583aa0afa25197d7b9ce46252034ce55227ee3d05723',parentHash:'0xe2c128d9f0713c896fdddc8f9fefc44dace4e50cfcea21c41b3009c4e3c11b9c',timestampSeconds:1798685249};
const wordRange=(c,r)=>Array.from({length:2*r+1},(_,i)=>c-r+i);
const sparse=s=>{
 const c=Math.floor(s.tick/s.tickSpacing/256),w=s.bitmapWords;
 ensure(Number.isInteger(c)&&w.length===3&&eq(w.map(x=>x.word),wordRange(c,1)),'source_word_scope_invalid');
 return w[1].ticks.length===0&&w[0].ticks.length<=policy.adjacentMaxInitializedTicks&&w[2].ticks.length<=policy.adjacentMaxInitializedTicks?c:null;
};
// Exported topology-only function; caller cannot turn plans into an approved
// network capability. Fixed archival adapter below verifies origin.
export function selectSparseTopology(snapshots){
 ensure(Array.isArray(snapshots)&&snapshots.length===8,'additional_state_denominator');
 const ids=new Set(),out=[];
 for(const s of snapshots){
  const id=s.poolAddress.toLowerCase(),p=scope.pools.find(x=>x.poolId===id);ensure(p&&!ids.has(id)&&eq(s.block,exactHead)&&s.venue===p.venue&&s.feePips===String(p.feePips)&&s.token0.toLowerCase()===p.token0&&s.token1.toLowerCase()===p.token1,'snapshot_scope_invalid');ids.add(id);
  const center=sparse(s);if(center===null)continue;
  ensure(p.venue==='uniswap-v3'&&p.feePips===100&&s.tickSpacing===1,'unexpected_sparse_tier_requires_review');
  const original=wordRange(center,policy.originalRadius),all=wordRange(center,policy.extensionRadius);
  ensure(all.every(w=>w>=-32768&&w<=32767),'word_range_overflow');
  out.push({poolId:id,venue:p.venue,feePips:p.feePips,token0:p.token0,token1:p.token1,precision:p.precision,factory:p.factory,lens:p.lens,tickSpacing:s.tickSpacing,centerWord:center,originalWords:original,extensionWords:all.filter(w=>!original.includes(w)),allWords:all,observedTickCounts:s.bitmapWords.map(w=>w.ticks.length)});
 }
 ensure(out.length===policy.maximumSelectedPools,'sparse_scope_count_changed');return out.sort((a,b)=>a.poolId.localeCompare(b.poolId));
}
function scheduleFor(pools){
 const rows=[];const add=(method,params,role,id,fn=null)=>rows.push({id:rows.length+1,method,params,role,scopeId:id,fn});
 const call=(to,fn,args,role,id,interfaceABI=abi)=>add('eth_call',[{to:getAddress(to),data:interfaceABI.encodeFunctionData(fn,args)},exactHead.hash],role,id,fn);
 const head=()=>add('eth_getBlockByNumber',['0x'+BigInt(exactHead.number).toString(16),false],'header','global');
 add('eth_chainId',[],'chain','global');head();
 for(const a of scope.assets)call(a.address,'decimals',[],'precision',a.address);
 const factory=pools[0].factory,lens=pools[0].lens;
 ensure(pools.every(p=>p.factory===factory&&p.lens===lens&&p.feePips===100),'unsupported_binding');
 add('eth_getCode',[getAddress(lens),exactHead.hash],'lens_runtime','uniswap-v3');
 call(factory,'feeAmountTickSpacing',[100],'factory_spacing','uniswap-v3-100');
 for(const p of pools){
  const id=p.poolId;call(p.factory,'getPool',[p.token0,p.token1,p.feePips],'registration',id);
  add('eth_getCode',[getAddress(id),exactHead.hash],'pool_runtime',id);
  for(const fn of ['factory','token0','token1','fee','tickSpacing','liquidity'])call(id,fn,[],'identity',id);
  call(id,'slot0',[],'slot',id,slot);
  // Re-read all six overlap words as independent same-block equality witnesses;
  // archive words are never replaced by missing or conflicting observations.
  for(const w of p.allWords){call(id,'tickBitmap',[w],'bitmap',id+':'+w);call(p.lens,'getPopulatedTicksInWord',[id,w],'lens_word',id+':'+w);}
 }
 head();ensure(rows.length===policy.maximumReads,'read_budget_mismatch');return rows;
}
export async function buildSparseBitmapExtensionPlan(){
 const source=await readVerifiedMultipoolState();
 ensure(source.strictPacingPassed===true&&source.currentVerified===false&&source.executable===false&&source.snapshots.length===8&&eq(source.head,exactHead),'state_source_not_reviewed');
 const selected=selectSparseTopology(source.snapshots);
 const pools=selected.map(p=>{const r=source.state.observed.find(x=>x.poolId===p.poolId);ensure(r?.status==='state_observed'&&r.snapshot!==null&&r.factoryFeeSpacing===p.tickSpacing,'source_identity_absent');return {...p,priorPoolRuntimeKeccak256:r.poolRuntimeKeccak256,priorLensRuntimeKeccak256:r.lensRuntimeKeccak256,priorSnapshotSHA256:hash(r.snapshot)};});
 const schedule=scheduleFor(pools);
 const plan={schemaVersion:1,policy,head:exactHead,sourceStateJournalSHA256:source.state.journalSHA256,sourcePreflightJournalSHA256:source.preflight.journalSHA256,sourceTopologySHA256:source.topologySHA256,pools,schedule,wordPairs:34,newWordPairs:28,overlapWordPairs:6,networkAuthorized:false,currentVerified:false,executable:false,notice:'Experimental bounded symmetric state extension; not holdout, quote model promotion, live admission or automatic widening.'};
 return {...plan,planSHA256:hash(plan)};
}
