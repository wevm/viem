---
"viem": patch
---

Fixed `getBalance` throwing `AbiDecodingZeroDataError` when multicall batching was on and `blockNumber` was before the deployment of Multicall3.
