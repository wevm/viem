import { expect, test } from 'vitest'
import {
  mockClientPublicActionsL2,
  zksyncClientLocalNode,
} from '~test/zksync.js'

import { getL1BatchDetails } from './getL1BatchDetails.js'

const client = { ...zksyncClientLocalNode }

mockClientPublicActionsL2(client)

test('default', async () => {
  const details = await getL1BatchDetails(client, { number: 0 })
  expect(details).toMatchInlineSnapshot(`
    {
      "baseSystemContractsHashes": {
        "bootloader": "0x010008bb22aea1e22373cb8d807b15c67eedd65523e9cba4cc556adfa504f7b8",
        "default_aa": "0x01000563a7f32f1d97b4697f3bc996132433314b9b17351a7f7cd6073f618569",
      },
      "commitTxHash": "0x33143afba6c91f77d18b0d7a50248e6255461ec0e0cd80a06d3bd86f2686768c",
      "committedAt": 2023-02-14T14:30:03.759Z,
      "l1GasPrice": 0,
      "l1TxCount": 0,
      "l2FairGasPrice": 0,
      "l2TxCount": 0,
      "number": 0,
      "proveTxHash": "0x424cdbfb877178a909fbbe6dca6ef131a752e6c91c8b24470d919e30c06e3692",
      "provenAt": 2023-02-14T20:58:59.848Z,
      "status": "verified",
      "timestamp": 0,
    }
  `)
})

test('null result', async () => {
  const client = { ...zksyncClientLocalNode }
  client.request = (async () => null) as typeof client.request

  expect(await getL1BatchDetails(client, { number: 4_000_000_000 })).toBeNull()
})
