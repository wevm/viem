import { defineChain } from '../../utils/chain/defineChain.js'

export const gateLayer = /*#__PURE__*/ defineChain({
  id: 10088,
  name: 'Gate Layer',
  nativeCurrency: {
    decimals: 18,
    name: 'GateToken',
    symbol: 'GT',
  },
  rpcUrls: {
    default: {
      http: ['https://gatelayer-mainnet.gatenode.cc'],
    },
  },
  blockExplorers: {
    default: {
      name: 'GateScan',
      url: 'https://www.gatescan.org/gatelayer',
      apiUrl: 'https://www.gatescan.org/gatelayer/api',
    },
  },
  testnet: false,
})
