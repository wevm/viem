import { defineChain } from '../../utils/chain/defineChain.js'

export const telcoinTestnet = /*#__PURE__*/ defineChain({
  id: 2017,
  name: 'Telcoin Adiri Testnet',
  nativeCurrency: { name: 'Telcoin', symbol: 'TEL', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://rpc.adiri.tel'],
    },
  },
  blockExplorers: {
    default: {
      name: 'telscan',
      url: 'https://adiri.telscan.io',
    },
  },
  testnet: true,
})
