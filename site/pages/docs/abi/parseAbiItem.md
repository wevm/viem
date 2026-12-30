---
description: Parses human-readable ABI item (e.g. error, event, function) into ABI item.
---

# parseAbiItem

Parses human-readable ABI item (e.g. error, event, function) into ABI item. Re-exported from [ABIType](https://abitype.dev/api/human#parseabiitem-1).

## Import

```ts
import { parseAbiItem } from 'viem'
```

## Usage

```ts
import { parseAbiItem } from 'viem'

const abiItem = parseAbiItem(
  'function balanceOf(address owner) view returns (uint256)',
)
// {
//   name: 'balanceOf',
//   type: 'function',
//   stateMutability: 'view',
//   inputs: [{ type: 'address', name: 'owner' }],
//   outputs: [{ type: 'uint256' }],
// }
```

## Return Value

`ParseAbiItem<signature>`

The parsed ABI item, with its type inferred from the signature.

## Parameters

### signature

- **Type:** `string | readonly string[]`

A human-readable ABI item signature, or an array containing the signature and any required struct declarations.

```ts twoslash
import { parseAbiItem } from 'viem'
// ---cut---
const abiItem = parseAbiItem([
  'function foo(Baz bar) view returns (string)',
  'struct Baz { string name; }', // [!code focus]
] as const)
```
