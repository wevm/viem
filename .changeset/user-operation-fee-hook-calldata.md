---
"viem": patch
---

Fixed `prepareUserOperation` dropping `dataSuffix` from `callData` when the Bundler Client has a `userOperation.estimateFeesPerGas` hook.
