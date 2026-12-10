import { parseEther } from 'viem'
import {
  getTransactionCount,
  getTxpoolContent,
  removePoolTransactions,
  sendTransaction,
} from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const nonce = await getTransactionCount(client, {
    address: accounts[0].address,
  })
  await sendTransaction(client, {
    account: accounts[0].address,
    to: accounts[1].address,
    value: parseEther('1'),
  })
  await sendTransaction(client, {
    account: accounts[0].address,
    to: accounts[1].address,
    value: parseEther('1'),
    nonce: nonce + 5,
  })
  await sendTransaction(client, {
    account: accounts[2].address,
    to: accounts[3].address,
    value: parseEther('1'),
  })
  const senders = async () => {
    const { pending, queued } = await getTxpoolContent(client)
    return { pending: Object.keys(pending), queued: Object.keys(queued) }
  }
  const before = await senders()

  await removePoolTransactions(client, { address: accounts[0].address })

  expect({ before, after: await senders() }).toMatchInlineSnapshot(`
    {
      "after": {
        "pending": [
          "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
        ],
        "queued": [],
      },
      "before": {
        "pending": [
          "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
          "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        ],
        "queued": [
          "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        ],
      },
    }
  `)
})
