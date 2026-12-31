import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {quoteLocalV3,sqrtPriceAtTick,tickAtSqrtPrice} from '../v3-local-quote.mjs';

const Q96=1n<<96n, token0='0x'+'1'.repeat(40), token1='0x'+'2'.repeat(40);
function words(indices,spacing=1){
 const map=new Map();
 for(const {tick,net='0',gross='200000'} of indices){
  const compressed=tick/spacing,word=Math.floor(compressed/256),bit=compressed-word*256;
  if(!map.has(word))map.set(word,{word,value:0n,ticks:[]});
  const w=map.get(word);w.value|=1n<<BigInt(bit);w.ticks.push({tick,liquidityNet:net,liquidityGross:gross});
 }
 return [...map.values()].map(w=>({word:w.word,bitmap:String(w.value),ticks:w.ticks}));
}
function snapshot(p={}){
 return {poolAddress:'0x'+'3'.repeat(40),venue:'uniswap-v3',token0,token1,feePips:'100',tickSpacing:1,sqrtPriceX96:String(Q96),tick:0,liquidity:'1000000000000',
  bitmapWords:words([{tick:-10},{tick:10}]),lmPool:null,block:{number:'1',hash:'0x'+'a'.repeat(64)},...p};
}
function quote(s,input=token0,amount='10000',maxSteps=64){return quoteLocalV3({snapshot:s,tokenIn:input,amountInUnits:amount,maxSteps});}
function success(x,amountOutUnits,finalSqrtPriceX96,finalTick,initializedTicksCrossed,consumedInputUnits){
 assert.equal(x.status,'quoted',JSON.stringify(x));
 assert.deepEqual({amountOutUnits:x.amountOutUnits,finalSqrtPriceX96:x.finalSqrtPriceX96,finalTick:x.finalTick,initializedTicksCrossed:x.initializedTicksCrossed,consumedInputUnits:x.consumedInputUnits},
  {amountOutUnits,finalSqrtPriceX96,finalTick,initializedTicksCrossed,consumedInputUnits});
 assert.equal(x.executable,false);assert.ok(x.reasonCodes.includes('amount_arithmetic_only'));
}
function reject(s,code,input=token0,amount='10000',maxSteps=64){const x=quote(s,input,amount,maxSteps);assert.equal(x.status,'unavailable',JSON.stringify(x));assert.deepEqual(x.reasonCodes,[code]);assert.equal(x.amountOutUnits,null);assert.equal(x.finalSqrtPriceX96,null);assert.equal(x.consumedInputUnits,null);assert.equal(x.initializedTicksCrossed,null);assert.equal(x.executable,false);}

