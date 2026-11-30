---
"viem": patch
---

pr: #5689

Fixed `Siwe.validateMessage` and `Actions.siwe.verify` accepting a message with an invalid `uri`, resource, or `issuedAt`, and `Siwe.createMessage` accepting a missing `nonce`.
