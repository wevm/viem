---
"viem": patch
---

Fixed `createSiweMessage` accepting a `requestId` with `U+2028` or `U+2029`, which `parseSiweMessage` cannot read back.
