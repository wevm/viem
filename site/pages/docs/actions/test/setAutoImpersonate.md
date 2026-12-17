---
description: Enables or disables impersonation of every account.
---

# setAutoImpersonate

Enables or disables impersonation of every account. While enabled, you can send transactions from any account without its private key or a call to [`impersonateAccount`](/docs/actions/test/impersonateAccount).

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.setAutoImpersonate(true) // [!code focus]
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

### enabled

- **Type:** `boolean`

Whether to impersonate every account.

```ts
await testClient.setAutoImpersonate(false) // [!code focus]
```
