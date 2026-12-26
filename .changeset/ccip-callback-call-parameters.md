---
"viem": patch
---

Fixed `call`, `readContract`, and `simulateContract` running CCIP-Read callbacks without the `account`, `blockOverrides`, `factory`, `factoryData`, and `stateOverride` passed to them.
