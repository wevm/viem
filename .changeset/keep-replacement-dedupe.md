---
"viem": patch
---

Fixed an evicted request clearing a newer in-flight request with the same deduplication key when it settled.
