import { Hex } from 'ox'
import { expect, test } from 'vitest'
import { anvilOptimism } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { readContract } from '../../actions/public/readContract.js'
import { optimism } from '../../chains/index.js'
import {
  createClient,
  http,
  parseGwei,
  type TransactionRequestEIP1559,
} from '../../index.js'
import type { TransactionSerializable } from '../../types/transaction.js'
import { serializeTransaction } from '../../utils/transaction/serializeTransaction.js'
import { gasPriceOracleAbi } from '../abis.js'
import { contracts } from '../contracts.js'
import { estimateL1Gas } from './estimateL1Gas.js'

const optimismClient = anvilOptimism.getClient()
const optimismClientWithAccount = anvilOptimism.getClient({ account: true })
const optimismClientWithoutChain = anvilOptimism.getClient({ chain: false })

const baseTransaction = {
  data: '0xdeadbeef',
  to: accounts[1].address,
} as const satisfies Omit<TransactionRequestEIP1559, 'from'>

test('default', async () => {
  const gas = await estimateL1Gas(optimismClientWithAccount, baseTransaction)
  expect(gas).toBe(1600n)
})

test('minimal', async () => {
  const gas = await estimateL1Gas(optimismClientWithAccount, {})
  expect(gas).toBe(1600n)
})

test('args: account', async () => {
  const gas = await estimateL1Gas(optimismClient, {
    ...baseTransaction,
    account: accounts[0].address,
  })
  expect(gas).toBe(1600n)
})

test('args: data', async () => {
  const gas = await estimateL1Gas(optimismClientWithAccount, {
    ...baseTransaction,
    data: '0x00000000000000000000000000000000000000000000000004fefa17b7240000',
  })
  expect(gas).toBe(1600n)
})

test('args: gasPriceOracleAddress', async () => {
  const gas = await estimateL1Gas(optimismClientWithAccount, {
    ...baseTransaction,
    gasPriceOracleAddress: '0x420000000000000000000000000000000000000F',
  })
  expect(gas).toBe(1600n)
})

test('args: nonce', async () => {
  const gas = await estimateL1Gas(optimismClientWithAccount, {
    ...baseTransaction,
    nonce: 69,
  })
  expect(gas).toBe(1600n)
})

test('args: nullish chain', async () => {
  const gas = await estimateL1Gas(optimismClientWithoutChain, {
    ...baseTransaction,
    account: accounts[0].address,
    chain: null,
  })
  expect(gas).toBe(1600n)
})

test('behavior: account with no funds', async () => {
  const optimismClient = createClient({
    chain: optimism,
    transport: http(),
  })
  const gas = await estimateL1Gas(optimismClient, {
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

async function oracleGas(transaction: TransactionSerializable) {
  return readContract(optimismClientWithAccount, {
    abi: gasPriceOracleAbi,
    address: contracts.gasPriceOracle.address,
    args: [serializeTransaction(transaction)],
    functionName: 'getL1GasUsed',
  })
}

test('bare request matches placeholder serialization', async () => {
  const request = { data, to, value: 1n }
  expect(await estimateL1Gas(optimismClientWithAccount, request)).toBe(
    await oracleGas({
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
  expect(await estimateL1Gas(optimismClientWithAccount, request)).toBe(
    await oracleGas({ ...request, chainId, type: 'legacy' }),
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
  expect(await estimateL1Gas(optimismClientWithAccount, request)).toBe(
    await oracleGas({ ...request, chainId }),
  )
})

test('sub-gwei maxFeePerGas without a priority fee does not throw', async () => {
  const maxFeePerGas = parseGwei('0.1')
  const request = { data, maxFeePerGas, to, value: 1n }
  expect(await estimateL1Gas(optimismClientWithAccount, request)).toBe(
    await oracleGas({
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
