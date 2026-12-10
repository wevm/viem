---
description: Removes all transactions from the mempool.
---

# dropAllTransactions

Removes all transactions from the mempool. Use [`dropTransaction`](/docs/actions/test/dropTransaction) to remove a single transaction.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.dropAllTransactions() // [!code focus]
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
