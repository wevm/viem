---
"viem": patch
---

Fixed `parseUnits`, `parseEther`, and `parseGwei` to trim trailing zeros in time linear in the length of the value.
