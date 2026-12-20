---
"viem": patch
---

Improved `fromBlobs` performance by locating the terminator once with `lastIndexOf` and copying each field element's data bytes in one call instead of reading the blob byte by byte.
