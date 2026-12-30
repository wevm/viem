---
description: 'Extracts & decodes logs from a set of opaque logs.'
---

# parseEventLogs

Extracts & decodes logs matching the provided `abi` (and optional `eventName`) from a set of opaque logs.

Useful for decoding logs on Transaction Receipts.

Anonymous events are only matched when `eventName` names them, or when every event in `abi` is anonymous. Nothing in a log identifies an anonymous event, so a log from another contract could otherwise fit one.

A log matches an anonymous event when its topic count equals the event's indexed argument count, and its first topic is not another event's signature.

A log that fits several anonymous events is left out. Pass `eventName` to choose one.

## Install

```ts
import { parseEventLogs } from 'viem'
```

## Usage

:::code-group

```ts [example.ts]
import { erc20Abi, parseEventLogs } from 'viem'
import { client } from './client.ts'

const receipt = await client.getTransactionReceipt({
  hash: '0xec23b2ba4bc59ba61554507c1b1bc91649e6586eb2dd00c728e8ed0db8bb37ea',
})

const logs = parseEventLogs({
  abi: erc20Abi,
  logs: receipt.logs,
})
// Example result shape:
// [
//   { args: { ... }, eventName: 'Transfer', ... },
//   { args: { ... }, eventName: 'Approval', ... },
//   ...
// ]
```

```ts [client.ts]
import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})
```

:::

### Scoping to Event Name(s)

You can scope the logs to a specific event name by providing the `eventName` argument:

:::code-group

```ts [example.ts]
import { erc20Abi, parseEventLogs } from 'viem'
import { client } from './client.ts'

const receipt = await client.getTransactionReceipt({
  hash: '0xec23b2ba4bc59ba61554507c1b1bc91649e6586eb2dd00c728e8ed0db8bb37ea',
})

const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer', // [!code hl]
  logs: receipt.logs,
})
// Example result shape:
// [
//   { args: { ... }, eventName: 'Transfer', ... },
//   { args: { ... }, eventName: 'Transfer', ... },
//   ...
// ]
```

```ts [client.ts]
import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})
```

:::

You can also pass an array to scope multiple event names:

:::code-group

```ts [example.ts]
import { erc20Abi, parseEventLogs } from 'viem'
import { client } from './client.ts'

const receipt = await client.getTransactionReceipt({
  hash: '0xec23b2ba4bc59ba61554507c1b1bc91649e6586eb2dd00c728e8ed0db8bb37ea',
})

const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: ['Transfer', 'Approval'], // [!code hl]
  logs: receipt.logs,
})
// Example result shape:
// [
//   { args: { ... }, eventName: 'Transfer', ... },
//   { args: { ... }, eventName: 'Approval', ... },
//   { args: { ... }, eventName: 'Transfer', ... },
//   ...
// ]
```

```ts [client.ts]
import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})
```

:::

### Scoping to Arguments

You can scope the logs to decoded arguments by providing `args`. The following example filters Transfer events by their `from` address:

:::code-group

```ts [example.ts]
import { erc20Abi, parseEventLogs } from 'viem'
import { client } from './client.ts'

const receipt = await client.getTransactionReceipt({
  hash: '0xec23b2ba4bc59ba61554507c1b1bc91649e6586eb2dd00c728e8ed0db8bb37ea',
})

const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer',
  args: { // [!code focus]
    from: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266', // [!code focus]
  }, // [!code focus]
  logs: receipt.logs,
})
// Example result shape:
// [
//   { args: { from: '0x...', ... }, eventName: 'Transfer', ... },
//   ...
// ]
```

```ts [client.ts]
import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})
```

:::

You can also pass an array to scope multiple values of an argument:

:::code-group

