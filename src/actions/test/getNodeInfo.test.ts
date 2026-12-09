import { getNodeInfo } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet, anvilZksync } from '~test/anvil.js'

test('default', async () => {
  const client = anvilMainnet.getClient()

  const {
    currentBlockHash: _currentBlockHash,
    currentBlockNumber,
    currentBlockTimestamp: _currentBlockTimestamp,
    environment: { baseFee, gasPrice, ...environment },
    forkConfig: { forkUrl: _forkUrl, ...forkConfig },
    ...nodeInfo
  } = await getNodeInfo(client)

  expect(currentBlockNumber >= anvilMainnet.forkBlockNumber).toBe(true)
  expect(gasPrice > baseFee).toBe(true)
  expect({ ...nodeInfo, environment, forkConfig }).toMatchInlineSnapshot(`
    {
      "environment": {
        "chainId": 1,
        "gasLimit": 35964845n,
      },
      "forkConfig": {
        "forkBlockNumber": 22263623n,
        "forkRetryBackoff": 1000,
      },
      "hardFork": "Prague",
      "network": "ethereum",
      "transactionOrder": "fees",
    }
  `)
})

test('behavior: not a fork', async () => {
  const client = anvilZksync.getClient()

  const {
    currentBlockHash: _currentBlockHash,
    currentBlockNumber: _currentBlockNumber,
    currentBlockTimestamp: _currentBlockTimestamp,
    environment: { baseFee: _baseFee, gasPrice: _gasPrice, ...environment },
    ...nodeInfo
  } = await getNodeInfo(client)

  expect({ ...nodeInfo, environment }).toMatchInlineSnapshot(`
    {
      "environment": {
        "chainId": 324,
        "gasLimit": 30000000n,
      },
      "forkConfig": {},
      "hardFork": "Prague",
      "network": "ethereum",
      "transactionOrder": "fees",
    }
  `)
})
