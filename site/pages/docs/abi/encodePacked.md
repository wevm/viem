---
description: Generates ABI packed encoded data.
---

# encodePacked

Generates [ABI non-standard packed encoded data](https://docs.soliditylang.org/en/v0.8.18/abi-spec#non-standard-packed-mode) from Solidity types and their corresponding values.

## Import

```ts
import { encodePacked } from 'viem'
```

## Usage

```ts
import { encodePacked } from 'viem'

const encodedData = encodePacked(
  ['address', 'string', 'bytes16[]'],
  [
    '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
    'hello world',
    ['0xdeadbeefdeadbeefdeadbeefdeadbeef', '0xcafebabecafebabecafebabecafebabe'],
  ],
)
// @log: '0xd8da6bf26964af9d7eed9e03e53415d37aa9604568656c6c6f20776f726c64deadbeefdeadbeefdeadbeefdeadbeef00000000000000000000000000000000cafebabecafebabecafebabecafebabe00000000000000000000000000000000'
```

Unlike [standard ABI encoding](/docs/abi/encodeAbiParameters), packed encoding concatenates values without dynamic length prefixes. Fixed-size byte values in arrays are right-padded to 32 bytes, as shown above.

### Fixed-Size Arrays

The number of elements must match the declared array length. Integer elements in arrays are padded to 32 bytes each.

```ts
import { encodePacked } from 'viem'

const encodedData = encodePacked(['uint8[2]'], [[1, 2]])
// @log: '0x00000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000002'
```

## Return Value

[`Hex`](/docs/glossary/types#hex)

The encoded packed data.

## Parameters

### types

- **Type:** `readonly PackedAbiType[] | readonly unknown[]`

The ABI type strings, in the order in which their values are encoded.

```ts twoslash
import { encodePacked } from 'viem'
// ---cut---
const encodedData = encodePacked(
  ['uint16', 'bool'], // [!code focus]
  [258, true],
)
```

### values

- **Type:** `EncodePackedValues<packedAbiTypes>`

The primitive values corresponding to the ABI types in `types`. Viem infers the value types from the supplied ABI types when they are known statically. The `types` and `values` arrays must have the same length.

```ts twoslash
import { encodePacked } from 'viem'
// ---cut---
const encodedData = encodePacked(
  ['bytes2[1]'],
  [['0x1234']], // [!code focus]
)
```
