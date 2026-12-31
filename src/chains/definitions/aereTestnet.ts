import { defineChain } from '../../utils/chain/defineChain.js'

/** Aere Network public testnet. */
export const aereTestnet = /*#__PURE__*/ defineChain({
  id: 28001,
  name: 'Aere Network Testnet',
  nativeCurrency: { name: 'Testnet Aere', symbol: 'tAERE', decimals: 18 },
  rpcUrls: {
    default: {
      http: ['https://testnet-rpc.aere.network'],
      webSocket: ['wss://testnet-rpc.aere.network/ws'],
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 15_643_424,
    },
  },
  testnet: true,
})
