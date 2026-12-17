import { parseEther } from 'viem'
import {
  getBlockNumber,
  getTransaction,
  getTxpoolStatus,
  mine,
  rollback,
  sendTransaction,
} from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const hash = await sendTransaction(client, {
    account: accounts[0].address,
    to: accounts[1].address,
    value: parseEther('1'),
  })
  await mine(client, { blocks: 1 })
  const head = await getBlockNumber(client, { cacheTime: 0 })

  await rollback(client)
  const afterDefault = await getBlockNumber(client, { cacheTime: 0 })
  await mine(client, { blocks: 3 })
  await rollback(client, { depth: 2 })
  const afterDepth = await getBlockNumber(client, { cacheTime: 0 })

  expect({
    default: head - afterDefault,
    depth: afterDefault + 3n - afterDepth,
    transaction: await getTransaction(client, { hash }).catch(
      (error) => error.name,
    ),
    txpool: await getTxpoolStatus(client),
  }).toMatchInlineSnapshot(`
    {
      "default": 1n,
      "depth": 2n,
      "transaction": "TransactionNotFoundError",
      "txpool": {
        "pending": 0,
        "queued": 0,
      },
    }
  `)
})
