---
"viem": patch
---

Fixed `encodeAbiParameters` (and so `encodeFunctionData`, `encodeDeployData` and contract writes) and `encodePacked` returning invalid hex for a `bytes` or `bytesN` value that is not hex, such as `"hello"`, `"0xzz"` or a `Uint8Array`; they now throw `InvalidBytesValueError`.
