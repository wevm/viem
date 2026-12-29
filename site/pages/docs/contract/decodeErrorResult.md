---
description: Decodes reverted error from a contract function call.
---

# decodeErrorResult

Decodes reverted error from a contract function call.

## Install

```ts
import { decodeErrorResult } from 'viem'
```

## Usage

:::code-group

```ts [example.ts]
import { decodeErrorResult } from 'viem'
import { wagmiAbi } from './abi.ts'

const value = decodeErrorResult({
  abi: wagmiAbi,
  data: '0xb758934b00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000008736f6c64206f7574000000000000000000000000000000000000000000000000'
})
// {
//   abiItem: {
//     inputs: [{ name: 'reason', type: 'string' }],
//     name: 'InvalidTokenError',
//     type: 'error',
//   },
//   args: ['sold out'],
//   errorName: 'InvalidTokenError',
// }
```

```ts [abi.ts]
export const wagmiAbi = [
  {
    inputs: [{ name: 'reason', type: 'string' }],
    name: 'InvalidTokenError',
    type: 'error',
  },
] as const
```

:::

## Return Value

`{ abiItem: AbiItem; args: readonly unknown[] | undefined; errorName: string }`

The decoded error, including its ABI item, arguments (if any), and name. The types are inferred from the ABI.

## Parameters

### abi (optional)

- **Type:** [`Abi`](/docs/glossary/types#abi)

The contract's ABI. Built-in Solidity errors `Error(string)` and `Panic(uint256)` can be decoded without an ABI.

```ts
const value = decodeErrorResult({
  abi: wagmiAbi, // [!code focus]
  data: '0xb758934b00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000008736f6c64206f7574000000000000000000000000000000000000000000000000'
})
```

### data

- **Type:** [`Hex`](/docs/glossary/types#hex)

The encoded revert data.

```ts
const value = decodeErrorResult({
  abi: wagmiAbi,
  data: '0xb758934b00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000008736f6c64206f7574000000000000000000000000000000000000000000000000' // [!code focus]
})
```
