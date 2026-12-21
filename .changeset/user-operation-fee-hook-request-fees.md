---
"viem": patch
---

Fixed `prepareUserOperation` replacing `maxFeePerGas` and `maxPriorityFeePerGas` set on the request when the Bundler Client has a `userOperation.estimateFeesPerGas` hook.
