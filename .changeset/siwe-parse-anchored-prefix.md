---
"viem": patch
---

Fixed `parseSiweMessage` to return an empty object when a line that is not a statement sits between the address and `URI`, so `verifySiweMessage` rejects the message.
