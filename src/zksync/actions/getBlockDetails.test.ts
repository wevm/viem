import { expect, test } from 'vitest'
import {
  mockClientPublicActionsL2,
  zksyncClientLocalNode,
} from '~test/zksync.js'
import { getBlockDetails } from './getBlockDetails.js'

const client = { ...zksyncClientLocalNode }

mockClientPublicActionsL2(client)

test('default', async () => {
  const details = await getBlockDetails(client, { number: 0 })
  expect(details).toMatchInlineSnapshot(`
    {
      "baseSystemContractsHashes": {
        "bootloader": "0x010008bb22aea1e22373cb8d807b15c67eedd65523e9cba4cc556adfa504f7b8",
        "default_aa": "0x010008bb22aea1e22373cb8d807b15c67eedd65523e9cba4cc556adfa504f7b8",
      },
      "commitTxHash": "0x33143afba6c91f77d18b0d7a50248e6255461ec0e0cd80a06d3bd86f2686768c",
      "committedAt": 2023-02-14T14:30:03.759Z,
      "l1BatchNumber": 0,
      "l1TxCount": 2,
      "l2TxCount": 3,
      "number": 0,
      "operatorAddress": "0xde03a0b5963f75f1c8485b355ff6d30f3093bde7",
      "protocolVersion": "Version19",
      "status": "verified",
      "timestamp": 1713435780,
    }
  `)
})

test('null result', async () => {
  const client = { ...zksyncClientLocalNode }
  client.request = (async () => null) as typeof client.request

  expect(await getBlockDetails(client, { number: 9_999_999_999 })).toBeNull()
})
