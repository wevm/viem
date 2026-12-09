---
"viem": patch
---

Fixed `signTransaction`, `account.signTransaction` on local accounts, and the `signTransaction` wallet action signing the blob network wrapper when an EIP-4844 transaction's `type` was inferred from `blobs` or `sidecars`, which recovered to the wrong sender.
