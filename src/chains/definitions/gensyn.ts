import { defineChain } from '../../utils/chain/defineChain.js'

export const gensyn = /*#__PURE__*/ defineChain({
  id: 685_689,
  name: 'Gensyn Mainnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Ether',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: { http: ['https://rpc-gensyn-mainnet.t.conduit.xyz'] },
  },
  blockExplorers: {
    default: {
      name: 'Gensyn Mainnet Explorer',
      url: 'https://explorer-gensyn-mainnet.t.conduit.xyz',
    },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 0,
    },
  },
})
