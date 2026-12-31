/**
 * Fixed historical archive adapter for route-evidence v1. Only the exact
 * committed observations named here are accepted. Hashes establish archive
 * identity, not independent chain authentication or authority to trade.
 * No RPC, replay execution, network, raw provider request or endpoint output.
 */
import {createHash} from 'node:crypto';
import {open} from 'node:fs/promises';
import {isDeepStrictEqual as eq} from 'node:util';
import {gunzipSync} from 'node:zlib';
import {projectRouteEvidence} from './route-evidence.mjs';
import {SIZE_HOLDOUT_DECLARATION as holdout,HOLDOUT_DECLARATION_SHA256} from './size-holdout.mjs';
import {INTERMEDIATES} from './market-matrix.mjs';
import {CANDIDATE_GATE_CONSTANTS as C} from './candidate-gate.mjs';
import {analyzeTriangleArchive,inspectSixFamilyReport} from './triangle-analysis.mjs';
import {SIX_FAMILY_PROFILE} from './triangle-profile.mjs';

const MAX_BYTES=4*1024*1024;
const ARCHIVES=Object.freeze({
 'base-2026-12-30-size-holdout-0-result.json':{kind:'fixed_size_holdout',sampleIndex:0,sha:'b843771ad0553f7705d01fe451749b568b337b07edac841ee196527a335fad7c'},
 'base-2026-12-30-size-holdout-1-alchemy-result.json.gz':{kind:'fixed_size_holdout',sampleIndex:1,sha:'e85234310ad9dc0c2b1241164f49dc2294c24dfaf514fd609abed492846ec4fd',gzipSha:'75219a47d448b9dc8dac16cc96cb3825a2a80cb56bbb1f23d312be0bcce14574'},
 'base-2026-12-30-size-holdout-2-alchemy-result.json.gz':{kind:'fixed_size_holdout',sampleIndex:2,sha:'7a95a544fbcfa6acf3b7795c948207ccc5ef17b732fecf83ead0247c4af0ebb2',gzipSha:'947edcf13d4737c081aca6d18fb70dd8ff27b8a769a729d84e993cd49ab9b42e'},
 'base-2026-12-30-triangle-result.json':{kind:'baseline_triangles',sha:'9964e04c61553901fbcd8feb7244209d9a4690d4f3c1a6a606b3577c7cba7e46'},
 'base-2026-12-30-expanded-triangle-0-result.json':{kind:'expanded_triangles',sampleIndex:0,sha:'59ff2a723ee5d184535c19c5fb0029752cfc41947e5ceb512ebbd9d7bc349c36'},
 'base-2026-12-30-expanded-triangle-1-result.json':{kind:'expanded_triangles',sampleIndex:1,sha:'bfa39fdcc188c7e2ae3c168b8e15468b0f5bbba572fd72c69fb8a9b2039edc46'},
 'base-2026-12-30-six-family-result.json':{kind:'six_family_triangles',sampleIndex:0,sha:'cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701'},
});
export const PINNED_ROUTE_ARCHIVE_IDS=Object.freeze(Object.keys(ARCHIVES));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function requireCondition(ok,code){if(!ok)throw Error(code);}
const invalid=ok=>requireCondition(ok,'invalid_pinned_archive_evidence');
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const index=x=>Number.isSafeInteger(x)&&x>=0;
const addr=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0+$/i.test(x)?x.toLowerCase():null;
const unit=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x)&&BigInt(x)<(1n<<256n);
const time=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const validBlock=b=>object(b)&&unit(b.number)&&BigInt(b.number)>0n&&b.tag==='0x'+BigInt(b.number).toString(16)&&time(b.timestamp)&&typeof b.hash==='string'&&/^0x[0-9a-f]{64}$/.test(b.hash)&&!/^0x0+$/.test(b.hash);
const key=(asset,size,buy,sell)=>[asset,size,buy,sell].join('|');
const scopeKey=(asset,p)=>[asset,p.venue,p.id].join('|');
const sameDescriptor=(a,b)=>a?.venue===b?.venue&&a?.id===b?.id&&addr(a?.poolAddress)===addr(b?.poolAddress)&&addr(a?.poolAddress)!==null;
const assessment=row=>({status:row.assessment,grossUsdcUnits:row.grossUsdcUnits??null,estimatedNetUsdcUnits:row.estimatedNetUsdcUnits??null,reasonCodes:row.reasonCodes??null});
const currentAssessment=gate=>({status:gate.status,grossUsdcUnits:gate.grossUsdcUnits,estimatedNetUsdcUnits:gate.estimatedNetUsdcUnits,reasonCodes:gate.reasonCodes});
const receiptSource=(id,pin,sampleIndex,routeIndex)=>({sourceType:'historical_archive',archiveId:id,archiveSha256:pin.sha,sampleIndex,routeIndex,receiptVerification:'archive_sha_bound'});
function readSpec(id){requireCondition(typeof id==='string'&&Object.hasOwn(ARCHIVES,id),'unknown_pinned_route_archive');return ARCHIVES[id];}
function decode(id,bytes){
 const pin=readSpec(id);
 requireCondition(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=MAX_BYTES,'invalid_pinned_archive_bytes');
 requireCondition(sha(bytes)===(pin.gzipSha??pin.sha),'pinned_archive_digest_mismatch');
 let raw;
 try{raw=pin.gzipSha?gunzipSync(bytes,{maxOutputLength:MAX_BYTES}):bytes;}catch{throw Error('invalid_pinned_archive_compression');}
 requireCondition(sha(raw)===pin.sha,'pinned_archive_digest_mismatch');
 try{return JSON.parse(raw.toString('utf8'));}catch{throw Error('invalid_pinned_archive_json');}
}
function checkReport(report){
 invalid(object(report)&&report.chainId===8453&&report.executable===false&&validBlock(report.block)&&validBlock(report.observedHead)&&time(report.startedAt)&&time(report.finishedAt)&&Date.parse(report.startedAt)<=Date.parse(report.finishedAt));
 invalid(Array.isArray(report.routes)&&report.routes.length<=202&&Array.isArray(report.discovery));
}
function quotedRow(id,pin,sampleIndex,routeIndex,report,row,pools,options={}){
 const source=receiptSource(id,pin,sampleIndex,routeIndex),candidate=row.candidateEvidence;
 invalid(object(candidate)&&candidate.chainId===8453&&candidate.mode==='historical'&&candidate.source==='pinned_read_only_quotes'&&eq(candidate.block,report.block)&&eq(candidate.observedHead,report.observedHead));
 // The adapter uses the actual observation completion clock, not the older
 // block timestamp or today's wall clock. The gate rechecks meaning.
 const evidence=projectRouteEvidence({candidate,verifiedPools:pools,nowMs:Date.parse(report.finishedAt),provenance:source,...options});
 invalid(evidence?.schemaVersion===1&&evidence?.executable===false&&evidence.assessment?.executable===false);
 const archivedAssessment=assessment(row),assessmentMismatch=!eq(archivedAssessment,currentAssessment(evidence.assessment));
 return {routeIndex,archiveRowStatus:'quoted',source,archivedAssessment,assessmentMismatch,evidence,executable:false};
}
function unavailableRow(id,pin,sampleIndex,routeIndex,row){
 invalid(row.status==='unavailable'&&row.executable===false&&row.returnedUnits===null&&row.estimatedNetUsdcUnits===null&&row.assessment==='withheld');
 return {routeIndex,archiveRowStatus:'unavailable',source:receiptSource(id,pin,sampleIndex,routeIndex),reason:row.reason,archivedAssessment:assessment(row),assessmentMismatch:null,evidence:null,executable:false};
}
function sampleSummary(sampleIndex,report,rows){
 const counts={recordedRows:rows.length,quotedRows:rows.filter(r=>r.archiveRowStatus==='quoted').length,unavailableRows:rows.filter(r=>r.archiveRowStatus==='unavailable').length,assessmentMismatches:rows.filter(r=>r.assessmentMismatch===true).length};
 return {sampleIndex,status:report.status,block:structuredClone(report.block),observedHead:structuredClone(report.observedHead),observedAtUtc:report.finishedAt,counts,rows,executable:false};
}

