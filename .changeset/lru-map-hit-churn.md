---
"viem": patch
---

Improved `getAddress`, `isAddress`, address decoding, selector hashing, and request deduplication performance once their internal caches fill, by evicting in constant time and moving a cached key only after it ages into the older half of the cache instead of on every hit.
