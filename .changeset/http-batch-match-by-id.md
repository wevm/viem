---
"viem": patch
---

pr: #5594

Fixed `http` transport batches to match replies to requests by id, so a reply with `id: null` or a duplicate reply no longer gives other requests the wrong results.