```ts [example.ts]
import { erc20Abi, parseEventLogs } from 'viem'
import { client } from './client.ts'

const receipt = await client.getTransactionReceipt({
  hash: '0xec23b2ba4bc59ba61554507c1b1bc91649e6586eb2dd00c728e8ed0db8bb37ea',
})

const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer',
  args: { // [!code focus]
    from: [ // [!code focus]
      '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266', // [!code focus]
      '0xd8da6bf26964af9d7eed9e03e53415d37aa96045', // [!code focus]
    ], // [!code focus]
  }, // [!code focus]
  logs: receipt.logs,
})
// Example result shape:
// [
//   { args: { from: '0x...', ... }, eventName: 'Transfer', ... },
//   ...
// ]
```

```ts [client.ts]
import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'

export const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})
```

:::

### Partial Decode

By default, `parseEventLogs` excludes logs that do not conform to the ABI (for example, if the number of indexed or non-indexed arguments does not match the topics or data).

The following synthetic log has only 32 bytes of data where the event ABI requires 64 bytes.

```ts
import { type Log, parseAbi, parseEventLogs } from 'viem'

const abi = parseAbi(['event Transfer(address indexed, address, uint256)'])
const logs: Log[] = [
  {
    address: '0x0000000000000000000000000000000000000001',
    blockHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
    blockNumber: 42069420n,
    data: '0x0000000000000000000000000000000000000000000000000000000000000001', // [!code hl]
    logIndex: 69,
    removed: false,
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
    transactionHash: '0x0000000000000000000000000000000000000000000000000000000000000002',
    transactionIndex: 0,
  },
]

const parsedLogs = parseEventLogs({ abi, logs })
// []
```

To attempt to partially decode a nonconforming log, pass `strict: false`. Only successfully decoded arguments are available.

```ts
const partialLogs = parseEventLogs({
  abi,
  logs,
  strict: false, // [!code ++]
})

const args = partialLogs.map(({ args }) => args)
// [['0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266']]
```

## Return Value

`ParseEventLogsReturnType<abi, eventName, strict>`

Decoded logs, including their event names and arguments inferred from the ABI.

## Parameters

Unless otherwise noted, the examples below use the ABI and receipt from [Usage](#usage).

### abi

- **Type:** [`Abi`](/docs/glossary/types#abi)

The contract's ABI.

```ts
const logs = parseEventLogs({
  abi: erc20Abi, // [!code focus]
  logs: receipt.logs,
})
```

### args (optional)

- **Type:** Inferred from the ABI and event name.

Arguments to filter decoded logs by. Use an object for named inputs or an array for positional inputs. An omitted argument or `null` matches any value. You can also pass an array of alternatives at an argument position to match any of those values.

```ts
const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer',
  args: { // [!code focus]
    from: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266', // [!code focus]
  }, // [!code focus]
  logs: receipt.logs,
})
```

### eventName (optional)

- **Type:** Inferred event name or array of event names from the ABI.

One or more event names to filter by.

```ts
const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer', // [!code focus]
  logs: receipt.logs,
})
```

### logs

- **Type:** `(Log | RpcLog)[]`

An array of logs to parse. The function accepts both Viem-formatted logs and logs from raw RPC responses.

The following example uses a synthetic ERC-20 Transfer log:

```ts twoslash
import { type Log, erc20Abi, parseEventLogs } from 'viem'

const rawLogs: Log[] = [
  {
    address: '0x0000000000000000000000000000000000000001',
    blockHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
    blockNumber: 42069420n,
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    logIndex: 0,
    removed: false,
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
    ],
    transactionHash: '0x0000000000000000000000000000000000000000000000000000000000000002',
    transactionIndex: 0,
  },
]
// ---cut---
const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer',
  logs: rawLogs, // [!code focus]
})
```

### strict (optional)

- **Type:** `boolean`
- **Default:** `true`

If `true`, `parseEventLogs` excludes nonconforming logs. If `false`, it can return [partially decoded logs](#partial-decode).

```ts
const logs = parseEventLogs({
  abi: erc20Abi,
  eventName: 'Transfer',
  logs: receipt.logs,
  strict: false, // [!code focus]
})
```
