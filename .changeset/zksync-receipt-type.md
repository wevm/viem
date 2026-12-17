---
"viem": patch
---

Fixed ZKsync transaction receipts returning the raw hex `type` (`0x71`, `0xff`) instead of `eip712` / `priority`.
