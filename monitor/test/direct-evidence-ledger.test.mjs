import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {reconcileStructuralRows,readPinnedDirectEvidenceLedger} from '../direct-evidence-ledger.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const base={chainId:8453,head:{number:'1',hash:'0x'+'a'.repeat(64),parentHash:'0x'+'b'.repeat(64),timestampSeconds:1},principalUnits:'100',poolIds:['0x'+'1'.repeat(40),'0x'+'2'.repeat(40)],tokens:['0x'+'3'.repeat(40),'0x'+'4'.repeat(40),'0x'+'3'.repeat(40)]};
const r=(id,extra={})=>({...structuredClone(base),occurrence:{sourceId:id,sourceRowIndex:0,evidenceKind:'direct_numeric',returnedUnits:'99',grossUsdcUnits:'-1',legOutputUnits:['110','99'],...extra}});
test('structural deduplication retains separate source occurrences, conflicts never become numeric results',()=>{
 let g=reconcileStructuralRows([r('a'),r('b')]);assert.equal(g.length,1);assert.equal(g[0].occurrences.length,2);assert.equal(g[0].grossUsdcUnits,'-1');assert.equal(g[0].structuralNumericAgreement,true);
 assert.equal(g[0].sourceContextEquivalenceProven,false);assert.equal(g[0].executable,false);
 for(const changed of [{grossUsdcUnits:'0',returnedUnits:'100',legOutputUnits:['110','100']},{legOutputUnits:['111','99']},{evidenceKind:'direct_unavailable',grossUsdcUnits:null,returnedUnits:null,legOutputUnits:null}]){
  g=reconcileStructuralRows([r('a'),r('b',changed)]);assert.equal(g[0].status,'conflicting_observations');assert.equal(g[0].grossUsdcUnits,null);
 }
 assert.throws(()=>reconcileStructuralRows([r('a'),r('a')]),/duplicate_source_row/);
 const wrong=r('b');wrong.head.parentHash='0x'+'c'.repeat(64);assert.throws(()=>reconcileStructuralRows([r('a'),wrong]),/conflicting_head_identity/);
});
test('conditional exclusion remains null without direct quote; contradictory direct quote is conflict',()=>{
 const c=r('a',{evidenceKind:'conditional_exclusion',conditionalUpperGrossUnits:'-1',returnedUnits:null,grossUsdcUnits:null,legOutputUnits:null});
 let g=reconcileStructuralRows([c]);assert.equal(g[0].status,'conditional_exclusion_only');assert.equal(g[0].grossUsdcUnits,null);
 g=reconcileStructuralRows([c,r('b',{evidenceKind:'direct_unavailable',grossUsdcUnits:null,returnedUnits:null,legOutputUnits:null})]);assert.equal(g[0].status,'direct_unavailable_and_conditional_exclusion');assert.equal(g[0].grossUsdcUnits,null);
 assert.throws(()=>reconcileStructuralRows([r('unknown',{evidenceKind:'unknown'})]),/unknown_evidence_kind/);
 g=reconcileStructuralRows([c,r('b')]);assert.equal(g[0].status,'direct_numeric_observed');assert.equal(g[0].conditionalOccurrences,1);
 g=reconcileStructuralRows([c,r('b',{grossUsdcUnits:'0',returnedUnits:'100',legOutputUnits:['110','100']})]);assert.equal(g[0].conditionalViolation,true);assert.equal(g[0].grossUsdcUnits,null);
});
test('six actual independently pinned archives reproduce sealed quote coverage without double counting',async()=>{
 const gz=readFileSync(new URL('../../docs/evidence/base-2026-12-31-direct-evidence-ledger-result.json.gz',import.meta.url));assert.equal(gz.length,41682);assert.equal(sha(gz),'e1f825c0f4eed594cd6cb9f910aa3c65c27c024bc89f566c3e4dc476664abf25');
 const raw=gunzipSync(gz,{maxOutputLength:2073844});assert.equal(raw.length,2073844);assert.equal(sha(raw),'d0dc2f0291cad0e8c4db410ed62e3a660c4b3de6ea4a2d77ea52b4710f267bf2');
 const out=await readPinnedDirectEvidenceLedger();assert.deepEqual(out,JSON.parse(raw));assert.equal(out.executable,false);assert.equal(out.currentVerified,false);
 assert.deepEqual(out.summary,{sourceInputOccurrences:1400,uniqueStructuralRouteHeadSizeKeys:1066,repeatedStructuralOccurrences:334,distinctBlockHashes:4,directNumericObservedKeys:457,directUnavailableOnlyKeys:58,conditionalExclusionOnlyKeys:551,conflictingKeys:0,keysWithDirectPlusConditional:4,numericAgreementKeysIncludingReusedArchiveRows:288,numericAgreementKeysWithMultipleNonCarriedOccurrences:24,explicitReusedArchiveOccurrences:304,grossPositiveUnconflictedKeys:0,grossNonpositiveUnconflictedKeys:457});
 assert.equal(out.groups.filter(g=>g.directNumericOccurrences>0&&g.conditionalOccurrences>0).every(g=>g.head.number==='77486951'&&!g.conditionalViolation),true);
});
