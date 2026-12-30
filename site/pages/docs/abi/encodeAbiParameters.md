---
description: Generates ABI encoded data.
---

# encodeAbiParameters

Generates ABI encoded data using the [ABI specification](https://docs.soliditylang.org/en/latest/abi-spec.html), given a set of ABI parameters (`inputs`/`outputs`) and their corresponding values.

The `encodeAbiParameters` function is used by the other contract encoding utilities (e.g. [`encodeFunctionData`](/docs/contract/encodeFunctionData) and [`encodeEventTopics`](/docs/contract/encodeEventTopics)).

## Import

```ts
import { encodeAbiParameters } from 'viem'
```

## Usage

The `encodeAbiParameters` function takes in two parameters:

- a set of ABI parameters (`params`), that can be in the shape of the `inputs` or `outputs` property of an ABI item.
- a set of values (`values`) that correspond to the given `params`.

```ts
import { encodeAbiParameters } from 'viem'

const encodedData = encodeAbiParameters(
  [
    { name: 'x', type: 'string' },
    { name: 'y', type: 'uint256' },
    { name: 'z', type: 'bool' },
  ],
  ['wagmi', 420n, true],
)
// 0x000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000001a4000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000057761676d69000000000000000000000000000000000000000000000000000000
```

### Human Readable

You can also pass in [Human Readable](/docs/glossary/terms#human-readable-abi) parameters with the [`parseAbiParameters` utility](/docs/abi/parseAbiParameters).

```ts
import { encodeAbiParameters, parseAbiParameters } from 'viem'

const encodedData = encodeAbiParameters(
  parseAbiParameters('string x, uint y, bool z'),
  ['wagmi', 420n, true],
)
// 0x000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000001a4000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000057761676d69000000000000000000000000000000000000000000000000000000
```

## Return Value

`Hex`

The ABI-encoded data as a [hex string](/docs/glossary/types#hex).

## Parameters

### params

- **Type:** [`readonly AbiParameter[]`](/docs/glossary/types#abiparameter)

The set of ABI parameters to encode, in the shape of the `inputs` or `outputs` property of an ABI event or function.

These parameters must include valid [ABI types](https://docs.soliditylang.org/en/latest/abi-spec.html#types).

```ts twoslash
import { encodeAbiParameters } from 'viem'
// ---cut---
encodeAbiParameters(
  [{ name: 'x', type: 'uint32' }], // [!code focus]
  [69420],
)
```

### values

- **Type:** [`AbiParametersToPrimitiveTypes<params, AbiParameterKind, true>`](/docs/glossary/types#abiparameterstoprimitivetypes)

The set of primitive values that correspond to the ABI types defined in `params`.

```ts twoslash
import { encodeAbiParameters } from 'viem'
// ---cut---
encodeAbiParameters(
  [{ name: 'x', type: 'uint32' }],
  [69420], // [!code focus]
)
```

## More Examples

### Simple Struct

:::code-group

```ts [example.ts]
import { encodeAbiParameters } from 'viem'
import { abi } from './abi.ts'

const encodedData = encodeAbiParameters(
  abi[0].inputs,
  [{
    x: 420n,
    y: true,
    z: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  }],
)
// 0x00000000000000000000000000000000000000000000000000000000000001a40000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac
```

```ts [abi.ts]
import type { Abi } from 'viem'

export const abi = [
  {
    name: 'staticStruct',
    type: 'function',
    stateMutability: 'nonpayable',
    outputs: [],
    inputs: [
      {
        components: [
          {
            name: 'x',
            type: 'uint256',
          },
          {
            name: 'y',
            type: 'bool',
          },
          {
            name: 'z',
            type: 'address',
          },
        ],
        name: 'foo',
        type: 'tuple',
      },
    ],
  },
] as const satisfies Abi
```

```solidity [Example.sol]
contract Example {
  struct Foo {
    uint256 x;
    bool y;
    address z;
  }

  function staticStruct(Foo calldata foo) external {
    // Use foo.
  }
}
```

:::
