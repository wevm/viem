---
"viem": patch
---

Fixed `parseTransaction` and `parseAccessList` accepting an access list storage key that is not 32 bytes (a key with a leading zero byte was returned with the zero byte cut off), which now throws `InvalidStorageKeySizeError`.
