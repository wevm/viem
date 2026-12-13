import { expect, test } from 'vitest'

import { createPublicClient } from '../../clients/createPublicClient.js'
import { custom } from '../../clients/transports/custom.js'
import { ResourceNotFoundRpcError } from '../../errors/rpc.js'
import type { RpcBlockAccessList } from '../../types/rpc.js'
import { getBlockAccessList } from './getBlockAccessList.js'

/**
 * Trimmed `eth_getBlockAccessList` response for Sepolia block
 * 12325690 (0xbc133a, 76 transactions).
 *
 * Covers block access index `0` (pre-execution system call), `1..n`
 * (transactions) and `n + 1` = `0x4d` (post-execution).
 */
const sepoliaBlockNumber = 12325690n
const sepoliaBlockHash =
  '0x0d3a5ab7bd993f4c5bec56903e22e6040d2972c6f98c3b3439ec68096a778a0f'
const sepoliaBlockAccessList = [
  {
    address: '0x0000000000000000000000000000000000000001',
    storageChanges: [],
    storageReads: [],
    balanceChanges: [],
    nonceChanges: [],
    codeChanges: [],
  },
  {
    address: '0x00000961ef480eb55e80d19ad83579a64c007002',
    storageChanges: [],
    storageReads: [
      '0x0000000000000000000000000000000000000000000000000000000000000000',
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    ],
    balanceChanges: [],
    nonceChanges: [],
    codeChanges: [],
  },
  {
    address: '0x0000f90827f1c53a10cb7a02335b175320002935',
    storageChanges: [
      {
        key: '0x0000000000000000000000000000000000000000000000000000000000001919',
        changes: [
          {
            index: '0x0',
            value:
              '0x4f6df5023996dd731df6e2b788e6daabedc31b129f5177f007def728a0456ba3',
          },
        ],
      },
    ],
    storageReads: [],
    balanceChanges: [],
    nonceChanges: [],
    codeChanges: [],
  },
  {
    address: '0x001c124488545022f32c963cafa2cef7fcb2796f',
    storageChanges: [],
    storageReads: [],
    balanceChanges: [
      {
        index: '0x12',
        value: '0x1ebaf74c802804ff0',
      },
    ],
    nonceChanges: [
      {
        index: '0x12',
        value: '0x61657',
      },
    ],
    codeChanges: [],
  },
  {
    address: '0x3826539cbd8d68dcf119e80b994557b4278cec9f',
    storageChanges: [],
    storageReads: [],
    balanceChanges: [
      {
        index: '0x1',
        value: '0x545cf6bc503994b6d28',
      },
      {
        index: '0x2',
        value: '0x545cf6be04c84a34d28',
      },
      {
        index: '0x4d',
        value: '0x545cf7aee169585e587',
      },
    ],
    nonceChanges: [],
    codeChanges: [],
  },
] as const satisfies RpcBlockAccessList

function getClient(
  response: (params: unknown[]) => unknown = () => sepoliaBlockAccessList,
) {
  const requests: { method: string; params: unknown[] }[] = []
  const client = createPublicClient({
    transport: custom({
      async request({ method, params }) {
        requests.push({ method, params })
        return response(params)
      },
    }),
  })
  return { client, requests }
}

test('default', async () => {
  const { client, requests } = getClient()
  const blockAccessList = await getBlockAccessList(client)
  expect(requests).toEqual([
    { method: 'eth_getBlockAccessList', params: ['latest'] },
  ])
  expect(blockAccessList).toMatchInlineSnapshot(`
    [
      {
        "address": "0x0000000000000000000000000000000000000001",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [],
      },
      {
        "address": "0x00000961ef480eb55e80d19ad83579a64c007002",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [
          "0x0000000000000000000000000000000000000000000000000000000000000000",
          "0x0000000000000000000000000000000000000000000000000000000000000001",
        ],
      },
      {
        "address": "0x0000f90827f1c53a10cb7a02335b175320002935",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [
          {
            "changes": [
              {
                "index": 0,
                "value": "0x4f6df5023996dd731df6e2b788e6daabedc31b129f5177f007def728a0456ba3",
              },
            ],
            "key": "0x0000000000000000000000000000000000000000000000000000000000001919",
          },
        ],
        "storageReads": [],
      },
      {
        "address": "0x001c124488545022f32c963cafa2cef7fcb2796f",
        "balanceChanges": [
          {
            "index": 18,
            "value": 35429665195931226096n,
          },
        ],
        "codeChanges": [],
        "nonceChanges": [
          {
            "index": 18,
            "value": 398935,
          },
        ],
        "storageChanges": [],
        "storageReads": [],
      },
      {
        "address": "0x3826539cbd8d68dcf119e80b994557b4278cec9f",
        "balanceChanges": [
          {
            "index": 1,
            "value": 24899604011841791683880n,
          },
          {
            "index": 2,
            "value": 24899604041841791683880n,
          },
          {
            "index": 77,
            "value": 24899608279127960184199n,
          },
        ],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [],
      },
    ]
  `)
})

test('args: blockNumber', async () => {
  const { client, requests } = getClient()
  await getBlockAccessList(client, { blockNumber: sepoliaBlockNumber })
  expect(requests[0]!.params).toEqual(['0xbc133a'])
})

test('args: blockHash', async () => {
  const { client, requests } = getClient()
  await getBlockAccessList(client, { blockHash: sepoliaBlockHash })
  expect(requests[0]!.params).toEqual([sepoliaBlockHash])
})

test('args: blockTag', async () => {
  const { client, requests } = getClient()
  await getBlockAccessList(client, { blockTag: 'finalized' })
  expect(requests[0]!.params).toEqual(['finalized'])
})

test('behavior: block access indices 0, 1..n and n + 1', async () => {
  const { client } = getClient()
  const blockAccessList = (await getBlockAccessList(client))!
  const indices = new Set(
    blockAccessList.flatMap((account) => [
      ...account.storageChanges.flatMap((slot) =>
        slot.changes.map((change) => change.index),
      ),
      ...account.balanceChanges.map((change) => change.index),
      ...account.nonceChanges.map((change) => change.index),
      ...account.codeChanges.map((change) => change.index),
    ]),
  )
  expect([...indices].sort((a, b) => a - b)).toEqual([0, 1, 2, 18, 77])
})

test('behavior: pending / unknown block returns null', async () => {
  const { client } = getClient(() => null)
  expect(await getBlockAccessList(client, { blockTag: 'pending' })).toBeNull()
})

test('behavior: pre-Amsterdam block', async () => {
  const { client } = getClient(() => {
    throw new ResourceNotFoundRpcError(new Error('Resource not found'))
  })
  await expect(() =>
    getBlockAccessList(client, { blockNumber: 1n }),
  ).rejects.toThrowError(ResourceNotFoundRpcError)
})
