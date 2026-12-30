import test from 'node:test';
import assert from 'node:assert/strict';
import {getAddress} from 'ethers';
import {TRIANGLE_INTERMEDIATES as T} from '../triangle-assets.mjs';
import {INTERMEDIATES} from '../market-matrix.mjs';
import {BASE} from '../scanner.mjs';
test('research-only triangle assets are unique, fixed identities, no widening of legacy matrix',()=>{
 assert.deepEqual(Object.keys(INTERMEDIATES),['WETH','cbBTC','EURC','USDbC']);
 assert.equal(Object.keys(T).length,9);
 assert.equal(new Set([BASE.usdc,...Object.values(T).map(t=>t.address)].map(a=>getAddress(a).toLowerCase())).size,10);
 for(const [key,asset] of Object.entries(T)){
  assert.ok(Object.isFrozen(asset));assert.ok([6,8,18].includes(asset.decimals));
  if(!Object.hasOwn(INTERMEDIATES,key))assert.match(asset.source,/^https:/);
 }
 assert.ok(T.bridgedUSDT.identity.includes('not USDT0'));
 assert.equal(T.USDT,undefined);assert.equal(T.USDT0,undefined);
});
