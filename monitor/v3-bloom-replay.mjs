// Read-only counterfactual over the existing fixed five-head raw archive.
// No new market observations or network calls.
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {assessHeaderLogScope} from './header-log-bloom.mjs';
import {readVerifiedEvidence,RESULT_SHA} from './v3-fixed-live-logs.mjs';
import {readVerifiedEvidence as readExtended,RESULT_SHA as EXTENDED_SHA} from './v3-nonempty-event.mjs';
import {readVerifiedEvidence as readWeth,RESULT_SHA as WETH_SHA} from './v3-weth-event.mjs';
function replayBloomCohort(a,{count,sourceSHA256,scope}){
 if(a.status!=='observed'||a.blocks.length!==count||a.journal.length!==1+3*count)throw Error('fixed_scope_missing');
 const headers=a.journal.filter(r=>r.method==='eth_getBlockByNumber');
 const logs=a.journal.filter(r=>r.method==='eth_getLogs');
 const blocks=a.blocks.map((b,i)=>{
  const addresses=logs[i]?.params?.[0]?.address;
  if(!addresses||logs[i].params[0].blockHash!==b.head.hash||!isDeepStrictEqual(logs[i].result,b.logs))throw Error('fixed_scope_mismatch');
  const first=assessHeaderLogScope({header:headers[2*i].result,expectedHead:b.head,addresses,observedLogs:b.logs});
  const second=assessHeaderLogScope({header:headers[2*i+1].result,expectedHead:b.head,addresses,observedLogs:b.logs});
  if(first.status==='unavailable'||!isDeepStrictEqual(first,second))throw Error('header_or_scope_mismatch');
  return {block:b.head,prePostHeaderReconstructed:true,returnedLogCount:b.logs.length,...first};
 });
 return {schemaVersion:1,sourceResultSHA256:sourceSHA256,scope,
  verifiedHeaderResponses:headers.length,scopedBlocks:blocks.length,excludedBlocks:blocks.filter(b=>b.allScopedAddressesExcluded).length,
  addressChecks:blocks.reduce((n,b)=>n+b.rows.length,0),excludedAddresses:blocks.reduce((n,b)=>n+b.rows.filter(r=>r.disposition==='excluded_by_header_bloom').length,0),
  skippedLogReadsCounterfactualOnly:blocks.filter(b=>b.allScopedAddressesExcluded).length,actualLogReadsSkipped:0,
  blocks,currentVerified:false,executable:false,notice:'Hash-bound header bloom excluded addresses on this provider-observed cohort. No independently verified chain consensus, log completeness, no-log state mutation exclusion, or candidate admission. Potential RPC savings are counterfactual only.'};
}
export async function replayPinnedBloom(){return replayBloomCohort(await readVerifiedEvidence(),{count:5,sourceSHA256:RESULT_SHA,scope:'same five historical two-pool blocks, not new market observations'});}
export async function replayExtendedBloom(){return replayBloomCohort(await readExtended(),{count:16,sourceSHA256:EXTENDED_SHA,scope:'same sixteen historical two-pool blocks, not new market observations'});}
export async function replayWethBloom(){
 const a=await readWeth();
 const out=replayBloomCohort(a,{count:16,sourceSHA256:WETH_SHA,scope:'separate WETH/native USDC sixteen-block historical cohort, not live evidence'});
 const poolRows=out.blocks.flatMap((block,i)=>block.rows.map(row=>({...row,providerReturnedCount:a.blocks[i].logs.filter(l=>l.address.toLowerCase()===row.address).length})));
 return {...out,actualReturnedLogs:a.blocks.reduce((n,b)=>n+b.logCount,0),nonemptyBlocks:a.blocks.filter(b=>b.logCount>0).length,
  possibleMembershipAddressChecks:poolRows.filter(r=>r.disposition==='may_have_logs').length,
  possibleMembershipWithReturnedLogs:poolRows.filter(r=>r.disposition==='may_have_logs'&&r.providerReturnedCount>0).length,
  possibleMembershipWithoutReturnedLogs:poolRows.filter(r=>r.disposition==='may_have_logs'&&r.providerReturnedCount===0).length,
  excludedAddressWithReturnedLogs:poolRows.filter(r=>r.disposition==='excluded_by_header_bloom'&&r.providerReturnedCount>0).length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length!==2&&!(process.argv.length===3&&['--extended','--weth'].includes(process.argv[2])))throw Error();console.log(JSON.stringify(await (process.argv[2]==='--weth'?replayWethBloom():process.argv[2]==='--extended'?replayExtendedBloom():replayPinnedBloom()),null,2));}catch{console.error('Pinned V3 bloom review unavailable');process.exitCode=1;}
}
