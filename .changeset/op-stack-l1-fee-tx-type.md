---
"viem": patch
---

Fixed OP Stack `estimateL1Fee` and `estimateL1Gas` so a prepared request keeps its type, gas, nonce, and fees, and a request with only `gasPrice` serializes as legacy.
