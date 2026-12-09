---
description: Sets the ERC-20 allowance an owner grants to a spender.
---

# setErc20Allowance

Sets the ERC-20 allowance an owner grants to a spender.

Only supported by Anvil. The node finds the token's allowance storage slot and overwrites it, so tokens with nonstandard allowance accounting may fail.

## Usage

:::code-group

```ts [example.ts]
import { parseUnits } from 'viem'
import { testClient } from './client'
 
await testClient.setErc20Allowance({ // [!code focus:6]
  amount: parseUnits('100', 6),
  owner: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  spender: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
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

### amount

- **Type:** `bigint`

The allowance to set, in the token's smallest unit.

```ts
await testClient.setErc20Allowance({
  amount: 100000000n, // [!code focus]
  owner: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  spender: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
})
```

### owner

- **Type:** [`Address`](/docs/glossary/types#address)

The address of the token owner.

```ts
await testClient.setErc20Allowance({
  amount: parseUnits('100', 6),
  owner: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC', // [!code focus]
  spender: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
})
```

### spender

- **Type:** [`Address`](/docs/glossary/types#address)

The address allowed to spend the owner's tokens.

```ts
await testClient.setErc20Allowance({
  amount: parseUnits('100', 6),
  owner: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  spender: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8', // [!code focus]
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
})
```

### token

- **Type:** [`Address`](/docs/glossary/types#address)

The address of the ERC-20 token.

```ts
await testClient.setErc20Allowance({
  amount: parseUnits('100', 6),
  owner: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  spender: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // [!code focus]
})
```
