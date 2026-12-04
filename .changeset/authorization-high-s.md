---
"viem": patch
---

Fixed `recoverAuthorizationAddress` to throw `InvalidSValueError`, and `verifyAuthorization` to return `false`, for an EIP-7702 authorization whose `s` is above `secp256k1n / 2`.
