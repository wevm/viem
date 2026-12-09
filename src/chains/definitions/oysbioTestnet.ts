import { defineChain } from '../../utils/chain/defineChain.js'

export const oysbioTestnet = /*#__PURE__*/ defineChain({
  id: 69_798,
  name: 'OysBio Chain Testnet',
  blockTime: 3_000,
  nativeCurrency: {
    name: 'OysBio Test',
    symbol: 'tOYS',
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ['https://testnet-rpc.oys.bio'],
      webSocket: ['wss://testnet-rpc.oys.bio/ws'],
    },
  },
  blockExplorers: {
    default: {
      name: 'OysBio Testnet Explorer',
      url: 'https://explorer-testnet.oys.bio',
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 298343,
    },
  },
  testnet: true,
})
