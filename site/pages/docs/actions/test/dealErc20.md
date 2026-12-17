---
description: Sets the ERC-20 token balance of an account.
---

# dealErc20

Sets the ERC-20 token balance of an account.

Only supported by Anvil. The node finds the token's balance storage slot and overwrites it, so tokens with nonstandard balance accounting (such as rebasing tokens) may fail.

## Usage

:::code-group

```ts [example.ts]
import { parseUnits } from 'viem'
import { testClient } from './client'
 
await testClient.dealErc20({ // [!code focus:5]
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  amount: parseUnits('100', 6),
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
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
await testClient.dealErc20({
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC', // [!code focus]
  amount: parseUnits('100', 6),
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
})
```

### amount

- **Type:** `bigint`

The token balance to set, in the token's smallest unit.

```ts
await testClient.dealErc20({
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  amount: 100000000n, // [!code focus]
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
})
```

### token

- **Type:** [`Address`](/docs/glossary/types#address)

The address of the ERC-20 token.

```ts
await testClient.dealErc20({
  address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  amount: parseUnits('100', 6),
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // [!code focus]
})
```
