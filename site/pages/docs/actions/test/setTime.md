---
description: Sets the node's clock to the given timestamp.
---

# setTime

Sets the node's clock to the given timestamp. Following blocks continue from it.

Only supported by Anvil. Unlike [`setNextBlockTimestamp`](/docs/actions/test/setNextBlockTimestamp), the timestamp can be earlier than the latest block's timestamp.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'
 
await testClient.setTime({ // [!code focus:3]
  timestamp: 1671744314n
})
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

## Parameters

### timestamp

- **Type:** `bigint`

The timestamp to set the clock to, in seconds.

```ts
await testClient.setTime({
  timestamp: 1671744314n // [!code focus]
})
```

## Notes

- The clock keeps advancing in real time after the call, so later blocks can be stamped a few seconds after `timestamp`.