function holdoutSample(id,pin,input){
 const {report}=input;
 checkReport(report);
 invalid(report.mode==='historical_fixed_path_size_holdout'&&input.sampleIndex===pin.sampleIndex&&report.declaredSampleIndex===pin.sampleIndex&&input.declarationSHA256===HOLDOUT_DECLARATION_SHA256&&report.declarationSHA256===HOLDOUT_DECLARATION_SHA256&&input.targetBlock===holdout.blocks[pin.sampleIndex]&&report.block.number===input.targetBlock&&report.status==='complete'&&report.coverage?.declaredRows===holdout.declaredRowsPerBlock&&report.routes.length===holdout.declaredRowsPerBlock&&report.actualExecutionGasUsdcUnits===null&&report.actualExecutionVerified===false);
 invalid(eq(report.requested?.assets,holdout.assets)&&eq(report.requested?.amountUsdc,holdout.amountUsdc)&&report.requested.gasReserveUsdc===holdout.assumedGasReserveUsdc&&Array.isArray(report.selectedPools)&&report.selectedPools.length===holdout.assets.flatMap(x=>x.pools).length);
 const actualByDescriptor=new Map(),addressCounts=new Map();
 for(const d of report.discovery){
  invalid(object(d)&&['registered','unavailable'].includes(d.status)&&Object.hasOwn(INTERMEDIATES,d.symbol));
  const k=scopeKey(d.symbol,d);invalid(!actualByDescriptor.has(k));actualByDescriptor.set(k,d);
  if(d.status==='registered'){
   const a=addr(d.poolAddress);invalid(a!==null);addressCounts.set(a,(addressCounts.get(a)??0)+1);
  }
 }
 const verifiedByAsset=new Map(),descriptorFor=new Map(),selectedSeen=new Set(),expectedRows=new Set();
 for(const asset of holdout.assets){
  const token=addr(INTERMEDIATES[asset.symbol]?.address);invalid(token!==null);
  const [token0,token1]=[C.usdc,token].sort(),verified=[];
  for(const p of asset.pools){
   const k=scopeKey(asset.symbol,p),d=actualByDescriptor.get(k),selected=report.selectedPools.filter(x=>x.asset===asset.symbol&&sameDescriptor(x,p));
   invalid(selected.length===1&&selected[0].reason===null&&addr(selected[0].observedAddress)===addr(p.poolAddress)&&!selectedSeen.has(k));
   selectedSeen.add(k);
   invalid(d?.status==='registered'&&sameDescriptor(d,p)&&addressCounts.get(addr(d.poolAddress))===1);
   const pool={poolId:addr(d.poolAddress),venue:d.venue,descriptorId:d.id,token0,token1,status:'registered_at_block',block:report.block};
   verified.push(pool);descriptorFor.set(scopeKey(asset.symbol,d),pool);
  }
  verifiedByAsset.set(asset.symbol,verified);
  for(const amount of holdout.amountUsdc)for(const buy of asset.pools)for(const sell of asset.pools)if(buy!==sell)expectedRows.add(key(asset.symbol,amount,addr(buy.poolAddress),addr(sell.poolAddress)));
 }
 const rows=report.routes.map((row,routeIndex)=>{
  invalid(object(row)&&row.status==='quoted'&&row.executable===false&&expectedRows.delete(key(row.asset,row.amountUsdc,addr(row.buyPool?.poolAddress),addr(row.sellPool?.poolAddress))));
  const candidate=row.candidateEvidence,buy=descriptorFor.get(scopeKey(row.asset,row.buyPool)),sell=descriptorFor.get(scopeKey(row.asset,row.sellPool));
  invalid(buy&&sell&&buy.poolId===addr(row.buyPool.poolAddress)&&sell.poolId===addr(row.sellPool.poolAddress)&&row.buyPool.status==='registered_at_block'&&row.sellPool.status==='registered_at_block');
  invalid(object(candidate)&&candidate.principalUnits===row.principalUnits&&candidate.returnedUnits===row.returnedUnits&&eq(candidate.legs,[row.firstLeg,row.secondLeg])&&eq(candidate.poolIds,[buy.poolId,sell.poolId])&&candidate.feeCeilUnits===row.estimatedLoanFeeUsdcUnits&&candidate.gasReserveUnits===row.gasReserveUsdcUnits);
  invalid(unit(row.principalUnits)&&BigInt(row.principalUnits)===BigInt(row.amountUsdc)*1000000n&&unit(row.returnedUnits)&&unit(candidate.feeCeilUnits)&&unit(candidate.gasReserveUnits));
  invalid(String(BigInt(row.returnedUnits)-BigInt(row.principalUnits))===row.grossUsdcUnits&&String(BigInt(row.grossUsdcUnits)-BigInt(candidate.feeCeilUnits)-BigInt(candidate.gasReserveUnits))===row.estimatedNetUsdcUnits);
  const loan=report.loanAvailability;
  invalid(loan?.provider==='Aave V3'&&loan.feeReferenceStatus==='observed'&&loan.feeBasisPoints===candidate.loanFeeReference?.basisPoints&&candidate.loanAvailability?.availableLiquidityUnits===loan.availableLiquidityUnits&&candidate.loanAvailability?.active===loan.reserve?.active&&candidate.loanAvailability?.paused===loan.reserve?.paused&&candidate.loanAvailability?.flashLoanEnabled===loan.reserve?.flashLoanEnabled);
  return quotedRow(id,pin,pin.sampleIndex,routeIndex,report,row,verifiedByAsset.get(row.asset));
 });
 invalid(expectedRows.size===0&&selectedSeen.size===report.selectedPools.length&&report.coverage.quotedRows===rows.length&&report.coverage.unavailableRows===0);
 return sampleSummary(pin.sampleIndex,report,rows);
}

