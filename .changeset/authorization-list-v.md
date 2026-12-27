---
"viem": patch
---

Fixed `formatTransactionRequest`, and the actions that use it (`call`, `createAccessList`, `estimateGas`, `fillTransaction`, `sendTransaction`, `sendTransactionSync`, `signTransaction`, and `simulateBlocks`), sending `v` instead of `yParity` for an authorization that has only `v`.
