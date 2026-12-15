---
"viem": patch
---

Fixed the `viem/op-stack` block and transaction formatters adding `isSystemTx` and `mint` keys set to `undefined` to deposit transactions whose RPC response omits them.
