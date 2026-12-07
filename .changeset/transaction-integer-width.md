---
"viem": patch
---

Fixed `parseTransaction` accepting transaction integers wider than 32 bytes and `serializeTransaction` accepting a `gas` or `value` above `2^256-1`, which now throw `IntegerOutOfRangeError`.
