import { defineChain } from '../../utils/chain/defineChain.js'

/** @deprecated Cronos zkEVM Testnet is retired; its RPC now serves chain 240. */
export const cronoszkEVMTestnet = /*#__PURE__*/ defineChain({
  id: 282,
  name: 'Cronos zkEVM Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Cronos zkEVM Test Coin',
    symbol: 'zkTCRO',
  },
  rpcUrls: {
    default: { http: ['https://testnet.zkevm.cronos.org'] },
  },
  blockExplorers: {
    default: {
      name: 'Cronos zkEVM Testnet Explorer',
      url: 'https://explorer.zkevm.cronos.org/testnet',
    },
  },
  testnet: true,
})
