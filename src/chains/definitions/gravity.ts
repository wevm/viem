import { defineChain } from '../../utils/chain/defineChain.js'

/** @deprecated Gravity Alpha Mainnet is retired. Use `grav` instead. */
export const gravity = /*#__PURE__*/ defineChain({
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: { name: 'G', symbol: 'G', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://1625.rpc.thirdweb.com'],
    },
  },
  contracts: {
    multicall3: {
      address: '0xf8ac4BEB2F75d2cFFb588c63251347fdD629B92c',
      blockCreated: 16851,
    },
  },
})
