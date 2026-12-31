// Offline, fixed historical WETH-native USDC evidence. No provider access.
import {readWethEvidence} from './v3-weth-archive-bytes.mjs';
import {createHash} from 'node:crypto';
import {readVerifiedEvidence} from './v3-weth-event.mjs';
import {acquire as acquirePreflight,replay as replayPreflight,D as PD} from './v3-weth-preflight.mjs';
import {replay as replayState,D as SD} from './v3-weth-state.mjs';
import {projectV3AmountState,compareV3AmountState,v3ReceiptSHA256} from './v3-state-delta.mjs';
const root=new URL('../docs/evidence/',import.meta.url);
const ensure=(x,code)=>{if(!x)throw Error(code)};
const digest=b=>createHash('sha256').update(b).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pin={
 preflight:{result:'c567b25b6f073ef2d5e07e1b9a92f4b6a05f39d53af93c98abc4ce578f5136e9',journal:'c2364aa6f27fee18608dada22c2222f6b7a2eb183219ac7aa122d84e857a65b7'},
 state:{result:'6543d6ad87d359f37d0174a670f1a812983618dbe78692adfbf94dd2a1b5c07f',journal:'7be796387fdfd4a7d37a5276ec899ad043092f709699e51d7b2ce867207411b3'}
};
function read(stage){
 const filename='base-2026-12-31-v3-weth-'+stage;
 const r=readWethEvidence(filename+'-result.json'), j=readWethEvidence(filename+'-journal.jsonl');
 ensure(digest(r)===pin[stage].result&&digest(j)===pin[stage].journal,'digest_mismatch');
 const a=JSON.parse(r), rows=j.toString('utf8').trim().split('\n').map(JSON.parse);
 ensure(eq(rows,a.journal)&&a.status==='observed'&&a.requests===rows.length&&a.executable===false,'journal_mismatch');
 return a;
}
function normalize(s){
 return s.pools.map(p=>({poolAddress:p.pool,venue:p.venue,token0:SD.token0,token1:SD.token1,feePips:p.fee,tickSpacing:Number(p.tickSpacing),sqrtPriceX96:p.sqrtPriceX96,tick:Number(p.tick),liquidity:p.liquidity,bitmapWords:p.words.map(w=>({...w,ticks:w.ticks.map(t=>({...t,tick:Number(t.tick)}))})),lmPool:p.lmPool??null,block:{number:s.head.number,hash:s.head.hash,parentHash:s.head.parentHash,timestampSeconds:s.head.timestampSeconds}}));
}
export async function reconcile(){
 const logs=await readVerifiedEvidence(), pre=read('preflight'), state=read('state');
 // Recorded preflight request 20 began 499ms after previous completion.
 // Do not waive or hide the strict timing failure. Exact getter reconstruction
 // is independently useful for research, not a passed acquisition contract.
 let preflightStrictReplayPassed=true;
 try{await replayPreflight(pre)}catch(e){ensure(e.message==='replay_mismatch','unexpected_preflight_replay_error');preflightStrictReplayPassed=false;}
 let i=0,previous=null;const paceGaps=[];
 const preReplayed=await acquirePreflight(async req=>{
  const row=pre.journal[i++];ensure(row&&row.id===req.id&&row.method===req.method&&eq(row.params,req.params)&&Object.hasOwn(row,'result')&&!row.error,'preflight_journal_mismatch');
  const started=Date.parse(row.startedAt),finished=Date.parse(row.finishedAt);ensure(Number.isFinite(started)&&Number.isFinite(finished)&&finished>=started,'preflight_clock_invalid');
  if(previous!==null&&started-previous<PD.paceMs)paceGaps.push({id:row.id,gapMs:started-previous,requiredMs:PD.paceMs});previous=finished;
  return row.result;
 },{wait:async()=>{},now:()=>Date.parse(pre.startedAt)});
 ensure(i===pre.requests&&preReplayed.status===pre.status&&eq(preReplayed.snapshots,pre.snapshots)&&eq(preReplayed.failure,pre.failure),'preflight_raw_reconstruction_failed');
 ensure(preflightStrictReplayPassed===(paceGaps.length===0),'pace_disposition_mismatch');
 await replayState(state);
 ensure(logs.status==='observed'&&logs.blocks.length===16&&logs.selected!==null,'logs_incomplete');
 const index=logs.blocks.findIndex(b=>b.logCount>0), selected=logs.blocks[index], [a,b]=state.snapshots;
 ensure(selected.head.number===logs.selected&&SD.blocks[1].number===logs.selected&&PD.blocks[0].hash===SD.blocks[0].hash,'selection_mismatch');
 ensure(a.head.hash===PD.blocks[0].hash&&b.head.hash===selected.head.hash&&b.head.parentHash===a.head.hash,'header_mismatch');
 ensure(eq(a.codeHashes,b.codeHashes)&&eq(a.codeHashes,pre.snapshots[0].codeHashes),'runtime_code_changed');
 for(let i=0;i<a.pools.length;i++){
  const p=pre.snapshots[0].pools[i], initial=a.pools[i], center=Math.floor(Number(p.tick)/Number(p.tickSpacing)/256);
  ensure(eq(SD.pools[i].bitmapWords,[center-1,center,center+1]),'word_scope_not_preflight_bound');
  ensure(eq({...initial,words:[]},p),'independent_preflight_state_mismatch');
 }
 const row=logs.journal.find(r=>r.method==='eth_getLogs'&&r.params[0].blockHash===selected.head.hash);
 const receipt={method:row.method,params:row.params,result:row.result,callerAttested:true};receipt.receiptSHA256=v3ReceiptSHA256(receipt);
 const projection=projectV3AmountState({snapshots:normalize(a),anchorHeader:SD.blocks[0],nextHeader:SD.blocks[1],receipt});
 const comparison=projection.status==='predicted_requires_independent_snapshot_verification'?compareV3AmountState({projection,independentSnapshots:normalize(b)}):null;
 return {schemaVersion:1,source:'fixed_historical_weth_event_cohort',logBlocks:logs.blocks.length,totalLogs:logs.blocks.reduce((n,b)=>n+b.logCount,0),nonemptyBlocks:logs.blocks.filter(b=>b.logCount).length,selected:logs.selected,receiptSHA256:receipt.receiptSHA256,preflightRequests:pre.requests,stateRequests:state.requests,observed:[normalize(a),normalize(b)],projection,comparison,coveredAmountStateMatched:comparison?.status==='covered_amount_state_matches',coveredFieldsVerified:preflightStrictReplayPassed&&comparison?.status==='covered_amount_state_matches',preflightStrictReplayPassed,preflightPaceViolations:paceGaps,preflightGetterReconstructionMatched:true,providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false};
}
