/** Fixed, local-only normalized archived route review. No network, endpoint
 * parameter, execution, or merged historical/dynamic opportunity denominator. */
import {pathToFileURL} from 'node:url';
import {PINNED_ROUTE_ARCHIVE_IDS,readPinnedRouteArchive} from './route-archive-envelope.mjs';
import {projectEventRouteArchive} from './event-route-envelope.mjs';
const positive=s=>s==='positive_estimate_only'||s==='historical_positive_estimate_only';
function summarizeArchive(a){
 const assessments={},samples=[];let best=null,projected=0,positiveEstimated=0;
 for(const s of a.samples){
  for(const row of s.rows){
   const e=row.evidence;if(e===null)continue;
   if(!e||e.schemaVersion!==1||e.executable!==false||e.replayAdmission.status!=='blocked')throw Error('Archive projection inconsistent');
   projected++;
   const status=e.assessment.status;assessments[status]=(assessments[status]??0)+1;
   if(positive(status))positiveEstimated++;
   if(e.economics.estimatedNetUsdcUnits!==null&&(!best||BigInt(e.economics.estimatedNetUsdcUnits)>BigInt(best.economics.estimatedNetUsdcUnits)))best=e;
  }
  samples.push({sampleIndex:s.sampleIndex,status:s.status,block:s.block,observedHead:s.observedHead,observedAtUtc:s.observedAtUtc,counts:s.counts,executable:false});
 }
 if(projected!==a.counts.quotedRows)throw Error('Archive projection count mismatch');
 return {archiveId:a.archiveId,archiveSha256:a.archiveSha256,lane:a.lane,counts:a.counts,assessments,positiveEstimated,localReplayAdmitted:0,samples,bestEstimatedRoute:best,executable:false};
}
export async function readRouteEvidenceReview(){
 // Read sequentially to cap peak decompression/memory. Each source is
 // SHA-bound; a missing or corrupted one must not become a zero count.
 const archives=[];
 for(const id of PINNED_ROUTE_ARCHIVE_IDS)archives.push(summarizeArchive(await readPinnedRouteArchive(id)));
 const event=await projectEventRouteArchive();
 if(event.positiveCandidates!==0||event.executable!==false||event.routes.some(e=>e.assessment.status!=='withheld'||e.replayAdmission.status!=='blocked'||e.executable!==false))throw Error('Event projection inconsistent');
 return {schemaVersion:1,mode:'offline_route_evidence_review',historicalArchives:archives,eventArchive:event,
  actualExecutionVerified:false,actualExecutionGasUsdcUnits:null,executable:false,
  notice:'Historical archive-local counts overlap; do not sum them as distinct opportunities. The event lane preserves original live-mode stale decisions from exact receipts, not current quotes. These are read-only evidence projections; no route is admitted to local replay or execution by this interface.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv.length!==2)throw Error();console.log(JSON.stringify(await readRouteEvidenceReview(),null,2));}
 catch{console.error('Fixed route evidence review unavailable');process.exitCode=1;}
}
