import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import {replayEvidence} from '../v3-weth-two-pool-aggregate.mjs';
const p=new URL('../../docs/evidence/',import.meta.url);
const prefix='base-2026-12-31-v3-weth-two-pool-aggregate-';
const sha=b=>createHash('sha256').update(b).digest('hex');
function read(s,z,r){const b=readFileSync(new URL(prefix+s,p));assert.equal(sha(b),z);const raw=gunzipSync(b,{maxOutputLength:16*1024*1024});assert.equal(sha(raw),r);return raw;}
test('actual fixed WETH aggregate partial: dense TickLens gas exhaustion pattern withholds all rows',async()=>{
 const a=JSON.parse(read('result.json.gz','c5d1b54585f151bff2b3222d33c6ab6c7f41f324568f09087ef65de6fe6c1406','16729df195f9c3a7c4ed321d479d96cd05177ba574cd33ddee48bb34161c5106'));
 const j=read('journal.jsonl.gz','4d9a4032b01f591da94e2dc82c70b887b88c9267e381f0e645c77d048bf6bccb','a7e9440e9d604c2fed5ee2cea777a516f70feb6527795e20d9f13e828db6c4ff').toString().trimEnd().split('\n').map(JSON.parse);
 assert.equal(a.sourceType,'actual_historical_exact_hash_aggregate');assert.equal(a.status,'partial_or_unavailable');assert.deepEqual(a.failure,{reason:'aggregate_subcall_failed'});assert.equal(a.requests,9);assert.deepEqual(await replayEvidence(a,j),{plannedOrigins:10,validatedRuntime:5,plannedChildren:32,rawChildrenMatched:20,exactRows:0,exactLegs:0});
 assert.equal(a.canonicalRecheckMatched,false);assert.deepEqual(a.routeRows,[]);assert.deepEqual(a.snapshots,[]); for(const k of ['providerCompletenessProven','currentVerified','candidateEligible','executable'])assert.equal(a[k],false);
 const abi=new Interface(['function multicall((address target,uint256 gasLimit,bytes callData)[] calls) returns(uint256 blockNumber,(bool success,uint256 gasUsed,bytes returnData)[] returnData)']);
 const [block,ret]=abi.decodeFunctionResult('multicall',j[8].result);const calls=abi.decodeFunctionData('multicall',j[8].params[0].data)[0];assert.equal(block,77474371n);assert.equal(ret.length,12);
 assert.deepEqual(ret.filter(x=>!x.success).map(x=>[String(x.gasUsed),x.returnData]),[['2000602','0x'],['2000616','0x']]);
 assert.deepEqual([8,10].map(i=>BigInt(ret[i].returnData).toString(2).split('').filter(x=>x==='1').length),[250,256]);assert.deepEqual([9,11].map(i=>calls[i].gasLimit),[2000000n,2000000n]);
});
