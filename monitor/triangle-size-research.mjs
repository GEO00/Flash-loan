// Archive-only exact size comparison. No RPC, wallet, signing or route submission.
// Reuses the current historical archive validator: unvalidated stored arithmetic
// is never ranked. Distinct pool/venue/direction/block identities never merge.
import {pathToFileURL} from 'node:url';
import {analyzeTriangleArchive,readBoundedTriangleJson} from './triangle-analysis.mjs';
import {parseAmount} from './scanner.mjs';
const MAX_ARCHIVES=8,MAX_SAMPLES=24;
const MAX_U256=(1n<<256n)-1n;
const encode=x=>JSON.stringify(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const units=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x)&&BigInt(x)<=MAX_U256;
const byUnits=(a,b)=>cmp(BigInt(a),BigInt(b));
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const groupKey=(report)=>encode([report.chainId,report.block.number,report.block.hash,report.block.timestamp,report.block.tag,...[...report.requested.intermediates].sort()]);
const pathKey=(row)=>encode([row.tokenOrder,row.legs.map(l=>[l.address,l.venue,l.id])]);
const legFlow=(row)=>row.legs.map(l=>[l.amountInUnits,l.amountOutUnits]);
const costKey=(row,o)=>encode([o.observedFeeBasisPoints,o.explicitGasReserveUnits,row.candidateEvidence.gasBasis?.kind??null]);
function samplesOf(input){
 return Array.isArray(input?.samples)?input.samples:Object.hasOwn(input??{},'report')?[input]:[{report:input}];
}
function statusForMissing(group,path,principal){
 const records=group.samples.filter(s=>s.principalUnits===principal);
 const failed=records.some(s=>s.raw.routes.some(r=>r.status==='unavailable'&&r.legs.length>0&&
   encode(r.tokenOrder)===encode(path.tokenOrder)&&r.legs.every((l,i)=>
    l.address===path.legs[i].address&&l.venue===path.legs[i].venue&&l.id===path.legs[i].id)));
 return failed?'quote_unavailable':'not_observed_or_pruned';
}
const NOTICE='Observed same-block same-ordered-pool paths only. Best size is limited to recorded comparable exact-input closure quotes; no interpolation, extrapolation, exhaustive search, chain authentication, gas measurement or atomic execution. Costs use observed Aave fee ceiling, recorded explicit gas reserve and caller-supplied assumed safety margin. Never authorization to transact.';
/** Analyzes bounded collections of legacy five-family archive samples. Named
 * six-family profiles are deliberately not silently mixed; the shared archive
 * validator rejects them here. An unavailable or invalid sample is explicit.
 * Each valid scope has its own grid of observed principal sizes.
 */
