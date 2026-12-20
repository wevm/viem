---
"viem": patch
---

Fixed `getTransactionReceipt`, `getBlockReceipts`, `waitForTransactionReceipt`, `sendRawTransactionSync`, `sendTransactionSync`, and `writeContractSync` returning the raw `type` (`0x7b`, `0x7c`, `0x7e`) for Celo CIP-64, CIP-42, and deposit transaction receipts instead of `cip64`, `cip42`, and `deposit`.
