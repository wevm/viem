---
description: Removes all transactions sent by an account from the mempool.
---

# removePoolTransactions

Removes all transactions sent by an account from the mempool.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.removePoolTransactions({ // [!code focus:3]
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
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

### address

- **Type:** [`Address`](/docs/glossary/types#address)

The address whose transactions to remove.

```ts
await testClient.removePoolTransactions({
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC', // [!code focus]
})
```
