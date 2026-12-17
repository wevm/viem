---
description: Returns the EIP-7928 block access list of a block.
---

# getBlockAccessList

Returns the [EIP-7928](https://eips.ethereum.org/EIPS/eip-7928) block access list of a block: every account accessed in the block, with its storage reads and its post-state (storage, balance, nonce and code) changes.

Block access lists are available from the Amsterdam (Glamsterdam) network upgrade onward.

## Usage

:::code-group

```ts [example.ts]
import { publicClient } from './client'

const blockAccessList = await publicClient.getBlockAccessList()
// @log: [
// @log:   {
// @log:     address: '0x3826539cbd8d68dcf119e80b994557b4278cec9f',
// @log:     storageChanges: [],
// @log:     storageReads: [],
// @log:     balanceChanges: [
// @log:       { index: 1, value: 24899604011841791683880n },
// @log:       ...
// @log:     ],
// @log:     nonceChanges: [],
// @log:     codeChanges: [],
// @log:   },
// @log:   ...
// @log: ]
```

```ts [client.ts] filename="client.ts"
import { createPublicClient, http } from 'viem'
import { sepolia } from 'viem/chains'

export const publicClient = createPublicClient({
  chain: sepolia,
  transport: http()
})
```

:::

### Block Access Indices

Every change carries the `index` of the block access that produced it:

- `0`: pre-execution system operations (for example [EIP-2935](https://eips.ethereum.org/EIPS/eip-2935) and [EIP-4788](https://eips.ethereum.org/EIPS/eip-4788) calls).
- `1` to `n`: the transactions of the block, in order.
- `n + 1`: post-execution operations (withdrawals and requests).

Change `value`s are post-states: the value of the slot, balance or nonce after that access.

## Returns

[`BlockAccessList`](/docs/glossary/types#blockaccesslist)` | null`

The block access list, or `null` if the block is unknown or `blockTag: 'pending'` is requested.

For blocks before the Amsterdam fork, nodes return a `ResourceNotFoundRpcError`.

## Parameters

### blockHash (optional)

- **Type:** [`Hash`](/docs/glossary/types#hash)

Block access list of the block with the given hash.

```ts
const blockAccessList = await publicClient.getBlockAccessList({
  blockHash: '0x0d3a5ab7bd993f4c5bec56903e22e6040d2972c6f98c3b3439ec68096a778a0f' // [!code focus]
})
```

### blockNumber (optional)

- **Type:** `bigint`

Block access list of the block with the given number.

```ts
const blockAccessList = await publicClient.getBlockAccessList({
  blockNumber: 12325690n // [!code focus]
})
```

### blockTag (optional)

- **Type:** `'latest' | 'earliest' | 'pending' | 'safe' | 'finalized'`
- **Default:** `'latest'`

Block access list of the block with the given tag.

```ts
const blockAccessList = await publicClient.getBlockAccessList({
  blockTag: 'finalized' // [!code focus]
})
```

## JSON-RPC Method

- Calls [`eth_getBlockAccessList`](https://github.com/ethereum/execution-apis/blob/main/src/eth/block.yaml).
