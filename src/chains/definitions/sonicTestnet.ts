import { defineChain } from '../../utils/chain/defineChain.js'

/** @deprecated Sonic Testnet is retired; its RPC now serves chain 14601. */
export const sonicTestnet = /*#__PURE__*/ defineChain({
  id: 64_165,
  name: 'Sonic Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Sonic',
    symbol: 'S',
  },
  rpcUrls: {
    default: { http: ['https://rpc.testnet.soniclabs.com'] },
  },
  blockExplorers: {
    default: {
      name: 'Sonic Testnet Explorer',
      url: 'https://testnet.soniclabs.com/',
    },
  },
  testnet: true,
})
