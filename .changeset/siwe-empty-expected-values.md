---
"viem": patch
---

Fixed `validateSiweMessage` and `verifySiweMessage` skipping the `domain`, `nonce` and `scheme` checks when the expected value was an empty string.
