---
"viem": patch
---

Improved performance of the internal caches used by `getAddress`, `isAddress`, selector hashing, and request deduplication, whose hits and evictions took time proportional to the cache size once full.
