---
"viem": patch
---

Improved `decodeFunctionData`, `decodeErrorResult`, `decodeEventLog`, and `getAbiItem` (by selector) performance by indexing ABI items by selector once per ABI, so an item replaced in place without changing the ABI's length is no longer seen by these lookups.
