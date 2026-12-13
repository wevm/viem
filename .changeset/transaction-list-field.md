---
"viem": patch
---

Fixed `parseTransaction` accepting a transaction field that is an RLP list instead of a byte string, which now throws `RlpNonCanonicalError`.
