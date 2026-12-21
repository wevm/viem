---
"viem": patch
---

Fixed `encodePacked` to left-pad odd-length hex values to whole bytes before checking their `bytesN` width.
