import { defineChain } from '../../utils/chain/defineChain.js'

export const auroraTestnet = /*#__PURE__*/ defineChain({
  id: 1313161555,
  name: 'Aurora Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Ether',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: { http: ['https://testnet.aurora.dev'] },
  },
  blockExplorers: {
    default: {
      name: 'Aurora Testnet Explorer',
      url: 'https://explorer.testnet.aurora.dev',
      apiUrl: 'https://explorer.testnet.aurora.dev/api/',
    },
  },
  testnet: true,
})
