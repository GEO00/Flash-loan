// Offline consistency analysis, not execution eligibility or verification of archive authenticity.
import {open} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {classifyTriangleCandidate} from './triangle-candidate-gate.mjs';
import {CANDIDATE_GATE_CONSTANTS as C} from './candidate-gate.mjs';
import {parseAmount} from './scanner.mjs';
import {TRIANGLE_INTERMEDIATES} from './triangle-assets.mjs';
import {SIX_FAMILY_PROFILE,SIX_FAMILY_IDS,SIX_FAMILY_SLOTS,triangleProfileLimits} from './triangle-profile.mjs';
import {UNISWAP_V2_FACTORY,UNISWAP_V2_ROUTER} from './venues/uniswap-v2.mjs';
const MAX_BYTES=4*1024*1024, MAX_ROWS=192, MAX_SAMPLES=24, U256=(1n<<256n)-1n;
const assert=(ok,why)=>{if(!ok)throw Error(why);};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=x=>Number.isSafeInteger(x)&&x>=0;
const uint=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x)&&BigInt(x)<=U256;
const addr=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/.test(x)&&x!=='0x'+'0'.repeat(40);
const blockEq=(a,b)=>obj(a)&&obj(b)&&a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp&&a.tag===b.tag;
const validBlock=b=>obj(b)&&uint(b.number)&&BigInt(b.number)>0n&&b.tag==='0x'+BigInt(b.number).toString(16)&&typeof b.hash==='string'&&/^0x[0-9a-f]{64}$/.test(b.hash)&&b.hash!=='0x'+'0'.repeat(64)&&validTime(b.timestamp);
function validTime(t){return typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(t)&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pair=(a,b)=>[a,b].sort().join(':');
const sum=(a,k)=>a.reduce((t,p)=>t+p[k],0);
function coverage(report,registered,maxQuoteAttempts=190){
 const c=report.coverage;
 assert(obj(c)&&c.strategy==='exact_amount_bounded_beam'&&c.exhaustive===false&&[1,2].includes(c.beamWidth)&&c.beamWidth===report.requested.beamWidth,'invalid coverage strategy');
 const keys=['submittedPools','eligiblePools','quoteAttempts','quoteAttemptLimit','failedQuoteAttempts','possibleCycles','unsearchedCycles','blockedBeforeClosingCycles','attemptedClosures','quotedCycles'];
 assert(keys.every(k=>num(c[k]))&&c.quoteAttemptLimit===maxQuoteAttempts&&c.quoteAttempts<=maxQuoteAttempts&&c.eligiblePools===registered.length&&c.submittedPools===registered.length&&Array.isArray(c.excludedAliasedPools)&&c.excludedAliasedPools.length===0,'invalid coverage totals');
 assert(Array.isArray(c.permutations)&&c.permutations.length===2,'missing permutations');
 let failed=0,attempted=0,empty=0;
 for(const p of c.permutations){
  const t=p.tokenOrder;
  assert(Array.isArray(t)&&t.length===4&&t[0]===C.usdc&&t[3]===C.usdc&&addr(t[1])&&addr(t[2])&&new Set(t.slice(0,3)).size===3&&Array.isArray(p.hops)&&p.hops.length===3,'invalid permutation');
  const h=p.hops, counts=h.map((_,i)=>registered.filter(x=>pair(x.token0,x.token1)===pair(t[i],t[i+1])).length);
  for(let i=0;i<3;i++){
   const q=h[i],expectedAttempts=counts[i]*(i===0?1:h[i-1].retained);
   assert(['poolCount','attempted','quoted','failed','retained','pruned'].every(k=>num(q[k]))&&q.poolCount===counts[i]&&q.attempted===expectedAttempts&&q.quoted+q.failed===q.attempted&&q.retained===(i===2?q.quoted:Math.min(q.quoted,c.beamWidth))&&q.pruned===q.quoted-q.retained,'invalid hop accounting');
   failed+=q.failed;attempted+=q.attempted;
  }
  const possible=counts.reduce((a,b)=>a*b,1),pruned1=h[0].pruned*counts[1]*counts[2],pruned2=h[1].pruned*counts[2],blocked1=h[0].failed*counts[1]*counts[2],blocked2=h[1].failed*counts[2];
  const expected={possibleCycles:possible,prunedAfterFirst:pruned1,prunedAfterSecond:pruned2,unsearchedCycles:pruned1+pruned2,blockedByFirstFailures:blocked1,blockedBySecondFailures:blocked2,blockedBeforeClosingCycles:blocked1+blocked2,attemptedClosures:h[2].attempted,failedClosures:h[2].failed,quotedCycles:h[2].quoted};
  assert(Object.entries(expected).every(([k,v])=>p[k]===v)&&possible===p.unsearchedCycles+p.blockedBeforeClosingCycles+p.attemptedClosures,'invalid cycle accounting');
  if(!possible)empty++;
 }
 const [a,b]=c.permutations;
 assert(a.tokenOrder[1]===b.tokenOrder[2]&&a.tokenOrder[2]===b.tokenOrder[1],'duplicate permutations');
 assert(c.quoteAttempts===attempted&&c.failedQuoteAttempts===failed&&['possibleCycles','unsearchedCycles','blockedBeforeClosingCycles','attemptedClosures','quotedCycles'].every(k=>c[k]===sum(c.permutations,k))&&c.allRegisteredCyclesQuoted===(c.possibleCycles>0&&c.quotedCycles===c.possibleCycles),'aggregate mismatch');
 assert(report.routes.length===c.quotedCycles+failed+empty,'missing route rows');
 return {...Object.fromEntries(keys.map(k=>[k,c[k]])),failedClosures:c.attemptedClosures-c.quotedCycles,emptyPermutations:empty,discoveryUnavailable:report.discovery.length-registered.length,discoveryFailures:report.discoveryFailures.length,exhaustive:false};
}
const SIX_IDS=Object.freeze([
 ['uniswap-v3-100','uniswap-v3-500','uniswap-v3-3000','uniswap-v3-10000'],
 ['aerodrome-classic-false','aerodrome-classic-true'],
 [1,50,100,200,2000].map(x=>'aerodrome-slipstream-v1-'+x),
 [100,500,2500,10000].map(x=>'pancakeswap-v3-'+x),
 [100,500,3000,10000].map(x=>'sushi-v3-'+x),
 ['uniswap-v2-pair']
 ]);
function validateNamedRegistry(report,selected){
 const b=report.venueBindings?.uniswapV2;
 assert(report.graphProfile===SIX_FAMILY_PROFILE&&obj(b)&&b.status==='observed_router_factory_match'&&b.factory?.toLowerCase()===UNISWAP_V2_FACTORY.toLowerCase()&&b.router?.toLowerCase()===UNISWAP_V2_ROUTER.toLowerCase()&&blockEq(b.block,report.block),'invalid named router binding');
 assert(eq(report.venueRegistry,SIX_FAMILY_IDS.map((id,i)=>({id,slotsPerPair:SIX_FAMILY_SLOTS[i]}))),'invalid named registry version');
 assert(report.requested.parallelism===1&&report.rpcScheduling?.parallelism===1&&report.rpcScheduling?.peakInFlight===1&&num(report.rpcScheduling?.paceMs)&&report.rpcScheduling.paceMs<=5000&&num(report.rpcCalls)&&num(report.rpcCallLimit)&&report.rpcCallLimit<=280&&report.rpcCalls<=report.rpcCallLimit&&num(report.uniqueQuoteRequests)&&report.uniqueQuoteRequests<=report.coverage?.quoteAttempts&&typeof report.budgetExhausted==='boolean','invalid named scheduling or read budget');
 const age=Date.parse(report.finishedAt)-Date.parse(report.observedHead.timestamp);
 assert(age>=-15000&&age<=120000&&report.headLagBlocks===String(BigInt(report.observedHead.number)-BigInt(report.block.number))&&report.liveAssessment==='historical_only','invalid named historical clock or head');
 assert(eq(report.assetRegistry,report.requested.intermediates.map(symbol=>({symbol,...TRIANGLE_INTERMEDIATES[symbol]}))),'invalid named asset registry');
 const tokens=[C.usdc,...selected],edges=[pair(tokens[0],tokens[1]),pair(tokens[0],tokens[2]),pair(tokens[1],tokens[2])];
 const slots=new Map(),failures=new Set(),aliases=new Map();
 for(const p of report.discovery){
  const edge=pair(p.token0,p.token1),i=SIX_FAMILY_IDS.indexOf(p.venue),key=edge+':'+p.venue;
  assert(edges.includes(edge)&&p.token0<p.token1&&i>=0&&SIX_IDS[i].includes(p.id)&&typeof p.label==='string'&&p.label.length<=120,'unknown named pool slot');
  const ids=slots.get(key)??new Set();assert(!ids.has(p.id),'duplicate named pool slot');ids.add(p.id);slots.set(key,ids);
  if(p.address!==null){
   assert(addr(p.address)&&!tokens.includes(p.address)&&p.address!==C.aavePool&&p.address!==UNISWAP_V2_FACTORY.toLowerCase()&&p.address!==UNISWAP_V2_ROUTER.toLowerCase(),'invalid named pool address');
   const found=aliases.get(p.address)??[];found.push(p);aliases.set(p.address,found);
  }
  assert(p.status==='registered'?addr(p.address):p.address===null||p.reason==='aliased_pool_address','invalid named discovery status');
 }
 for(const f of report.discoveryFailures){
  const edge=pair(f.token0,f.token1),key=edge+':'+f.venue;
  assert(obj(f)&&edges.includes(edge)&&f.token0<f.token1&&SIX_FAMILY_IDS.includes(f.venue)&&f.status==='unavailable'&&!failures.has(key)&&!slots.has(key),'invalid named discovery failure');
  failures.add(key);
 }
 for(const edge of edges)for(const [i,id] of SIX_FAMILY_IDS.entries()){
  const key=edge+':'+id;assert(failures.has(key)||slots.get(key)?.size===SIX_FAMILY_SLOTS[i],'missing named registry slot');
 }
 for(const group of aliases.values())assert(group.length===1?group[0].status==='registered':group.every(p=>p.status==='unavailable'&&p.reason==='aliased_pool_address'),'inconsistent named alias registration');
}
function inspect(report,profile){
 const six=profile===SIX_FAMILY_PROFILE,{maxPoolsPerPair,maxQuoteAttempts}=triangleProfileLimits(profile);
 assert(six||!obj(report)||(!Object.hasOwn(report,'graphProfile')&&!Object.hasOwn(report,'venueBindings')&&!Object.hasOwn(report,'venueRegistry')),'named graph requires separate analyzer');
 assert(obj(report)&&report.executable===false&&report.chainId===8453&&report.mode==='historical'&&validBlock(report.block)&&validBlock(report.observedHead)&&validTime(report.startedAt)&&validTime(report.finishedAt)&&Date.parse(report.startedAt)<=Date.parse(report.finishedAt),'invalid report provenance');
 assert(obj(report.requested)&&Array.isArray(report.requested.intermediates)&&report.requested.intermediates.length===2&&new Set(report.requested.intermediates).size===2&&Array.isArray(report.discovery)&&report.discovery.length<=3*maxPoolsPerPair&&Array.isArray(report.discoveryFailures)&&Array.isArray(report.routes)&&report.routes.length<=(six?202:MAX_ROWS),'invalid report bounds');
 assert(report.requested.targetBlock===report.block.number&&BigInt(report.block.number)<BigInt(report.observedHead.number)&&Date.parse(report.block.timestamp)<=Date.parse(report.observedHead.timestamp)&&report.block.hash!==report.observedHead.hash,'invalid historical pin');
 const selected=report.requested.intermediates.map(x=>Object.hasOwn(TRIANGLE_INTERMEDIATES,x)?TRIANGLE_INTERMEDIATES[x].address.toLowerCase():null);
 assert(selected.every(addr)&&new Set(selected).size===2&&report.coverage?.permutations?.every(p=>Array.isArray(p.tokenOrder)&&eq(p.tokenOrder.slice(1,-1).sort(),[...selected].sort())),'requested asset identity mismatch');
 const principal=String(parseAmount(report.requested.amount)),gas=report.requested.gasReserveUsdc==null?null:String(parseAmount(report.requested.gasReserveUsdc,'gas reserve',true));
 const registered=report.discovery.filter(x=>x?.status==='registered');
 assert(report.discovery.every(x=>obj(x)&&['registered','unavailable'].includes(x.status)&&addr(x.token0)&&addr(x.token1)&&x.token0!==x.token1)&&registered.every(x=>addr(x.address)&&typeof x.venue==='string'&&typeof x.id==='string')&&new Set(registered.map(x=>x.address)).size===registered.length,'invalid pool registration');
 if(six)validateNamedRegistry(report,selected);
 const counts=coverage(report,registered,maxQuoteAttempts),poolMap=new Map(registered.map(x=>[x.address,x])),verifiedPools=registered.map(x=>({poolId:x.address,venue:x.venue,token0:x.token0,token1:x.token1,status:'registered_at_block',block:report.block,...(six&&x.venue==='uniswap-v2'?{factory:UNISWAP_V2_FACTORY}:{})}));
 const ranks=[],malformed=[],unavailable=[],assessmentMismatches=[],seen=new Set();
 const loan=report.loanAvailability;
 for(const [index,row] of report.routes.entries()){
  try{
   assert(obj(row)&&row.executable===false&&row.principalUnits===principal&&Array.isArray(row.legs)&&row.legs.length<=3&&report.coverage.permutations.some(p=>eq(p.tokenOrder,row.tokenOrder)),'invalid row');
   let input=principal;const ids=[];
   for(const [i,l] of row.legs.entries()){
    const pool=poolMap.get(l.address);
    assert(pool&&pool.id===l.id&&pool.venue===l.venue&&pair(pool.token0,pool.token1)===pair(l.tokenIn,l.tokenOut)&&l.tokenIn===row.tokenOrder[i]&&l.tokenOut===row.tokenOrder[i+1]&&l.amountInUnits===input&&!ids.includes(l.address),'invalid row leg');
    ids.push(l.address);
    if(l.status==='quoted'){assert(uint(l.amountOutUnits)&&BigInt(l.amountOutUnits)>0n,'invalid quoted leg');input=l.amountOutUnits;}
    else{assert(l.status==='unavailable'&&i===row.legs.length-1&&l.amountOutUnits===null,'invalid failed leg');input=null;}
   }
   const key=row.tokenOrder.join(':')+':'+ids.join(':');
   assert(!seen.has(key),'duplicate row');seen.add(key);
   if(row.status==='unavailable'){
    assert(row.returnedUnits===null&&row.estimatedNetUsdcUnits===null&&row.assessment==='withheld'&&((input===null&&row.reason==='hop_'+row.legs.length+'_quote_unavailable')||(row.legs.length===0&&row.reason==='no_registered_triangle'&&report.coverage.permutations.find(p=>eq(p.tokenOrder,row.tokenOrder)).possibleCycles===0)),'invalid unavailable row');
    unavailable.push({index,reason:row.reason});continue;
   }
   assert(row.status==='quoted'&&row.legs.length===3&&input!==null&&input===row.returnedUnits,'invalid closure');
   const e=row.candidateEvidence;
   assert(obj(e)&&e.mode===report.mode&&e.chainId===report.chainId&&blockEq(e.block,report.block)&&blockEq(e.observedHead,report.observedHead)&&e.principalUnits===principal&&e.returnedUnits===row.returnedUnits&&eq(e.poolIds,ids)&&eq(e.intermediateAssets,row.tokenOrder.slice(1,-1))&&Array.isArray(e.legs)&&e.legs.length===3,'mismatched candidate evidence');
   assert(e.legs.every((l,i)=>blockEq(l.block,report.block)&&l.poolId===ids[i]&&['venue','tokenIn','tokenOut','amountInUnits','amountOutUnits'].every(k=>l[k]===row.legs[i][k])),'mismatched leg evidence');
   // Use the recorded observation time, not today's clock or the historical target time.
   if(six)assert(e.graphProfile===profile&&eq(e.venueBindings,report.venueBindings),'mismatched named candidate binding');
   else assert(!Object.hasOwn(e,'graphProfile')&&!Object.hasOwn(e,'venueBindings'),'named candidate in legacy report');
   const gate=classifyTriangleCandidate(e,{nowMs:Date.parse(report.finishedAt),verifiedPools,...(six?{graphProfile:profile,venueBindings:report.venueBindings}:{})});
   assert(gate.grossUsdcUnits!==null&&gate.executable===false,'current gate withheld gross; invalid or unsupported identity');
   const archivedAssessment={status:row.assessment,grossUsdcUnits:row.grossUsdcUnits,estimatedNetUsdcUnits:row.estimatedNetUsdcUnits,reasonCodes:row.reasonCodes};
   const currentAssessment={status:gate.status,grossUsdcUnits:gate.grossUsdcUnits,estimatedNetUsdcUnits:gate.estimatedNetUsdcUnits,reasonCodes:gate.reasonCodes};
   const archivedAssessmentMatchesCurrentGate=eq(archivedAssessment,currentAssessment);
   const fee=e.feeCeilUnits;
   if(fee!==null)assert(uint(fee)&&loan?.provider==='Aave V3'&&loan.feeReferenceStatus==='observed'&&loan.feeBasisPoints===e.loanFeeReference?.basisPoints&&loan.asset?.toLowerCase()===C.usdc&&loan.source?.chainId===8453&&loan.source?.pool?.toLowerCase()===C.aavePool&&!gate.reasonCodes.includes('loan_fee_evidence_invalid'),'fee provenance mismatch');
   else assert(loan?.feeReferenceStatus!=='observed','observed fee omitted');
   assert(e.gasReserveUnits===gas&&!gate.reasonCodes.includes('gas_evidence_invalid'),'gas provenance mismatch');
   const gross=BigInt(gate.grossUsdcUnits),afterFee=fee===null?null:String(gross-BigInt(fee)),counterfactual=gas!==null&&BigInt(gas)>0n?String(gross-BigInt(gas)):null;
   if(!archivedAssessmentMatchesCurrentGate){
    assessmentMismatches.push({index,archivedAssessment,currentAssessment});
    continue;
   }
   ranks.push({index,poolIds:ids,tokenOrder:row.tokenOrder,principalUnits:principal,grossUsdcUnits:gate.grossUsdcUnits,observedFeeBasisPoints:fee===null?null:e.loanFeeReference.basisPoints,observedAaveFeeCeilUnits:fee,afterObservedAaveFeeBeforeGasUnits:afterFee,explicitGasReserveUnits:gas,afterObservedAaveFeeAndGasReserveUnits:gate.estimatedNetUsdcUnits,counterfactualZeroLoanFeeWithGasReserveUnits:counterfactual,executable:false});
  }catch(error){malformed.push({index,reason:error.message});}
 }
 const actualUnavailable=report.routes.filter(r=>r?.status==='unavailable').length;
 assert(actualUnavailable===counts.failedQuoteAttempts+counts.emptyPermutations&&report.routes.filter(r=>r?.status==='quoted').length===counts.quotedCycles,'row status totals disagree');
 if(six){
  for(const p of report.coverage.permutations){
   const rows=report.routes.filter(r=>eq(r?.tokenOrder,p.tokenOrder));
   assert(rows.filter(r=>r.status==='quoted').length===p.quotedCycles&&p.hops.every((h,i)=>rows.filter(r=>r.status==='unavailable'&&r.reason==='hop_'+(i+1)+'_quote_unavailable').length===h.failed)&&rows.filter(r=>r.status==='unavailable'&&r.reason==='no_registered_triangle').length===(p.possibleCycles===0?1:0),'named permutation row totals disagree');
  }
  const partial=counts.failedQuoteAttempts>0||counts.emptyPermutations>0||report.budgetExhausted||report.discoveryFailures.length>0||report.discovery.some(p=>p.status==='unavailable'&&p.reason!=='not_registered_at_block');
  assert(report.status===(counts.quotedCycles===0?'unavailable':partial?'partial':'complete'),'named report status disagrees with coverage');
 }
 const rank=(field)=>ranks.filter(r=>r[field]!==null).sort((a,b)=>BigInt(a[field])>BigInt(b[field])?-1:BigInt(a[field])<BigInt(b[field])?1:a.index-b.index).map(r=>r.index);
 const fields=['grossUsdcUnits','afterObservedAaveFeeBeforeGasUnits','afterObservedAaveFeeAndGasReserveUnits','counterfactualZeroLoanFeeWithGasReserveUnits'];
 return {status:malformed.length?'malformed_rows':assessmentMismatches.length?'assessment_mismatch':'analyzed',requested:report.requested,block:report.block,coverage:counts,validQuoted:ranks.length,unavailableRows:unavailable,malformedRows:malformed,assessmentMismatches,
  rankings:malformed.length||assessmentMismatches.length?null:Object.fromEntries(fields.map(f=>[f,rank(f)])),outcomes:ranks,
  positiveCounts:malformed.length||assessmentMismatches.length?null:Object.fromEntries(fields.map(f=>[f,{positive:ranks.filter(r=>r[f]!==null&&BigInt(r[f])>0n).length,known:ranks.filter(r=>r[f]!==null).length}])),executable:false};
}
// Deliberately separate entry. Shared validator avoids diverging arithmetic.
export function inspectSixFamilyReport(report){
 try{return inspect(report,SIX_FAMILY_PROFILE);}catch(error){return {status:'malformed_report',reason:error.message,coverage:null,rankings:null};}
}
export function analyzeTriangleArchive(input){
 const envelope=obj(input)&&Object.hasOwn(input,'report');
 const members=Array.isArray(input?.samples)?input.samples:envelope?
  [{report:input.report,requested:input.requested,partialDeclaration:true}]:[{report:input}];
 assert(members.length>0&&members.length<=MAX_SAMPLES,'invalid archive sample count');
 const samples=members.map((s,index)=>{
  if(!obj(s))return {index,status:'malformed_report',reason:'invalid archive sample'};
  if(s.report===null)return Object.hasOwn(input??{},'graphProfile')||Object.hasOwn(s,'graphProfile')?{index,status:'malformed_report',reason:'named graph requires separate analyzer'}:{index,status:'unavailable_report',requested:s.requested??null};
  try{assert(!Object.hasOwn(input??{},'graphProfile')&&!Object.hasOwn(input??{},'venueBindings')&&!Object.hasOwn(input??{},'venueRegistry')&&!Object.hasOwn(s,'graphProfile'),'named graph requires separate analyzer');if(s.requested)assert(s.partialDeclaration?obj(s.requested)&&Object.entries(s.requested).every(([k,v])=>eq(v,s.report?.requested?.[k])):eq(s.requested,s.report?.requested),'sample declaration mismatch');return {index,...inspect(s.report)};}catch(error){return {index,status:'malformed_report',reason:error.message};}
 });
 const valid=samples.filter(s=>s.coverage);
 return {schemaVersion:1,mode:'offline_archive_consistency_only',samples,summary:{declaredSamples:samples.length,analyzedSamples:samples.filter(s=>s.status==='analyzed').length,unavailableReports:samples.filter(s=>s.status==='unavailable_report').length,malformedReports:samples.filter(s=>s.status==='malformed_report').length,malformedRows:valid.reduce((a,s)=>a+s.malformedRows.length,0),assessmentMismatches:valid.reduce((a,s)=>a+s.assessmentMismatches.length,0),validQuoted:sum(valid,'validQuoted'),possibleCycles:valid.reduce((a,s)=>a+s.coverage.possibleCycles,0),prunedCycles:valid.reduce((a,s)=>a+s.coverage.unsearchedCycles,0),blockedBeforeClosingCycles:valid.reduce((a,s)=>a+s.coverage.blockedBeforeClosingCycles,0),failedClosures:valid.reduce((a,s)=>a+s.coverage.failedClosures,0)},executable:false,notice:'Archive consistency is not chain authentication. Rankings only within each recorded sample, never exhaustive; missing/pruned/failed observations can conceal outcomes. Gas reserve is an assumption, not measured. Zero fee is a counterfactual solely replacing observed Aave fee with zero, not verified Morpho eligibility, execution, opportunity or profit. No RPC or transaction.'};
}
export async function readBoundedTriangleJson(path){
 const fd=await open(path,'r');
 try{
  const stat=await fd.stat();
  assert(stat.isFile()&&stat.size<=MAX_BYTES,'archive must be a regular file at most 4 MiB');
  const bytes=Buffer.alloc(MAX_BYTES+1);
  let size=0;
  while(size<bytes.length){const r=await fd.read(bytes,size,bytes.length-size,null);if(!r.bytesRead)break;size+=r.bytesRead;}
  assert(size<=MAX_BYTES,'archive exceeds 4 MiB');
  const data=bytes.subarray(0,size);return {value:JSON.parse(data.toString('utf8')),inputSHA256:createHash('sha256').update(data).digest('hex')};
 }finally{await fd.close();}
}
export async function readTriangleArchive(path){const {value,inputSHA256}=await readBoundedTriangleJson(path);return {...analyzeTriangleArchive(value),inputSHA256};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{assert(process.argv.length===3,'Usage: node monitor/triangle-analysis.mjs <local JSON archive>');const result=await readTriangleArchive(process.argv[2]);console.log(JSON.stringify(result,null,2));if(result.summary.malformedReports||result.summary.malformedRows||result.summary.assessmentMismatches)process.exitCode=1;}
 catch(e){console.error('Archive analysis unavailable:',e.message);process.exitCode=1;}
}
