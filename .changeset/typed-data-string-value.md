---
"viem": patch
---

Fixed typed data validation accepting a non-string value (such as a number, boolean or object) for a `string` field, which was hashed as raw bytes and now throws `InvalidStringValueError`.