function triangleSample(id,pin,sampleIndex,report,audited){
 checkReport(report);invalid(report.mode==='historical'&&['analyzed','assessment_mismatch'].includes(audited.status)&&audited.malformedRows.length===0);
 const named=pin.kind==='six_family_triangles';
 invalid(named?report.graphProfile===SIX_FAMILY_PROFILE:!Object.hasOwn(report,'graphProfile'));
 const verifiedPools=report.discovery.filter(d=>d.status==='registered').map(d=>({
  poolId:d.address,venue:d.venue,descriptorId:d.id,token0:d.token0,token1:d.token1,status:'registered_at_block',block:report.block,
  ...(named&&d.venue==='uniswap-v2'?{factory:report.venueBindings.uniswapV2.factory}:{})
 }));
 const options=named?{graphProfile:report.graphProfile,venueBindings:report.venueBindings}:{};
 const rows=report.routes.map((row,routeIndex)=>row.status==='quoted'?quotedRow(id,pin,sampleIndex,routeIndex,report,row,verifiedPools,options):unavailableRow(id,pin,sampleIndex,routeIndex,row));
 invalid(rows.filter(r=>r.archiveRowStatus==='quoted').length===audited.coverage.quotedCycles&&rows.filter(r=>r.assessmentMismatch===true).length===audited.assessmentMismatches.length);
 return {...sampleSummary(sampleIndex,report,rows),analysisStatus:audited.status};
}
function triangleSamples(id,pin,input){
 if(pin.kind==='baseline_triangles'){
  const audited=analyzeTriangleArchive(input);
  invalid(input.samples.length===3&&audited.samples.length===input.samples.length);
  return input.samples.map((sample,i)=>sample.report===null?(invalid(audited.samples[i].status==='unavailable_report'),{
   sampleIndex:i,status:'unavailable_report',reason:'archived_sample_unavailable',block:null,observedHead:null,observedAtUtc:null,counts:null,rows:[],executable:false
  }):triangleSample(id,pin,i,sample.report,audited.samples[i]));
 }
 invalid(index(pin.sampleIndex)&&input.report!==null);
 if(input.sampleIndex!==undefined)invalid(input.sampleIndex===pin.sampleIndex);
 // The second expanded capture stores paceMs alongside requested route
 // fields; the report stores it in rpcScheduling. Check the actual location
 // rather than dropping it or altering the archived report.
 if(input.requested){
  invalid(Object.entries(input.requested).every(([k,v])=>eq(v,k==='paceMs'?input.report.rpcScheduling?.paceMs:input.report.requested?.[k])));
 }
 const audited=pin.kind==='six_family_triangles'?inspectSixFamilyReport(input.report):analyzeTriangleArchive(input.report).samples[0];
 return [triangleSample(id,pin,pin.sampleIndex,input.report,audited)];
}

