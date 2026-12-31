import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {keccak256} from 'ethers';
import {compareSourceContent,verifyLocalReference} from '../curve-ng-verified-source-reference.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex'),raw=readFileSync(new URL('base-2026-12-31-curve-ng-verified-source-reference.json',dir)),r=JSON.parse(raw);
test('sealed five-role metadata audit maps to exact Stage A runtime receipts and preserves two source blockers',()=>{
 assert.equal(sha(raw),'069960b57eb1d5f00a4caa6dc54184b37c97bd1be1c34ffb0ed6ae3b22a46284');
 const a=JSON.parse(gunzipSync(readFileSync(new URL('base-2026-12-31-curve-ng-registry-discovery-result.json.gz',dir))));assert.equal(r.stageADeclarationSHA256,a.declarationSHA256);assert.deepEqual(r.head,a.head);
 assert.deepEqual(r.coverage,{publishedRoles:5,verifierRuntimeRawMatches:3,verifierSourceFactMatches:3,officialExactSourceByteMatches:0,verifiedDeploymentSourceUnavailable:2});
 for(const x of r.records){const p=a.journal[x.stageAReceiptId-1];assert.equal(p.method,'eth_getCode');assert.equal(p.params[0].toLowerCase(),x.address);assert.equal(keccak256(p.result),x.stageARuntimeKeccak256);assert.equal((p.result.length-2)/2,x.stageARuntimeBytes);assert.equal(x.sourceBytecodeEquivalence,false);assert.equal(x.executable,false);}
 assert.deepEqual(r.records.slice(0,3).map(x=>x.officialSourceDelta),['evm_pragma_paris_vs_shanghai_and_final_lf','final_lf_only','evm_pragma_paris_vs_shanghai_and_final_lf']);
 assert.ok(r.records.slice(0,3).every(x=>x.verifierRuntimeMatch==='match'&&x.transformationCount===0&&x.verifierStoredRuntimeEqualsActualStageA&&x.officialSourceExactByteMatch===false));
 assert.ok(r.records.slice(3).every(x=>x.verifierHTTPStatus===404&&x.explorer.httpStatus===403&&x.verifierStoredRuntimeEqualsActualStageA===false&&!x.sourceFactsTiedToObservedRuntime));
});
test('source comparator identifies only final newline and compiler target delta; rejects arbitrary change',()=>{
 assert.equal(compareSourceContent('x','x'),'exact_bytes');assert.equal(compareSourceContent('x','x\n'),'final_lf_only');assert.equal(compareSourceContent('# pragma evm-version paris\nx','# pragma evm-version shanghai\nx\n'),'evm_pragma_paris_vs_shanghai_and_final_lf');
 assert.throws(()=>compareSourceContent('# pragma evm-version paris\nx','# pragma evm-version shanghai\ny\n'));assert.throws(()=>compareSourceContent('x','x '));assert.throws(()=>compareSourceContent('x\n','x'));
});
if(process.env.FLASH_CURVE_VERIFIER_REFERENCE_DIR)test('actual local public metadata and selected official source files reproduce the exact sealed audit',async()=>assert.equal(JSON.stringify(await verifyLocalReference(process.env.FLASH_CURVE_VERIFIER_REFERENCE_DIR),null,2)+'\n',raw.toString()));
