import { defineChain } from '../../utils/chain/defineChain.js'

/** @deprecated BounceBit Testnet is retired; its RPC now serves BounceBit mainnet (chain 6001). */
export const bounceBitTestnet = /*#__PURE__*/ defineChain({
  id: 6000,
  name: 'BounceBit Testnet',
  nativeCurrency: { name: 'BounceBit', symbol: 'BB', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://fullnode-testnet.bouncebitapi.com'] },
  },
  blockExplorers: {
    default: {
      name: 'BB Scan',
      url: 'https://testnet.bbscan.io',
    },
  },
  testnet: true,
})
