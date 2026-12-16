---
"viem": patch
---

Fixed `getTimeToFinalize`, `getWithdrawalStatus`, and `waitToFinalize` from `viem/op-stack` reporting a withdrawal as ready to finalize before the latest L1 block passed the deadline.
