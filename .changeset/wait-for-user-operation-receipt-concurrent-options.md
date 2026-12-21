---
"viem": patch
---

Fixed `waitForUserOperationReceipt` applying the first concurrent call's `timeout`, `retryCount`, and `pollingInterval` to every call waiting for the same hash.
