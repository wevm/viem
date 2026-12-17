---
"viem": patch
---

Fixed `parseTransaction` rounding a legacy transaction's Chain ID above `Number.MAX_SAFE_INTEGER` instead of throwing `IntegerOutOfRangeError`, as it already does for typed transactions.
