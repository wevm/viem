import * as Chain from '../../core/Chain.js'
import * as Contracts from '../../core/internal/contracts.js'

export const tac = /*#__PURE__*/ Chain.from({
  id: 239,
  name: 'TAC',
  nativeCurrency: { name: 'TAC', symbol: 'TAC', decimals: 18 },
  rpcUrls: {
    http: 'https://rpc-public.tac.build',
  },
  blockExplorers: {
    name: 'Blockscout',
    url: 'https://tac.blockscout.com',
    apiUrl: 'https://tac.blockscout.com/api',
  },
  contracts: {
    create2: Contracts.create2,
    multicall3: {
      address: '0xca11bde05977b3631167028862be2a173976ca11',
      blockCreated: 0,
    },
  },
})
