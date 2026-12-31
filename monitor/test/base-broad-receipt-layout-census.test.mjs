import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {AbiCoder,id,zeroPadValue,toBeHex} from 'ethers';
import {BROAD_RULE,classifyBroadSwapFixture as classify,readPinnedBroadReceiptLayoutCensus as replay} from '../base-broad-receipt-layout-census.mjs';

const A='0x'+'12'.repeat(20),B='0x'+'34'.repeat(20),C='0x'+'56'.repeat(20),price=1n<<96n;
const pad=x=>zeroPadValue(x,32),hash=x=>toBeHex(x,32),coder=AbiCoder.defaultAbiCoder();
const signatures={
 v2:['Swap(address,uint256,uint256,uint256,uint256,address)',['uint256','uint256','uint256','uint256']],
 basic:['Swap(address,address,uint256,uint256,uint256,uint256)',['uint256','uint256','uint256','uint256']],
 v3:['Swap(address,address,int256,int256,uint160,uint128,int24)',['int256','int256','uint160','uint128','int24']],
 ext128:['Swap(address,address,int256,int256,uint160,uint128,int24,uint128,uint128)',['int256','int256','uint160','uint128','int24','uint128','uint128']],
 ext24:['Swap(address,address,int256,int256,uint160,uint128,int24,uint24,uint24)',['int256','int256','uint160','uint128','int24','uint24','uint24']],
 v4:['Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)',['int128','int128','uint160','uint128','int24','uint24']]
};
function log(k,values,emitter=C,pool=hash(19n)){
 const [signature,types]=signatures[k];return {address:emitter,topics:[id(signature),k==='v4'?pool:pad(A),pad(B)],data:coder.encode(types,values)};
}
function direction(l){const x=classify(l);assert.equal(x.sourceType,'synthetic_test_fixture');assert.equal(x.classification,'canonical_plausible_directional');assert.equal(x.candidateEligible,false);assert.equal(x.historicalPoolIdentityVerified,false);assert.equal(x.allInProfitVerified,false);return x}

test('six frozen canonical layouts, no venue claim, emitter versus V4 manager+ID keys',()=>{
 const a=direction(log('v2',[100n,0n,0n,90n]));
 const b=direction(log('basic',[0n,100n,90n,0n]));
 const c=direction(log('v3',[100n,-90n,price,0n,0n]));
 const d=direction(log('ext128',[-90n,100n,price,1n,-1n,0n,10n]));
 const e=direction(log('ext24',[-90n,100n,price,1n,-1n,1n,10n]));
 const f=direction(log('v4',[-90n,100n,price,1n,-1n,500n]));
 assert.equal(BROAD_RULE.supportedSignatureLayouts.length,6);
 assert.deepEqual([a.layout,b.layout,c.layout,d.layout,e.layout,f.layout],['v2','indexed_pair_basic','v3','extended_v3_uint128','extended_v3_uint24','v4']);
 assert.equal(a.direction,'amount0In_amount1Out');assert.equal(b.direction,'amount1In_amount0Out');
 assert.equal(c.direction,'amount0_positive_amount1_negative');assert.equal(f.direction,'amount0_negative_amount1_positive');
 for(const x of [a,b,c,d,e])assert.equal(x.plausibleKey,'emitter:'+C);
 assert.equal(f.plausibleKey,'manager:'+C+':'+hash(19n));
 assert.equal(direction(log('v4',[-90n,100n,price,1n,-1n,500n],C,hash(20n))).plausibleKey,'manager:'+C+':'+hash(20n));
 assert.equal(direction(log('v4',[-90n,100n,price,1n,-1n,500n],A,hash(19n))).plausibleKey,'manager:'+A+':'+hash(19n));
 assert.equal(d.fields.extra1Raw,'10');assert.equal(f.fields.feeRaw,'500');assert.equal(f.indexedRecipient,null);
});

test('known topics reject wrong length, dirty indexed addresses, dirty sign extension and width padding',()=>{
 const x=log('v3',[100n,-90n,price,1n,-1n]);
 for(const m of [l=>l.topics.pop(),l=>l.topics.push(hash(0n)),l=>l.topics[1]='0x01'+l.topics[1].slice(4),l=>l.data+='00',l=>l.data=l.data.slice(0,-2),l=>l.data=l.data.slice(0,-64)+'0'.repeat(58)+'ffffff',l=>l.data=l.data.slice(0,2+128)+'f'+l.data.slice(2+129)]){
  const v=structuredClone(x);m(v);
  assert.equal(classify(v).classification,'recognized_swap_topic_noncanonical_layout');
 }
 const f=log('v4',[-90n,100n,price,1n,-1n,500n]);f.data='0x'+'0'.repeat(32)+f.data.slice(34);
 assert.equal(classify(f).classification,'recognized_swap_topic_noncanonical_layout');
});

