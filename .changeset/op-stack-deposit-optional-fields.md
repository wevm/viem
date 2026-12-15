---
"viem": patch
---

`viem/op-stack`: Deposit transaction formatters no longer add `isSystemTx` and `mint` keys set to `undefined` when the RPC response omits them.
