import { Instance, Pool } from 'prool'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { accounts } from '~test/constants.js'
import { foundry } from '../../chains/index.js'
import { createPublicClient } from '../../clients/createPublicClient.js'
import { createTestClient } from '../../clients/createTestClient.js'
import { publicActions } from '../../clients/decorators/public.js'
import { walletActions } from '../../clients/decorators/wallet.js'
import { http } from '../../clients/transports/http.js'
import { parseEther } from '../../utils/unit/parseEther.js'
import { getBlockAccessList } from './getBlockAccessList.js'

// The shared harness runs Prague; block access lists need Amsterdam.
const pool = Pool.define({
  instance: Instance.anvil({ hardfork: 'Amsterdam' as never }),
})
const createClient = (url: string) =>
  createTestClient({ chain: foundry, mode: 'anvil', transport: http(url) })
    .extend(publicActions)
    .extend(walletActions)
let client: ReturnType<typeof createClient>
let receipt: Awaited<ReturnType<typeof client.waitForTransactionReceipt>>

beforeAll(async () => {
  client = createClient((await pool.start(1)).url)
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

  expect(
    blockAccessList!.filter(
      (account) =>
        account.balanceChanges.length > 0 || account.nonceChanges.length > 0,
    ),
  ).toMatchInlineSnapshot(`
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
