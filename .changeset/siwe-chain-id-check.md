---
"viem": patch
---

Added a `chainId` parameter to `validateSiweMessage` and `verifySiweMessage` that rejects a message for another chain, and made `parseSiweMessage` omit a `chainId` above `Number.MAX_SAFE_INTEGER` instead of rounding it.
