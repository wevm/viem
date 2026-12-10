---
"viem": patch
---

Fixed `validateTypedData`, `hashTypedData`, and `hashStruct` to strip array suffixes from a type in time linear in the length of the type.
