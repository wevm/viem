---
"viem": patch
---

Fixed `parseTransaction` accepting an EIP-7702 authorization list entry that is not a list of exactly six items. It now throws a `BaseError` naming the entry, instead of parsing it or failing with an unrelated error.
