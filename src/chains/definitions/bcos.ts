import { defineChain } from '../../utils/chain/defineChain.js'

/**
 * BCOS, a deterministic L2 that settles on BNB Smart Chain.
 *
 * The contracts of the chain are DOS .COM programs executed by a replay of
 * signed envelopes, not EVM bytecode, so the RPC is Ethereum shaped while
 * Solidity contracts are not supported. Chain ID 32902 (0x8086).
 */
export const bcos = /*#__PURE__*/ defineChain({
  id: 32902,
  name: 'BCOS',
  nativeCurrency: {
    name: 'BNB',
    symbol: 'BNB',
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ['https://8086.sementsulms.workers.dev'],
      webSocket: ['wss://8086.sementsulms.workers.dev/ws'],
    },
  },
  blockExplorers: {
    default: {
      name: 'BCOS',
      url: 'https://sementsul.github.io/BCOS/rpc.html',
    },
  },
  contracts: {
    multicall3: {
      address: '0x6ec161aC42cb219dA0870E949CaE9a2302CbDE50',
      blockCreated: 7,
    },
  },
  testnet: false,
})
