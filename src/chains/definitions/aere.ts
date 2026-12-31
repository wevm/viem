import { defineChain } from '../../utils/chain/defineChain.js'

/** Aere Network mainnet, an EVM Layer 1 whose validators sign with Falcon-512. */
export const aere = /*#__PURE__*/ defineChain({
  id: 2800,
  name: 'Aere Network',
  nativeCurrency: { name: 'AERE', symbol: 'AERE', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://rpc.aere.network'],
      webSocket: ['wss://wss.aere.network'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Aere Explorer',
      url: 'https://explorer.aere.network',
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 32_051_227,
    },
  },
})
