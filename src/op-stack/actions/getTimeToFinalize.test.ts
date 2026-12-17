import { encodeAbiParameters, keccak256, numberToHex } from 'viem'
import { beforeAll, describe, expect, test, vi } from 'vitest'
import { anvilMainnet, anvilOptimism } from '~test/anvil.js'
import {
  getTransactionReceipt,
  mine,
  reset,
  setNextBlockTimestamp,
  setStorageAt,
} from '../../actions/index.js'
import { base, getWithdrawals, optimism } from '../../op-stack/index.js'
import { getTimeToFinalize } from './getTimeToFinalize.js'

const client = anvilMainnet.getClient()
const optimismClient = anvilOptimism.getClient()

beforeAll(async () => {
  await reset(client, {
    blockNumber: 21890932n,
    jsonRpcUrl: anvilMainnet.forkUrl,
  })
})

test('default', async () => {
  vi.setSystemTime(new Date(1740108988201))

  const time = await getTimeToFinalize(client, {
    withdrawalHash:
      '0xFF78806A60996A5A656C8ED4174DD3102C388BB9BB157297482C635CDB8F973F',
    targetChain: optimismClient.chain,
  })

  vi.useRealTimers()

  expect(time).toMatchInlineSnapshot(`
    {
      "period": 604800,
      "seconds": 604810,
      "timestamp": 1740713798201,
    }
  `)
})

test('ready to finalize', async () => {
  const parameters = {
    withdrawalHash:
      '0xFF78806A60996A5A656C8ED4174DD3102C388BB9BB157297482C635CDB8F973F',
    targetChain: optimismClient.chain,
  } as const
  const deadline = 1740731327n

  // The dispute game has resolved and passed its finality delay by the deadline.
  await reset(client, {
    blockNumber: 21940000n,
    jsonRpcUrl: anvilMainnet.forkUrl,
  })

  // The portal requires the block timestamp to be strictly past the deadline.
  await setNextBlockTimestamp(client, { timestamp: deadline })
  await mine(client, { blocks: 1 })
  const { timestamp: _, ...atDeadline } = await getTimeToFinalize(
    client,
    parameters,
  )

  expect(atDeadline).toMatchInlineSnapshot(`
    {
      "period": 604800,
      "seconds": 10,
    }
  `)

  await setNextBlockTimestamp(client, { timestamp: deadline + 1n })
  await mine(client, { blocks: 1 })
  const { timestamp: __, ...pastDeadline } = await getTimeToFinalize(
    client,
    parameters,
  )

  expect(pastDeadline).toMatchInlineSnapshot(`
    {
      "period": 604800,
      "seconds": 0,
    }
  `)
})

describe('legacy (portal v2)', () => {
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

    vi.setSystemTime(new Date(1702399191000))

    const time = await getTimeToFinalize(client, {
      ...withdrawal!,
      targetChain: optimism,
    })

    vi.useRealTimers()

    expect(time).toMatchInlineSnapshot(`
      {
        "period": 604800,
        "seconds": 604810,
        "timestamp": 1703004001000,
      }
    `)
  })

  test('ready to finalize', async () => {
    const receipt = await getTransactionReceipt(optimismClient, {
      hash: '0x9a2f4283636ddeb9ac32382961b22c177c9e86dd3b283735c154f897b1a7ff4a',
    })

    const [withdrawal] = getWithdrawals(receipt)

    await setNextBlockTimestamp(client, { timestamp: 1702993992n })
    await mine(client, { blocks: 1 })

    const { timestamp: _, ...time } = await getTimeToFinalize(client, {
      ...withdrawal!,
      targetChain: optimism,
    })

    expect(time).toMatchInlineSnapshot(`
      {
        "period": 604800,
        "seconds": 0,
      }
    `)
  })

  test('behavior: latest block trails the local clock', async () => {
    const receipt = await getTransactionReceipt(optimismClient, {
      hash: '0x9a2f4283636ddeb9ac32382961b22c177c9e86dd3b283735c154f897b1a7ff4a',
    })

    const [withdrawal] = getWithdrawals(receipt)

    // The local clock passed the deadline 1 second ago, but the latest block
    // is 6 seconds old.
    const now = BigInt(Math.floor(Date.now() / 1000))
    const proveTimestamp = now - 604800n - 1n
    const provenWithdrawal = keccak256(
      encodeAbiParameters(
        [{ type: 'bytes32' }, { type: 'uint256' }],
        // `provenWithdrawals` is at storage slot 52 of the portal.
        [withdrawal!.withdrawalHash, 52n],
      ),
    )
    await setStorageAt(client, {
      address: optimism.contracts.portal[1].address,
      index: numberToHex(BigInt(provenWithdrawal) + 1n, { size: 32 }),
      value: numberToHex(proveTimestamp, { size: 32 }),
    })
    await setNextBlockTimestamp(client, { timestamp: now - 6n })
    await mine(client, { blocks: 1 })

    const { timestamp: _, ...time } = await getTimeToFinalize(client, {
      ...withdrawal!,
      targetChain: optimism,
    })

    expect(time).toMatchInlineSnapshot(`
      {
        "period": 604800,
        "seconds": 15,
      }
    `)
  })
})

describe('dispute game resolves after the proof matures', () => {
  beforeAll(async () => {
    await reset(client, {
      blockNumber: 26271000n,
      jsonRpcUrl: anvilMainnet.forkUrl,
    })
  })

  test('default', async () => {
    // Base: the proof maturity delay is 1 day, but the proof's dispute game
    // (proven 2026-10-24) only resolves 5 days after it was created.
    vi.setSystemTime(new Date(1792947035000))

    const time = await getTimeToFinalize(client, {
      withdrawalHash:
        '0x15ef63192f15159af29381874e734c448834d21373aeec3f0f348a2d393cdf86',
      targetChain: base,
    })

    vi.useRealTimers()

    expect(time).toMatchInlineSnapshot(`
      {
        "period": 86400,
        "seconds": 317170,
        "timestamp": 1793264205000,
      }
    `)
  })
})
