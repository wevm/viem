---
description: Sets the chain ID of the node.
---

# setChainId

Sets the chain ID of the node.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.setChainId({ // [!code focus:3]
  chainId: 1337,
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

### chainId

- **Type:** `number`

The chain ID.

```ts
await testClient.setChainId({
  chainId: 1337, // [!code focus]
})
```

## Notes

- The `chain` of a Viem client is not updated. Use a client whose `chain` has the new ID to sign transactions for the node.
