import { defineChain } from '../../utils/chain/defineChain.js'

export const xdcQnet = /*#__PURE__*/ defineChain({
  id: 5051,
  name: 'XDC QNet',
  nativeCurrency: {
    decimals: 18,
    name: 'XinFin',
    symbol: 'TXDC',
  },
  rpcUrls: {
    default: { http: ['https://rpc.xone.sh/5051'] },
  },
  testnet: true,
})
