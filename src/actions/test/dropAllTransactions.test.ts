import { parseEther } from 'viem'
import {
  dropAllTransactions,
  getTransactionCount,
  getTxpoolStatus,
  sendTransaction,
} from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  await sendTransaction(client, {
    account: accounts[0].address,
    to: accounts[1].address,
    value: parseEther('1'),
  })
  await sendTransaction(client, {
    account: accounts[2].address,
    to: accounts[3].address,
    value: parseEther('1'),
  })
  const nonce = await getTransactionCount(client, {
    address: accounts[4].address,
  })
  await sendTransaction(client, {
    account: accounts[4].address,
    to: accounts[5].address,
    value: parseEther('1'),
    nonce: nonce + 5,
  })
  const before = await getTxpoolStatus(client)

  await dropAllTransactions(client)

  expect({
    before,
    after: await getTxpoolStatus(client),
  }).toMatchInlineSnapshot(`
    {
      "after": {
        "pending": 0,
        "queued": 0,
      },
      "before": {
        "pending": 2,
        "queued": 1,
      },
    }
  `)
})
