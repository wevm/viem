---
"viem": patch
---

Fixed `createSiweMessage` to throw `SiweInvalidMessageFieldError` for a negative, infinite or unsafe integer `chainId` instead of writing a `Chain ID` that EIP-4361 does not allow.
