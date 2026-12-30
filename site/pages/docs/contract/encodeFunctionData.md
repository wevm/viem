---
description: Encodes the function name and parameters into an ABI encoded value (4 byte selector & arguments).
---

# encodeFunctionData

Encodes the function name and parameters into an ABI encoded value (4 byte selector & arguments).

## Install

```ts
import { encodeFunctionData } from 'viem'
```

## Usage

Below is a very basic example of how to encode a function to calldata.

:::code-group

```ts [example.ts]
import { encodeFunctionData } from 'viem'
import { wagmiAbi } from './abi.ts'

const data = encodeFunctionData({
  abi: wagmiAbi,
  functionName: 'totalSupply'
})
// '0x18160ddd'
```

```ts [abi.ts]
export const wagmiAbi = [
  {
    inputs: [],
    name: "totalSupply",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const
```

:::

### Passing Arguments

If your function requires argument(s), you can pass them through with the `args` attribute.

TypeScript types for `args` will be inferred from the function name & ABI, to guard you from inserting the wrong values.

For example, the `balanceOf` function name below requires an **address** argument, and it is typed as `["0x${string}"]`.

:::code-group

```ts [example.ts]
import { encodeFunctionData } from 'viem'
import { wagmiAbi } from './abi.ts'

const data = encodeFunctionData({
  abi: wagmiAbi,
  functionName: 'balanceOf',
  args: ['0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC']
})
// '0x70a08231000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac'
```

```ts [abi.ts]
export const wagmiAbi = [
  {
    inputs: [{ name: "owner", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const
```

:::

### Without `functionName`

If your `abi` consists of a single function item, you can omit `functionName`:

```ts
import { encodeFunctionData } from 'viem'

const abiItem = {
  inputs: [{ name: 'owner', type: 'address' }],
  name: 'balanceOf',
  outputs: [{ name: '', type: 'uint256' }],
  stateMutability: 'view',
  type: 'function',
} as const

const data = encodeFunctionData({
  abi: [abiItem],
  args: ['0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC']
})
// '0x70a08231000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac'
```

### Preparation (Performance Optimization)

If you are calling the same function multiple times, you can prepare the function selector once and reuse it.

```ts
import { encodeFunctionData, erc20Abi, prepareEncodeFunctionData } from 'viem'

const addresses = [
  '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
  '0xFBA3912Ca04dd458c843e2EE08967fC04f3579c2',
] as const

const transfer = prepareEncodeFunctionData({
  abi: erc20Abi,
  functionName: 'transfer',
})

for (const address of addresses) {
  const data = encodeFunctionData({
    ...transfer,
    args: [address, 69420n],
  })
}
```

## Return Value

[`Hex`](/docs/glossary/types#hex)

ABI-encoded calldata (4-byte function selector followed by encoded arguments).

## Parameters

### abi

- **Type:** [`Abi`](/docs/glossary/types#abi)

The contract's ABI.

```ts
const data = encodeFunctionData({
  abi: wagmiAbi, // [!code focus]
  functionName: 'totalSupply',
})
```

### args (optional)

- **Type:** Inferred from the ABI and function name.

The arguments to pass to the function, in ABI order. Required when the selected function has inputs.

```ts
const data = encodeFunctionData({
  abi: wagmiAbi,
  functionName: 'balanceOf',
  args: ['0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC'] // [!code focus]
})
```

### functionName (optional)

- **Type:** `string`

The name of the function to encode. Can be omitted if the ABI consists of a single function item.

```ts
const data = encodeFunctionData({
  abi: wagmiAbi,
  functionName: 'totalSupply', // [!code focus]
})
```
