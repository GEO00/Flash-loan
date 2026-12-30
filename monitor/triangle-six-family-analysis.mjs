// Explicitly opt-in, offline named-profile analysis. Never merges coverage
// denominators with the five-family archive or asserts market novelty/profit.
import {pathToFileURL} from 'node:url';
import {inspectSixFamilyReport,analyzeTriangleArchive,readBoundedTriangleJson} from './triangle-analysis.mjs';
import {SIX_FAMILY_PROFILE} from './triangle-profile.mjs';
import {parseAmount} from './scanner.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const blockEq=(a,b)=>obj(a)&&obj(b)&&['number','hash','timestamp','tag'].every(k=>a[k]===b[k]);
const rawMembers=input=>Array.isArray(input?.samples)?input.samples.map(s=>s?.report):obj(input)&&Object.hasOwn(input,'report')?[input.report]:[input];
const unavailable=(status)=>({status,baselineSamples:0,baselineQuoted:0,exactRepeated:null,samePathDifferentFlow:null,unseenPaths:null,v2Quoted:null,rows:[]});
const noComparison=(sample,status)=>({graphProfile:SIX_FAMILY_PROFILE,mode:'offline_named_archive_consistency_only',schemaVersion:1,sample,comparison:unavailable(status),executable:false,notice:NOTICE});
const NOTICE='Comparison is between validated observations at the same block/hash, asset set and principal; unseen means not observed among the incomplete baseline closures, not new market liquidity or a new opportunity. Changed flows on the same path are conflicts, not new paths. No independent chain authentication, gas measurement, simulation, execution or profit.';
const pathKey=r=>JSON.stringify([r.tokenOrder,r.legs.map(l=>l.address)]);
const flowKey=r=>JSON.stringify(r.legs.map(l=>[l.tokenIn,l.tokenOut,l.amountInUnits,l.amountOutUnits,l.venue,l.id]));
function comparable(a,b){
 try{return blockEq(a.block,b.block)&&eq([...a.requested.intermediates].sort(),[...b.requested.intermediates].sort())&&parseAmount(a.requested.amount)===parseAmount(b.requested.amount);}
 catch{return false;}
}
function malformed(reason){return noComparison({status:'malformed_report',reason,coverage:null,rankings:null},'invalid_named_report');}
export function analyzeSixFamilyArchive(input,baseline){
 if(!obj(input)||Object.hasOwn(input,'samples'))return malformed('exactly one named report required');
 const enveloped=Object.hasOwn(input,'report'),report=enveloped?input.report:input;
 if(report===null){
  if(input.graphProfile!==SIX_FAMILY_PROFILE||!obj(input.requested))return malformed('invalid named failure envelope');
  return noComparison({status:'unavailable_report',requested:input.requested,coverage:null,rankings:null},'named_report_unavailable');
 }
 if(!obj(report)||report.graphProfile!==SIX_FAMILY_PROFILE||(enveloped&&input.graphProfile!==undefined&&input.graphProfile!==SIX_FAMILY_PROFILE))return malformed('named graph profile required');
 if(enveloped&&input.requested!==undefined&&(!obj(input.requested)||!Object.entries(input.requested).every(([k,v])=>eq(v,report.requested?.[k]))))return malformed('named declaration mismatch');
 const sample=inspectSixFamilyReport(report);
 if(sample.status!=='analyzed')return noComparison(sample,'invalid_named_report');
 let previous;
 try{previous=analyzeTriangleArchive(baseline);}catch{return noComparison(sample,'invalid_baseline_archive');}
 const prior=rawMembers(baseline),matches=previous.samples.filter(s=>s.status==='analyzed'&&comparable(report,prior[s.index]));
 if(!matches.length)return noComparison(sample,'no_comparable_baseline');
 const priorFlows=new Map(),matchedIndices=[];
 let baselineQuoted=0;
 for(const s of matches){
  matchedIndices.push(s.index);baselineQuoted+=s.validQuoted;
  for(const o of s.outcomes){
   const row=prior[s.index].routes[o.index],path=pathKey(row),flow=flowKey(row);
   const record=priorFlows.get(path)??new Set();record.add(flow);priorFlows.set(path,record);
  }
 }
 const rows=sample.outcomes.map(o=>{
  const row=report.routes[o.index],path=pathKey(row),flow=flowKey(row),before=priorFlows.get(path);
  // Multiple baseline observations with conflicting raw flows invalidate even
  // exact one-of-many matches. Never hide disagreement behind deduplication.
  const category=!before?'not_observed_in_baseline':before.size===1&&before.has(flow)?'exact_repeat':'same_path_different_flow';
  return {index:o.index,category,includesV2:row.legs.some(l=>l.venue==='uniswap-v2'),tokenOrder:row.tokenOrder,poolIds:row.legs.map(l=>l.address),flow:row.legs.map(l=>({tokenIn:l.tokenIn,tokenOut:l.tokenOut,amountInUnits:l.amountInUnits,amountOutUnits:l.amountOutUnits,venue:l.venue,id:l.id})),baselineFlowCount:before?.size??0};
 });
 const count=category=>rows.filter(r=>r.category===category).length;
 const samePathDifferentFlow=count('same_path_different_flow');
 return {graphProfile:SIX_FAMILY_PROFILE,mode:'offline_named_archive_consistency_only',schemaVersion:1,sample:samePathDifferentFlow?{...sample,rankings:null,positiveCounts:null,rankingsWithheld:'cross_archive_flow_conflict'}:sample,
  comparison:{status:samePathDifferentFlow?'conflicting_flow':'compared',baselineSamples:matches.length,baselineSampleIndices:matchedIndices,baselineQuoted,baselineUniquePaths:priorFlows.size,exactRepeated:count('exact_repeat'),samePathDifferentFlow,unseenPaths:count('not_observed_in_baseline'),v2Quoted:rows.filter(r=>r.includesV2).length,rows},executable:false,notice:NOTICE};
}
export async function readSixFamilyArchive(path,baselinePath){
 const [a,b]=await Promise.all([readBoundedTriangleJson(path),readBoundedTriangleJson(baselinePath)]);
 return {...analyzeSixFamilyArchive(a.value,b.value),inputSHA256:a.inputSHA256,baselineSHA256:b.inputSHA256};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==4)throw Error('Usage: node monitor/triangle-six-family-analysis.mjs <named-report.json> <legacy-archive.json>');
  const r=await readSixFamilyArchive(process.argv[2],process.argv[3]);
  console.log(JSON.stringify(r,null,2));if(r.sample.status!=='analyzed'||r.comparison.status!=='compared')process.exitCode=1;
 }catch(e){console.error('Named archive analysis unavailable:',e.message);process.exitCode=1;}
}
