---
"viem": patch
---

Fixed `decodeEventLog` decoding a log against the wrong event when an ABI held several events sharing a selector, such as the ERC-20 and ERC-721 `Transfer`.
