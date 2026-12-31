---
description: Returns the 4-byte function selector for a given function definition.
---

# toFunctionSelector

Returns the 4-byte function selector for a given function definition.

The selector is the first four bytes of the Keccak-256 hash of the canonical function signature (the function name followed by its input types in parentheses, separated by commas). Parameter names, return types, and state mutability are not part of the signature.

## Import

```ts
import { toFunctionSelector } from 'viem'
```

## Usage

```ts twoslash
import { toFunctionSelector } from 'viem'

const selector_1 = toFunctionSelector('function ownerOf(uint256 tokenId)')
// @log: 0x6352211e

const selector_2 = toFunctionSelector('ownerOf(uint256)')
// @log: 0x6352211e

// The uint alias and return types do not change the selector.
const selector_3 = toFunctionSelector('function ownerOf(uint tokenId) view returns (address)')
// @log: 0x6352211e

// or from an `AbiFunction` on your contract ABI
const selector_4 = toFunctionSelector({
  name: 'ownerOf',
  type: 'function',
  inputs: [{ name: 'tokenId', type: 'uint256' }],
  outputs: [{ name: '', type: 'address' }],
  stateMutability: 'view',
})
// @log: 0x6352211e
```

## Return Value

[`Hex`](/docs/glossary/types#hex)

The 4-byte function selector as a hex value.

## Parameters

### fn

- **Type:** `string |`[`AbiFunction`](https://abitype.dev/api/types#abifunction)

The function definition to generate a selector for, either a signature string or an ABI function item.

```ts twoslash
import { toFunctionSelector } from 'viem'
// ---cut---
const selector = toFunctionSelector('ownerOf(uint256)') // [!code focus]
```