test('protocol TickMath boundary and signed inverse reference vectors',()=>{
 const expected=[[-887272,'4295128739'],[-1,'79224201403219477170569942574'],[0,String(Q96)],[1,'79232123823359799118286999568'],[887272,'1461446703485210103287273052203988822378723970342']];
 for(const [t,p] of expected){assert.equal(sqrtPriceAtTick(t),BigInt(p));if(t<887272)assert.equal(tickAtSqrtPrice(BigInt(p)),t);}
 for(const t of [-887271,-524288,-1000,-257,-256,-255,-2,-1,0,3,255,256,257,100000,887271]){
  const p=sqrtPriceAtTick(t);assert.equal(tickAtSqrtPrice(p),t);assert.equal(tickAtSqrtPrice(sqrtPriceAtTick(t+1)-1n),t);
 }
});
test('exact-input constant interval, both directions, using independently derived rational price/delta vectors',()=>{
 const s=snapshot();
 // Independently evaluated rational formulas at Q96, L=10^12, net input
 // 9999, rounding input/price and output exactly in their directed senses.
 success(quote(s,token0),'9998','79228161722061948534646526939',-1,0,'10000');
 success(quote(s,token1),'9998','79228163306466734573673061933',0,0,'10000');
});
test('liquidityNet crossing, both directions, with independent two-step rational reference',()=>{
 const s=snapshot({liquidity:'1000000',bitmapWords:words([{tick:-1,net:'200000'},{tick:1,net:'200000'}])});
 // Crossing first step consumes 50 + ceil(fee)=1, produces49. Second
 // consumes 48+1, produces47, with L=800k down or 1.2m up.
 success(quote(s,token0,'100'),'96','79219448473951562607996212699',-3,1,'100');
 success(quote(s,token1,'100'),'96','79235292949860369691790741326',1,1,'100');
 reject(s,'step_cap_exceeded',token1,'100',1);
});
test('signed bitmap floor compression, endpoint counter truncation, and empty supplied words',()=>{
 // Negative active tick not aligned to spacing; floor search accesses
 // word -1 while periphery counter truncates to the initialized tick 0
 // in word 0. Missing counter word must not be silently treated as empty.
 const p=sqrtPriceAtTick(-1)+1n;
 const s=snapshot({sqrtPriceX96:String(p),tick:-1,tickSpacing:10,bitmapWords:words([{tick:-10},{tick:0}],10)});
 const r=quote(s,token0,'100');assert.equal(r.status,'quoted');assert.equal(r.finalTick,-2);
 // Tick -1 -> -2, truncated compressed endpoint position 0 is counted.
 assert.equal(r.initializedTicksCrossed,1);
 reject({...s,bitmapWords:s.bitmapWords.filter(w=>w.word!==0)},'unknown_bitmap_word',token0,'100');
 const e=snapshot({bitmapWords:[{word:-1,bitmap:'0',ticks:[]},{word:0,bitmap:'0',ticks:[]}]});
 success(quote(e,token0),'9998','79228161722061948534646526939',-1,0,'10000');
 // A present empty word is valid, but a large attempted traversal
 // requiring an unprovided adjacent word fails closed.
 reject(e,'unknown_bitmap_word',token1,'100000000000000');
});
test('fail closed on malformed provenance, amount, snapshot, bounds, missing word or unsafe crossing',()=>{
 const s=snapshot();
 reject(s,'token_not_in_pool','0x'+'4'.repeat(40));
 reject(s,'invalid_input_amount',token0,'0');
 reject(s,'invalid_input_amount',token0,String(1n<<255n));
 reject({...s,sqrtPriceX96:String(Q96),tick:4},'inconsistent_slot0_tick');
 reject({...s,feePips:'3000'},'unsupported_fee_tier');
 reject({...s,liquidity:'0'},'zero_active_liquidity');
 reject({...s,block:{number:'1',hash:'0x'+'0'.repeat(64)}} ,'invalid_block_reference');
 reject({...s,poolAddress:s.token0},'invalid_pool_identity');
 reject({...s,bitmapWords:s.bitmapWords.filter(w=>w.word!==0)},'unknown_bitmap_word');
 reject({...s,bitmapWords:[...s.bitmapWords,s.bitmapWords[0]]},'duplicate_bitmap_word');
 reject({...s,bitmapWords:s.bitmapWords.map(w=>({...w,bitmap:'0'}))},'incomplete_or_conflicting_bitmap');
 reject({...s,bitmapWords:s.bitmapWords.map(w=>({...w,ticks:w.ticks.map(t=>({...t,liquidityNet:'500000'}))}))},'invalid_tick_liquidity');
 const broken=snapshot({liquidity:'1000000',bitmapWords:words([{tick:-1,net:'2000000',gross:'2000000'},{tick:1,net:'0'}])});
 reject(broken,'liquidity_transition_out_of_range',token0,'100');
 assert.equal(quoteLocalV3(null).status,'unavailable');
});
test('actual three historical paired snapshots match every archived exact-hash quoter amount, price and counter',()=>{
 const vb=readFileSync(new URL('../../docs/evidence/base-2026-12-31-v3-local-state-normalized.json',import.meta.url));
 const eb=readFileSync(new URL('../../docs/evidence/base-2026-12-31-event-quote-result.json',import.meta.url));
 const sha=b=>createHash('sha256').update(b).digest('hex');
 assert.equal(sha(vb),'68b3f8e059a6bc4029d553a1511b146d6190b447fb89259075c5f124c0f238a4');
 assert.equal(sha(eb),'3769b5622edbe02592c3cbfae4e44ac5ff3227b6be7bed2cc10481b59d02936d');
 const snap=JSON.parse(vb),event=JSON.parse(eb);
 assert.equal(snap.snapshots.length,6);assert.equal(event.attempts.length,3);
 assert.equal(snap.sourceArchiveSHA256,sha(eb));assert.equal(snap.quoteParityVerified,false);
 function rawQuotedWords(bytes){assert.match(bytes,/^0x[0-9a-f]{256}$/i);const words=[];for(let i=2;i<258;i+=64)words.push(BigInt('0x'+bytes.slice(i,i+64)));return words;}
 for(let i=0;i<3;i++){
  const [p,u]=snap.snapshots.slice(i*2,i*2+2), a=event.attempts[i];
  assert.equal(p.venue,'pancakeswap-v3');assert.equal(u.venue,'uniswap-v3');
  for(const s of [p,u]){assert.equal(s.block.number,a.head.number);assert.equal(s.block.hash,a.head.hash);assert.equal(s.tick,-1);}
  const rows=event.journal.filter(j=>j.attempt===i);assert.equal(rows.length,8);
  const [pa,pp,pt]=rawQuotedWords(rows[5].result),[ua,up,ut]=rawQuotedWords(rows[6].result);
  assert.equal(String(pa),a.quote.intermediateUnits);assert.equal(String(ua),a.quote.returnedUnits);
  const x=quoteLocalV3({snapshot:p,tokenIn:p.token0,amountInUnits:a.quote.principalUnits}),y=quoteLocalV3({snapshot:u,tokenIn:u.token1,amountInUnits:x.amountOutUnits});
  success(x,String(pa),String(pp),-1,Number(pt),a.quote.principalUnits);
  success(y,String(ua),String(up),-1,Number(ut),String(pa));
  assert.equal(pt,1n);assert.equal(ut,1n); // endpoint count, not one actual crossing
  assert.ok(x.reasonCodes.includes('lm_pool_hooks_not_validated'));
  assert.equal(String(BigInt(y.amountOutUnits)-BigInt(a.quote.principalUnits)),a.quote.grossUsdcUnits);
  assert.equal(BigInt(y.amountOutUnits)<BigInt(a.quote.principalUnits),true);
  assert.equal(a.freshness,'superseded_by_observed_head');
 }
});
