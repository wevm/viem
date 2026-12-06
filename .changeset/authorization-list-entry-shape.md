---
"viem": patch
---

Fixed `parseTransaction` accepting an authorization list entry that is not exactly `[chainId, address, nonce, yParity, r, s]` (EIP-7702), such as an entry with a seventh item or a list in place of an item.
