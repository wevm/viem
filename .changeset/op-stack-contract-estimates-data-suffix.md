---
"viem": patch
---

Fixed the OP Stack `estimateContract*` actions ignoring `dataSuffix`, so their estimates now cover the calldata that `writeContract` sends.
