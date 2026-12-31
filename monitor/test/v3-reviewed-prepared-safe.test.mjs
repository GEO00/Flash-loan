import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPinnedTwelveInputs} from '../v3-reviewed-pinned-parity-v3.mjs';
import {quoteReviewedV3} from '../v3-reviewed-quote-v3.mjs';
import {searchPreparedReviewedV4} from '../v3-reviewed-graph-v4.mjs';
import {prepareScopedReviewedState,searchScopedPreparedV4} from '../v3-reviewed-prepared-safe.mjs';
let input;
const load=()=>input??=loadPinnedTwelveInputs();
test('actual old-state prepared quote refuses every attempted context rebind and extra field',async()=>{
 const {entries}=await load(),f=structuredClone(entries[0]),p=prepareScopedReviewedState(f);
 assert.equal(p.status,'prepared_historical_only');assert.ok(Object.isFrozen(p));assert.ok(Object.isFrozen(p.block));
 const q={poolId:p.poolId,block:p.block,tokenIn:f.snapshot.token0,amountInUnits:'1000000'};
 const baseline=p.quote(q);assert.deepEqual(baseline,quoteReviewedV3({...f,tokenIn:q.tokenIn,amountInUnits:q.amountInUnits}));
 for(const invalid of [{...q,block:{...q.block,number:'77474372'}},{...q,block:{...q.block,hash:'0x'+'d'.repeat(64)}},{...q,block:{...q.block,parentHash:'0x'+'d'.repeat(64)}},{...q,block:{...q.block,timestampSeconds:q.block.timestampSeconds+1}},{...q,poolId:entries[1].snapshot.poolAddress},{...q,block:null},{...q,poolId:undefined}]){
  assert.deepEqual(p.quote(invalid).reasonCodes,['prepared_quote_identity_mismatch']);
 }
 for(const invalid of [null,{...q,snapshot:{...f.snapshot,liquidity:'0'}},{...q,observation:f.observation},{...q,head:q.block},{...q,unexpected:true}]){
  assert.deepEqual(p.quote(invalid).reasonCodes,['unexpected_prepared_quote_input']);
 }
 f.snapshot.block.number='77474372';f.snapshot.liquidity='0';assert.equal(p.block.number,'77474371');assert.deepEqual(p.quote(q),baseline);
 assert.equal(prepareScopedReviewedState(f).status,'unavailable');assert.equal(prepareScopedReviewedState({...f,foo:true}).status,'unavailable');
});
test('all historical graph values unchanged, recurrent leg cache results do not share mutable reasons',async()=>{
 const {entries}=await load(),old=searchPreparedReviewedV4({entries}),fresh=searchScopedPreparedV4({entries});
 assert.deepEqual(fresh,old);assert.equal(fresh.rows.length,304);assert.equal(fresh.coverage.cacheHits,479);
 const seen=new Map();let duplicate;
 for(const r of fresh.rows)for(const l of r.legs){
  const key=[l.poolId,l.tokenIn,l.amountInUnits].join('|');
  if(seen.has(key)){duplicate=[seen.get(key),l];break;}seen.set(key,l);
 }
 assert.ok(duplicate);const [a,b]=duplicate,original=[...b.reasonCodes];assert.notStrictEqual(a.reasonCodes,b.reasonCodes);
 a.reasonCodes.push('synthetic_user_annotation');assert.deepEqual(b.reasonCodes,original);
 assert.deepEqual(searchScopedPreparedV4({entries}),old);
});
