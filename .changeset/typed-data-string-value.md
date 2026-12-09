---
"viem": patch
---

Fixed `validateTypedData` (and so `hashTypedData`, `signTypedData`, `verifyTypedData` and `recoverTypedDataAddress`) accepting a non-string value (such as a number, boolean, `Uint8Array` or object) for a `string` field, which was hashed as raw bytes; it now throws `InvalidStringValueError`.
