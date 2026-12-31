// Compressed-only exact bound replay of the two declared additional-state stages.
// Does not invoke transport, infer full curves, validate local math or trade.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readPinnedMultipoolQuote} from './v3-multipool-state-capture.mjs';
import {deriveMultipoolStage,assertMultipoolQuoteBindings} from './v3-multipool-state-runner.mjs';
import {inspectMultipoolPreflight,inspectMultipoolState,MULTIPOOL_TOPOLOGY_SHA256} from './v3-multipool-state-plan.mjs';
import {readMultipoolStateEvidence,readMultipoolStateDeclaration} from './v3-multipool-state-archive.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ensure=(b,r)=>{if(!b)throw Error(r)};
const prefix='base-2026-12-31-v3-multipool-state-';
function stageBytes(stage){const stem=prefix+stage,decl=readMultipoolStateDeclaration(stem+'-declaration.json'),result=readMultipoolStateEvidence(stem+'-result.json'),journal=readMultipoolStateEvidence(stem+'-journal.jsonl');return {decl:JSON.parse(decl),declSHA256:sha(decl),result:JSON.parse(result),resultSHA256:sha(result),rows:journal.toString('utf8').trim().split('\n').map(JSON.parse),journalSHA256:sha(journal)};}
function replay({stage,bytes,q,pre=null}){
 const {decl,result,rows,declSHA256}=bytes;
 ensure(result.stage===stage&&result.declarationSHA256===declSHA256&&result.quoteSourceSHA256===q.rawQuoteSHA256&&eq(result.journal,rows)&&result.requests===rows.length&&result.executable===false&&result.currentVerified===false,'archive_scope_mismatch');
 const plan=deriveMultipoolStage({stage,quote:q.quote,preflightJournal:pre?.rows??null});
 ensure(decl.stage===stage&&decl.quoteRawSHA256===q.rawQuoteSHA256&&decl.quoteJournalSHA256===q.rawJournalSHA256&&decl.quoteDeclarationSHA256===q.declarationSHA256&&decl.preflightRawSHA256===(pre?.resultSHA256??null)&&decl.preflightJournalSHA256===(pre?.journalSHA256??null)&&eq(decl.plan,plan),'declaration_scope_mismatch');
 ensure(decl.purePlanSHA256===sha(readFileSync(new URL('v3-multipool-state-plan.mjs',import.meta.url)))&&decl.runnerSHA256===sha(readFileSync(new URL('v3-multipool-state-runner.mjs',import.meta.url))),'frozen_source_mismatch');
 const reconstructed=stage==='preflight'?inspectMultipoolPreflight(rows):inspectMultipoolState(pre.rows,rows);
 assertMultipoolQuoteBindings(reconstructed,q.quote,plan);
 ensure(eq(reconstructed,result.decoded),'stage_replay_mismatch');
 return {plan,reconstructed,stageObserved:result.status==='observed'&&result.failure===null};
}
export async function readVerifiedMultipoolState(){
 const q=await readPinnedMultipoolQuote(),pb=stageBytes('preflight'),sb=stageBytes('state'),p=replay({stage:'preflight',bytes:pb,q}),s=replay({stage:'state',bytes:sb,q,pre:pb});
 const strictPacingPassed=p.reconstructed.strictPacingPassed&&s.reconstructed.strictPacingPassed&&p.stageObserved&&s.stageObserved;
 const snapshots=strictPacingPassed?s.reconstructed.observed.filter(x=>x.status==='state_observed'&&x.snapshot).map(x=>x.snapshot):[];
 const unavailable=s.reconstructed.observed.filter(x=>!snapshots.some(y=>y.poolAddress===x.poolId)).map(x=>({poolId:x.poolId,reason:x.reason??'stage_contract_withheld'}));
 return {schemaVersion:2,source:'fixed_cbBTC_additional_state',head:s.plan.head,topologySHA256:MULTIPOOL_TOPOLOGY_SHA256,quoteSourceSHA256:q.rawQuoteSHA256,preflight:p.reconstructed,state:s.reconstructed,snapshots,unavailable,strictPacingPassed,sourceBytecodeEquivalence:false,currentVerified:false,executable:false};
}
