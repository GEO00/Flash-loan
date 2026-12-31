// Actual successful corrected historical archive only, no network.
import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {tmpdir} from 'node:os';import {join} from 'node:path';import {Interface} from 'ethers';
import {readVerifiedActual} from '../v3-weth-two-pool-interval-runner.mjs';
const dir=new URL('../../docs/evidence/',import.meta.url),p='base-2026-12-31-v3-weth-two-pool-interval-';
const sha=b=>createHash('sha256').update(b).digest('hex');
function bytes(n,z,r){const b=readFileSync(new URL(p+n,dir));assert.equal(sha(b),z);const raw=gunzipSync(b,{maxOutputLength:16*1024*1024});assert.equal(sha(raw),r);return raw;}
test('actual corrected historical narrow phase proves byte parity without dense tick enumeration',async()=>{
 const r='0c5ff32bd3f777e04fcfd6ca271021e8e4b7d3dcd6ba03ccd50fbc5ecd35a3c4',j='025e4434c0cf753414f711fe0daa4e92720c82d1d34baa387715fe0c7904caea';
 const raw=bytes('result.json.gz','91b0224a93fb5fed701480f00c90a62cb01bca3e8580fa00576c8c8faf3c2200',r),jr=bytes('journal.jsonl.gz','7ce5297850aa6ba7755d6f99ea66eb10c6d3b922e85527a0807e23018c2a78cd',j);const tmp=mkdtempSync(join(tmpdir(),'flash-weth-actual-interval-'));
 try{const rp=join(tmp,'result.json'),jp=join(tmp,'journal.jsonl');writeFileSync(rp,raw);writeFileSync(jp,jr);const a=await readVerifiedActual(rp,r,jp,j);
 assert.equal(a.sourceType,'actual_historical_corrected_bounded_interval');assert.equal(a.failure,null);assert.deepEqual(a.coverage,{plannedOrigins:10,validatedRuntime:5,plannedChildren:25,rawChildrenMatched:25,canonicalRecheckMatched:true,exactRows:4,exactLegs:8});
 assert.deepEqual(a.projection.routeRows.map(x=>[x.principalUnits,x.returnedUnits,x.grossUsdcUnits]),[['10000000','9995039','-4961'],['10000000','9992770','-7230'],['1000000000','998556349','-1443651'],['1000000000','998330185','-1669815']]);
 const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);const ret=abi.decodeFunctionResult('multicall',a.journal[8].result)[1];assert.equal(ret.length,5);assert.ok(ret.every(x=>x.success));assert.equal(ret.reduce((n,x)=>n+x.gasUsed,0n),556442n);assert.equal((a.journal[8].result.length-2)/2,5152);
 for(const k of ['providerCompletenessProven','currentVerified','candidateEligible','executable'])assert.equal(a[k],false,k);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
