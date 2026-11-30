import * as Chain from '../../core/Chain.js'

export const sevenChain = /*#__PURE__*/ Chain.from({
  id: 70007,
  name: 'Seven Chain',
  blockTime: 20_000,
  nativeCurrency: {
    decimals: 18,
    name: 'Seven',
    symbol: 'SEVEN',
  },
  rpcUrls: {
    http: 'https://theseven.meme/api/seven-chain/jsonrpc',
  },
  blockExplorers: {
    name: 'Seven Chain Explorer',
    url: 'https://theseven.meme/blockchain/explorer',
  },
})
