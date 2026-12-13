---
"viem": patch
---

Fixed `prepareUserOperation`, `sendUserOperation`, `estimateUserOperationGas`, and the ERC-7821 `execute`, `executeBatches`, `encodeCalls`, `encodeExecuteData`, and `encodeExecuteBatchesData` dropping a call's `dataSuffix`.
