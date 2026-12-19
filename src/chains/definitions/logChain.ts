import { defineChain } from '../../utils/chain/defineChain.js'

/** LOG Chain mainnet, an EVM-compatible Cosmos chain. */
export const logChain = /*#__PURE__*/ defineChain({
  id: 76401,
  name: 'LOG Chain',
  nativeCurrency: {
    decimals: 18,
    name: 'LOG',
    symbol: 'LOG',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.uselog.xyz'],
      webSocket: ['wss://ws.uselog.xyz'],
    },
  },
  blockExplorers: {
    default: {
      name: 'LOG Scan',
      url: 'https://scan.uselog.xyz',
      apiUrl: 'https://scan.uselog.xyz/api',
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 0,
    },
  },
})
