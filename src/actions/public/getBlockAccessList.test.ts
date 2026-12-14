import { Instance, Pool } from 'prool'
import {
  createPublicClient,
  createTestClient,
  http,
  parseEther,
  publicActions,
  walletActions,
} from 'viem'
import { getBlockAccessList } from 'viem/actions'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { accounts } from '~test/constants.js'
import { foundry } from '../../chains/index.js'

// The shared harness runs Prague; block access lists need Amsterdam. Fixed
// timestamps keep the system contract storage in the list deterministic.
const pool = Pool.define({
  instance: Instance.anvil({
    hardfork: 'Amsterdam' as never,
    timestamp: 1_700_000_000n,
  }),
})
const createClient = (url: string) =>
  createTestClient({ chain: foundry, mode: 'anvil', transport: http(url) })
    .extend(publicActions)
    .extend(walletActions)
let client: ReturnType<typeof createClient>
let receipt: Awaited<ReturnType<typeof client.waitForTransactionReceipt>>

beforeAll(async () => {
  client = createClient((await pool.start(1)).url)
  await client.setNextBlockTimestamp({ timestamp: 1_700_000_012n })
  const hash = await client.sendTransaction({
    account: accounts[0].address,
    to: accounts[1].address,
    value: parseEther('1'),
  })
  receipt = await client.waitForTransactionReceipt({ hash })
})

afterAll(async () => {
  await pool.destroyAll()
})

test('default', async () => {
  const blockAccessList = await getBlockAccessList(client)

  expect(blockAccessList).toMatchInlineSnapshot(`
    [
      {
        "address": "0x0000000000000000000000000000000000000000",
        "balanceChanges": [
          {
            "index": 1,
            "value": 21000000000000n,
          },
        ],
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
          "0x0",
          "0x1",
          "0x2",
          "0x3",
        ],
      },
      {
        "address": "0x000064d678505ad48f8ccb093bc65613800e8282",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [],
      },
      {
        "address": "0x0000bbddc7ce488642fb579f8b00f3a590007251",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [
          "0x0",
          "0x1",
          "0x2",
          "0x3",
        ],
      },
      {
        "address": "0x0000bff46984e3725691fa540a8c7589300d8282",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [],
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
                "value": "0xc56b8342e33b57477139f45874ae699b6fe1ca1a65d089b78c34dabc3206e07b",
              },
            ],
            "key": "0x0",
          },
        ],
        "storageReads": [],
      },
      {
        "address": "0x000f3df6d732807ef1319fb7b8bb8522d0beac02",
        "balanceChanges": [],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [
          {
            "changes": [
              {
                "index": 0,
                "value": "0x6553f10c",
              },
            ],
            "key": "0x1bc4",
          },
        ],
        "storageReads": [
          "0x3bc3",
        ],
      },
      {
        "address": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "balanceChanges": [
          {
            "index": 1,
            "value": 10001000000000000000000n,
          },
        ],
        "codeChanges": [],
        "nonceChanges": [],
        "storageChanges": [],
        "storageReads": [],
      },
      {
        "address": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "balanceChanges": [
          {
            "index": 1,
            "value": 9998999958000000000000n,
          },
        ],
        "codeChanges": [],
        "nonceChanges": [
          {
            "index": 1,
            "value": 1,
          },
        ],
        "storageChanges": [],
        "storageReads": [],
      },
    ]
  `)
})

test('args: blockNumber', async () => {
  expect(
    await getBlockAccessList(client, { blockNumber: receipt.blockNumber }),
  ).toEqual(await getBlockAccessList(client))
})

test('args: blockHash', async () => {
  expect(
    await getBlockAccessList(client, { blockHash: receipt.blockHash }),
  ).toEqual(await getBlockAccessList(client))
})

test('args: blockTag', async () => {
  expect(await getBlockAccessList(client, { blockTag: 'pending' })).toBeNull()
})

test('behavior: client default block tag', async () => {
  const pendingClient = createPublicClient({
    chain: foundry,
    experimental_blockTag: 'pending',
    transport: http(client.transport.url),
  })

  expect(await getBlockAccessList(pendingClient)).toBeNull()
})

test('behavior: block without an access list', async () => {
  expect(await getBlockAccessList(client, { blockNumber: 0n })).toBeNull()
})
