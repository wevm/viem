---
"viem": patch
---

Fixed `recoverTransactionAddress` to throw `InvalidSValueError`, now also exported from `viem`, for a typed or EIP-155 transaction signature whose `s` is above `secp256k1n / 2`, which EIP-2 makes invalid.
