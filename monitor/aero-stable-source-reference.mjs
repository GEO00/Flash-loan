// Replay actual historical observations. Return no quote or fee assumptions.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {keccak256} from 'ethers';
import {replay as replayIdentity} from './aero-token-pool-identity.mjs';
import {replay as replayState} from './aero-token-basic-fee-aware.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const check=(x,r)=>{if(!x)throw Error(r);};
const PIN='02c918103c2f121f9ef5b2dd2a95880f9cf3939234a9444210486f67cc463a38';
function readVerifiedArchive(p,replay,anchor){
 const f=(n,d)=>{const b=readFileSync(new URL(p.prefix+n,dir));check(b.length<=16*1024*1024&&sha(b)===d,'stable_archive_hash');return b;};
 const gzip=(n,g,r)=>{const b=gunzipSync(f(n,g),{maxOutputLength:16*1024*1024});check(sha(b)===r,'stable_archive_raw_hash');return b;};
 const m=JSON.parse(f('manifest.json',p.manifestSHA256)),a=JSON.parse(gzip('result.json.gz',p.resultGzipSHA256,p.resultRawSHA256)),j=gzip('journal.jsonl.gz',p.journalGzipSHA256,p.journalRawSHA256).toString().trimEnd().split('\n').map(JSON.parse);
 check(same(a.journal,j),'stable_archive_journal_binding');
 const v=replay(a,m,j);
 check(v.failure===null&&v.requests===p.requests&&v.head.number===anchor.number&&v.head.hash===anchor.hash&&v.head.parentHash===anchor.parentHash&&BigInt(v.head.timestamp)===BigInt(anchor.timestampSeconds)&&v.currentVerified===false&&v.executable===false,'stable_archive_scope');
 return v;
}
export function readAeroStableHistoricalSourceReference(){
 const raw=readFileSync(new URL('base-2027-01-01-aero-stable-curve-source-pins.json',dir));check(sha(raw)===PIN,'stable_source_pin_mismatch');const p=JSON.parse(raw);
 const id=readVerifiedArchive(p.archives.identity,replayIdentity,p.anchor),b=readVerifiedArchive(p.archives.state,replayState,p.anchor);
 check(id.projection.canonicalRecheckMatched===true&&b.projection.canonicalRecheckMatched===true&&id.requests===68&&b.requests===119,'stable_canonical_scope');
 const q=b.projection.pools.find(x=>x.poolId==='aero_weth_stable_control'),i=id.projection.pools.find(x=>x.poolAddress===q?.address);
 check(q&&i&&i.expectedPoolType==='V2_STABLE'&&i.poolType==='V2_STABLE'&&i.isPool===true&&i.implementationAddress===p.expectedRuntime.implementation&&q.implementationAddress===i.implementationAddress&&i.token0===q.token0&&i.token1===q.token1&&same(q,p.archives.state.observedPool),'stable_pool_binding');
 const code=id.journal.find(x=>x.id===p.expectedRuntime.matchesHistoricalIdentityOrigin);
 const bytes=Buffer.from(code.result.slice(2),'hex');
 check(code.role==='implementation_code'&&code.params[0].toLowerCase()===p.expectedRuntime.implementation&&bytes.length===p.expectedRuntime.bytes&&sha(bytes)===p.expectedRuntime.sha256&&keccak256(code.result)===p.expectedRuntime.keccak,'stable_runtime_binding');
 check(q.reserve0===q.balance0&&q.reserve1===q.balance1&&q.metadata.reserve0===q.reserve0&&q.metadata.reserve1===q.reserve1&&q.quoteEligible===false&&q.rawOverride===null&&q.mappedBaseFeeBps===null&&b.projection.rows.every(r=>r.legs.every(l=>l.poolId!==q.poolId)),'stable_state_or_fee_scope');
 return{sourceType:'actual_archived_historical_stable_state_and_static_curve_reference',anchor:p.anchor,address:q.address,token0:q.token0,token1:q.token1,factory:q.factoryAddress,implementation:q.implementationAddress,sourcePinSHA256:PIN,reserve0:q.reserve0,reserve1:q.reserve1,scale0:q.metadata.scale0,scale1:q.metadata.scale1,balance0:q.balance0,balance1:q.balance1,reserveTimestamp:q.reserveTimestamp,actualStateOrigins:q.receiptIds,actualStableFeeBps:null,actualStableQuote:null,actualConsumedInputVerified:false,sourceBytecodeEquivalence:false,tokenBehaviorVerified:false,currentVerified:false,quoteEligible:false,candidateEligible:false,executable:false,profitDetermined:false,newRpcRequests:0,newQuoteRequests:0};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(readAeroStableHistoricalSourceReference(),null,2));
