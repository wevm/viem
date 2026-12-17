---
description: Removes blocks from the head of the chain.
---

# rollback

Removes blocks from the head of the chain. Their transactions are dropped, not returned to the mempool.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.rollback({ // [!code focus:3]
  depth: 2,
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

### depth (optional)

- **Type:** `number`
- **Default:** `1`

The number of blocks to remove from the head of the chain.

```ts
await testClient.rollback({
  depth: 2, // [!code focus]
})
```
