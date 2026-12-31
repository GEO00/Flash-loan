// Pure ordered collection mechanism, injectable only; no provider or file access.
// The private fixed capture CLI binds the reviewed quote archive and declaration.
import {inspectMultipoolPreflight,inspectMultipoolState,buildMultipoolPreflightPlan,buildMultipoolStatePlan} from './v3-multipool-state-plan.mjs';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(b,r)=>{if(!b)throw Error(r)};
export function assertMultipoolQuoteBindings(result,quote,plan){
 ensure(quote?.status==='observed'&&quote.executable===false&&quote.currentVerified===false&&quote.canonicalRecheckMatched===true&&eq(quote.head,plan.head)&&quote.rows?.length===304&&Object.keys(quote.poolMeta??{}).length===12,'quote_scope_mismatch');
 for(const row of result.observed){
  const reg=plan.pools.find(p=>p.poolId===row.poolId),q=quote.poolMeta[row.poolId];ensure(reg&&q&&q.venue===reg.venue&&q.feePips===reg.feePips&&q.token0===reg.token0&&q.token1===reg.token1,'quote_registry_mismatch');
  if(row.snapshot){ensure(row.poolRuntimeKeccak256===q.runtimeKeccak256&&row.snapshot.tickSpacing===q.tickSpacing&&row.factoryFeeSpacing===q.tickSpacing,'quote_state_runtime_or_spacing_mismatch');}
 }
}
export function deriveMultipoolStage({stage,quote,preflightJournal=null}){
 const plan=stage==='preflight'?buildMultipoolPreflightPlan():stage==='state'?buildMultipoolStatePlan(preflightJournal):null;ensure(plan,'invalid_stage');
 if(stage==='state')assertMultipoolQuoteBindings(inspectMultipoolPreflight(preflightJournal),quote,plan);
 else assertMultipoolQuoteBindings({observed:plan.pools.map(p=>({poolId:p.poolId,snapshot:null}))},quote,plan);
 return plan;
}
export async function collectMultipoolStage({stage,quote,preflightJournal=null,read,wait,now=Date.now,onJournal=()=>{}}){
 const plan=deriveMultipoolStage({stage,quote,preflightJournal});const journal=[],startedAt=new Date(now()).toISOString();let failure=null;
 try{for(const spec of plan.schedule){
  if(journal.length)await wait(plan.bounds.paceMs);
  const row={id:spec.id,method:spec.method,params:spec.params,startedAt:new Date(now()).toISOString()};
  ensure(!journal.length||Date.parse(row.startedAt)-Date.parse(journal.at(-1).finishedAt)>=plan.bounds.minimumObservedPaceMs,'observed_pace_violation');
  journal.push(row);
  try{row.result=await read({jsonrpc:'2.0',id:row.id,method:spec.method,params:spec.params});}
  catch(e){row.error=e?.safeCode&&/^[a-z0-9_]+$/.test(e.safeCode)?e.safeCode:'transport_or_provider_error';throw Error(row.error);}
  finally{row.finishedAt=new Date(now()).toISOString();onJournal(row);}
 }}catch(e){failure={reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'collection_error'};}
 let decoded=null;try{decoded=stage==='preflight'?inspectMultipoolPreflight(journal):inspectMultipoolState(preflightJournal,journal);assertMultipoolQuoteBindings(decoded,quote,plan);}
 catch(e){failure??={reason:/^[a-z0-9_]+$/.test(e.message)?e.message:'decode_failure'};}
 return {schemaVersion:2,stage,startedAt,finishedAt:new Date(now()).toISOString(),status:failure?'partial_or_unavailable':'observed',failure,requests:journal.length,journal,decoded,sourceBytecodeEquivalence:false,currentVerified:false,executable:false};
}
