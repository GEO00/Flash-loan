// Versioned, pure design contract. Reads only immutable local evidence.
// This does not open a socket, acquire quotes, or permit any live candidate.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {readVerifiedEvidence, declaration as historicalDeclaration} from './cross-family-quote.mjs';
import {normalizeHead} from './canonical-head-sample.mjs';
import {assessHeaderLogScope} from './header-log-bloom.mjs';
const dir=new URL('../docs/evidence/',import.meta.url),archiveSHA='e61b5626d74becc21921053fc5c781dbd59a568a71c983852d82b2ec69227719';
const sha=b=>createHash('sha256').update(b).digest('hex'),source=n=>sha(readFileSync(new URL(n,import.meta.url))),ensure=(ok,r)=>{if(!ok)throw Error(r)};
const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v),qty=v=>typeof v==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,15})$/i.test(v);
export async function temporalScope(){
 const d=historicalDeclaration(),a=await readVerifiedEvidence(new URL('base-2026-12-31-cross-family-quote-result.json.gz',dir),archiveSHA);
 ensure(a.status==='observed'&&a.coverage.quotedRows===20&&a.canonicalRecheckMatched&&a.executable===false,'prior_scope_unverified');
 const pools=d.pools.map(p=>{const m=a.poolMeta[p.address];ensure(m.status==='identity_observed'&&Object.values(m.runtime).every(r=>hash(r.observedKeccak256)),'runtime_observation_missing');return {address:p.address,venue:p.venue,runtimeObservations:m.runtime,sourceBytecodeEquivalence:false}});
 ensure(pools.length===5&&new Set(pools.map(p=>p.address)).size===5,'pool_scope_invalid');
 return {schemaVersion:1,profileId:'cross-family-temporal-weth-usdc-v1',priorQuoteArchiveSHA256:archiveSHA,priorQuoteDeclarationSHA256:a.declarationSHA256,priorHead:a.head,pools,addresses:pools.map(p=>p.address),sourceSHA256:{adapter:source('./cross-family-temporal-scope.mjs'),historicalQuote:source('./cross-family-quote.mjs'),headerBloom:source('./header-log-bloom.mjs')},
  subscription:{chainId:8453,provider:'alchemy_base_mainnet_api_key',maxDurationMs:30000,acquireMs:27000,maxHeadNotifications:100,maxLogNotifications:256,maxControls:5,selectedHeadCount:10,selection:'First ten contiguous headers after both acknowledgements; no replacement after gap/conflict. Retain notifications through both unsubscribe acknowledgements. Select first two distinct chronological selected headers with positive nonremoved watched log delivery AND no removal for same scoped log identity. Never select based on quote amounts.',noRetries:true,receiptCompletenessProven:false},
  laterQuote:{authorized:false,amountsUsdcUnits:['10000000','1000000000'],paths:d.paths.map(p=>p.poolIds),plannedRowsPerHead:40,plannedRowsAcrossTwoHeads:80,quoteViewsPerHead:50,newAeroFeeReadsPerHead:10,identityPremiumAndRecheckReadsPerHead:49,maxReadsPerHead:109,maxTotalReads:218,minimumPaceMs:500,requestedPaceMs:520,timeoutMs:10000,feeContext:d.newAeroContext,gasReserveUsdcUnits:'50000',gasBasis:d.gasBasis,lenderAvailability:'unknown',actualGasUsdcUnits:null},currentVerified:false,executable:false};
}
const continuous=(a,b)=>BigInt(b.number)===BigInt(a.number)+1n&&b.parentHash===a.hash&&b.timestampSeconds>=a.timestampSeconds;
const core=h=>({number:h.number,hash:h.hash,parentHash:h.parentHash,timestampSeconds:h.timestampSeconds});
/** A pure selection projection from a separately verified stream receipt.
 * Caller-supplied normalized/raw receipt rows are not themselves authority;
 * a separate exact raw subscription replay and digest pin are mandatory.
 */
