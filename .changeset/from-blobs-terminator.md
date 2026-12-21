---
"viem": patch
---

Improved `fromBlobs` performance by locating the terminator once and copying data bytes directly, which also stopped it throwing on malformed blobs one byte past a field element boundary.
