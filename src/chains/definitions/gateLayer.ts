import { chainConfig } from '../../op-stack/chainConfig.js'
import { defineChain } from '../../utils/chain/defineChain.js'

const sourceId = 86 // gatechain

/** Gate Layer mainnet, an OP Stack L2 that settles on GateChain. */
export const gateLayer = /*#__PURE__*/ defineChain({
  ...chainConfig,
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
  contracts: {
    ...chainConfig.contracts,
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 0,
    },
    disputeGameFactory: {
      [sourceId]: {
        address: '0x089a3b9d9caa629d1b3ce382f3b212b9ebb78730',
      },
    },
    portal: {
      [sourceId]: {
        address: '0x48a4c3f12e489452e5b45facc04df901d7adc8cf',
      },
    },
    l1StandardBridge: {
      [sourceId]: {
        address: '0x1b30f00bbfea2d2daaabbaf28059477cea9e0e36',
      },
    },
  },
  testnet: false,
  sourceId,
})
