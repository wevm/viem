import { Hex } from 'ox'
import {
  createClient,
  http,
  parseGwei,
  serializeTransaction,
  type TransactionRequestEIP1559,
  type TransactionSerializable,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { readContract } from 'viem/actions'
import { expect, test } from 'vitest'
import { anvilOptimism } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { optimism } from '../../chains/index.js'
import { gasPriceOracleAbi } from '../abis.js'
import { contracts } from '../contracts.js'
import { estimateL1Fee } from './estimateL1Fee.js'

const optimismClient = anvilOptimism.getClient()
const optimismClientWithAccount = anvilOptimism.getClient({ account: true })
const optimismClientWithoutChain = anvilOptimism.getClient({ chain: false })

const baseTransaction = {
  data: '0xdeadbeef',
  to: accounts[1].address,
} as const satisfies Omit<TransactionRequestEIP1559, 'from'>

test('default', async () => {
  const fee = await estimateL1Fee(optimismClientWithAccount, baseTransaction)
  expect(fee).toBeDefined()
})

test('minimal', async () => {
  const fee = await estimateL1Fee(optimismClientWithAccount, {})
  expect(fee).toBeDefined()
})

test('args: account', async () => {
  const fee = await estimateL1Fee(optimismClient, {
    ...baseTransaction,
    account: accounts[0].address,
  })
  expect(fee).toBeDefined()
})

test('args: data', async () => {
  const fee = await estimateL1Fee(optimismClientWithAccount, {
    ...baseTransaction,
    data: '0x00000000000000000000000000000000000000000000000004fefa17b7240000',
  })
  expect(fee).toBeDefined()
})

test('args: feePriceOracleAddress', async () => {
  const fee = await estimateL1Fee(optimismClientWithAccount, {
    ...baseTransaction,
    gasPriceOracleAddress: '0x420000000000000000000000000000000000000F',
  })
  expect(fee).toBeDefined()
})

test('args: nonce', async () => {
  const fee = await estimateL1Fee(optimismClientWithAccount, {
    ...baseTransaction,
    nonce: 69,
  })
  expect(fee).toBeDefined()
})

test('args: nullish chain', async () => {
  const fee = await estimateL1Fee(optimismClientWithoutChain, {
    ...baseTransaction,
    account: accounts[0].address,
    chain: null,
  })
  expect(fee).toBeDefined()
})

test('behavior: account with no funds', async () => {
  const optimismClient = createClient({
    chain: optimism,
    transport: http(),
  })
  const gas = await estimateL1Fee(optimismClient, {
    ...baseTransaction,
    account: Hex.random(20),
  })
  expect(gas).toBeDefined()
})

// Unique calldata stays above the Jovian compressed-size floor.
const data = `0x${Array.from({ length: 180 }, (_, index) =>
  (index % 256).toString(16).padStart(2, '0'),
).join('')}` as const
const to = accounts[1].address
const chainId = optimismClientWithAccount.chain?.id ?? 1

async function oracleFee(transaction: TransactionSerializable) {
  return readContract(optimismClientWithAccount, {
    abi: gasPriceOracleAbi,
    address: contracts.gasPriceOracle.address,
    args: [serializeTransaction(transaction)],
    functionName: 'getL1Fee',
  })
}

test('bare request matches placeholder serialization', async () => {
  const request = { data, to, value: 1n }
  expect(await estimateL1Fee(optimismClientWithAccount, request)).toBe(
    await oracleFee({
      chainId,
      data,
      gas: 300_000n,
      maxFeePerGas: parseGwei('5'),
      maxPriorityFeePerGas: parseGwei('1'),
      nonce: 1,
      to,
      type: 'eip1559',
      value: 1n,
    }),
  )
})

test('gasPrice request serializes as legacy', async () => {
  const request = {
    data,
    gas: 100_000n,
    gasPrice: parseGwei('2'),
    nonce: 9,
    to,
    value: 1n,
  }
  expect(await estimateL1Fee(optimismClientWithAccount, request)).toBe(
    await oracleFee({ ...request, chainId, type: 'legacy' }),
  )
})

test('gasPrice request with an access list serializes as eip2930', async () => {
  const request = {
    accessList: [{ address: to, storageKeys: [`0x${'01'.repeat(32)}`] }],
    data,
    gas: 100_000n,
    gasPrice: parseGwei('2'),
    nonce: 9,
    to,
    value: 1n,
  } as const
  expect(await estimateL1Fee(optimismClientWithAccount, request)).toBe(
    await oracleFee({ ...request, chainId, type: 'eip2930' }),
  )
})

test('eip7702 request keeps the authorization list', async () => {
  const request = {
    authorizationList: [
      {
        address: accounts[0].address,
        chainId: 10,
        nonce: 1,
        r: `0x${'11'.repeat(32)}` as const,
        s: `0x${'22'.repeat(32)}` as const,
        yParity: 1,
      },
    ],
    data,
    gas: 300_000n,
    maxFeePerGas: parseGwei('5'),
    maxPriorityFeePerGas: parseGwei('1'),
    nonce: 1,
    to,
    type: 'eip7702' as const,
    value: 1n,
  }
  expect(await estimateL1Fee(optimismClientWithAccount, request)).toBe(
    await oracleFee({ ...request, chainId }),
  )
})

test('unsigned and partially signed authorizations are priced as signed', async () => {
  const authorizations = [accounts[1], accounts[2]].map(({ address }) => ({
    address,
    chainId: 10,
    nonce: 1,
  }))
  const request = {
    data,
    gas: 300_000n,
    maxFeePerGas: parseGwei('5'),
    maxPriorityFeePerGas: parseGwei('1'),
    nonce: 1,
    to,
    type: 'eip7702' as const,
    value: 1n,
  }
  const signed = await Promise.all(
    authorizations.map((authorization, index) =>
      privateKeyToAccount(accounts[index]!.privateKey).signAuthorization(
        authorization,
      ),
    ),
  )

  expect(
    await estimateL1Fee(optimismClientWithAccount, {
      ...request,
      // A partial signature serializes without any signature fields.
      authorizationList: [
        authorizations[0]!,
        { ...authorizations[1]!, r: signed[1]!.r },
      ],
    }),
  ).toBe(await oracleFee({ ...request, authorizationList: signed, chainId }))
})

test('sub-gwei maxFeePerGas without a priority fee does not throw', async () => {
  const maxFeePerGas = parseGwei('0.1')
  const request = { data, maxFeePerGas, to, value: 1n }
  expect(await estimateL1Fee(optimismClientWithAccount, request)).toBe(
    await oracleFee({
      chainId,
      data,
      gas: 300_000n,
      maxFeePerGas,
      maxPriorityFeePerGas: maxFeePerGas,
      nonce: 1,
      to,
      type: 'eip1559',
      value: 1n,
    }),
  )
})

test('priority fee above the placeholder fee cap does not throw', async () => {
  const maxPriorityFeePerGas = parseGwei('10')
  const request = { data, maxPriorityFeePerGas, to, value: 1n }
  expect(await estimateL1Fee(optimismClientWithAccount, request)).toBe(
    await oracleFee({
      chainId,
      data,
      gas: 300_000n,
      maxFeePerGas: maxPriorityFeePerGas,
      maxPriorityFeePerGas,
      nonce: 1,
      to,
      type: 'eip1559',
      value: 1n,
    }),
  )
})