export async function selectTemporalHeads({headers,logs,bothAcknowledged,bothUnsubscribed}={}){
 const scope=await temporalScope(),bounds=scope.subscription;
 ensure(Array.isArray(headers)&&headers.length<=bounds.maxHeadNotifications&&Array.isArray(logs)&&logs.length<=bounds.maxLogNotifications,'stream_bound');
 ensure(bothAcknowledged===true&&bothUnsubscribed===true,'control_acknowledgements_missing');
 const elapsed=r=>Number.isSafeInteger(r.elapsedMs)&&r.elapsedMs>=0&&r.elapsedMs<=bounds.maxDurationMs+1000;
 ensure(headers.every(elapsed)&&logs.every(elapsed)&&headers.every((h,i)=>i===0||h.elapsedMs>=headers[i-1].elapsedMs)&&logs.every((h,i)=>i===0||h.elapsedMs>=logs[i-1].elapsedMs),'receipt_clock_invalid');
 const selected=[];
 for(const r of headers){
  ensure(typeof r.afterBothAcknowledged==='boolean'&&typeof r.duringTeardown==='boolean','receipt_ack_state_missing');
  if(!r.afterBothAcknowledged||r.duringTeardown)continue;
  if(selected.length===bounds.selectedHeadCount)break;
  const h=normalizeHead(r.rawHeader);
  if(selected.length&&!continuous(selected.at(-1),h))return {status:'withheld_continuity_break',selectedHeaders:selected,anchors:[],missingAnchors:2,providerLogCompletenessProven:false,currentVerified:false,executable:false};
  const b=assessHeaderLogScope({header:r.rawHeader,expectedHead:h,addresses:scope.addresses});ensure(b.headerHashReconstructed,'hash_reconstruction_unavailable');
  selected.push({...core(h),elapsedMs:r.elapsedMs,headerBloom:b});
 }
 const normalized=logs.map(l=>{
  ensure(typeof l.afterBothAcknowledged==='boolean'&&typeof l.duringTeardown==='boolean'&&hash(l.blockHash)&&hash(l.transactionHash)&&qty(l.blockNumber)&&qty(l.logIndex)&&scope.addresses.includes(l.address?.toLowerCase())&&typeof l.removed==='boolean','log_scope_mismatch');
  return {address:l.address.toLowerCase(),blockHash:l.blockHash.toLowerCase(),transactionHash:l.transactionHash.toLowerCase(),logIndex:String(BigInt(l.logIndex)),number:String(BigInt(l.blockNumber)),removed:l.removed,afterBothAcknowledged:l.afterBothAcknowledged,elapsedMs:l.elapsedMs};
 });
 const identity=l=>l.blockHash+'|'+l.transactionHash+'|'+l.logIndex+'|'+l.address;
 const removed=new Set(normalized.filter(l=>l.removed).map(identity));
 const candidates=[];
 for(const h of selected){
  const at=normalized.filter(l=>l.blockHash===h.hash);ensure(at.every(l=>l.number===h.number),'log_height_conflict');
  if(at.some(l=>!l.removed&&h.headerBloom.rows.some(b=>b.address===l.address&&b.disposition==='excluded_by_header_bloom')))return {status:'withheld_bloom_contradiction',selectedHeaders:selected,anchors:[],missingAnchors:2,providerLogCompletenessProven:false,currentVerified:false,executable:false};
  const positives=[...new Map(at.filter(l=>l.afterBothAcknowledged&&!l.removed&&!removed.has(identity(l))).map(l=>[identity(l),l])).values()];
  // Removal or duplicate conflict may invalidate the stream-selected block;
  // do not replace a formerly selected nonempty head with a later head.
  const initiallyPositive=[...new Map(at.filter(l=>l.afterBothAcknowledged&&!l.removed).map(l=>[identity(l),l])).values()];
  if(initiallyPositive.length)candidates.push({head:core(h),observedUniquePositiveLogCount:positives.length,removedLogIdentityCount:initiallyPositive.length-positives.length,status:positives.length===initiallyPositive.length?'selected_nonempty_observation':'withheld_removed_log'});
 }
 const anchors=candidates.slice(0,2);
 return {status:anchors.length===2&&anchors.every(a=>a.status==='selected_nonempty_observation')?'selected_two_historical_anchors':'partial_or_withheld',selectedHeaders:selected,anchors,missingAnchors:2-anchors.length,providerLogCompletenessProven:false,currentVerified:false,executable:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await temporalScope(),null,2));
