---
"viem": patch
---

Fixed `parseEip712Transaction` from `viem/zksync` accepting integers with leading zero bytes or wider than 256 bits, and transactions with the wrong number of fields.
