---
description: Serializes a block header into its RLP encoding.
---

# serializeBlockHeader

Serializes a block header into its [Recursive-Length Prefix (RLP)](https://ethereum.org/en/developers/docs/data-structures-and-encoding/rlp/) encoding. The keccak256 hash of the result is the block hash.

Only the Ethereum header format is supported. Chains with their own header format (such as zkSync or Tempo) do not hash to their block hash.

Use it to pass a block header to a contract that proves state against a block hash, such as a storage proof verifier or a block hash oracle.

## Import

```ts
import { serializeBlockHeader } from 'viem'
```

## Usage

```ts
import { createPublicClient, http, keccak256, serializeBlockHeader } from 'viem'
import { mainnet } from 'viem/chains'

const client = createPublicClient({
  chain: mainnet,
  transport: http(),
})

const block = await client.getBlock()
const header = serializeBlockHeader(block)
// @log: '0xf9025aa0019d374731477005b8d3e3236aca44d11ef53fc9eb0ab0c9e11f942636b04b1b...'

keccak256(header) === block.hash
// @log: true
```

## Returns

`Hex`

The RLP-encoded block header.

Fields added by later forks (`baseFeePerGas`, `withdrawalsRoot`, `blobGasUsed`, `excessBlobGas`, `parentBeaconBlockRoot`, `requestsHash`, `blockAccessListHash` and `slotNumber`) are appended in that order, up to the first one the block does not have.

## Parameters

### block

- **Type:** `SerializeBlockHeaderParameters`

The block to serialize the header of, such as one returned by [`getBlock`](/docs/actions/public/getBlock). Pending blocks are not supported, as they have no `number`, `nonce` or `logsBloom`.

```ts
const block = await client.getBlock({ blockNumber: 22263623n })
const header = serializeBlockHeader(block) // [!code focus]
```
