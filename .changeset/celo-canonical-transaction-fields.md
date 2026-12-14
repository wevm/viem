---
"viem": patch
---

Fixed `parseTransaction` from `viem/celo` accepting CIP-42 and CIP-64 transaction integers with leading zero bytes or wider than 256 bits, and list-valued fields.
