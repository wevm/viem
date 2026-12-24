import { expect, test } from 'vitest'
import { createClient } from '../../clients/createClient.js'
import { custom } from '../../clients/transports/custom.js'
import type { RpcBlock } from '../../types/rpc.js'
import { numberToHex } from '../../utils/encoding/toHex.js'
import { getL2BlockNumberAtTimestamp } from './getL2BlockNumberAtTimestamp.js'

function block(number: bigint, timestamp: bigint) {
  return {
    number: numberToHex(number),
    timestamp: numberToHex(timestamp),
    transactions: [],
  } as unknown as RpcBlock
}

function client({
  latest = block(100n, 200n),
  parent = block(99n, 198n),
}: {
  latest?: RpcBlock
  parent?: RpcBlock
} = {}) {
  return createClient({
    transport: custom({
      async request({ method, params }) {
        if (method !== 'eth_getBlockByNumber') return null
        if (params[0] === 'latest') return latest
        if (params[0] === parent.number) return parent
        return null
      },
    }),
  })
}

test('default', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: 180n,
    }),
  ).resolves.toBe(90n)
})

test('behavior: timestamp equal to latest block', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: 200n,
    }),
  ).resolves.toBe(100n)
})

test('behavior: timestamp equal to parent block', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: 198n,
    }),
  ).resolves.toBe(99n)
})

test('behavior: future timestamp', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: 202n,
    }),
  ).rejects.toThrow('Timestamp is in the future relative to L2 head.')
})

test('behavior: zero block time', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(
      client({
        parent: block(99n, 200n),
      }),
      {
        timestamp: 198n,
      },
    ),
  ).rejects.toThrow('L2 block time is zero.')
})

test('behavior: unaligned timestamp between two 2s blocks', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: 199n,
    }),
  ).resolves.toBe(99n)
})

// #5978: shared OP Mainnet / Unichain DisputeGameFactory super root games can
// carry a timestamp that falls between two 2-second OP Mainnet blocks.
test('behavior: unaligned timestamp floors to last L2 block at or before target', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(
      client({
        latest: block(500n, 1000n),
        parent: block(499n, 998n),
      }),
      {
        timestamp: 999n,
      },
    ),
  ).resolves.toBe(499n)
})

test('behavior: multi-step unaligned timestamps', async () => {
  // latest=100@200, parent=99@198, blockTime=2
  // 197 is 1s after block 98@196 → floor to 98
  await expect(
    getL2BlockNumberAtTimestamp(client(), { timestamp: 197n }),
  ).resolves.toBe(98n)
  // 193 is 1s after block 96@192 → floor to 96
  await expect(
    getL2BlockNumberAtTimestamp(client(), { timestamp: 193n }),
  ).resolves.toBe(96n)
  // 181 is 1s after block 90@180 → floor to 90
  await expect(
    getL2BlockNumberAtTimestamp(client(), { timestamp: 181n }),
  ).resolves.toBe(90n)
})

test('behavior: predates genesis', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: -2n,
    }),
  ).rejects.toThrow('Timestamp predates L2 genesis.')
})

test('behavior: unaligned timestamp predates genesis', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(client(), {
      timestamp: -1n,
    }),
  ).rejects.toThrow('Timestamp predates L2 genesis.')
})

test('behavior: 1s block time stays aligned', async () => {
  await expect(
    getL2BlockNumberAtTimestamp(
      client({
        latest: block(100n, 200n),
        parent: block(99n, 199n),
      }),
      { timestamp: 180n },
    ),
  ).resolves.toBe(80n)
})
