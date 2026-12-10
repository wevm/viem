---
"viem": patch
---

Fixed `viem/tempo` configurable account gas simulation to model the explicit `owner` first, then the owners the local account signs with, before external owners.
