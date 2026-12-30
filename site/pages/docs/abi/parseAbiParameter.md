---
description: Parses human-readable ABI parameter into ABI parameter.
---

# parseAbiParameter

Parses human-readable ABI parameter into [`AbiParameter`](/docs/glossary/types#abiparameter). Re-exported from [ABIType](https://abitype.dev/api/human#parseabiparameter-1).

## Import

```ts
import { parseAbiParameter } from 'viem'
```

## Usage

```ts
import { parseAbiParameter } from 'viem'

const abiParameter = parseAbiParameter('address from')
// { type: 'address', name: 'from' }
```

## Return Value

`ParseAbiParameter<param>`

The parsed ABI parameter, with its type inferred from the input.

## Parameters

### param

- **Type:** `string | readonly string[]`

A human-readable ABI parameter, or an array containing the parameter and any required struct declarations.

```ts twoslash
import { parseAbiParameter } from 'viem'
// ---cut---
const abiParameter = parseAbiParameter([
  'Baz bar',
  'struct Baz { string name; }', // [!code focus]
] as const)
```
