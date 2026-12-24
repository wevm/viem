---
"viem": patch
---

Fixed `sendTransaction`, `sendTransactionSync`, `writeContract`, `writeContractSync`, `deployContract`, `prepareTransactionRequest`, `simulateContract`, the OP Stack gas and fee estimation actions (`estimateDepositTransactionGas`, `estimateFinalizeWithdrawalGas`, `estimateInitiateWithdrawalGas`, `estimateOperatorFee`, `estimateProveWithdrawalGas`, `estimateTotalFee`, and `estimateTotalGas`), and the ZKsync `estimateFee` and `estimateGasL1ToL2` actions ignoring the `chain` parameter's transaction request formatter, and `fillTransaction` ignoring the client chain's formatters when the `chain` parameter has none.
