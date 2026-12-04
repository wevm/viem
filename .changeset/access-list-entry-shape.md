---
"viem": patch
---

Fixed `parseTransaction` and `parseAccessList` accepting an access list entry that is not exactly `[address, storageKeys]` (EIP-2930), such as an entry with a third item.
