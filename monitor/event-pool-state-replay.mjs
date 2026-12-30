/** Fixed, offline replay of the recorded canonical log acquisition attempt.
 * The actual archive contains HTTP 429, not a successful event batch. Do not
 * manufacture a parent/header, empty event list, or up-to-date pool reads.
 */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createEventPoolState} from './event-pool-state.mjs';
import {sourcePools} from './canonical-log-observation.mjs';
const DECLARATION='3ff07c3de145956dcc66af621483a208fa7bf2865868b553e6b190b33bf02322';
const FAILURE='ecd74b298af9fb718b0fc05613b39464551641a3b516d3682bff22a367dd064d';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function replayRecordedEventAttempt({registryArchive,declarationArchive,resultArchive}){
 if(![registryArchive,declarationArchive,resultArchive].every(b=>Buffer.isBuffer(b)&&b.length>0&&b.length<=4*1024*1024))throw Error('Invalid recorded event source bytes');
 const source=sourcePools(registryArchive);
 if(sha(declarationArchive)!==DECLARATION||sha(resultArchive)!==FAILURE)throw Error('Recorded event archive identity mismatch');
 const declaration=JSON.parse(declarationArchive.toString('utf8')),attempt=JSON.parse(resultArchive.toString('utf8'));
 if(declaration.sourceArchiveSHA256!==source.sourceSha||attempt.declarationSHA256!==DECLARATION||attempt.status!=='unavailable'||attempt.exitStatus!==1||attempt.observation!==null||attempt.retry!==false||attempt.error!=='Canonical log observation unavailable: Base RPC HTTP 429')throw Error('Unexpected recorded event result');
 const rows=JSON.parse(registryArchive.toString('utf8')).report.discovery.filter(x=>x.status==='registered').map(x=>({poolAddress:x.address,token0:x.token0,token1:x.token1,venue:x.venue,status:'registered_at_block',chainId:8453}));
 if(rows.length!==source.addresses.length||JSON.stringify(rows.map(x=>x.poolAddress).sort())!==JSON.stringify(source.addresses))throw Error('Registered pool source mismatch');
 const cache=createEventPoolState({verifiedWatchedPools:rows,sourceId:'historic-base-archive',scopeReceiptSHA256:source.sourceSha});
 const before=cache.state(),after=cache.markTransportLost();
 return {mode:'historical_event_attempt_replay',chainId:8453,sourceArchiveSHA256:source.sourceSha,declarationSHA256:DECLARATION,resultSHA256:FAILURE,
  attemptedFilterAddresses:source.addresses,anchorBlock:declaration.anchorBlock,anchorHash:declaration.anchorHash,nextBlock:declaration.nextBlock,
  recordedAttempt:{status:attempt.status,error:attempt.error,startedAt:attempt.startedAt,finishedAt:attempt.finishedAt,retry:attempt.retry},
  actualSuccessfulEventBatches:0,actualObservedLogCount:null,networkUsed:false,before,after,executable:false,
  notice:'Actual provider limit receipt only; no successful logs or canonical parent header were retained. Missing logs are not zero events. Cache/head remain unavailable; successful event handling tests use synthetic fixtures.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==2)throw Error('No command arguments accepted; fixed offline event replay');
  const dir=new URL('../docs/evidence/',import.meta.url);
  const [registryArchive,declarationArchive,resultArchive]=await Promise.all(['base-2026-12-30-expanded-triangle-0-result.json','base-2026-12-30-canonical-log-declaration.json','base-2026-12-30-canonical-log-result.json'].map(n=>readFile(new URL(n,dir))));
  console.log(JSON.stringify(replayRecordedEventAttempt({registryArchive,declarationArchive,resultArchive}),null,2));
 }catch(e){console.error('Recorded event replay unavailable:',e.message);process.exitCode=1;}
}
