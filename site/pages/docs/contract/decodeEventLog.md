---
description: Decodes ABI encoded event topics & data.
---

# decodeEventLog

Decodes ABI encoded event topics & data (from an [Event Log](/docs/glossary/terms#event-log)) into an event name and structured arguments (both indexed & non-indexed).

Anonymous events have no signature topic. The first topic is the first indexed argument, and the topic count has to match that event. A signature topic still selects a non-anonymous event.

Nothing in a log identifies an anonymous event, so any log with the same topic count fits it. Anonymous events are only matched when `eventName` names one, or when every event in `abi` is anonymous.

When more than one anonymous event fits, pass `eventName`. For overloads that share a name, pass an `abi` that holds only the event to decode.

## Import

```ts
import { decodeEventLog } from 'viem'
```

## Usage

```ts
import { decodeEventLog, erc20Abi } from 'viem'

const log = decodeEventLog({
  abi: erc20Abi,
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    '0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8',
  ],
})
// @log: {
//   eventName: 'Transfer',
//   args: {
//     from: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
//     to: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
//     value: 1n,
//   },
// }
```

### Partial Decode

By default, `decodeEventLog` throws an error if the log does not contain enough topics or data to decode the event described by the ABI.

For example, the following throws because the two non-indexed arguments require 64 bytes of data, but the log contains only 32 bytes.

```ts
import { decodeEventLog, parseAbi } from 'viem'

decodeEventLog({
  abi: parseAbi(['event Transfer(address indexed, address, uint256)']),
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  ],
})
// [DecodeLogDataMismatch]: Data size of 32 bytes is too small for non-indexed event parameters.
```

Set `strict` to `false` to attempt a partial decode of the log:

```ts
import { decodeEventLog, parseAbi } from 'viem'

const log = decodeEventLog({
  abi: parseAbi(['event Transfer(address indexed, address, uint256)']),
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  ],
  strict: false, // [!code focus]
})
// @log: { eventName: 'Transfer', args: ['0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'] }
```

## Return Value

`DecodeEventLogReturnType<abi, eventName, topics, data, strict>`

The decoded event name and arguments, inferred from the ABI. Named arguments are returned as an object, and unnamed arguments as an array.

## Parameters

### abi

- **Type:** [`Abi`](/docs/glossary/types#abi)

The contract's ABI.

```ts twoslash
import { decodeEventLog, erc20Abi } from 'viem'
// ---cut---
const log = decodeEventLog({
  abi: erc20Abi, // [!code focus]
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    '0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8',
  ],
})
```

### data (optional)

- **Type:** [`Hex`](/docs/glossary/types#hex)

The data (encoded non-indexed arguments) from the [Event Log](/docs/glossary/terms#event-log).

```ts twoslash
import { decodeEventLog, erc20Abi } from 'viem'
// ---cut---
const log = decodeEventLog({
  abi: erc20Abi,
  data: '0x0000000000000000000000000000000000000000000000000000000000000001', // [!code focus]
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    '0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8',
  ],
})
```

### eventName (optional)

- **Type:** Inferred from the ABI.

An event name from the ABI. Provide an event name to narrow the inferred return type. For anonymous events, it also selects which event to decode.

```ts twoslash
import { decodeEventLog, erc20Abi } from 'viem'
// ---cut---
const log = decodeEventLog({
  abi: erc20Abi,
  eventName: 'Transfer', // [!code focus]
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    '0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8',
  ],
})
```

### strict (optional)

- **Type:** `boolean`
- **Default:** `true`

If `true`, `decodeEventLog` throws when the log does not contain enough topics or data for the event.
If `false`, it attempts to [partially decode](#partial-decode) the log.

```ts twoslash
import { decodeEventLog, parseAbi } from 'viem'
// ---cut---
const log = decodeEventLog({
  abi: parseAbi(['event Transfer(address indexed, address, uint256)']),
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  ],
  strict: false, // [!code focus]
})
```

### topics

- **Type:** `[Hex, ...Hex[]] | []`

The topics from the [Event Log](/docs/glossary/terms#event-log), including the event signature for non-anonymous events and the encoded indexed arguments.

```ts twoslash
import { decodeEventLog, erc20Abi } from 'viem'
// ---cut---
const log = decodeEventLog({
  abi: erc20Abi,
  data: '0x0000000000000000000000000000000000000000000000000000000000000001',
  topics: [ // [!code focus:5]
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    '0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8',
  ],
})
```
