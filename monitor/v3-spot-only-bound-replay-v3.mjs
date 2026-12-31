// Fixed independent historical archive adapter. Full state archives were
// actually acquired previously; here we project only exact raw slot0 and
// independently verified identity/precision/runtime metadata. No new reads.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {Interface} from 'ethers';
import {loadPinnedTwelveInputs} from './v3-reviewed-pinned-parity-v3.mjs';
import {RESULT_SHA as DIRECT_SHA} from './v3-12pool-direct.mjs';
import {readMultipoolStateEvidence} from './v3-multipool-state-archive.mjs';
import {REVIEWED_V3 as P,exactReviewedHead} from './v3-reviewed-profile-v3.mjs';
import {boundPreparedV3Routes} from './v3-spot-bound-prepared-v2.mjs';
import {spotSlot0ReceiptSHA256,prepareSpotOnlyV3,boundSpotOnlyV3Routes} from './v3-spot-only-bound-v3.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),ok=(x,r)=>{if(!x)throw Error(r)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const slots={
 'uniswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint8,bool)']),
 'pancakeswap-v3':new Interface(['function slot0() view returns(uint160,int24,uint16,uint16,uint16,uint32,bool)'])
};
export async function loadPinnedSpotOnlyV3(){
 const {direct,entries,withheld,raw100,raw500,extra}=await loadPinnedTwelveInputs();
 ok(direct.status==='observed'&&direct.canonicalRecheckMatched===true&&exactReviewedHead(direct.head)&&direct.executable===false&&direct.currentVerified===false&&entries.length===12&&withheld.length===0,'independent_scope_not_complete');
 const rawExtra=readMultipoolStateEvidence('base-2026-12-31-v3-multipool-state-state-result.json'),extraJournal=JSON.parse(rawExtra).journal;
 // Earlier independently retained readers replayed every fixed read against
 // exact source identity and chain ID. Re-identify slot0 by raw calldata and
 // exact block hash, not by decoded snapshot array order.
 const journal100=JSON.parse(raw100).journal,journal500=JSON.parse(raw500).journal;
 const sources=[{label:'dual100',archiveSHA256:sha(raw100),stateReceiptSHA256:sha(raw100),rows:journal100},{label:'fee500',archiveSHA256:sha(raw500),stateReceiptSHA256:sha(raw500),rows:journal500},{label:'additional8',archiveSHA256:sha(rawExtra),stateReceiptSHA256:extra.state.journalSHA256,rows:extraJournal}];
 const spots=[],slot0Origins=[];
 for(const {snapshot:s,observation:o} of entries){
  const src=sources.find(q=>q.stateReceiptSHA256===o.stateReceiptSHA256);ok(src,'state_source_missing');
  const i=slots[s.venue],data=i.encodeFunctionData('slot0');
  const found=src.rows.filter(r=>r.method==='eth_call'&&r.params?.[1]===P.targetHead.hash&&r.params[0]?.to?.toLowerCase()===s.poolAddress.toLowerCase()&&r.params[0]?.data===data);
  ok(found.length===1,'slot0_receipt_missing_or_ambiguous');
  const {id,method,params,result}=found[0],slot0Receipt={id,method,params,result},slot0ReceiptSHA256=spotSlot0ReceiptSHA256(slot0Receipt);
  const spot={chainId:8453,poolId:o.poolId,venue:o.venue,token0:o.token0,token1:o.token1,feePips:o.feePips,tickSpacing:o.tickSpacing,sqrtPriceX96:s.sqrtPriceX96,tick:s.tick,block:s.block,precision:o.precision,
   registeredPool:o.registeredPool,factory:o.factory,metadataRuntimeHash:o.metadataRuntimeHash,stateRuntimeHash:o.stateRuntimeHash,metadataReceiptSHA256:DIRECT_SHA,stateReceiptSHA256:o.stateReceiptSHA256,slot0ReceiptSHA256,slot0Receipt,
   factoryTickSpacing:o.factoryTickSpacing,sourceType:'independent_historical_spot_projection',callerAttested:true};
  ok(prepareSpotOnlyV3(spot).status==='prepared_historical_spot_only','spot_only_projection_invalid');
  spots.push(spot);slot0Origins.push({poolId:o.poolId,archive:src.label,archiveSHA256:src.archiveSHA256,stateReceiptSHA256:src.stateReceiptSHA256,slot0ReceiptJournalId:id,slot0ReceiptSHA256});
 }
 return {spots,slot0Origins,entries,sourceDirectSHA256:DIRECT_SHA,sourceStateSHA256:Object.fromEntries(sources.map(s=>[s.label,s.archiveSHA256]))};
}
export async function comparePinnedSpotOnlyV3(){
 const {spots,slot0Origins,entries,sourceDirectSHA256,sourceStateSHA256}=await loadPinnedSpotOnlyV3();
 const result=boundSpotOnlyV3Routes({spots}),prior=boundPreparedV3Routes({entries});
 ok(eq(result,prior),'spot_only_bound_mismatch');
 const gz=readFileSync(new URL('../docs/evidence/base-2026-12-31-v3-12pool-spot-bound.json.gz',import.meta.url));ok(sha(gz)==='08fd6971dc2a3de5c4a130c16fa8eaaf1108d4c860dbe914fddecd4795e0ec5c','original_bound_gzip_changed');
 const raw=gunzipSync(gz,{maxOutputLength:1514346});ok(raw.length===1514346&&sha(raw)==='f390520b8612b640d00d2ab90bddb2c25b7a338efc9a4c13641f887b458be892','original_bound_raw_changed');
 const legacy=JSON.parse(raw);ok(eq(legacy.rows.map(r=>r.bound),result.rows)&&result.rows.length===304,'sealed_bound_rows_mismatch');
 return {schemaVersion:1,source:'independent_exact_historical_slot0_projection_only',head:P.targetHead,sourceDirectSHA256,sourceStateSHA256,slot0Origins,spots,bounds:result,matchedFrozenBoundRows:304,bitmapInputs:0,liquidityInputs:0,actualNewSpotOnlyReads:0,actualFullSourceReuse:true,providerCompletenessProven:false,sourceBytecodeEquivalence:false,currentVerified:false,candidateEligible:false,executable:false,
  notice:'Spot-only adapter consumes independently replayed exact raw slot0 receipts and scoped verified metadata. Prior acquisitions were full state, not this standalone acquisition profile. No bitmap or liquidity passed to bound; no current observations, actual read savings, tradability or executable quote.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{ok(process.argv.length===2,'no_arguments');console.log(JSON.stringify(await comparePinnedSpotOnlyV3(),null,2));}catch{console.error('Pinned spot-only comparison unavailable');process.exitCode=1;}}
