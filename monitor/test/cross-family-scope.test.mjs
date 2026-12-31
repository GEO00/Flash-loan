import test from 'node:test';
import assert from 'node:assert/strict';
import {scope,TOKENS} from '../cross-family-scope.mjs';
test('actual archive scope has all five identities and every ordered distinct closure, no evidence admission',()=>{
 const s=scope(),{pools,paths,coverage}=s.phaseOne;
 assert.equal(pools.length,5);assert.equal(paths.length,20);assert.equal(new Set(paths.map(p=>p.poolIds.join(':'))).size,20);
 assert(paths.every(p=>p.poolIds[0]!==p.poolIds[1]&&p.principalUnits==='10000000'&&p.tokenOrder.join(':')===[TOKENS.USDC,TOKENS.WETH,TOKENS.USDC].join(':')&&!p.executable&&!p.currentVerified));
 assert.equal(paths.filter(p=>p.requiresNonV3).length,18);assert.equal(coverage.maxDirectQuoteReads,25);assert.equal(coverage.priorObservedRowsAtFixedSize,0);
 assert.equal(s.executable,false);assert.equal(s.limits.combinedArithmeticVerified,false);assert.equal(s.limits.loanAvailability,'unknown');assert(pools.every(p=>!p.currentRegistrationVerified&&!p.currentRuntimeVerified));
});
test('prior new Aero arithmetic replays two separate actual views without transplanting fee or parity to legacy',()=>{
 const x=scope().phaseOne;
 assert.equal(x.newAeroHistoricalArithmeticParity.length,2);
 assert(x.newAeroHistoricalArithmeticParity.every(p=>p.arithmeticUnits===p.directViewUnits));
 assert.equal(x.pools.find(p=>p.venue==='aerodrome-classic').fee,null);
 assert.equal(x.pools.find(p=>p.venue==='aero-new').fee,null);
 assert.equal(x.priorHistoricalRows.length,4);assert(x.priorHistoricalRows.every(p=>p.principalUsdc!=='10'));
});
test('cbBTC registry remains separate and no inferred new Aero registration',()=>{
 const p=scope().phaseTwoRegistryOnly;
 assert.equal(p.length,2);assert(p.every(r=>r.pools.length===4&&r.tokens.includes(TOKENS.cbBTC)&&r.pools.every(p=>p.venue!=='aero-new')));
});
