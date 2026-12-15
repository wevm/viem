---
"viem": patch
---

Improved performance of the internal LRU caches (checksummed addresses, `isAddress`, selectors, request dedupe and response caches). A cache hit moved its key to the newest end every time, which made each hit cost time proportional to the cache size once the cache filled. Hits now move a key only after it ages into the older half of the cache. In a long-running process with a full address cache, `getAddress` on a common address is ~40x faster and `parseEventLogs` is ~10x faster.
