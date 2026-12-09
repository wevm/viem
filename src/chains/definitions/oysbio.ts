import { defineChain } from '../../utils/chain/defineChain.js'

export const oysbio = /*#__PURE__*/ defineChain({
  id: 69_797,
  name: 'OysBio Chain',
  blockTime: 3_000,
  nativeCurrency: {
    name: 'OysBio',
    symbol: 'OYS',
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.oys.bio'],
      webSocket: ['wss://rpc.oys.bio/ws'],
    },
  },
  blockExplorers: {
    default: {
      name: 'OysBio Explorer',
      url: 'https://explorer.oys.bio',
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 192873,
    },
  },
  testnet: false,
})
