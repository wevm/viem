---
"viem": patch
---

Fixed `encodePacked` encoding non-string values (such as `undefined` or `123`) for `string` types instead of throwing.
