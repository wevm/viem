---
description: Returns metadata about the node, including its instance identifier and forked network.
---

# getMetadata

Returns metadata about the node, including its instance identifier and forked network.

Only supported by Anvil and Hardhat.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

const metadata = await testClient.getMetadata() // [!code focus]
// @log: {
// @log:   chainId: 1,
// @log:   clientVersion: 'anvil/v1.8.7',
// @log:   forkedNetwork: {
// @log:     chainId: 1,
// @log:     forkBlockHash: '0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d',
// @log:     forkBlockNumber: 22263623n,
// @log:   },
// @log:   instanceId: '0x79dfb52883a73945da19e48fb1056ee9ac43f7ab9426d1ffcad81e9571ec3bd0',
// @log:   latestBlockHash: '0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d',
// @log:   latestBlockNumber: 22263623n,
// @log: }
```

```ts [client.ts]
import { createTestClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const testClient = createTestClient({
  chain: mainnet,
  mode: 'anvil',
  transport: http(), 
})
```

:::

## Return Value

`GetMetadataReturnType`

The chain ID, client version, and latest block of the node. `instanceId` changes when the node restarts or resets, and `forkedNetwork` is omitted when the node is not a fork.
