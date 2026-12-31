// Exact historical receipt replay; no network or generic quote source.
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {readPinnedExactComparison,EXACT_RESULT_SHA,EXACT_JOURNAL_SHA} from './v3-dual-exact-log-trial.mjs';
import {reconcileDualState} from './v3-dual-state-replay.mjs';
import {readDualStateEvidence} from './v3-dual-state-archive.mjs';
import {getV3StateProfile,validateV3StateProfile} from './v3-state-profile.mjs';
import {v3ReceiptSHA256} from './v3-state-delta.mjs';
import {projectV3SpotObservations,reconcileV3SpotObservations} from './v3-spot-observation.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(ok,r)=>{if(!ok)throw Error(r)};
const abi={'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])};
function spotInputs(snapshots,journal){
 return snapshots.map(s=>{
  const i=abi[s.venue],data=i.encodeFunctionData('slot0');
  const row=journal.find(r=>r.method==='eth_call'&&r.params[1]===s.block.hash&&r.params[0].to.toLowerCase()===s.poolAddress.toLowerCase()&&r.params[0].data===data);
  ensure(row,'slot0_receipt_missing');const decoded=i.decodeFunctionResult('slot0',row.result);
  ensure(i.encodeFunctionResult('slot0',decoded)===row.result&&String(decoded[0])===s.sqrtPriceX96&&Number(decoded[1])===s.tick&&decoded[6]===true,'slot0_raw_mismatch');
  return {poolAddress:s.poolAddress,venue:s.venue,token0:s.token0,token1:s.token1,feePips:s.feePips,tickSpacing:s.tickSpacing,sqrtPriceX96:s.sqrtPriceX96,tick:s.tick,block:s.block,sourceType:'independent_exact_slot0',stateReceiptSHA256:v3ReceiptSHA256(row),callerAttested:true};
 });
}
function spotOnlyInventory(journal,blocks,pools){
 const profile=validateV3StateProfile(getV3StateProfile('dual_weth_historical_v2'));ensure(profile.status==='declared_scope_valid'&&profile.schedule.length===journal.length,'state_profile_mismatch');
 const poolSet=new Set(pools.map(p=>p.poolAddress.toLowerCase())), getterTags=new Set(['getPool','decimals','factory','token0','token1','fee','tickSpacing','slot0']),rows=[];
 for(const [i,s] of profile.schedule.entries()){
  const r=journal[i];ensure(r.id===s.id&&r.method===s.method&&eq(r.params,s.params),'schedule_mismatch');
  const include=s.tag==='chain'||s.tag==='head'||s.tag==='runtime'&&poolSet.has(s.params[0].toLowerCase())||getterTags.has(s.tag);
  if(include)rows.push({receiptJournalId:r.id,method:r.method,params:r.params,role:s.tag});
 }
 const counts=blocks.map(h=>({head:h,retainedOriginRows:rows.filter(r=>r.method==='eth_chainId'||r.params.at(-1)===h.hash||r.method==='eth_getBlockByNumber'&&BigInt(r.params[0])===BigInt(h.number)).length}));
 ensure(rows.length===41&&counts.every(c=>c.retainedOriginRows===21),'spot_inventory_count_changed');
 return {status:'observed_retained_subschedule_not_new_acquisition',headCounts:counts,sharedChainCheckRows:1,spotOnlyOriginRows:rows.length,actualFullPrePostOriginRows:journal.length,omittedReadCount:journal.length-rows.length,omits:['lens_runtime','liquidity','tickBitmap','TickLens','Pancake_lmPool','Aave_premium'],perHeadAt520msPacingFloorMs:20*520,rows,networkUsed:false,currentVerified:false,executable:false,notice:'Exact identity and slot0 only. Does not observe liquidity/fees for executable quote, bitmap curve, provider completeness or real-time freshness.'};
}
export async function replayPinnedV3SpotObservations(){
 const {archive,journal}=await readPinnedExactComparison(),full=await reconcileDualState();
 ensure(full.coveredFieldsVerified===true&&full.receiptLogCount===3&&full.selected==='77474371'&&full.currentVerified===false,'full_state_bad');
 const stateRaw=readDualStateEvidence('base-2026-12-31-v3-dual-state-state-result.json'),state=JSON.parse(stateRaw);
 const anchor=spotInputs(full.observed[0],state.journal),posts=spotInputs(full.observed[1],state.journal),a=anchor[0].block,b=posts[0].block;
 function receiptFor(h){const r=journal.find(r=>r.method==='eth_getLogs'&&r.params[0].blockHash===h.hash);ensure(r,'exact_log_receipt_absent');return {method:r.method,params:r.params,result:r.result,receiptSHA256:v3ReceiptSHA256(r),sourceType:'historical_exact_hash_logs',callerAttested:true};}
 const selected=archive.blocks.find(s=>s.head.hash===b.hash);ensure(selected&&selected.logCount===3,'event_scope_mismatch');
 const receipt=receiptFor(b);ensure(eq(receipt.result,selected.logs)&&receipt.receiptSHA256===full.receiptSHA256,'event_receipt_mismatch');
 const reconciliation=reconcileV3SpotObservations({anchors:anchor,anchorHeader:a,nextHeader:b,receipt,independentSnapshots:posts});
 // 77474372 retained exact empty log response; no independent post slot0
 // acquisition at this later head exists in the scoped state archive.
 const after=archive.blocks.find(s=>BigInt(s.head.number)===BigInt(b.number)+1n);
 ensure(after?.logCount===0&&after.head.parentHash===b.hash,'next_scope_mismatch');
 const noSwap=projectV3SpotObservations({anchors:posts,anchorHeader:b,nextHeader:after.head,receipt:receiptFor(after.head)});
 return {schemaVersion:1,source:'fixed_historical_two_pool_spot_observation_only',exactLogArchiveSHA256:EXACT_RESULT_SHA,exactLogJournalSHA256:EXACT_JOURNAL_SHA,independentStateRawSHA256:sha(stateRaw),selectedBlock:b.number,anchor,independentPost:posts,reconciliation,followingHeadWithoutIndependentSlot0:noSwap,spotReadInventory:spotOnlyInventory(state.journal,[a,b],anchor),providerCompletenessProven:false,currentVerified:false,executable:false};
}
