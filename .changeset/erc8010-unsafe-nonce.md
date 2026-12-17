---
"viem": patch
---

Fixed `parseErc8010Signature` to throw `IntegerOutOfRangeError` for an authorization nonce above `Number.MAX_SAFE_INTEGER` instead of returning a rounded one.
