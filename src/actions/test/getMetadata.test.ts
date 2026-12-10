import { createTestClient, http } from 'viem'
import { getMetadata, mine, reset } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet, anvilZksync } from '~test/anvil.js'

test('default', async () => {
  const client = anvilMainnet.getClient()

  const {
    clientVersion: _clientVersion,
    instanceId,
    latestBlockHash: _latestBlockHash,
    latestBlockNumber,
    ...metadata
  } = await getMetadata(client)
  await mine(client, { blocks: 1 })
  const mined = await getMetadata(client)
  await reset(client, { blockNumber: anvilMainnet.forkBlockNumber })
  const afterReset = await getMetadata(client)

  expect(mined.instanceId === instanceId).toMatchInlineSnapshot('true')
  expect(mined.latestBlockNumber - latestBlockNumber).toMatchInlineSnapshot(
    '1n',
  )
  expect(afterReset.instanceId === instanceId).toMatchInlineSnapshot('false')
  expect(metadata).toMatchInlineSnapshot(`
    {
      "chainId": 1,
      "forkedNetwork": {
        "chainId": 1,
        "forkBlockHash": "0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d",
        "forkBlockNumber": 22263623n,
      },
    }
  `)
})

test('behavior: not a fork (hardhat mode)', async () => {
  const client = createTestClient({
    mode: 'hardhat',
    transport: http(anvilZksync.rpcUrl.http),
  })

  const {
    clientVersion: _clientVersion,
    instanceId: _instanceId,
    latestBlockHash: _latestBlockHash,
    latestBlockNumber: _latestBlockNumber,
    ...metadata
  } = await getMetadata(client)

  expect(metadata).toMatchInlineSnapshot(`
    {
      "chainId": 324,
    }
  `)
})
