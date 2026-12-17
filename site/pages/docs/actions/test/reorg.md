---
description: Replaces the latest blocks with new blocks, optionally containing the given transactions.
---

# reorg

Replaces the latest blocks with new blocks, optionally containing the given transactions. The chain keeps its height, so this simulates a chain reorganization.

Only supported by Anvil.

## Usage

:::code-group

```ts [example.ts]
import { testClient } from './client'

await testClient.reorg({ depth: 2 }) // [!code focus]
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

### depth

- **Type:** `number`

The number of blocks to replace, counted back from the latest block.

```ts
await testClient.reorg({
  depth: 2, // [!code focus]
})
```

### transactions (optional)

- **Type:** `{ block: number; transaction: Hex | TransactionRequest }[]`

Transactions to include in the replacement blocks. `block` is the index of the replacement block, from `0` to `depth - 1`. `transaction` is a serialized signed transaction ([`Hex`](/docs/glossary/types#hex)), or a [`TransactionRequest`](/docs/glossary/types#transactionrequest) sent from an unlocked account.

Replacement blocks without transactions are empty. Transactions from the replaced blocks are dropped, not returned to the mempool.

```ts
await testClient.reorg({
  depth: 2,
  transactions: [ // [!code focus:11]
    {
      block: 0,
      transaction: {
        from: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        to: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
        value: 1000000000000000000n,
      },
    },
    { block: 1, transaction: '0x02f8...' },
  ],
})
```
