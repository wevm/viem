---
"viem": patch
---

Fixed `watchContractEvent`, `watchEvent`, and `watchPendingTransactions` leaving an RPC filter installed when unwatch ran before filter creation finished.
