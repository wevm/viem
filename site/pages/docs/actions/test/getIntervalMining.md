---
description: Returns the mining interval in seconds on Anvil.
---

# getIntervalMining

Returns the interval configured by [`setIntervalMining`](/docs/actions/test/setIntervalMining). Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.setIntervalMining({ interval: 5 })
const interval = await testClient.getIntervalMining() // [!code focus]
// @log: 5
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

### Standalone Action

```ts
import { getIntervalMining } from 'viem/actions'
import { testClient } from './client'

const interval = await getIntervalMining(testClient)
```

## Return Value

`number | null`

The fixed mining interval in whole seconds, or `null` unless the node mines only on an interval (automine, manual, and mixed mining return `null`).
