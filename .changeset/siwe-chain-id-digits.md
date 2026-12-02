---
"viem": patch
---

Fixed `createSiweMessage` accepting a negative, infinite or unsafe integer `chainId`. It wrote it as `Chain ID: -1`, `Chain ID: Infinity` or `Chain ID: 1e+21`, which EIP-4361 does not allow and `parseSiweMessage` cannot read back; it now throws `SiweInvalidMessageFieldError`.
