import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {conditionalHoldingCap,replayHoldingCaps} from '../curve-ng-holding-cap.mjs';
test('preserves zero versus unknown and raw amount, conditional not price or quote',()=>{
 assert.equal(conditionalHoldingCap({scopeConfirmed:true,holdingUnits:'0'}).nominalOutputHoldingCapUnits,'0');
 for(const x of [null,undefined,'-1','1.5',1,(2n**256n).toString()])assert.equal(conditionalHoldingCap({scopeConfirmed:true,holdingUnits:x}).nominalOutputHoldingCapUnits,null);
 assert.equal(conditionalHoldingCap({scopeConfirmed:false,holdingUnits:'7'}).nominalOutputHoldingCapUnits,null);
 const cap=conditionalHoldingCap({scopeConfirmed:true,holdingUnits:'123'});assert.equal(cap.nominalOutputHoldingCapUnits,'123');assert.equal(cap.profit,null);assert.equal(cap.amountOutQuoted,null);assert.ok(!cap.executable);
});
test('32 fixed historical direction/size rows retain all eight pools; exact conditional cap only on four actual scoped rows',()=>{
 const a=replayHoldingCaps();assert.deepEqual(a.counts,{planned:32,conditionalHoldingCaps:16,withheld:16,capBelowInputQuantity:16});
 assert.ok(a.rows.every(r=>!r.sameTokenOrEconomicComparison&&!r.executable&&r.amountOutQuoted===null&&r.profit===null));
 assert.ok(a.rows.filter(r=>r.pair==='USDC/EURC').every(r=>r.nominalOutputHoldingCapUnits===null&&r.nominalOutputCapBelowInputQuantity===null));
 const r=a.rows.filter(r=>r.pair==='USDC/USDbC'&&r.inputUnits==='10000000');assert.deepEqual(r.map(r=>r.nominalOutputHoldingCapUnits),['1015296','985246','0','0','103032','97007','108045','99965']);
 assert.deepEqual(a,JSON.parse(readFileSync(new URL('../../docs/evidence/base-2026-12-31-curve-ng-holding-cap.json',import.meta.url))));
});