/** Accept original bytes (including original gzip bytes for compressed captures) only. */
export function projectPinnedRouteArchive({archiveId,bytes}={}){
 const pin=readSpec(archiveId),input=decode(archiveId,bytes);
 invalid(object(input));
 const samples=pin.kind==='fixed_size_holdout'?[holdoutSample(archiveId,pin,input)]:triangleSamples(archiveId,pin,input);
 const count=k=>samples.reduce((n,s)=>n+(s.counts?.[k]??0),0);
 return {schemaVersion:1,mode:'fixed_historical_archive_projection',archiveId,archiveSha256:pin.sha,lane:pin.kind,
  counts:{sampleAttempts:samples.length,unavailableReports:samples.filter(s=>s.status==='unavailable_report').length,recordedRows:count('recordedRows'),quotedRows:count('quotedRows'),unavailableRows:count('unavailableRows'),assessmentMismatches:count('assessmentMismatches')},
  samples,executable:false,notice:'Exact committed archive identity and offline consistency only; not independent chain authentication, executable routes, new observations or profit. Counts are local to this archive; overlapping triangle paths must not be added as distinct opportunities.'};
}

/** Read only a fixed, bounded committed archive, never a caller path. */
export async function readPinnedRouteArchive(archiveId){
 readSpec(archiveId);
 const fd=await open(new URL('../docs/evidence/'+archiveId,import.meta.url),'r');
 try{
  const stat=await fd.stat();requireCondition(stat.isFile()&&stat.size>0&&stat.size<=MAX_BYTES,'invalid_pinned_archive_file');
  const buffer=Buffer.alloc(MAX_BYTES+1);let len=0;
  while(len<buffer.length){const r=await fd.read(buffer,len,buffer.length-len,null);if(!r.bytesRead)break;len+=r.bytesRead;}
  requireCondition(len<=MAX_BYTES,'invalid_pinned_archive_file');
  return projectPinnedRouteArchive({archiveId,bytes:buffer.subarray(0,len)});
 }finally{await fd.close();}
}
