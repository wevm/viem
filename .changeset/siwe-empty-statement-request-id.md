---
"viem": patch
---

Fixed `createSiweMessage` dropping an empty `statement` and an empty `requestId`, which EIP-4361 allows and `parseSiweMessage` already keeps.
