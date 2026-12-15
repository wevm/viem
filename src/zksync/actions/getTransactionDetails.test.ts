import { expect, test } from 'vitest'
import {
  mockClientPublicActionsL2,
  zksyncClientLocalNode,
} from '~test/zksync.js'
import { getTransactionDetails } from './getTransactionDetails.js'

const client = { ...zksyncClientLocalNode }

mockClientPublicActionsL2(client)

test('default', async () => {
  const details = await getTransactionDetails(client, {
    txHash:
      '0xcf89f4076eae08127daa1b2b9bab94a910d232b4a78b116554f7b29af19e35a4',
  })
  expect(details).toMatchInlineSnapshot(`
    {
      "ethCommitTxHash": "0x33143afba6c91f77d18b0d7a50248e6255461ec0e0cd80a06d3bd86f2686768c",
      "ethPrecommitTxHash": null,
      "fee": 10n,
      "gasPerPubdata": 50000n,
      "initiatorAddress": "0x000000000000000000000000000000000000800b",
      "isL1Originated": true,
      "receivedAt": 2024-04-18T10:36:57.435Z,
      "status": "validated",
    }
  `)
})

test('null result', async () => {
  const client = { ...zksyncClientLocalNode }
  client.request = (async () => null) as typeof client.request

  expect(
    await getTransactionDetails(client, {
      txHash:
        '0x0000000000000000000000000000000000000000000000000000000000000001',
    }),
  ).toBeNull()
})
