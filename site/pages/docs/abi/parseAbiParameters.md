---
description: Parses human-readable ABI parameters into ABI parameters.
---

# parseAbiParameters

Parses human-readable ABI parameters into [`AbiParameter`s](/docs/glossary/types#abiparameter). Re-exported from [ABIType](https://abitype.dev/api/human#parseabiparameters-1).

## Import

```ts
import { parseAbiParameters } from 'viem'
```

## Usage

```ts
import { parseAbiParameters } from 'viem'

const abiParameters = parseAbiParameters(
  'address from, address to, uint256 amount',
)
// [
//   { type: 'address', name: 'from' },
//   { type: 'address', name: 'to' },
//   { type: 'uint256', name: 'amount' },
// ]
```

## Return Value

`ParseAbiParameters<params>`

An array of parsed ABI parameters, with types inferred from the input.

## Parameters

### params

- **Type:** `string | readonly string[]`

A comma-separated list of human-readable ABI parameters, or an array of parameter lists and any required struct declarations.

```ts twoslash
import { parseAbiParameters } from 'viem'
// ---cut---
const abiParameters = parseAbiParameters([
  'Baz bar',
  'uint256 amount',
  'struct Baz { string name; }', // [!code focus]
] as const)
```
