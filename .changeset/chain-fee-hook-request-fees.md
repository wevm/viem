---
"viem": patch
---

Fixed `prepareTransactionRequest` replacing `maxFeePerGas` and `maxPriorityFeePerGas` set on the request when the chain has a `fees.estimateFeesPerGas` hook.
