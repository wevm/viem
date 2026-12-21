---
description: Returns the implementation address of an EIP-1967 proxy.
---

# getImplementation

Returns the implementation address of an [EIP-1967](https://eips.ethereum.org/EIPS/eip-1967) proxy, read from its logic contract storage slot (`bytes32(uint256(keccak256('eip1967.proxy.implementation')) - 1)`).

This covers proxies that store their implementation in the EIP-1967 slot, such as OpenZeppelin's `ERC1967Proxy`, `TransparentUpgradeableProxy` and UUPS proxies.

## Usage

:::code-group

```ts [example.ts]
import { publicClient } from './client'

const implementation = await publicClient.getImplementation({
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
})
// @log: '0x9aEb8aAA1cA38634Aa8C0c8933E7fB4D61091327'
```

```ts [client.ts]
import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const publicClient = createPublicClient({
  chain: mainnet,
  transport: http()
})
```

:::

### Standalone Action

```ts
import { getImplementation } from 'viem/actions'
import { publicClient } from './client'

const implementation = await getImplementation(publicClient, {
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
})
```

## Return Value

[`Address`](/docs/glossary/types#address)` | undefined`

The checksummed implementation address, or `undefined` if the logic slot is empty. The slot is empty for contracts that are not EIP-1967 proxies, and for beacon proxies, which store a beacon address in a separate slot instead.

## Parameters

### address

- **Type:** [`Address`](/docs/glossary/types#address)

The proxy address.

```ts
const implementation = await publicClient.getImplementation({
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2', // [!code focus]
})
```

### blockHash (optional)

- **Type:** [`Hash`](/docs/glossary/types#hash)

The block hash to read the implementation at. Implements [EIP-1898](https://eips.ethereum.org/EIPS/eip-1898).

```ts
const implementation = await publicClient.getImplementation({
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
  blockHash: '0xf5e1d15a3e380006bd271e73c8eeed75fafc3ae6942b16f63c21361079bba709', // [!code focus]
})
```

### blockNumber (optional)

- **Type:** `bigint`

The block number to read the implementation at.

```ts
const implementation = await publicClient.getImplementation({
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
  blockNumber: 21000000n, // [!code focus]
})
```

### blockTag (optional)

- **Type:** `'latest' | 'earliest' | 'pending' | 'safe' | 'finalized'`
- **Default:** `'latest'`

The block tag to read the implementation at.

```ts
const implementation = await publicClient.getImplementation({
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
  blockTag: 'safe', // [!code focus]
})
```

### requireCanonical (optional)

- **Type:** `boolean`

Whether or not to throw an error if the block is not in the canonical chain. Only allowed in conjunction with `blockHash`. Implements [EIP-1898](https://eips.ethereum.org/EIPS/eip-1898).

```ts
const implementation = await publicClient.getImplementation({
  address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
  blockHash: '0xf5e1d15a3e380006bd271e73c8eeed75fafc3ae6942b16f63c21361079bba709',
  requireCanonical: true, // [!code focus]
})
```

## JSON-RPC Method

[`eth_getStorageAt`](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getstorageat)
