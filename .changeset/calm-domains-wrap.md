---
"viem": patch
---

Fixed `wrapTypedDataSignature`, the ERC-7739 `signTypedData` action, and `toSoladySmartAccount` ignoring `types.EIP712Domain` when hashing the domain, which produced signatures that ERC-7739 accounts rejected.
