---
"viem": patch
---

Fixed `prepareUserOperation`, `sendUserOperation`, and `estimateUserOperationGas` appending `dataSuffix` again to `callData` that already ended with it, which invalidated the signature of prepared User Operations.
