---
description: Returns the configuration of the node, including its fork configuration.
---

# getNodeInfo

Returns the configuration of the node, including its fork configuration.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

const nodeInfo = await testClient.getNodeInfo() // [!code focus]
// @log: {
// @log:   currentBlockHash: '0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d',
// @log:   currentBlockNumber: 22263623n,
// @log:   currentBlockTimestamp: 1744590299n,
// @log:   environment: {
// @log:     baseFee: 618836874n,
// @log:     chainId: 1,
// @log:     gasLimit: 35964845n,
// @log:     gasPrice: 1618836874n,
// @log:   },
// @log:   forkConfig: {
// @log:     forkBlockNumber: 22263623n,
// @log:     forkRetryBackoff: 1000,
// @log:     forkUrl: 'https://ethereum.reth.rs/rpc',
// @log:   },
// @log:   hardFork: 'Cancun',
// @log:   network: 'ethereum',
// @log:   transactionOrder: 'fees',
// @log: }
```

```ts [client.ts]
import { createTestClient, http } from 'viem'
import { foundry } from 'viem/chains'

export const testClient = createTestClient({
  chain: foundry,
  mode: 'anvil',
  transport: http(), 
})
```

:::

## Return Value

`GetNodeInfoReturnType`

The current block, block environment, hardfork, and transaction ordering of the node. `forkConfig` is empty when the node is not a fork, and `network` is omitted when the node does not report it.
