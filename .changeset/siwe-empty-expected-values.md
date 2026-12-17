---
"viem": patch
---

Fixed `validateSiweMessage` and `verifySiweMessage` skipping the `address`, `domain`, `nonce` and `scheme` checks when the expected value was an empty string.
