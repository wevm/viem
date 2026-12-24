---
description: Returns the hash (of the error signature) for a given error definition.
---

# toErrorHash

Returns the hash (of the error signature) for a given error definition.

## Import

```ts
import { toErrorHash } from 'viem'
```

## Usage

```ts twoslash
import { toErrorHash } from 'viem'

const hash_1 = toErrorHash('error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)')
// @log: 0xe450d38cd8d9f7d95077d567d60ed49c7254716e6ad08fc9872816c97e0ffec6

// or from an `AbiError` on your contract ABI
const hash_2 = toErrorHash({
  name: 'ERC20InsufficientBalance',
  type: 'error',
  inputs: [
    { name: 'sender', type: 'address' },
    { name: 'balance', type: 'uint256' },
    { name: 'needed', type: 'uint256' },
  ],
})
// @log: 0xe450d38cd8d9f7d95077d567d60ed49c7254716e6ad08fc9872816c97e0ffec6
```

## Returns

[`Hex`](/docs/glossary/types#hex)

The hash of the error signature.

## Parameters

### error

- **Type:** `string | `[`AbiError`](https://abitype.dev/api/types#abierror)

The error to generate a hash for.
