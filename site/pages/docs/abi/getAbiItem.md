---
description: Retrieves an item from the ABI array.
---

# getAbiItem

Retrieves an item from the ABI by name, function selector, or event selector.

## Import

```ts
import { getAbiItem } from 'viem'
```

## Usage

```ts
import { type Abi, getAbiItem } from 'viem'

const abi = [
  {
    type: 'function',
    name: 'balanceOf',
    inputs: [{ name: 'owner', type: 'address' }],
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'event',
    name: 'Updated',
    inputs: [{ name: 'value', type: 'uint256', indexed: false }],
  },
] as const satisfies Abi

const abiItem = getAbiItem({
  abi,
  name: 'Updated',
})
// {
//   type: 'event',
//   name: 'Updated',
//   inputs: [{ name: 'value', type: 'uint256', indexed: false }],
// }
```

## Return Value

`GetAbiItemReturnType<abi, name, args>`

The matching ABI item, with its type inferred from the ABI and arguments. Returns `undefined` if no item matches the name or selector.

## Parameters

### abi

- **Type:** [`Abi`](/docs/glossary/types#abi)

The contract's ABI.

```ts twoslash
import { getAbiItem, parseAbi } from 'viem'
// ---cut---
const abiItem = getAbiItem({
  abi: parseAbi(['function totalSupply() view returns (uint256)']), // [!code focus]
  name: 'totalSupply',
})
```

### args (optional)

- **Type:** `AbiItemArgs<abi, name>`
- **Default:** `[]`

Optional arguments to help distinguish overloaded ABI items with the same name.

```ts twoslash
import { getAbiItem, parseAbi } from 'viem'

const abi = parseAbi([
  'function setValue(uint256 value)',
  'function setValue(bool value)',
])
// ---cut---
const abiItem = getAbiItem({
  abi,
  name: 'setValue',
  args: [true], // [!code focus]
})
// The overload that accepts a bool.
```

If none of the overloads match the arguments, the function falls back to the first item with the requested name. This function is not an argument validation utility.

### name

- **Type:** `AbiItemName<abi> | Hex`

The name of the ABI item to retrieve.

```ts twoslash
import { getAbiItem, parseAbi } from 'viem'

const abi = parseAbi(['function balanceOf(address owner) view returns (uint256)'])
// ---cut---
const abiItem = getAbiItem({
  abi,
  name: 'balanceOf', // [!code focus]
})
```

You can also provide a 4-byte function selector:

```ts twoslash
import { getAbiItem, parseAbi } from 'viem'

const abi = parseAbi(['function balanceOf(address owner) view returns (uint256)'])
// ---cut---
const abiItem = getAbiItem({
  abi,
  name: '0x70a08231', // [!code focus]
})
```

For events, pass the full 32-byte event selector, for example using [`toEventSelector`](/docs/utilities/toEventSelector):

```ts twoslash
import { getAbiItem, parseAbi, toEventSelector } from 'viem'

const abi = parseAbi(['event Updated(uint256 value)'])
// ---cut---
const abiItem = getAbiItem({
  abi,
  name: toEventSelector('Updated(uint256)'), // [!code focus]
})
```

When the ABI is not known at compile time, a name that is not present in the ABI returns `undefined`:

```ts twoslash
import { type Abi, getAbiItem, parseAbi } from 'viem'

const abi: Abi = parseAbi(['function totalSupply() view returns (uint256)'])
// ---cut---
const abiItem = getAbiItem({
  abi,
  name: 'balanceOf', // [!code focus]
})
// undefined
```
