---
"viem": patch
---

Fixed `recoverTransactionAddress` accepting a typed or EIP-155 transaction signature with `s` above `secp256k1n / 2`, which EIP-2 makes invalid. It now throws `InvalidSValueError`.
