import * as Chain from '../../core/Chain.js'
import * as Contracts from '../../core/internal/contracts.js'

export const orderlySepolia = /*#__PURE__*/ Chain.from({
  id: 4460,
  name: 'Orderly Sepolia',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    http: 'https://testnet-rpc.orderly.org',
  },
  blockExplorers: {
    name: 'Orderly Explorer',
    url: 'https://testnet-explorer.orderly.org',
  },
  contracts: {
    create2: Contracts.create2,
  },
  testnet: true,
})
