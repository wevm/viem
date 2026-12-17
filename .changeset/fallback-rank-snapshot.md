---
"viem": patch
---

Fixed `fallback` so a request keeps the transport order it started with when `rank` reorders the transports, and throws the last real error when no remaining transport supports the method.
