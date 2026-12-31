// Offline independent historic state projection from all three exact scoped logs.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {getV3StateProfile,validateV3StateArchive} from './v3-state-profile.mjs';
import {D as PD,replay as replayPreflight} from './v3-dual-state-preflight.mjs';
import {D as SD,replay as replayState} from './v3-dual-state-state.mjs';
import {projectV3AmountState,compareV3AmountState,v3ReceiptSHA256} from './v3-state-delta.mjs';
import {readDualStateEvidence} from './v3-dual-state-archive.mjs';
const root=new URL('../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const ensure=(x,code)=>{if(!x)throw Error(code)}, eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const file=name=>readFileSync(new URL(name,root));
function normalize(s){return s.pools.map(p=>({poolAddress:p.pool,venue:p.venue,token0:SD.token0,token1:SD.token1,feePips:p.fee,tickSpacing:Number(p.tickSpacing),sqrtPriceX96:p.sqrtPriceX96,tick:Number(p.tick),liquidity:p.liquidity,bitmapWords:p.words.map(w=>({...w,ticks:w.ticks.map(t=>({...t,tick:Number(t.tick)}))})),lmPool:p.lmPool??null,block:s.head}));}
export async function reconcileDualState(){
 const gz=file('base-2026-12-31-v3-dual-exact-logs-result.json.gz'),raw=gunzipSync(gz,{maxOutputLength:4*1024*1024});
 ensure(sha(raw)===SD.sourceArchiveSha256&&sha(gz)===SD.sourceArchiveGzipSHA256,'exact_log_source_mismatch');
 const logs=JSON.parse(raw),index=logs.blocks.findIndex(b=>b.logCount>0);
 ensure(logs.status==='observed'&&logs.blocks.length===6&&logs.requests===19&&index===1,'log_scope_incomplete');
 const selected=logs.blocks[index];ensure(selected.logCount===3&&eq(logs.blocks[index-1].head,SD.blocks[0])&&eq(selected.head,SD.blocks[1]),'selection_mismatch');
 const get=stage=>{const stem='base-2026-12-31-v3-dual-state-'+stage;return {declarationBytes:file(stem+'-declaration.json'),upstreamBytes:raw,archiveBytes:readDualStateEvidence(stem+'-result.json'),journalBytes:readDualStateEvidence(stem+'-journal.jsonl'),anchorPreflightBytes:stage==='state'?readDualStateEvidence('base-2026-12-31-v3-dual-state-preflight-result.json'):null};};
 const preBytes=get('preflight'),stateBytes=get('state');
 const pv=validateV3StateArchive(getV3StateProfile('dual_weth_preflight_v2'),preBytes),sv=validateV3StateArchive(getV3StateProfile('dual_weth_historical_v2'),stateBytes);
 ensure(pv.status==='historical_scope_reconstructed'&&sv.status==='historical_scope_reconstructed','profile_validation_failed');
 const pre=JSON.parse(preBytes.archiveBytes),state=JSON.parse(stateBytes.archiveBytes);
 await replayPreflight(pre);await replayState(state);
 const [a,b]=state.snapshots;
 ensure(eq(a.codeHashes,b.codeHashes)&&eq(a.codeHashes,pre.snapshots[0].codeHashes),'runtime_changed');
 for(let i=0;i<a.pools.length;i++){
  const p=pre.snapshots[0].pools[i],initial=a.pools[i],word=Math.floor(Number(p.tick)/Number(p.tickSpacing)/256);
  ensure(eq(SD.pools[i].bitmapWords,[word-1,word,word+1])&&eq({...initial,words:[]},p),'preflight_state_or_word_scope_mismatch');
 }
 const row=logs.journal.find(r=>r.method==='eth_getLogs'&&r.params[0].blockHash===selected.head.hash);
 ensure(row&&eq(row.result,selected.logs)&&row.result.length===3,'exact_receipt_mismatch');
 const receipt={method:row.method,params:row.params,result:row.result,callerAttested:true};receipt.receiptSHA256=v3ReceiptSHA256(receipt);
 const projection=projectV3AmountState({snapshots:normalize(a),anchorHeader:SD.blocks[0],nextHeader:SD.blocks[1],receipt});
 const comparison=projection.status==='predicted_requires_independent_snapshot_verification'?compareV3AmountState({projection,independentSnapshots:normalize(b)}):null;
 return {schemaVersion:1,source:'dual_exact_log_first_nonempty',selected:SD.blocks[1].number,receiptSHA256:receipt.receiptSHA256,receiptLogCount:receipt.result.length,preflight:pv,state:sv,observed:[normalize(a),normalize(b)],projection,comparison,coveredAmountStateMatched:comparison?.status==='covered_amount_state_matches',coveredFieldsVerified:pv.strictPacingPassed&&sv.strictPacingPassed&&comparison?.status==='covered_amount_state_matches',providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false};
}
