---
description: Returns the error selector (4 byte encoding) for a given error definition.
---

# toErrorSelector

Returns the error selector (4 byte encoding) for a given error definition.

Use it to match the first 4 bytes of revert data against an error.

## Import

```ts
import { toErrorSelector } from 'viem'
```

## Usage

```ts twoslash
import { toErrorSelector } from 'viem'

const selector_1 = toErrorSelector('error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)')
// @log: 0xe450d38c

// or from an `AbiError` on your contract ABI
const selector_2 = toErrorSelector({
  name: 'ERC20InsufficientBalance',
  type: 'error',
  inputs: [
    { name: 'sender', type: 'address' },
    { name: 'balance', type: 'uint256' },
    { name: 'needed', type: 'uint256' },
  ],
})
// @log: 0xe450d38c
```

## Returns

[`Hex`](/docs/glossary/types#hex)

The selector as a hex value.

## Parameters

### error

- **Type:** `string | `[`AbiError`](https://abitype.dev/api/types#abierror)

The error to generate a selector for.
