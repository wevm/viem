import { beforeAll, expect, test } from 'vitest'
import { anvilMainnet, anvilOptimism } from '~test/anvil.js'
import {
  getBlock,
  getTransactionReceipt,
  mine,
  reset,
  setNextBlockTimestamp,
} from '../../actions/index.js'
import { getWithdrawals, optimism } from '../../op-stack/index.js'
import { wait } from '../../utils/wait.js'
import { getTimeToFinalize } from './getTimeToFinalize.js'
import { waitToFinalize } from './waitToFinalize.js'

const client = anvilMainnet.getClient()
const optimismClient = anvilOptimism.getClient()

beforeAll(async () => {
  await reset(client, {
    blockNumber: 18770525n,
    jsonRpcUrl: anvilMainnet.forkUrl,
  })
})

test('default', async () => {
  const receipt = await getTransactionReceipt(optimismClient, {
    hash: '0x9a2f4283636ddeb9ac32382961b22c177c9e86dd3b283735c154f897b1a7ff4a',
  })

  const [withdrawal] = getWithdrawals(receipt)

  const deadline = 1702993991n
  await setNextBlockTimestamp(client, { timestamp: deadline - 1n })
  await mine(client, { blocks: 1 })

  // Load the fork state up front, so that the first check is fast.
  await getTimeToFinalize(client, { ...withdrawal!, targetChain: optimism })

  const [timestamp] = await Promise.all([
    waitToFinalize(client, {
      ...withdrawal!,
      targetChain: optimism,
    }).then(async () => (await getBlock(client)).timestamp),
    // Pass the deadline between the second check (after 11 seconds) and the
    // third (after 22 seconds).
    (async () => {
      await wait(16_000)
      await setNextBlockTimestamp(client, { timestamp: deadline + 1n })
      await mine(client, { blocks: 1 })
    })(),
  ])

  expect(timestamp).toBe(deadline + 1n)
}, 40_000)

test('ready to finalize', async () => {
  const receipt = await getTransactionReceipt(optimismClient, {
    hash: '0x9a2f4283636ddeb9ac32382961b22c177c9e86dd3b283735c154f897b1a7ff4a',
  })

  const [withdrawal] = getWithdrawals(receipt)

  await setNextBlockTimestamp(client, { timestamp: 1702993993n })
  await mine(client, { blocks: 1 })

  await waitToFinalize(client, {
    ...withdrawal!,
    targetChain: optimism,
  })
})
