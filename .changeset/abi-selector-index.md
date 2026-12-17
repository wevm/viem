---
"viem": patch
---

Improved `decodeFunctionData`, `decodeErrorResult`, `decodeEventLog`, and `getAbiItem` (by selector) performance by indexing ABI items by selector once per ABI instead of formatting every item on each call.
