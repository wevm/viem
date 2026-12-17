---
description: Increases the balance of an account.
---

# addBalance

Increases the balance of an account by the given amount. Unlike [`setBalance`](/docs/actions/test/setBalance), it keeps the existing balance. The result is capped at the maximum `uint256`.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { parseEther } from 'viem'
import { testClient } from './client'

await testClient.addBalance({ // [!code focus:4]
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  value: parseEther('1'),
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

The address of the target account.

```ts
await testClient.addBalance({
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC', // [!code focus]
  value: parseEther('1'),
})
```

### value

- **Type:** `bigint`

The amount (in wei) to add to the balance.

```ts
await testClient.addBalance({
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  value: parseEther('1'), // [!code focus]
})
```
