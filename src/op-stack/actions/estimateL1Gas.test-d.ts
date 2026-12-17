import { createPublicClient, http, parseGwei } from 'viem'
import { test } from 'vitest'
import { optimism } from '../../chains/index.js'
import { estimateL1Gas } from './estimateL1Gas.js'

const client = createPublicClient({ chain: optimism, transport: http() })
const to = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
const base = { account: to, to } as const
const authorization = {
  address: to,
  chainId: 10,
  nonce: 1,
  r: '0x1',
  s: '0x2',
  yParity: 1,
} as const

test('request types', () => {
  estimateL1Gas(client, base)
  estimateL1Gas(client, { gasPrice: parseGwei('1'), ...base })
  estimateL1Gas(client, { accessList: [], gasPrice: parseGwei('1'), ...base })
  estimateL1Gas(client, { maxFeePerGas: parseGwei('1'), ...base })
  estimateL1Gas(client, { authorizationList: [authorization], ...base })
  estimateL1Gas(client, { ...base, gasPrice: parseGwei('1'), type: 'legacy' })
  estimateL1Gas(client, {
    authorizationList: [authorization],
    ...base,
    type: 'eip7702',
  })
})

test('rejects mixed fee fields and other types', () => {
  // @ts-expect-error legacy and eip1559 fees together
  estimateL1Gas(client, { gasPrice: 1n, maxFeePerGas: 1n, ...base })
  // @ts-expect-error gasPrice on an eip1559 request
  estimateL1Gas(client, { ...base, gasPrice: 1n, type: 'eip1559' })
  // @ts-expect-error blob transactions cannot be sent on OP Stack L2s
  estimateL1Gas(client, { blobs: [], ...base })
})
