---
"viem": patch
---

Fixed `parseTransaction` silently rounding a legacy transaction's Chain ID above `Number.MAX_SAFE_INTEGER` to a different Chain ID. It now throws `IntegerOutOfRangeError`, as it already does for typed transactions.
