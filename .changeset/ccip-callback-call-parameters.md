---
"viem": patch
---

Fixed `call`, `readContract`, and `simulateContract` dropping `account`, `authorizationList`, `batch`, `blockOverrides`, `factory`, `factoryData`, and `stateOverride` when running CCIP-Read callbacks.
