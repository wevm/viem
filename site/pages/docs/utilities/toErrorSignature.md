---
description: Returns the signature for a given error definition.
---

# toErrorSignature

Returns the signature for a given error definition.

:::tip
This only returns the **error signature**. If you need the **full human-readable definition**, check out ABIType's [`formatAbiItem`](https://abitype.dev/api/human#formatabiitem-1).
:::

## Import

```ts
import { toErrorSignature } from 'viem'
```

## Usage

```ts twoslash
import { toErrorSignature } from 'viem'

const signature_1 = toErrorSignature('error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)')
// @log: ERC20InsufficientBalance(address,uint256,uint256)

// or from an `AbiError` on your contract ABI
const signature_2 = toErrorSignature({
  name: 'ERC20InsufficientBalance',
  type: 'error',
  inputs: [
    { name: 'sender', type: 'address' },
    { name: 'balance', type: 'uint256' },
    { name: 'needed', type: 'uint256' },
  ],
})
// @log: ERC20InsufficientBalance(address,uint256,uint256)
```

## Returns

`string`

The signature as a string value.

## Parameters

### error

- **Type:** `string | `[`AbiError`](https://abitype.dev/api/types#abierror)

The error to generate a signature for.
