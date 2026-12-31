import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSpotBoundaryProposal} from '../v3-shock-spot-boundary-plan.mjs';
test('offline spot endpoint proposal pins four historical heads and leaves common boundary state withheld',async()=>{
 const raw=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-shock-spot-boundary-proposal.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),'7856e087cd82f35b33c7c70140903ab68df16a455b49828aa66369399fefcd98');
 const a=await buildSpotBoundaryProposal();assert.equal(JSON.stringify(a,null,2)+'\n',raw.toString());
 assert.equal(a.pools.length,4);assert.equal(a.heads.length,4);assert.equal(a.rows.length,41);
 assert.equal(a.eventObservationCount,5);assert.equal(a.expectedGetterReads,32);
 assert.equal(a.actualCommonBoundaryRows,0);
 assert.deepEqual(a.rows.reduce((m,r)=>(m[r.method]=(m[r.method]??0)+1,m),{}),{eth_chainId:1,eth_getBlockByNumber:8,eth_call:32});
 for(const k of ['sourceBytecodeEquivalence','writerInvariantVerified','networkAuthorized','fullStateVerified','intermediateStateVerified','transactionBodyRootVerified','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
});
