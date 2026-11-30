---
"viem": patch
---

pr: #5674

Added `blockAccessListHash` ([EIP-7928](https://eips.ethereum.org/EIPS/eip-7928)) and `slotNumber` ([EIP-7843](https://eips.ethereum.org/EIPS/eip-7843)) to the `Block.Block` type returned by `Actions.block.get`, `Actions.block.watch`, and `Actions.block.simulate`, with `slotNumber` decoded as a `bigint`.