export function evaluateObservedTriangleSizes(archives,{safetyMarginUsdcUnits}={}){
 assert(Array.isArray(archives)&&archives.length>0&&archives.length<=MAX_ARCHIVES,'invalid archive count');
 assert(units(safetyMarginUsdcUnits),'explicit nonnegative safety margin in native USDC units required');
 const margin=BigInt(safetyMarginUsdcUnits);
 const sampleStatuses=[],scopes=new Map();
 let total=0;
 for(const [archiveIndex,archive] of archives.entries()){
  const members=samplesOf(archive);assert(members.length>0&&total+members.length<=MAX_SAMPLES,'sample limit exceeded');total+=members.length;
  const analysis=analyzeTriangleArchive(archive);
  for(const [sampleIndex,s] of analysis.samples.entries()){
   const raw=members[sampleIndex]?.report;
   const ref={archiveIndex,sampleIndex};
   const entry={...ref,status:s.status,requested:members[sampleIndex]?.requested??s.requested??null,block:s.block??null,
     validQuoted:s.validQuoted??null,reason:s.reason??null};
   sampleStatuses.push(entry);
   if(s.status!=='analyzed')continue;
   // An analyzed report can have no complete route; the declared size
   // still belongs to the grid. Use the same exact-unit parser as the gate.
   const declared=String(parseAmount(raw.requested.amount));
   const key=groupKey(raw);
   if(!scopes.has(key))scopes.set(key,{block:raw.block,intermediates:[...raw.requested.intermediates].sort(),samples:[],paths:new Map()});
   const scope=scopes.get(key);scope.samples.push({...ref,raw,principalUnits:declared});
   for(const o of s.outcomes){
    const row=raw.routes[o.index],pKey=pathKey(row);
    if(!scope.paths.has(pKey))scope.paths.set(pKey,{tokenOrder:row.tokenOrder,legs:row.legs.map(l=>({address:l.address,venue:l.venue,id:l.id})),sizes:new Map()});
    const path=scope.paths.get(pKey);
    const sample={...ref,routeIndex:o.index,principalUnits:o.principalUnits,returnedUnits:row.returnedUnits,grossUsdcUnits:o.grossUsdcUnits,
     feeCeilUnits:o.observedAaveFeeCeilUnits,feeBps:o.observedFeeBasisPoints,gasReserveUnits:o.explicitGasReserveUnits,gasBasis:row.candidateEvidence.gasBasis?.kind??null,
     estimatedNetUsdcUnits:o.afterObservedAaveFeeAndGasReserveUnits,assessment:row.assessment,legFlowUnits:legFlow(row)};
    sample.netAfterMarginUsdcUnits=sample.estimatedNetUsdcUnits===null?null:String(BigInt(sample.estimatedNetUsdcUnits)-margin);
    sample.costBasisKey=costKey(row,o);
    const previous=path.sizes.get(o.principalUnits)??[];
    previous.push(sample);path.sizes.set(o.principalUnits,previous);
   }
  }
 }
 const groups=[];
 for(const [,scope] of [...scopes.entries()].sort(([a],[b])=>cmp(a,b))){
  const principalGrid=[...new Set(scope.samples.map(s=>s.principalUnits))].sort(byUnits);
  const paths=[];
  for(const [,path] of [...scope.paths.entries()].sort(([a],[b])=>cmp(a,b))){
   const observations=[];
   for(const principalUnits of principalGrid){
    const values=path.sizes.get(principalUnits);
    if(!values){observations.push({principalUnits,status:statusForMissing(scope,path,principalUnits),returnedUnits:null,netAfterMarginUsdcUnits:null});continue;}
    const signature=({archiveIndex,sampleIndex,routeIndex,...rest})=>encode(rest);
    if(values.some(v=>signature(v)!==signature(values[0]))){observations.push({principalUnits,status:'conflicting_observations',returnedUnits:null,netAfterMarginUsdcUnits:null,sources:values.map(({archiveIndex,sampleIndex,routeIndex})=>({archiveIndex,sampleIndex,routeIndex}))});continue;}
    const {archiveIndex,sampleIndex,routeIndex,costBasisKey,...record}=values[0];
    observations.push({...record,status:record.netAfterMarginUsdcUnits===null?'quoted_costs_or_eligibility_unknown':'quoted',sources:values.map(({archiveIndex,sampleIndex,routeIndex})=>({archiveIndex,sampleIndex,routeIndex})),costBasisKey});
   }
   const known=observations.filter(x=>x.status==='quoted');
   const costs=new Set(known.map(x=>x.costBasisKey));
   const conflicts=observations.some(o=>o.status==='conflicting_observations');
   // Gas and fee assumptions may vary across sizes: report each but do not
   // choose a size as though unlike budgets were comparable.
   const comparable=known.length>=2&&costs.size===1&&!conflicts;
   const best=comparable?known.slice().sort((a,b)=>cmp(BigInt(b.netAfterMarginUsdcUnits),BigInt(a.netAfterMarginUsdcUnits))||byUnits(a.principalUnits,b.principalUnits))[0]:null;
   const eligible=best!==null&&BigInt(best.netAfterMarginUsdcUnits)>0n&&best.assessment==='historical_positive_estimate_only';
   paths.push({tokenOrder:path.tokenOrder,legs:path.legs,observations:observations.map(({costBasisKey,...o})=>o),
    comparableKnownSizeCount:known.length,completeSizeCoverage:known.length===principalGrid.length&&!conflicts&&costs.size===1,
    status:conflicts?'conflicting_observations':costs.size>1?'incomparable_cost_assumptions':known.length<2?'insufficient_comparable_sizes':eligible?'positive_observed_research_only':'no_positive_after_cost_margin',
    bestObservedComparableSizeUnits:best?.principalUnits??null,bestObservedNetAfterMarginUsdcUnits:best?.netAfterMarginUsdcUnits??null,
    positiveResearchSizeUnits:eligible?best.principalUnits:null,executable:false});
  }
  groups.push({chainId:8453,block:scope.block,intermediates:scope.intermediates,principalGridUnits:principalGrid,paths,
   scopeSampleCount:scope.samples.length,quotedPathCount:paths.length,comparablePathCount:paths.filter(p=>p.bestObservedComparableSizeUnits!==null).length,
   positiveResearchPathCount:paths.filter(p=>p.positiveResearchSizeUnits!==null).length,executable:false});
 }
 return {mode:'offline_observed_triangle_size_research',schemaVersion:1,safetyMarginUsdcUnits,safetyMarginBasis:'explicit_assumed_additional_cost',
   sampleStatuses,groups,summary:{declaredSamples:total,analyzedSamples:sampleStatuses.filter(s=>s.status==='analyzed').length,
    unavailableOrRejectedSamples:sampleStatuses.filter(s=>s.status!=='analyzed').length,scopes:groups.length,
    quotedDistinctPaths:groups.reduce((a,g)=>a+g.quotedPathCount,0),comparablePaths:groups.reduce((a,g)=>a+g.comparablePathCount,0),
    positiveResearchPaths:groups.reduce((a,g)=>a+g.positiveResearchPathCount,0)},executable:false,notice:NOTICE};
}
export async function readObservedTriangleSizes(paths,options){
 assert(Array.isArray(paths)&&paths.length>0&&paths.length<=MAX_ARCHIVES,'invalid archive count');
 const archives=[];
 // Sequential reads keep memory bounded; shared reader enforces 4 MiB per file.
 for(const path of paths)archives.push(await readBoundedTriangleJson(path));
 return {...evaluateObservedTriangleSizes(archives.map(a=>a.value),options),archiveSHA256:archives.map(a=>a.inputSHA256)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [safetyMarginUsdcUnits,...paths]=process.argv.slice(2);
  assert(paths.length>0,'usage: node monitor/triangle-size-research.mjs MARGIN_USDC_BASE_UNITS ARCHIVE [ARCHIVE...]');
  console.log(JSON.stringify(await readObservedTriangleSizes(paths,{safetyMarginUsdcUnits}),null,2));
 }catch(error){console.error('Size research unavailable:',error.message);process.exitCode=1;}
}