test('known canonical but implausible directional patterns separate from unsupported topic',()=>{
 for(const l of [log('v2',[100n,1n,0n,90n]),log('basic',[100n,0n,90n,0n]),log('v3',[100n,90n,price,1n,0n]),log('v3',[0n,-90n,price,1n,0n]),log('v4',[100n,-90n,1n,1n,0n,500n]),log('ext24',[100n,-90n,price,1n,887273n,1n,10n])]){
  assert.equal(classify(l).classification,'canonical_other_direction');
 }
 assert.equal(classify({address:C,topics:[hash(19n)],data:'0x'}).classification,'other_or_unsupported_topic');
 assert.equal(classify({address:C,topics:[],data:'0x'}).topic0,null);
});

test('actual complete receipt archive: separate broad screen exact seven candidates, no economic denominator or eligibility',()=>{
 const x=replay(),d=x.denominators,rows=x.blocks.flatMap(b=>b.receipts);
 assert.equal(x.sourceType,'actual_fixed_receipt_commitments_exploratory_all_emitter_layout_census');
 assert.equal(x.verifiedBlocks,10);assert.equal(x.firstBlock,'77428676');assert.equal(x.lastBlock,'77428685');assert.equal(x.originalFrozenScopeRuleChanged,false);assert.equal(x.verifiedReceiptContentOnly,true);
 assert.equal(x.ruleSHA256,'1bc15cebd9ecc20f05616363b26c6726e6119430aefc28659cbf74b7593d457d');
 assert.deepEqual([d.allReceipts,d.depositReceipts,d.nondepositRevertedReceipts,d.N_nondepositReceipts,d.N_successfulNondepositReceipts,d.emittedLogs,d.canonicalPlausibleDirectional,d.canonicalOtherDirection,d.recognizedNoncanonicalLayout,d.otherOrUnsupportedTopic,d.P_candidatePatternReceipts],[389,20,58,369,311,1303,74,0,0,1229,7]);
 assert.deepEqual([d.successfulNondepositNoDirectional,d.successfulNondepositSingleDirectional,d.successfulNondepositRepeatedSingleKey,d.successfulNondepositMultipleDistinctKeys],[248,54,2,7]);
 assert.equal(d.actualNetPositiveEligibleDenominator,null);assert.equal(d.actualNetPositiveCount,null);assert.equal(d.marketWideRecall,null);
 assert.deepEqual(x.blocks.map(b=>b.denominators.P_candidatePatternReceipts),[1,1,1,1,0,1,0,0,2,0]);
 assert.deepEqual(x.candidates.map(r=>r.transactionHash),[
 '0x7e4ecb1d12a18d85e61112207e07d7a03c2ad08851ea9397180875f434c19891',
 '0x84574edf88403492badaffbd6ae8f426baa30f93dd610d251ae053b608673e86',
 '0x978bd04bd9da8169c6478f16310fd414aae4d2fbf98f107da851cf4e4330a763',
 '0xc28b82c079ce2c996e77a7d5f36aa689f8b684818ac1b86e06bb384da9f33a96',
 '0xa938c35d239d2b128dbdd491572bf00bea8a66c056668262f30307cedd57a7fe',
 '0x00bcdb591b33f2b8cb5825ffd40f26dd228e3d7e8a876e8411954f865400f20b',
 '0x99b8446bc1119a4213cf61ac265faa380e3133c889fdead6e8300b5bd14b9856']);
 assert.deepEqual(x.candidates.map(r=>r.shapes.length),[2,2,3,3,2,2,2]);assert.deepEqual(x.candidates.map(r=>r.distinctDirectionalKeys.length),[2,2,3,3,2,2,2]);
 assert.deepEqual(x.candidates.map(r=>r.feeReference.executionGasProductWei),['1049594763096','6087666900000','5106048920148','6591719439099','1853058000000','1955986280490','4620252803082']);
 assert.deepEqual(x.candidates.map(r=>r.feeReference.fields.l1Fee),['5646702386','5012206681','11590925313','8685602871','21208544430','17334781175','9286704066']);
 assert.ok(x.candidates.every(r=>r.feeReference.feeMetadataCommittedByReceiptRoot===false&&r.feeReference.allInFeeVerified===false&&r.feeReference.fields.operatorFee===null&&r.shapes.every(s=>typeof s.logIndex==='string'&&Array.isArray(s.topics)&&typeof s.data==='string')));
 for(const r of [x,...rows])for(const k of ['historicalPoolIdentityVerified','tokenIdentityVerified','transactionBodyRootVerified','actualSettlementVerified','allInProfitVerified','completeMarketCoverage','currentVerified','candidateEligible','executable'])assert.equal(r[k],false);
 for(const r of rows)assert.equal(r.candidatePattern,r.receiptStatus==='1'&&!r.deposit&&r.shapes.length>=2&&r.distinctDirectionalKeys.length>=2);
 assert.equal(Object.values(x.otherTopicCounts).reduce((a,b)=>a+b,0),1229);
 assert.equal(createHash('sha256').update(JSON.stringify(x,null,2)+'\n').digest('hex'),'6bf2fba81b056f66f3d43c77ea2f7b619c5e274400ea6abc982760b6bc7e43eb');
});
