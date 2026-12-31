// Offline independent exact 500-pip state; no arithmetic, trading or provider path.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {getV3StateProfile,validateV3StateArchive} from './v3-state-profile.mjs';
import {D as PD,replay as replayPreflight} from './v3-fee500-state-preflight.mjs';
import {D as SD,replay as replayState} from './v3-fee500-state-state.mjs';
import {readFee500StateEvidence} from './v3-fee500-state-archive.mjs';
const root=new URL('../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const ensure=(x,code)=>{if(!x)throw Error(code)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const file=name=>readFileSync(new URL(name,root));
function normalize(s){return s.pools.map(p=>({poolAddress:p.pool,venue:p.venue,token0:SD.token0,token1:SD.token1,feePips:p.fee,tickSpacing:Number(p.tickSpacing),sqrtPriceX96:p.sqrtPriceX96,tick:Number(p.tick),liquidity:p.liquidity,bitmapWords:p.words.map(w=>({...w,ticks:w.ticks.map(t=>({...t,tick:Number(t.tick)}))})),lmPool:p.lmPool??null,block:s.head}));}
export async function readVerifiedFee500State(){
 const gz=file('base-2026-12-31-v3-four-pool-quote-result.json.gz'),raw=gunzipSync(gz,{maxOutputLength:4*1024*1024});
 ensure(sha(raw)===SD.sourceArchiveSha256&&sha(gz)===SD.sourceArchiveGzipSHA256&&sha(file('base-2026-12-31-v3-four-pool-quote-declaration.json'))===SD.sourceQuoteDeclarationSHA256,'quote_source_mismatch');
 const quote=JSON.parse(raw);ensure(quote.status==='observed'&&quote.quoteCalls===32&&quote.rows.length===24&&eq(quote.head,SD.blocks[0]),'quote_reference_scope');
 const inputs=stage=>{const stem='base-2026-12-31-v3-fee500-state-'+stage;return {declarationBytes:file(stem+'-declaration.json'),upstreamBytes:raw,archiveBytes:readFee500StateEvidence(stem+'-result.json'),journalBytes:readFee500StateEvidence(stem+'-journal.jsonl'),anchorPreflightBytes:stage==='state'?readFee500StateEvidence('base-2026-12-31-v3-fee500-state-preflight-result.json'):null};};
 const pb=inputs('preflight'),sb=inputs('state');
 const pv=validateV3StateArchive(getV3StateProfile('fee500_weth_preflight_v2'),pb),sv=validateV3StateArchive(getV3StateProfile('fee500_weth_historical_v2'),sb);
 ensure(pv.status==='historical_scope_reconstructed'&&sv.status==='historical_scope_reconstructed','profile_scope_failed');
 const pre=JSON.parse(pb.archiveBytes),state=JSON.parse(sb.archiveBytes);await replayPreflight(pre);await replayState(state);
 const s=state.snapshots[0],p=pre.snapshots[0];ensure(eq(p.head,s.head)&&eq(p.codeHashes,s.codeHashes)&&eq(PD.blocks,SD.blocks),'state_head_or_runtime_changed');
 for(let i=0;i<s.pools.length;i++){
  const before=p.pools[i],actual=s.pools[i],spec=SD.pools[i],word=Math.floor(Number(before.tick)/Number(before.tickSpacing)/256);
  ensure(eq(spec.bitmapWords,[word-1,word,word+1])&&eq({...actual,words:[]},before),'preflight_state_or_word_scope_mismatch');
  ensure(actual.fee==='500'&&actual.tickSpacing==='10'&&s.codeHashes[actual.pool]===quote.poolMeta[actual.pool.toLowerCase()].runtimeKeccak256,'source_pool_identity_mismatch');
 }
 return {schemaVersion:1,source:'independent_exact_fee500_state_only',head:SD.blocks[0],preflight:pv,state:sv,snapshots:normalize(s),strictPacingPassed:pv.strictPacingPassed&&sv.strictPacingPassed,local500ArithmeticVerified:false,sourceBytecodeEquivalence:false,currentVerified:false,executable:false};
}
