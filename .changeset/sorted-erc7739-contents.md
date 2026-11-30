---
"viem": patch
---

pr: #5583

Fixed `SoladySmartAccount` `signTypedData` producing ERC-7739 signatures that the account rejected when a nested type sorted before the primary type.
