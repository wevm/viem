# decodeAbiParameters [Decodes ABI encoded data.]

Decodes ABI encoded data using the [ABI specification](https://docs.soliditylang.org/en/latest/abi-spec.html), given a set of ABI parameters (`inputs`/`outputs`) and the encoded ABI data.

The `decodeAbiParameters` function is used by the other contract decoding utilities (e.g. [`decodeFunctionData`](/docs/contract/decodeFunctionData) and [`decodeEventLog`](/docs/contract/decodeEventLog)).

## Import

```ts
import { decodeAbiParameters } from 'viem'
```

## Usage

The `decodeAbiParameters` function takes in two parameters:

- a set of ABI parameters (`params`), that can be in the shape of the `inputs` or `outputs` property of an ABI item.
- the ABI-encoded data (`data`) that corresponds to the given `params`.

```ts
import { decodeAbiParameters } from 'viem'

const values = decodeAbiParameters(
  [
    { name: 'x', type: 'string' },
    { name: 'y', type: 'uint256' },
    { name: 'z', type: 'bool' },
  ],
  '0x000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000001a4000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000057761676d69000000000000000000000000000000000000000000000000000000',
)
// ['wagmi', 420n, true]
```

### Human Readable

You can also pass in [Human Readable](/docs/glossary/terms#human-readable-abi) parameters with the [`parseAbiParameters` utility](/docs/abi/parseAbiParameters).

```ts
import { decodeAbiParameters, parseAbiParameters } from 'viem'

const values = decodeAbiParameters(
  parseAbiParameters('string x, uint y, bool z'),
  '0x000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000001a4000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000057761676d69000000000000000000000000000000000000000000000000000000',
)
// ['wagmi', 420n, true]
```

## Return Value

`DecodeAbiParametersReturnType<params>`

The decoded values as an array, with types inferred from the ABI parameters.

## Parameters

### params

- **Type:** [`readonly AbiParameter[]`](/docs/glossary/types#abiparameter)

The set of ABI parameters to decode against `data`, in the shape of the `inputs` or `outputs` property of an ABI event or function.

These parameters must include valid [ABI types](https://docs.soliditylang.org/en/latest/abi-spec.html#types).

```ts twoslash
import { decodeAbiParameters } from 'viem'
// ---cut---
const values = decodeAbiParameters(
  [{ name: 'x', type: 'uint32' }], // [!code focus]
  '0x0000000000000000000000000000000000000000000000000000000000010f2c',
)
```

### data

- **Type:** `Hex | ByteArray`

The ABI-encoded data as a [hex string](/docs/glossary/types#hex) or a byte array (`Uint8Array`).

```ts twoslash
import { decodeAbiParameters } from 'viem'
// ---cut---
const values = decodeAbiParameters(
  [{ name: 'x', type: 'uint32' }],
  '0x0000000000000000000000000000000000000000000000000000000000010f2c', // [!code focus]
)
```

You can also pass a byte array, for example by using [`hexToBytes`](/docs/utilities/toBytes#hextobytes):

```ts twoslash
import { decodeAbiParameters, hexToBytes } from 'viem'
// ---cut---
const values = decodeAbiParameters(
  [{ name: 'x', type: 'uint32' }],
  hexToBytes('0x0000000000000000000000000000000000000000000000000000000000010f2c'), // [!code focus]
)
```

## More Examples

### Simple Struct

:::code-group

```ts [example.ts]
import { decodeAbiParameters } from 'viem'
import { abi } from './abi.ts'

const values = decodeAbiParameters(
  abi[0].outputs,
  '0x00000000000000000000000000000000000000000000000000000000000001a40000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
)
// [{ x: 420n, y: true, z: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC' }]
```

```ts [abi.ts]
import type { Abi } from 'viem'

export const abi = [
  {
    name: 'staticStruct',
    type: 'function',
    stateMutability: 'pure',
    inputs: [],
    outputs: [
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

  function staticStruct() external pure returns (Foo memory foo) {
    return Foo({
      x: 420,
      y: true,
      z: 0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC
    });
  }
}
```

:::

### Simple Bytes

A Solidity function that returns a `bytes` value containing an ABI-encoded `uint256`.

:::code-group

```ts [example.ts]
import { concatHex, decodeAbiParameters } from 'viem'

const values = decodeAbiParameters(
  [{ name: 'response', type: 'bytes' }],
  concatHex([
    '0x0000000000000000000000000000000000000000000000000000000000000020', // offset pointer
    '0x0000000000000000000000000000000000000000000000000000000000000020', // length
    '0x0000000000000000000000000000000000000000000000000000000000000001', // data
  ]),
)
// ['0x0000000000000000000000000000000000000000000000000000000000000001']
```

```solidity [Example.sol]
contract Example {
  function simpleBytes() public pure returns (bytes memory) {
    return abi.encode(uint256(1));
  }
}
```

:::
