---
description: Returns the 32-byte event selector for a given event definition.
---

# toEventSelector

Returns the 32-byte event selector for a given event definition.

The selector is the Keccak-256 hash of the canonical event signature (the event name followed by its parameter types in parentheses, separated by commas). Parameter names and the `indexed` modifier are not part of the signature.

For non-anonymous events, the selector is the first topic (`topics[0]`) in an emitted log. Anonymous events do not include a signature topic.

## Import

```ts
import { toEventSelector } from 'viem'
```

## Usage

```ts twoslash
import { toEventSelector } from 'viem'

const selector_1 = toEventSelector('Transfer(address,address,uint256)')
// @log: 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef

const selector_2 = toEventSelector('Transfer(address indexed from, address indexed to, uint256 value)')
// @log: 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef

// The event keyword and the uint alias do not change the selector.
const selector_3 = toEventSelector('event Transfer(address indexed from, address indexed to, uint value)')
// @log: 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef

// or from an `AbiEvent` on your contract ABI
const selector_4 = toEventSelector({
  name: 'Transfer',
  type: 'event',
  inputs: [
    { name: 'from', type: 'address', indexed: true },
    { name: 'to', type: 'address', indexed: true },
    { name: 'value', type: 'uint256', indexed: false },
  ],
})
// @log: 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef
```

## Return Value

[`Hex`](/docs/glossary/types#hex)

The 32-byte event selector as a hex value.

## Parameters

### fn

- **Type:** `string |`[`AbiFunction`](https://abitype.dev/api/types#abifunction) `|` [`AbiEvent`](https://abitype.dev/api/types#abievent) `|` [`AbiError`](https://abitype.dev/api/types#abierror)

To generate an event selector, pass an event signature string or an ABI event item.

```ts twoslash
import { toEventSelector } from 'viem'
// ---cut---
const selector = toEventSelector('Transfer(address,address,uint256)') // [!code focus]
```
