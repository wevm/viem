---
"viem": patch
---

Reduced the initial bundle size of `createPublicClient`, `verifyHash`, `verifyMessage`, `verifyTypedData`, `verifySiweMessage` and the signature parsing and serialization utilities by no longer statically importing the secp256k1 curve.
