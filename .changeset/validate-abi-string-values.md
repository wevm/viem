---
"viem": patch
---

Fixed `encodeAbiParameters` to reject non-string values for ABI string parameters instead of silently coercing them.
