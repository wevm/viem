import { defineChain } from '../../utils/chain/defineChain.js'

export const quinvium = /*#__PURE__*/ defineChain({
  id: 52401,
  name: 'Quinvium',
  nativeCurrency: {
    decimals: 18,
    name: 'Quinvium',
    symbol: 'QU',
  },
  rpcUrls: {
    default: { http: ['https://rpc.quinvium.com'] },
  },
  blockExplorers: {
    default: {
      name: 'Quinvium Explorer',
      url: 'https://explorer.quinvium.com',
    },
  },
  testnet: false,
})
