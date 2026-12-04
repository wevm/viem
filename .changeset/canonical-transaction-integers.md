---
"viem": patch
---

Fixed `parseTransaction` accepting transaction integers with leading zero bytes (such as a nonce encoded as `0x0001` or zero encoded as `0x00`). RLP encodes an integer without leading zeros, so such a field now throws `RlpNonCanonicalError`.
