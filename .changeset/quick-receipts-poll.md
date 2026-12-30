---
"viem": patch
---

Made `waitForTransactionReceipt` poll once per `chain.blockTime` when blocks are faster than the Client's default 500 ms polling interval.
