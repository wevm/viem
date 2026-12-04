---
"viem": patch
---

Fixed `parseTransaction` accepting an EIP-7702 transaction with an empty `to`. EIP-7702 does not allow a null destination, so it now throws `InvalidAddressError`, like an EIP-4844 transaction.
