// Research-only triangle identities. This does not widen the two-leg
// execution/fork registry, assert liquidity or enable a new trading asset.
// Published precision is always independently rechecked at the pinned block.
import {INTERMEDIATES} from './market-matrix.mjs';
const op='https://github.com/ethereum-optimism/ethereum-optimism.github.io/blob/master/data/';
const row=(address,decimals,identity,source,secondary)=>Object.freeze({address,decimals,identity,source,secondary});
export const TRIANGLE_INTERMEDIATES=Object.freeze({
 ...INTERMEDIATES,
 cbETH:row('0x2ae3f1ec7f1f5012cfeab0185bfc7aa3cf0dec22',18,'Coinbase wrapped staked ETH','https://www.coinbase.com/price/coinbase-wrapped-staked-eth',op+'cbETH/data.json'),
 wstETH:row('0xc1cba3fcea344f92d9239c08c0568f6f2f0ee452',18,'Lido wrapped staked ETH Base representation','https://docs.lido.fi/deployed-contracts/#base',op+'wstETH/data.json'),
 rETH:row('0xb6fe221fe9eef5aba221c348ba20a1bf5e73624c',18,'Rocket Pool ETH Base representation','https://docs.rocketpool.net/en/protocol/contracts-integrations.html',op+'rETH/data.json'),
 bridgedDAI:row('0x50c5725949a6f0c72e6c4a641f24049a917db0cb',18,'Base bridged DAI',op+'DAI/data.json',null),
 bridgedUSDT:row('0xfde4c96c8593536e31f229ea8f37b2ada2699bb2',6,'Base bridged USDT, not USDT0 or asserted Tether-native',op+'USDT/data.json',null)
});
