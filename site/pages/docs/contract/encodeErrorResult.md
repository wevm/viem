---
description: Encodes a reverted error from a function call.
---

# encodeErrorResult

Encodes a reverted error from a function call. The opposite of [`decodeErrorResult`](/docs/contract/decodeErrorResult).

## Install

```ts
import { encodeErrorResult } from 'viem'
```

## Usage

:::code-group

```ts [example.ts]
import { encodeErrorResult } from 'viem'
import { wagmiAbi } from './abi.ts'

const value = encodeErrorResult({
  abi: wagmiAbi,
  errorName: 'InvalidTokenError',
  args: ['sold out']
})
// 0xb758934b00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000008736f6c64206f7574000000000000000000000000000000000000000000000000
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

### Without `errorName`

If your `abi` contains only one ABI item, you can omit the `errorName` (it becomes optional):

```ts
import { encodeErrorResult } from 'viem'

const abiItem = {
  inputs: [{ name: 'reason', type: 'string' }],
  name: 'InvalidTokenError',
  type: 'error'
} as const

const value = encodeErrorResult({
  abi: [abiItem],
  args: ['sold out']
})
// 0xb758934b00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000008736f6c64206f7574000000000000000000000000000000000000000000000000
```

## Return Value

[`Hex`](/docs/glossary/types#hex)

The encoded error.

## Parameters

### abi

- **Type:** [`Abi`](/docs/glossary/types#abi)

The contract's ABI.

```ts
const value = encodeErrorResult({
  abi: wagmiAbi, // [!code focus]
  errorName: 'InvalidTokenError',
  args: ['sold out']
})
```

### args (optional)

- **Type:** Inferred from the ABI and error name.

Arguments to pass to the error. Required if the error has inputs.

```ts
const value = encodeErrorResult({
  abi: wagmiAbi,
  errorName: 'InvalidTokenError',
  args: ['sold out'] // [!code focus]
})
```

### errorName (optional)

- **Type:** `string`

The name of the error to encode. Can be omitted if the ABI contains a single error item.

```ts
const value = encodeErrorResult({
  abi: wagmiAbi,
  errorName: 'InvalidTokenError', // [!code focus]
  args: ['sold out']
})
```
