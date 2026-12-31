// Fixed seven actual receipt layout candidates; emitted accounting only.
import {readVerifiedEvidence} from './base-fixed-receipt-census-runner.mjs';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),ok=(v,r)=>{if(!v)throw Error(r)};
const IDs=Object.freeze('0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891 0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86 0x978bd04bd9da8169c6478f16310fd414aae4d2fbf98f107da851cf4e4330a763 0xc28b82c079ce2c996e77a7d5f36aa689f8b684818ac1b86e06bb384da9f33a96 0xa938c35d239d2b128dbdd491572bf00bea8a66c056668262f30307cedd57a7fe 0x00bcdb591b33f2b8cb5825ffd40f26dd228e3d7e8a876e8411954f865400f20b 0x99b8446bc1119a4213cf61ac265faa380e3133c889fdead6e8300b5bd14b9856'.split(' '));
const P=Object.freeze({manifest:'9b8cfa0a974898e6e45cf2e17db7f824d9b2861ff8eb1b55791d5872c07c01d5',rg:'dbe735125a2b446f38fad77dfdd23fc4d39e873c6ff8c33bfc83427d3e06960d',rr:'9f2bbe6a13990d9a4d5da40790afd6b6672b89923631db5b58f0135db7d22487',jg:'d353e3422254b22ab2a2247b1c453c4bef70a3cfe8230cfb5a6d93bebfa46c23',jr:'38bb3c55d7996bbeabf61d465aaa75da9d9baabe0332e929180a008a59901232'});
const T='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',WETH='0x4200000000000000000000000000000000000006';
const ADDR=/^0x[0-9a-f]{40}$/,WORD=/^0x[0-9a-f]{64}$/,PAD=/^0x0{24}[0-9a-f]{40}$/,Q=/^0x(?:0|[1-9a-f][0-9a-f]*)$/;
const qty=x=>{ok(typeof x==='string'&&Q.test(x),'raw_quantity_invalid');return BigInt(x)};
const asDec=x=>String(qty(x));
const addr=x=>{ok(typeof x==='string'&&ADDR.test(x),'address_invalid');return x};
const indexed=x=>{ok(typeof x==='string'&&PAD.test(x),'indexed_address_invalid');return '0x'+x.slice(26)};
const flags=Object.freeze({historicalPoolIdentityVerified:false,tokenIdentityVerified:false,transactionBodyRootVerified:false,ownershipVerified:false,actualBalanceChangesVerified:false,actualSettlementVerified:false,costPayerAssociationVerified:false,allInProfitVerified:false,completeMarketCoverage:false,currentVerified:false,candidateEligible:false,executable:false});
function parse(r){
 const transfers=[],other=[],totals=new Map(),actor=addr(r.to);ok(qty(r.status)===1n&&qty(r.type)!==126n,'receipt_scope');
 const add=(asset,account,n)=>{const key=asset+'|'+account;totals.set(key,(totals.get(key)??0n)+n)};
 for(const l of r.logs){
  const index=Number(qty(l.logIndex));ok(l.transactionHash===r.transactionHash&&l.blockHash===r.blockHash,'log_scope');
  if(l.topics[0]===T&&l.topics.length===3&&PAD.test(l.topics[1])&&PAD.test(l.topics[2])&&WORD.test(l.data)){
   const token=addr(l.address),from=indexed(l.topics[1]),to=indexed(l.topics[2]),v=BigInt(l.data);
   transfers.push({index,token,from,to,rawAmount:String(v)});add(token,from,-v);add(token,to,v);
  }else other.push({index,emitter:addr(l.address),topics:l.topics,data:l.data});
 }
 const byToken=new Map();for(const [key,value] of totals){const [token]=key.split('|');byToken.set(token,(byToken.get(token)??0n)+value)}ok([...byToken.values()].every(x=>x===0n),'transfer_conservation');
 const actorRows=[...totals].filter(([key])=>key.endsWith('|'+actor)).map(([key,v])=>({token:key.split('|')[0],rawNetEmittedUnits:String(v)})).sort((a,b)=>a.token.localeCompare(b.token));
 const fee=qty(r.gasUsed)*qty(r.effectiveGasPrice)+qty(r.l1Fee);
 return {transactionHash:r.transactionHash,blockNumber:asDec(r.blockNumber),transactionIndex:asDec(r.transactionIndex),blockHash:r.blockHash,providerOuterFrom:addr(r.from),providerOuterTo:actor,transfers,otherLogs:other,allLogCount:r.logs.length,actorRows,feeReference:{executionGasProductWei:String(qty(r.gasUsed)*qty(r.effectiveGasPrice)),l1FeeWei:asDec(r.l1Fee),sumWei:String(fee),operatorFeeWei:null,feeMetadataReceiptRootCommitted:false},...flags};
}
function exactFirst(row){
 const a=row.providerOuterTo,manager='0x498581ff718922c3f8e6a244956af099b2652b2b',v3='0xe1bfc5ada1125718b53b2affc638ba9981f6070f',other='0x5be75e3b0aff5d1a042a5363ae36acb1d6d755ea',n='19709117344370735360';
 const expected=[[79,other,v3,a,n],[81,other,a,manager,n],[82,USDC,manager,a,'1501646'],[83,USDC,a,v3,'1499117']];
 ok(JSON.stringify(row.transfers.map(t=>[t.index,t.token,t.from,t.to,t.rawAmount]))===JSON.stringify(expected),'first_transfer_mismatch');
 const [m,p]=row.otherLogs;ok(row.otherLogs.length===2&&m.index===80&&p.index===84&&m.emitter===manager&&p.emitter===v3&&m.topics.length===3&&p.topics.length===3&&indexed(m.topics[2])===a&&indexed(p.topics[1])===a&&indexed(p.topics[2])===a,'first_swap_scope');
 ok(m.topics[0]==='0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f'&&m.topics[1]==='0xc19d91d99afc0332e5013a569c9721cd9ecb51a14c851f7a189a140950a627fa'&&m.data.length===386&&p.topics[0]==='0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67'&&p.data.length===322,'first_swap_layout');
 const signed=(x,i)=>{const v=BigInt('0x'+x.slice(2+64*i,66+64*i));return v>=(1n<<255n)?v-(1n<<256n):v};
 ok(signed(m.data,0)===-BigInt(n)&&signed(m.data,1)===1501646n&&signed(p.data,0)===-BigInt(n)&&signed(p.data,1)===1499117n,'first_swap_amount_mismatch');
 return {kind:'exact_emitted_two_leg_cycle_shape',poolEmitters:[v3,manager],managerPoolId:m.topics[1],tokenAddresses:[other,USDC],intermediateRawAmount:n,returnedUSDCAddressRaw:'1501646',repaidUSDCAddressRaw:'1499117',actorResidualUSDCAddressRaw:'2529',eventAmountFieldsConsistentWithTransfers:true,interpretation:'Address and magnitude match emitted transfer layout; V4 sign semantics not inferred as V3, token ordering and contract behavior must be separately verified.',...flags};
}
export function readSevenTransferObservations(){
 const base=new URL('../docs/evidence/',import.meta.url),f=n=>new URL('base-2026-12-31-fixed-receipt-census-'+n,base);
 ok(sha(readFileSync(f('manifest.json')))===P.manifest,'manifest_mismatch');
 const a=readVerifiedEvidence(f('result.json.gz'),P.rg,P.rr,f('journal.jsonl.gz'),P.jg,P.jr);
 ok(a.sourceType==='historical_fixed_receipt_census'&&a.projection.completeReceiptCensus&&a.projection.verifiedReceipts===389&&a.projection.verifiedLogs===1303&&a.projection.verifiedBlocks===10,'actual_evidence_unavailable');
 const actual=new Map();for(const j of a.journal)if(j.method==='eth_getBlockReceipts')for(const r of j.result)if(IDs.includes(r.transactionHash)){ok(!actual.has(r.transactionHash),'duplicate_receipt');actual.set(r.transactionHash,parse(r))}
 ok(actual.size===7,'candidate_denominator');
 const rows=IDs.map(id=>actual.get(id));
 rows[0].fixedCycleShape=exactFirst(rows[0]);
 for(const row of rows){
  const wt=row.actorRows.find(x=>x.token===WETH);if(wt&&BigInt(wt.rawNetEmittedUnits)>0n)row.conditionalWrappedNativeFeeSubsetDifferenceRaw=String(BigInt(wt.rawNetEmittedUnits)-BigInt(row.feeReference.sumWei));
 }
 return {schemaVersion:1,sourceType:'actual_archived_fixed_seven_candidate_emitted_transfer_observations',candidateSelectionScope:'Seven already-fixed broad layout candidates, no replacement',archivePins:P,selectedCandidates:7,verifiedCandidates:7,rows,economicDenominator:null,...flags};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(readSevenTransferObservations(),null,2));
